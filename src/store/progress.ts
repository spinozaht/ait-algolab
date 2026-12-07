/**
 * Progression de l'élève (IndexedDB) : leçons, exercices, erreurs fréquentes, XP, niveaux et badges.
 * La gamification récompense la compréhension (réussite, autonomie, persévérance), jamais la vitesse.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { idbStorage } from '@/lib/idbStorage';
import { toast } from './toast';
import { LESSONS } from '@/data/curriculum';
import { ALL_EXERCISES, EXERCISES, PROJECTS } from '@/data/exercises';
import { CONCEPTS, type ConceptId, type Exercise } from '@/data/types';
import type { GameId } from '@/quest/games';

export interface ExerciseProgress {
  status: 'en-cours' | 'reussi';
  attempts: number;
  hintsUsed: number;
  solvedAt?: number;
  solvedOnAttempt?: number;
  code?: string;
  solutionViewed?: boolean;
}

export interface GameStats {
  played: number;
  correct: number;
  streak: number;
  bestStreak: number;
}

export interface ProgressData {
  xp: number;
  lessons: Record<string, number>;
  exercises: Record<string, ExerciseProgress>;
  errors: Record<string, number>;
  games: Partial<Record<GameId, GameStats>>;
  badges: Record<string, number>;
  runs: number;
  stepRuns: number;
  savedPrograms: number;
}

interface ProgressState extends ProgressData {
  hydrated: boolean;
  completeLesson: (id: string) => void;
  recordAttempt: (ex: Exercise, passed: boolean, code: string) => number;
  useHint: (id: string) => void;
  viewSolution: (id: string) => void;
  saveDraft: (id: string, code: string) => void;
  recordError: (code: string) => void;
  recordRun: (mode: 'run' | 'step') => void;
  recordGame: (game: GameId, correct: boolean, xp: number) => void;
  recordSavedProgram: () => void;
  addXp: (n: number, reason?: string) => void;
  reset: () => void;
}

export const BADGES: { id: string; title: string; description: string; icon: string }[] = [
  { id: 'premier-pas', title: 'Premier pas', description: 'Exécuter son premier programme.', icon: '🚀' },
  { id: 'pas-a-pas', title: 'Observateur', description: 'Utiliser l’exécution pas à pas 5 fois.', icon: '🔍' },
  { id: 'premier-exercice', title: 'Premier succès', description: 'Réussir un premier exercice.', icon: '✅' },
  { id: 'dix-exercices', title: 'Apprenti algorithmicien', description: 'Réussir 10 exercices.', icon: '📘' },
  { id: 'trente-exercices', title: 'Algorithmicien confirmé', description: 'Réussir 30 exercices.', icon: '📗' },
  { id: 'cinquante-exercices', title: 'Expert du pseudo-code', description: 'Réussir 50 exercices.', icon: '🏆' },
  { id: 'maitre-fleche', title: 'Maître de la flèche ←', description: 'Réussir tous les exercices sur l’affectation.', icon: '➡️' },
  { id: 'autonome', title: 'Autonome', description: 'Réussir 5 exercices sans indice ni solution.', icon: '🧠' },
  { id: 'perseverant', title: 'Persévérant', description: 'Réussir un exercice après au moins 3 tentatives.', icon: '💪' },
  { id: 'niveau-1', title: 'Découvreur', description: 'Terminer toutes les leçons du niveau 1.', icon: '🌱' },
  { id: 'niveau-2', title: 'Logicien', description: 'Terminer toutes les leçons du niveau 2.', icon: '🔀' },
  { id: 'niveau-3', title: 'Résolveur de problèmes', description: 'Terminer toutes les leçons du niveau 3.', icon: '🧩' },
  { id: 'batisseur', title: 'Bâtisseur', description: 'Réussir un projet pratique.', icon: '🏗️' },
  { id: 'detective', title: 'Détective', description: '10 bonnes réponses au Chasseur d’erreurs.', icon: '🕵️' },
  { id: 'memoire-elephant', title: 'Mémoire d’éléphant', description: '10 bonnes réponses à la Mémoire mystérieuse.', icon: '🐘' },
  { id: 'typeur', title: 'Le bon choix', description: '20 bonnes réponses au Bon type.', icon: '🔢' },
  { id: 'explorateur', title: 'Explorateur de la Quest', description: 'Réussir au moins une manche de chacun des 7 mini-jeux.', icon: '🗺️' },
  { id: 'serie', title: 'Bien concentré', description: '10 bonnes réponses d’affilée dans un mini-jeu.', icon: '🎯' },
  { id: 'archiviste', title: 'Archiviste', description: 'Enregistrer 3 programmes.', icon: '💾' },
];

export const LEVEL_NAMES = ['Débutant', 'Curieux', 'Apprenti', 'Explorateur', 'Codeur', 'Analyste', 'Algorithmicien', 'Expert', 'Maître', 'Légende'];
const THRESHOLDS = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200];

export function levelInfo(xp: number) {
  let lvl = 0;
  while (lvl + 1 < THRESHOLDS.length && xp >= THRESHOLDS[lvl + 1]) lvl++;
  const cur = THRESHOLDS[lvl];
  const next = THRESHOLDS[lvl + 1] ?? cur + 1000;
  return { level: lvl + 1, name: LEVEL_NAMES[lvl], current: xp - cur, needed: next - cur, progress: Math.min(1, (xp - cur) / (next - cur)) };
}

const empty = (): ProgressData => ({ xp: 0, lessons: {}, exercises: {}, errors: {}, games: {}, badges: {}, runs: 0, stepRuns: 0, savedPrograms: 0 });

/** Calcule les badges mérités selon l'état actuel. */
export function earnedBadges(s: ProgressData): string[] {
  const solved = Object.entries(s.exercises).filter(([, e]) => e.status === 'reussi');
  const solvedIds = new Set(solved.map(([id]) => id));
  const out: string[] = [];
  if (s.runs + s.stepRuns >= 1) out.push('premier-pas');
  if (s.stepRuns >= 5) out.push('pas-a-pas');
  const nEx = solved.filter(([id]) => EXERCISES.some((e) => e.id === id)).length;
  if (nEx >= 1) out.push('premier-exercice');
  if (nEx >= 10) out.push('dix-exercices');
  if (nEx >= 30) out.push('trente-exercices');
  if (nEx >= 50) out.push('cinquante-exercices');
  const aff = EXERCISES.filter((e) => e.concept === 'affectation');
  if (aff.every((e) => solvedIds.has(e.id))) out.push('maitre-fleche');
  if (solved.filter(([, e]) => e.hintsUsed === 0 && !e.solutionViewed).length >= 5) out.push('autonome');
  if (solved.some(([, e]) => (e.solvedOnAttempt ?? 1) >= 3)) out.push('perseverant');
  for (const lv of [1, 2, 3] as const) if (LESSONS.filter((l) => l.level === lv).every((l) => s.lessons[l.id])) out.push(`niveau-${lv}`);
  if (PROJECTS.some((p) => solvedIds.has(p.id))) out.push('batisseur');
  if ((s.games.chasseur?.correct ?? 0) >= 10) out.push('detective');
  if ((s.games.memoire?.correct ?? 0) >= 10) out.push('memoire-elephant');
  if ((s.games.type?.correct ?? 0) >= 20) out.push('typeur');
  const allGames: GameId[] = ['memoire', 'chasseur', 'type', 'point-virgule', 'melange', 'coffre', 'console'];
  if (allGames.every((g) => (s.games[g]?.correct ?? 0) >= 1)) out.push('explorateur');
  if (Object.values(s.games).some((g) => (g?.bestStreak ?? 0) >= 10)) out.push('serie');
  if (s.savedPrograms >= 3) out.push('archiviste');
  return out;
}

