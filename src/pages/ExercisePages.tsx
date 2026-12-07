/** Exercices interactifs avec correction automatique. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ListChecks, CircleCheck, CircleX, Lock, Lightbulb, Eye, ChevronLeft, ChevronRight, Search, Hammer, FileText, CodeXml, Play } from 'lucide-react';
import { EXERCISES, PROJECTS, exerciseById } from '@/data/exercises';
import { CONCEPTS, type ConceptId, type Exercise } from '@/data/types';
import { lessonById } from '@/data/curriculum';
import { useProgress } from '@/store/progress';
import { navigate } from '@/lib/router';
import { gradeExercise, type GradeResult } from '@/exercises/grader';
import { Workspace, useIsDesktop } from '@/components/Workspace';
import { CodeBlock, Modal, PageHeader, Stars } from '@/components/ui';
import { useLessonUnlocked } from './LearnPages';
import { openInSimulator } from '@/store/simulator';

type Filter = 'tous' | 'a-faire' | 'en-cours' | 'reussis';

export function ExercisesPage() {
  const progress = useProgress((s) => s.exercises);
  const unlocked = useLessonUnlocked();
  const [level, setLevel] = useState<0 | 1 | 2 | 3>(0);
  const [concept, setConcept] = useState<ConceptId | ''>('');
  const [filter, setFilter] = useState<Filter>('tous');
  const [q, setQ] = useState('');

  const match = (e: Exercise) => {
    const st = progress[e.id]?.status;
    if (level && e.level !== level) return false;
    if (concept && e.concept !== concept) return false;
    if (filter === 'reussis' && st !== 'reussi') return false;
    if (filter === 'en-cours' && st !== 'en-cours') return false;
    if (filter === 'a-faire' && st === 'reussi') return false;
    if (q && !`${e.num} ${e.title} ${e.instruction}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  };
  const list = EXERCISES.filter(match);
  const projects = PROJECTS.filter(match);
  const solved = EXERCISES.filter((e) => progress[e.id]?.status === 'reussi').length;
  const concepts = [...new Set(EXERCISES.map((e) => e.concept))];

  return (
    <div>
      <PageHeader icon={<ListChecks size={22} />} title="Exercices" subtitle={`${EXERCISES.length} exercices progressifs et ${PROJECTS.length} projets pratiques, corrigés automatiquement. ${solved} réussi${solved > 1 ? 's' : ''}.`} />
      <div className="card mb-5 flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-40 flex-1">
          <Search size={16} className="absolute left-2.5 top-2.5 text-slate-400" />
          <input className="input pl-8" placeholder="Rechercher un exercice…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input w-auto" value={level} onChange={(e) => setLevel(Number(e.target.value) as 0 | 1 | 2 | 3)} aria-label="Niveau">
          <option value={0}>Tous les niveaux</option>
          <option value={1}>Niveau 1</option>
          <option value={2}>Niveau 2</option>
          <option value={3}>Niveau 3</option>
        </select>
        <select className="input w-auto" value={concept} onChange={(e) => setConcept(e.target.value as ConceptId | '')} aria-label="Notion">
          <option value="">Toutes les notions</option>
          {concepts.map((c) => (
            <option key={c} value={c}>
              {CONCEPTS[c]}
            </option>
          ))}
        </select>
        <select className="input w-auto" value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label="Statut">
          <option value="tous">Tous</option>
          <option value="a-faire">À faire</option>
          <option value="en-cours">En cours</option>
          <option value="reussis">Réussis</option>
        </select>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((e) => (
          <ExerciseCard key={e.id} e={e} locked={!unlocked(e.lesson)} />
        ))}
        {!list.length && <p className="text-sm text-slate-500">Aucun exercice ne correspond à ces filtres.</p>}
      </div>

      {projects.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 flex items-center gap-2 text-lg font-semibold text-ait-900 dark:text-white">
            <Hammer size={18} className="text-orange" /> Projets pratiques
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((e) => (
              <ExerciseCard key={e.id} e={e} locked={!unlocked(e.lesson)} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ExerciseCard({ e, locked }: { e: Exercise; locked: boolean }) {
  const p = useProgress((s) => s.exercises[e.id]);
  const lesson = lessonById(e.lesson);
  return (
    <button
      onClick={() => navigate(`/exercices/${e.id}`)}
      disabled={locked}
      className={`card flex items-start gap-3 p-3 text-left transition ${locked ? 'opacity-55' : 'hover:border-ait-700 hover:shadow-md'}`}
      title={locked ? `Termine d’abord la leçon « ${lesson?.title} »` : undefined}
    >
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${p?.status === 'reussi' ? 'bg-emerald-500 text-white' : p?.status === 'en-cours' ? 'bg-orange text-white' : 'bg-ait-50 text-ait-900 dark:bg-night-800 dark:text-sky-200'}`}>
        {locked ? <Lock size={14} /> : p?.status === 'reussi' ? <CircleCheck size={18} /> : e.kind === 'projet' ? <Hammer size={16} /> : e.num}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold text-ait-900 dark:text-white">{e.title.replace(/^Projet : /, '')}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
          <Stars n={e.difficulty} />
          <span>{CONCEPTS[e.concept]}</span>
          {p?.attempts ? <span>· {p.attempts} tentative{p.attempts > 1 ? 's' : ''}</span> : null}
        </div>
        {locked && <div className="mt-1 text-[11px] text-slate-500">Débloqué après « {lesson?.title} »</div>}
      </div>
    </button>
  );
}

export function ExercisePage({ id }: { id: string }) {
  const ex = exerciseById(id);
  const unlocked = useLessonUnlocked();
  if (!ex) return <p>Exercice introuvable.</p>;
  if (!unlocked(ex.lesson)) {
    const l = lessonById(ex.lesson);
    return (
      <div className="card p-6 text-center">
        <Lock className="mx-auto mb-2 text-slate-400" />
        <p>Cet exercice sera débloqué quand tu auras atteint la leçon « {l?.title} ».</p>
        <button className="btn-primary mt-4" onClick={() => navigate(`/apprentissage`)}>
          Voir le parcours
        </button>
      </div>
    );
  }
  return ex.kind === 'qcm' ? <QcmExercise key={id} ex={ex} /> : <CodeExercise key={id} ex={ex} />;
}

function ExerciseNav({ ex }: { ex: Exercise }) {
  const all = ex.kind === 'projet' ? PROJECTS : EXERCISES;
  const i = all.findIndex((e) => e.id === ex.id);
  const prev = all[i - 1];
  const next = all[i + 1];
  return (
    <div className="flex items-center gap-1">
      <button className="btn-ghost px-2 py-1" disabled={!prev} onClick={() => prev && navigate(`/exercices/${prev.id}`)} aria-label="Exercice précédent">
        <ChevronLeft size={16} />
      </button>
      <button className="btn-ghost px-2 py-1" disabled={!next} onClick={() => next && navigate(`/exercices/${next.id}`)} aria-label="Exercice suivant">
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

function Instructions({ ex, result, hintsShown, onHint, onSolution, solutionAllowed }: { ex: Exercise; result: GradeResult | null; hintsShown: number; onHint: () => void; onSolution: () => void; solutionAllowed: boolean }) {
  const p = useProgress((s) => s.exercises[ex.id]);
  const solved = p?.status === 'reussi';
  return (
    <div className="space-y-4 p-4 text-sm">
      <div>
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-orange">
            {ex.kind === 'projet' ? 'Projet pratique' : `Exercice ${ex.num}`} · Niveau {ex.level}
          </span>
          <ExerciseNav ex={ex} />
        </div>
        <h1 className="text-lg font-bold text-ait-900 dark:text-white">{ex.title}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Stars n={ex.difficulty} />
          <span className="chip bg-ait-50 text-ait-900 dark:bg-night-800 dark:text-sky-200">{CONCEPTS[ex.concept]}</span>
          {p?.attempts ? <span>{p.attempts} tentative{p.attempts > 1 ? 's' : ''}</span> : null}
          {solved && <span className="chip bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">Réussi</span>}
        </div>
      </div>
      <p className="text-[15px] leading-relaxed">{ex.instruction}</p>
      {ex.specs && (
        <div>
          <div className="mb-1 font-semibold">Cahier des charges</div>
          <ol className="list-decimal space-y-1 pl-5">
            {ex.specs.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
      )}
      {ex.example && (
        <div>
          <div className="mb-1 font-semibold">Exemple</div>
          <pre className="whitespace-pre-wrap rounded-lg bg-slate-100 p-2 font-mono text-xs dark:bg-night-800">{ex.example}</pre>
        </div>
      )}
      <div>
        <div className="mb-1 font-semibold">Résultat attendu</div>
        <pre className="whitespace-pre-wrap rounded-lg bg-slate-100 p-2 font-mono text-xs dark:bg-night-800">{ex.expected}</pre>
      </div>

      {result && <GradeView result={result} />}
      {solved && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/40">
          <div className="mb-1 font-semibold text-emerald-800 dark:text-emerald-200">Explication de la correction</div>
          <p>{ex.explanation}</p>
        </div>
      )}

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="font-semibold">Indices</span>
          <span className="text-xs text-slate-500">
            {hintsShown} / {ex.hints.length}
          </span>
        </div>
        <div className="space-y-2">
          {ex.hints.slice(0, hintsShown).map((h, i) => (
            <div key={i} className="flex gap-2 rounded-lg bg-amber-50 p-2 dark:bg-amber-900/20">
              <Lightbulb size={16} className="mt-0.5 shrink-0 text-amber-500" />
              <span>{h}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {hintsShown < ex.hints.length && (
            <button className="btn-outline" onClick={onHint}>
              <Lightbulb size={16} /> {hintsShown ? 'Indice suivant' : 'Voir un indice'}
            </button>
          )}
          <button className="btn-ghost" onClick={onSolution} disabled={!solutionAllowed} title={solutionAllowed ? '' : 'La solution est disponible après 3 tentatives ou une fois l’exercice réussi.'}>
            <Eye size={16} /> Solution {solutionAllowed ? '' : '(après 3 essais)'}
          </button>
        </div>
      </div>
    </div>
  );
}

function GradeView({ result }: { result: GradeResult }) {
  return (
    <div className={`rounded-lg border p-3 ${result.passed ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40' : 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30'}`} aria-live="polite">
      <div className={`mb-2 font-semibold ${result.passed ? 'text-emerald-800 dark:text-emerald-200' : 'text-red-800 dark:text-red-200'}`}>
        {result.passed ? '🎉 Bravo, ton programme est correct !' : 'Pas encore… voici ce qu’il faut améliorer :'}
      </div>
      <ul className="space-y-1">
        {result.items.map((it, i) => (
          <li key={i} className="flex gap-2">
            {it.passed ? <CircleCheck size={16} className="mt-0.5 shrink-0 text-emerald-500" /> : <CircleX size={16} className="mt-0.5 shrink-0 text-red-500" />}
            <span>
              <span className="font-medium">{it.label}</span>
              {it.message && <span> : {it.message}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CodeExercise({ ex }: { ex: Exercise }) {
  const saved = useProgress.getState().exercises[ex.id];
  const [code, setCode] = useState(saved?.code ?? ex.starter);
  const [result, setResult] = useState<GradeResult | null>(null);
  const [hintsShown, setHintsShown] = useState(Math.min(saved?.hintsUsed ?? 0, ex.hints.length));
  const [solutionOpen, setSolutionOpen] = useState(false);
  const [view, setView] = useState<'consigne' | 'code'>('consigne');
  const desktop = useIsDesktop();
  const p = useProgress((s) => s.exercises[ex.id]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => useProgress.getState().saveDraft(ex.id, code), 600);
    return () => clearTimeout(timer.current);
  }, [code, ex.id]);

  const verify = () => {
    const r = gradeExercise(ex, code);
    setResult(r);
    r.errorCodes.slice(0, 1).forEach((c) => useProgress.getState().recordError(c));
    useProgress.getState().recordAttempt(ex, r.passed, code);
    if (!desktop) setView('consigne');
  };
  const hint = () => {
    if (hintsShown < ex.hints.length) {
      setHintsShown((h) => h + 1);
      useProgress.getState().useHint(ex.id);
    }
  };
  const solutionAllowed = (p?.attempts ?? 0) >= 3 || p?.status === 'reussi';

  const instructions = <Instructions ex={ex} result={result} hintsShown={hintsShown} onHint={hint} onSolution={() => setSolutionOpen(true)} solutionAllowed={solutionAllowed} />;
  const verifyBtn = (
    <button className="btn-orange shrink-0 px-3 py-1.5" onClick={verify}>
      <CircleCheck size={16} />
      <span>Vérifier</span>
    </button>
  );
  const workspace = (
    <Workspace
      code={code}
      onCodeChange={setCode}
      exercise={ex}
      hintsShown={hintsShown}
      onHintShown={hint}
      extraActions={verifyBtn}
      title={<span className="text-slate-500">{ex.title}</span>}
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      {desktop ? (
        <div className="grid min-h-0 flex-1 grid-cols-[360px_minmax(0,1fr)]">
          <div className="min-h-0 overflow-y-auto border-r border-slate-200 bg-white dark:border-night-700 dark:bg-night-900">{instructions}</div>
          <div className="min-h-0">{workspace}</div>
        </div>
      ) : (
        <>
          <div className="flex border-b border-slate-200 bg-white dark:border-night-700 dark:bg-night-900">
            {(
              [
                ['consigne', 'Consigne', <FileText size={15} key="f" />],
                ['code', 'Mon code', <CodeXml size={15} key="c" />],
              ] as const
            ).map(([v, label, icon]) => (
              <button key={v} onClick={() => setView(v)} className={`flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sm font-semibold ${view === v ? 'border-b-2 border-orange text-ait-900 dark:text-white' : 'text-slate-500'}`}>
                {icon}
                {label}
                {v === 'consigne' && result && <span className={`h-2 w-2 rounded-full ${result.passed ? 'bg-emerald-500' : 'bg-red-500'}`} />}
              </button>
            ))}
          </div>
          {view === 'consigne' ? (
            <div className="min-h-0 flex-1 overflow-y-auto bg-white dark:bg-night-900">
              {instructions}
              <div className="sticky bottom-0 flex gap-2 border-t border-slate-200 bg-white p-3 dark:border-night-700 dark:bg-night-900">
                <button className="btn-primary flex-1" onClick={() => setView('code')}>
                  <CodeXml size={16} /> Écrire mon code
                </button>
                {verifyBtn}
              </div>
            </div>
          ) : (
            <div className="min-h-0 flex-1">{workspace}</div>
          )}
        </>
      )}
      <Modal open={solutionOpen} onClose={() => setSolutionOpen(false)} title="Solution détaillée" wide>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">Ce n’est qu’une solution possible : toute solution qui produit le bon résultat est acceptée.</p>
        <SolutionReveal ex={ex} />
      </Modal>
    </div>
  );
}

function SolutionReveal({ ex }: { ex: Exercise }) {
  useEffect(() => {
    useProgress.getState().viewSolution(ex.id);
  }, [ex.id]);
  return (
    <div className="space-y-3">
      <CodeBlock code={ex.solution} lineNumbers onTry={() => openInSimulator(ex.solution)} />
      <p className="text-sm">{ex.explanation}</p>
    </div>
  );
}

function QcmExercise({ ex }: { ex: Exercise }) {
  const qcm = ex.qcm!;
  const [chosen, setChosen] = useState<number | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const p = useProgress((s) => s.exercises[ex.id]);
  const correct = chosen === qcm.answer;
  const choose = (i: number) => {
    if (chosen === qcm.answer) return;
    setChosen(i);
    useProgress.getState().recordAttempt(ex, i === qcm.answer, String(i));
  };
  const shuffledOpts = useMemo(() => qcm.options.map((o, i) => ({ o, i })), [qcm]);
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-orange">
          Exercice {ex.num} · Niveau {ex.level}
        </span>
        <ExerciseNav ex={ex} />
      </div>
      <h1 className="text-xl font-bold text-ait-900 dark:text-white">{ex.title}</h1>
      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
        <Stars n={ex.difficulty} /> {CONCEPTS[ex.concept]}
        {p?.status === 'reussi' && <span className="chip bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">Réussi</span>}
      </div>
      <p className="mt-4">{ex.instruction}</p>
      {qcm.code && <CodeBlock code={qcm.code} className="mt-3" lineNumbers />}
      <p className="mt-4 font-medium">{qcm.question}</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {shuffledOpts.map(({ o, i }) => (
          <button
            key={i}
            onClick={() => choose(i)}
            className={`btn justify-start border px-4 py-3 text-left ${chosen === i ? (i === qcm.answer ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200' : 'border-red-400 bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-200') : 'border-slate-300 bg-white hover:border-ait-700 dark:border-night-700 dark:bg-night-900'}`}
          >
            {o}
          </button>
        ))}
      </div>
      {chosen !== null && (
        <div className={`mt-4 rounded-lg p-3 text-sm ${correct ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'bg-red-50 dark:bg-red-950/30'}`}>
          {correct ? (
            <>
              <p className="font-semibold text-emerald-800 dark:text-emerald-200">🎉 Bonne réponse !</p>
              <p className="mt-1">{ex.explanation}</p>
              <button className="btn-outline mt-3" onClick={() => openInSimulator(ex.solution)}>
                <Play size={16} /> Vérifier en exécutant le programme
              </button>
            </>
          ) : (
            <p className="text-red-800 dark:text-red-200">Ce n’est pas ça. Relis attentivement et essaie une autre réponse.</p>
          )}
        </div>
      )}
      <div className="mt-4 space-y-2">
        {ex.hints.slice(0, hintsShown).map((h, i) => (
          <div key={i} className="flex gap-2 rounded-lg bg-amber-50 p-2 text-sm dark:bg-amber-900/20">
            <Lightbulb size={16} className="mt-0.5 shrink-0 text-amber-500" />
            {h}
          </div>
        ))}
        {hintsShown < ex.hints.length && !correct && (
          <button
            className="btn-outline"
            onClick={() => {
              setHintsShown((h) => h + 1);
              useProgress.getState().useHint(ex.id);
            }}
          >
            <Lightbulb size={16} /> Voir un indice
          </button>
        )}
      </div>
    </div>
  );
}
