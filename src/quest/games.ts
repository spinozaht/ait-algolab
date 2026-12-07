/**
 * Variable Quest : générateurs de manches pour les 7 mini-jeux.
 * Les réponses sont toujours calculées par le véritable interpréteur, jamais écrites à la main.
 */
import { compile, runHeadless, formatValue } from '@/engine';
import { EXERCISES, P } from '@/data/exercises';

export type GameId = 'memoire' | 'chasseur' | 'type' | 'point-virgule' | 'melange' | 'coffre' | 'console';

export interface GameInfo {
  id: GameId;
  title: string;
  description: string;
  skill: string;
  xp: number;
}

export const GAMES: GameInfo[] = [
  { id: 'memoire', title: 'La mémoire mystérieuse', description: 'Lis une suite d’affectations et trouve la valeur finale de chaque variable.', skill: 'Affectation et ordre d’exécution', xp: 15 },
  { id: 'chasseur', title: 'Le chasseur d’erreurs', description: 'Repère les lignes qui contiennent une erreur dans un algorithme.', skill: 'Syntaxe et déclarations', xp: 15 },
  { id: 'type', title: 'Le bon type', description: 'Choisis entre entier et réel pour chaque valeur ou situation.', skill: 'Types entier et réel', xp: 5 },
  { id: 'point-virgule', title: 'Le point-virgule perdu', description: 'Ajoute les points-virgules là où ils sont nécessaires… et seulement là.', skill: 'Structure d’un algorithme', xp: 10 },
  { id: 'melange', title: 'L’algorithme mélangé', description: 'Remets les instructions dans le bon ordre pour que le programme fonctionne.', skill: 'Ordre des instructions', xp: 15 },
  { id: 'coffre', title: 'Le coffre des variables', description: 'Exécute toi-même chaque instruction en remplissant les cases de la mémoire.', skill: 'Mémoire et copie de valeurs', xp: 15 },
  { id: 'console', title: 'Prédire la console', description: 'Devine exactement ce que le programme va afficher avant de l’exécuter.', skill: 'Sorties et calculs', xp: 15 },
];