export function exerciseXp(ex: Exercise, p: ExerciseProgress | undefined, attemptNumber: number): number {
  const base = ex.kind === 'projet' ? 60 : ex.kind === 'qcm' ? 10 : 10 + ex.difficulty * 10;
  let xp = base;
  if (attemptNumber === 1) xp += 10; // compris du premier coup
  xp -= (p?.hintsUsed ?? 0) * 3;
  if (p?.solutionViewed) xp = Math.round(xp / 3);
  return Math.max(5, xp);
}

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => {
      const checkBadges = () => {
        const s = get();
        const earned = earnedBadges(s).filter((b) => !s.badges[b]);
        if (!earned.length) return;
        const badges = { ...s.badges };
        for (const b of earned) {
          badges[b] = Date.now();
          const info = BADGES.find((x) => x.id === b);
          if (info) toast(`${info.icon} Nouveau badge : ${info.title}`, 'badge');
        }
        set({ badges });
      };
      const addXp = (n: number, reason?: string) => {
        if (n <= 0) return;
        const before = levelInfo(get().xp).level;
        set((s) => ({ xp: s.xp + n }));
        toast(`+${n} XP${reason ? ` · ${reason}` : ''}`, 'xp');
        const after = levelInfo(get().xp);
        if (after.level > before) toast(`🎉 Niveau ${after.level} atteint : ${after.name} !`, 'badge');
      };
      return {
        ...empty(),
        hydrated: false,
        addXp,
        completeLesson: (id) => {
          if (get().lessons[id]) return;
          set((s) => ({ lessons: { ...s.lessons, [id]: Date.now() } }));
          addXp(20, 'leçon terminée');
          checkBadges();
        },
        recordAttempt: (ex, passed, code) => {
          const prev = get().exercises[ex.id];
          if (prev?.status === 'reussi') {
            set((s) => ({ exercises: { ...s.exercises, [ex.id]: { ...prev, attempts: prev.attempts + 1, code } } }));
            return 0;
          }
          const attempts = (prev?.attempts ?? 0) + 1;
          const next: ExerciseProgress = {
            status: passed ? 'reussi' : 'en-cours',
            attempts,
            hintsUsed: prev?.hintsUsed ?? 0,
            solutionViewed: prev?.solutionViewed,
            code,
            ...(passed ? { solvedAt: Date.now(), solvedOnAttempt: attempts } : {}),
          };
          set((s) => ({ exercises: { ...s.exercises, [ex.id]: next } }));
          let xp = 0;
          if (passed) {
            xp = exerciseXp(ex, prev, attempts);
            addXp(xp, 'exercice réussi');
          }
          checkBadges();
          return xp;
        },
        useHint: (id) => {
          const prev = get().exercises[id] ?? { status: 'en-cours' as const, attempts: 0, hintsUsed: 0 };
          set((s) => ({ exercises: { ...s.exercises, [id]: { ...prev, hintsUsed: prev.hintsUsed + 1 } } }));
        },
        viewSolution: (id) => {
          const prev = get().exercises[id] ?? { status: 'en-cours' as const, attempts: 0, hintsUsed: 0 };
          set((s) => ({ exercises: { ...s.exercises, [id]: { ...prev, solutionViewed: true } } }));
        },
        saveDraft: (id, code) => {
          const prev = get().exercises[id];
          if (prev?.code === code) return;
          set((s) => ({ exercises: { ...s.exercises, [id]: { ...(prev ?? { status: 'en-cours', attempts: 0, hintsUsed: 0 }), code } } }));
        },
        recordError: (code) => set((s) => ({ errors: { ...s.errors, [code]: (s.errors[code] ?? 0) + 1 } })),
        recordRun: (mode) => {
          set((s) => (mode === 'step' ? { stepRuns: s.stepRuns + 1 } : { runs: s.runs + 1 }));
          checkBadges();
        },
        recordGame: (game, correct, xp) => {
          const g = get().games[game] ?? { played: 0, correct: 0, streak: 0, bestStreak: 0 };
          const streak = correct ? g.streak + 1 : 0;
          const ng: GameStats = { played: g.played + 1, correct: g.correct + (correct ? 1 : 0), streak, bestStreak: Math.max(g.bestStreak, streak) };
          set((s) => ({ games: { ...s.games, [game]: ng } }));
          if (correct) addXp(xp, 'bonne réponse');
          checkBadges();
        },
        recordSavedProgram: () => {
          set((s) => ({ savedPrograms: s.savedPrograms + 1 }));
          checkBadges();
        },
        reset: () => set({ ...empty() }),
      };
    },
    {
      name: 'algolab-progress',
      storage: createJSONStorage(() => idbStorage),
      partialize: (s) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { hydrated, ...rest } = s;
        return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== 'function')) as unknown as ProgressData;
      },
      onRehydrateStorage: () => () => useProgress.setState({ hydrated: true }),
    },
  ),
);