export type Rng = () => number;

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function makeRng(seed = Date.now()): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
const pick = <T>(rng: Rng, arr: T[]): T => arr[Math.floor(rng() * arr.length)];
export function shuffle<T>(rng: Rng, arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------------- 1. Mémoire mystérieuse & 6. Coffre ----------------
export interface MemoryRound {
  vars: string[];
  instructions: string[];
  /** valeurs après chaque instruction (pour le coffre) */
  states: Record<string, number | null>[];
  answer: Record<string, number>;
}

/** Génère une suite d'affectations ; difficulty 1..3 */
export function genMemoryRound(rng: Rng, difficulty: 1 | 2 | 3): MemoryRound {
  const vars = difficulty === 1 ? ['a', 'b'] : ['a', 'b', 'c'];
  const count = difficulty === 1 ? 3 : difficulty === 2 ? 4 : 5;
  const instructions: string[] = [];
  const known = new Set<string>();
  for (let i = 0; i < count; i++) {
    const target = i < vars.length ? vars[i] : pick(rng, vars);
    const pool = [...known];
    const kind = pool.length === 0 ? 'const' : pick(rng, ['const', 'copy', 'expr', 'expr', 'self']);
    let expr: string;
    if (kind === 'const' || pool.length === 0) expr = String(int(rng, 1, difficulty === 3 ? 20 : 10));
    else if (kind === 'copy') expr = pick(rng, pool);
    else if (kind === 'self' && known.has(target)) expr = `${target} ${pick(rng, ['+', '-', '*'])} ${int(rng, 1, 5)}`;
    else {
      const v = pick(rng, pool);
      const op = pick(rng, difficulty === 1 ? ['+', '-'] : ['+', '-', '*']);
      expr = rng() < 0.5 || pool.length < 2 ? `${v} ${op} ${int(rng, 1, 6)}` : `${v} ${op} ${pick(rng, pool)}`;
    }
    instructions.push(`${target} ← ${expr};`);
    known.add(target);
  }
  const used = vars.filter((v) => known.has(v));
  const states: Record<string, number | null>[] = [];
  for (let k = 1; k <= instructions.length; k++) {
    const r = runHeadless(P('Quest', [`${used.join(', ')} : entier;`], instructions.slice(0, k)));
    const st: Record<string, number | null> = {};
    for (const v of used) {
      const val = r.values[v];
      st[v] = val && typeof val.v === 'number' ? val.v : null;
    }
    states.push(st);
  }
  const last = states[states.length - 1];
  const answer: Record<string, number> = {};
  for (const v of used) answer[v] = last[v] as number;
  return { vars: used, instructions, states, answer };
}

// ---------------- 2. Chasseur d'erreurs ----------------
export interface BugRound {
  code: string;
  errorLines: number[];
  explanations: Record<number, string>;
}

export const BUG_HUNTS: BugRound[] = [
  {
    code: 'Algorithme Somme\nVariables\n    a, b, s : entier;\nDébut\n    a ← 4\n    b ← 6;\n    s ← a + b;\n    Afficher(s);\nFin',
    errorLines: [5],
    explanations: { 5: 'Il manque le point-virgule à la fin de a ← 4.' },
  },
  {
    code: 'Algorithme Prix\nVariables\n    prix : réel;\nDébut\n    prix = 250;\n    Afficher(prix);\nFin',
    errorLines: [5],
    explanations: { 5: 'L’affectation s’écrit avec ← et non avec =.' },
  },
  {
    code: 'Algorithme Age\nVariables\n    age : entier;\nDébut\n    Lire(age);\n    Afficher(ages);\nFin',
    errorLines: [6],
    explanations: { 6: 'La variable ages n’existe pas : la variable déclarée s’appelle age.' },
  },
  {
    code: 'Algorithme Moitie\nVariables\n    n : entier;\nDébut\n    n ← 7.5;\n    Afficher(n);\nFin',
    errorLines: [5],
    explanations: { 5: 'n est un entier : elle ne peut pas recevoir 7.5.' },
  },
  {
    code: 'Algorithme Message\nDébut\n    Afficher("Bonjour);\n    Afficher("Au revoir");\nFin',
    errorLines: [3],
    explanations: { 3: 'Le guillemet de fermeture manque après Bonjour.' },
  },
  {
    code: 'Algorithme Double\nVariables\n    x, d : entier;\nDébut\n    Lire(x)\n    d = x * 2;\n    Afficher(d);\nFin',
    errorLines: [5, 6],
    explanations: { 5: 'Point-virgule oublié après Lire(x).', 6: 'Il faut utiliser ← pour affecter : d ← x * 2;' },
  },
  {
    code: 'Algorithme Calcul\nVariables\n    a : entier;\n    a : réel;\nDébut\n    a ← 3;\n    Afficher(a);\nFin',
    errorLines: [4],
    explanations: { 4: 'La variable a est déclarée deux fois.' },
  },
  {
    code: 'Algorithme Test\nVariables\n    n : entier;\nDébut\n    Lire(n);\n    Si n > 0\n        Afficher("positif");\n    FinSi\nFin',
    errorLines: [6],
    explanations: { 6: 'Il manque le mot-clé Alors après la condition.' },
  },
  {
    code: 'Algorithme Total\nVariables\n    q : entier;\n    p : réel;\nDébut\n    q ← 3;\n    p ← 12.5;\n    Afficher("Total : " p * q);\nFin',
    errorLines: [8],
    explanations: { 8: 'Il manque une virgule entre le texte et le calcul dans Afficher.' },
  },
  {
    code: 'Algorithme Boucle\nVariables\n    i : entier;\nDébut\n    Pour i ← 1 À 5 Faire\n        Afficher(i);\n    FinPour;\n    Afficherr("Fini");\nFin',
    errorLines: [8],
    explanations: { 8: 'Afficherr n’existe pas : il faut écrire Afficher.' },
  },
  {
    code: 'Algorithme Moyenne\nVariables\n    n1, n2, moyenne : réel;\nDébut\n    Lire(n1);\n    Lire(n2);\n    moy ← (n1 + n2) / 2;\n    Afficher(moyene);\nFin',
    errorLines: [7, 8],
    explanations: { 7: 'La variable moy n’a pas été déclarée (la variable déclarée s’appelle moyenne).', 8: 'Faute de frappe : moyene n’existe pas, il faut écrire moyenne.' },
  },
  {
    code: 'Algorithme Bonjour\nDébut\n    Ecrire "Bonjour";\nFin',
    errorLines: [3],
    explanations: { 3: 'Les parenthèses sont obligatoires : Écrire("Bonjour");' },
  },
];

/** Lignes réellement signalées par le moteur (utilisé par les tests pour valider la banque). */
export function reportedLines(code: string): number[] {
  return [...new Set(compile(code).errors.map((e) => e.line))].sort((a, b) => a - b);
}

// ---------------- 3. Le bon type ----------------
export interface TypeRound {
  prompt: string;
  answer: 'entier' | 'reel';
  explain: string;
}

const TYPE_SITUATIONS: TypeRound[] = [
  { prompt: 'Le nombre d’élèves dans une classe', answer: 'entier', explain: 'On compte des élèves : pas de partie décimale.' },
  { prompt: 'La moyenne générale d’un élève', answer: 'reel', explain: 'Une moyenne peut valoir 12.75.' },
  { prompt: 'Le prix d’un litre d’huile en gourdes', answer: 'reel', explain: 'Un prix peut avoir des centimes.' },
  { prompt: 'L’âge d’une personne en années', answer: 'entier', explain: 'On compte les années entières.' },
  { prompt: 'La taille d’une personne en mètres', answer: 'reel', explain: 'Une taille s’écrit par exemple 1.68 m.' },
  { prompt: 'Le nombre de buts marqués dans un match', answer: 'entier', explain: 'On ne marque pas un demi-but.' },
  { prompt: 'La température en degrés', answer: 'reel', explain: 'Une température peut valoir 31.5 °C.' },
  { prompt: 'Le numéro d’un jour du mois', answer: 'entier', explain: 'Les jours sont numérotés 1, 2, 3…' },
  { prompt: 'La quantité de sacs de riz achetés', answer: 'entier', explain: 'On achète un nombre entier de sacs.' },
  { prompt: 'Le poids d’un colis en kilogrammes', answer: 'reel', explain: 'Un poids peut valoir 2.4 kg.' },
  { prompt: 'Un compteur de boucle Pour', answer: 'entier', explain: 'Le compteur d’une boucle Pour est toujours un entier.' },
  { prompt: 'Le résultat de 7 / 2', answer: 'reel', explain: 'La division / donne toujours un réel (3.5).' },
  { prompt: 'Le résultat de 7 DIV 2', answer: 'entier', explain: 'DIV donne le quotient entier (3).' },
];

export function genTypeRound(rng: Rng): TypeRound {
  if (rng() < 0.45) return pick(rng, TYPE_SITUATIONS);
  const r = rng();
  if (r < 0.35) {
    const v = int(rng, -50, 500);
    return { prompt: `La valeur ${v}`, answer: 'entier', explain: `${v} n’a pas de partie décimale.` };
  }
  if (r < 0.5) return { prompt: 'La valeur 0', answer: 'entier', explain: '0 est un entier (ni positif ni négatif).' };
  const v = (int(rng, -300, 3000) + int(rng, 1, 99) / 100) * (rng() < 0.2 ? -1 : 1);
  const txt = String(parseFloat(v.toFixed(2)));
  return { prompt: `La valeur ${txt}`, answer: 'reel', explain: `${txt} a une partie décimale : c’est un réel.` };
}

// ---------------- 4. Point-virgule perdu ----------------
export interface SemicolonRound {
  /** lignes du programme sans aucun point-virgule */
  lines: string[];
  /** indices (0-based) des lignes qui doivent se terminer par ; */
  needs: number[];
  original: string;
}

const SEMICOLON_SOURCES = ['somme-saisie', 'moitie', 'echange', 'admis', 'un-a-dix', 'saisie-validee', 'age', 'prix-total', 'valeur-absolue', 'compte-rebours', 'surface-rectangle', 'double'];

export function genSemicolonRound(rng: Rng): SemicolonRound {
  const id = pick(rng, SEMICOLON_SOURCES);
  const ex = EXERCISES.find((e) => e.id === id)!;
  const original = ex.solution;
  const src = original.split('\n');
  const lines: string[] = [];
  const needs: number[] = [];
  src.forEach((l, i) => {
    const code = l.replace(/\s*\/\/.*$/, '');
    if (code.trimEnd().endsWith(';')) {
      needs.push(i);
      lines.push(code.trimEnd().slice(0, -1));
    } else lines.push(l);
  });
  return { lines, needs, original };
}

export function applySemicolons(lines: string[], marked: Set<number>): string {
  return lines.map((l, i) => (marked.has(i) ? `${l};` : l)).join('\n');
}

// ---------------- 5. Algorithme mélangé ----------------
export interface ShuffleRound {
  title: string;
  header: string[];
  /** instructions dans le bon ordre */
  body: string[];
  shuffled: string[];
  inputs: (number | string)[][];
}

const SHUFFLE_SOURCES: { id: string; inputs: (number | string)[][] }[] = [
  { id: 'somme-saisie', inputs: [[3, 4], [10, 2]] },
  { id: 'double', inputs: [[5], [-2]] },
  { id: 'age', inputs: [[15]] },
  { id: 'monnaie', inputs: [[350, 500]] },
  { id: 'moyenne-deux', inputs: [[12, 15]] },
  { id: 'echange', inputs: [[3, 8]] },
  { id: 'surface-rectangle', inputs: [[5, 3]] },
  { id: 'heures-minutes-secondes', inputs: [[3725]] },
  { id: 'reduction', inputs: [[1000, 20]] },
  { id: 'modifier-a', inputs: [[]] },
];

export function genShuffleRound(rng: Rng): ShuffleRound {
  const src = pick(rng, SHUFFLE_SOURCES);
  const ex = EXERCISES.find((e) => e.id === src.id)!;
  const all = ex.solution.split('\n');
  const begin = all.findIndex((l) => /^d[ée]but/i.test(l.trim()));
  const end = all.length - 1;
  const header = all.slice(0, begin + 1);
  const body = all.slice(begin + 1, end).map((l) => l.trim()).filter((l) => l !== '');
  let shuffled = shuffle(rng, body);
  for (let k = 0; k < 5 && shuffled.join() === body.join(); k++) shuffled = shuffle(rng, body);
  return { title: ex.title, header, body, shuffled, inputs: src.inputs };
}

/** Une proposition est correcte si elle produit le même affichage que l'original pour chaque jeu de données. */
export function checkShuffle(round: ShuffleRound, order: string[]): boolean {
  const build = (lines: string[]) => [...round.header, ...lines.map((l) => `    ${l}`), 'Fin'].join('\n');
  for (const inputs of round.inputs) {
    const ref = runHeadless(build(round.body), inputs);
    const got = runHeadless(build(order), inputs);
    if (!got.ok || got.outputs.join('\n') !== ref.outputs.join('\n')) return false;
  }
  return true;
}

// ---------------- 7. Prédire la console ----------------
export interface ConsoleRound {
  code: string;
  expected: string[];
}

const CONSOLE_TEMPLATES: ((rng: Rng) => string)[] = [
  (rng) => {
    const a = int(rng, 2, 9);
    return P('Prediction', ['a, b : entier;'], [`a ← ${a};`, 'b ← a * 2;', 'Afficher("a = ", a);', 'Afficher("b = ", b);']);
  },
  (rng) => {
    const x = int(rng, 1, 20);
    return P('Prediction', ['x : entier;'], [`x ← ${x};`, 'x ← x + 5;', 'Afficher(x);', 'x ← x - 2;', 'Afficher(x);']);
  },
  (rng) => {
    const n = int(rng, 7, 30);
    const d = int(rng, 2, 5);
    return P('Prediction', ['n : entier;'], [`n ← ${n};`, `Afficher(n DIV ${d});`, `Afficher(n MOD ${d});`]);
  },
  (rng) => {
    const n = int(rng, -10, 10);
    return P('Prediction', ['n : entier;'], [`n ← ${n};`, 'Si n ≥ 0 Alors', '    Afficher("positif ou nul");', 'Sinon', '    Afficher("négatif");', 'FinSi']);
  },
  (rng) => {
    const k = int(rng, 2, 4);
    return P('Prediction', ['i : entier;'], [`Pour i ← 1 À ${k} Faire`, '    Afficher(i * 10);', 'FinPour']);
  },
  (rng) => {
    const p = int(rng, 2, 9) * 5;
    const q = int(rng, 2, 4);
    return P('Prediction', ['prix : réel;', 'q : entier;'], [`prix ← ${p};`, `q ← ${q};`, 'Afficher("Total : ", prix * q, " HTG");']);
  },
  (rng) => {
    const a = int(rng, 1, 9);
    const b = int(rng, 1, 9);
    return P('Prediction', ['a, b, t : entier;'], [`a ← ${a};`, `b ← ${b};`, 't ← a;', 'a ← b;', 'b ← t;', 'Afficher(a, " ", b);']);
  },
  (rng) => {
    const a = int(rng, 1, 6);
    return P('Prediction', ['a, b : entier;'], [`a ← ${a};`, 'b ← a + 3;', 'a ← 10;', 'Afficher(b);']);
  },
  (rng) => {
    const x = int(rng, 1, 5);
    return P('Prediction', ['x : entier;'], [`x ← ${x};`, 'TantQue x < 20 Faire', '    x ← x * 2;', 'FinTantQue', 'Afficher(x);']);
  },
  () => P('Prediction', ['r : réel;'], ['r ← 7 / 2;', 'Afficher(r);', 'Afficher(2 + 3 * 4);']),
];

export function genConsoleRound(rng: Rng): ConsoleRound {
  const code = pick(rng, CONSOLE_TEMPLATES)(rng);
  const r = runHeadless(code);
  return { code, expected: r.outputs };
}

export function sameOutput(expected: string[], typed: string[]): boolean {
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase().replace(',', '.');
  const e = expected.map(norm).filter((l) => l !== '');
  const t = typed.map(norm).filter((l) => l !== '');
  return e.length === t.length && e.every((l, i) => l === t[i]);
}

export { formatValue };