// ---------- analyse pédagogique ----------
export const ERROR_CONCEPT: Record<string, ConceptId> = {
  'point-virgule': 'structure',
  'affectation-egal': 'affectation',
  'affectation-ascii': 'affectation',
  'type-incompatible': 'types',
  'non-declaree': 'declaration',
  'deja-declaree': 'declaration',
  'non-initialisee': 'affectation',
  'division-zero': 'arithmetique',
  parenthese: 'sortie',
  guillemet: 'sortie',
  'mot-cle-manquant': 'structure',
  'structure-incomplete': 'conditions',
  'limite-execution': 'boucle-tantque',
  'saisie-invalide': 'entree',
  'instruction-inconnue': 'structure',
};

export interface ConceptStat {
  id: ConceptId;
  label: string;
  total: number;
  solved: number;
  tried: number;
  failedAttempts: number;
  errors: number;
  status: 'maitrisee' | 'a-revoir' | 'en-cours' | 'non-commencee';
}

export function conceptStats(p: ProgressData): ConceptStat[] {
  return (Object.keys(CONCEPTS) as ConceptId[]).map((id) => {
    const exs = ALL_EXERCISES.filter((e) => e.concept === id);
    const prog = exs.map((e) => p.exercises[e.id]).filter(Boolean) as ExerciseProgress[];
    const solved = prog.filter((e) => e.status === 'reussi').length;
    const tried = prog.filter((e) => e.attempts > 0).length;
    const failedAttempts = prog.reduce((n, e) => n + Math.max(0, e.attempts - (e.status === 'reussi' ? 1 : 0)), 0);
    const errors = Object.entries(p.errors)
      .filter(([code]) => ERROR_CONCEPT[code] === id)
      .reduce((n, [, c]) => n + c, 0);
    let status: ConceptStat['status'] = 'non-commencee';
    if (tried > 0 || errors > 0) status = 'en-cours';
    const ratio = exs.length ? solved / exs.length : 0;
    if (solved >= Math.min(2, exs.length) && ratio >= 0.6 && failedAttempts <= solved * 2) status = 'maitrisee';
    else if ((tried > solved && failedAttempts >= 2) || errors >= 5 || (prog.some((e) => e.solutionViewed) && ratio < 0.6)) status = 'a-revoir';
    return { id, label: CONCEPTS[id], total: exs.length, solved, tried, failedAttempts, errors, status };
  });
}

/** Recommande des exercices selon les difficultés observées. */
export function recommendations(p: ProgressData, max = 4): Exercise[] {
  const stats = conceptStats(p);
  const weak = stats.filter((s) => s.status === 'a-revoir').sort((a, b) => b.failedAttempts + b.errors - (a.failedAttempts + a.errors));
  const out: Exercise[] = [];
  const add = (e: Exercise) => {
    if (out.length < max && !out.includes(e) && p.exercises[e.id]?.status !== 'reussi') out.push(e);
  };
  for (const w of weak) ALL_EXERCISES.filter((e) => e.concept === w.id).forEach(add);
  // sinon : les prochains exercices non réussis dans l'ordre du cursus
  EXERCISES.forEach(add);
  return out;
}
