/**
 * Assistant pédagogique.
 * L'implémentation locale (règles + analyse du code par le moteur) fonctionne hors ligne.
 * Une implémentation distante peut être ajoutée plus tard : elle doit passer par un serveur
 * (VITE_ASSISTANT_ENDPOINT) qui détient la clé de l'API d'IA. Aucune clé n'est jamais placée dans l'application.
 */
import { compile, parse, ERROR_LABELS, type AlgoErrorInfo, type ErrorCode, type MemoryEntry, type Stmt } from '@/engine';
import { allStatements } from '@/exercises/grader';
import { EXERCISES } from '@/data/exercises';
import type { ConceptId, Exercise } from '@/data/types';

export type AssistantAction = 'expliquer-instruction' | 'expliquer-erreur' | 'indice' | 'concept' | 'question' | 'exercice-similaire' | 'memoire';

export interface AssistantContext {
  code: string;
  cursorLine: number;
  errors: AlgoErrorInfo[];
  memory: MemoryEntry[];
  exercise?: Exercise | null;
  hintsShown?: number;
  concept?: ConceptId;
}

export interface AssistantReply {
  title: string;
  paragraphs: string[];
  code?: string;
  exerciseId?: string;
  question?: { q: string; options: string[]; answer: number; explain: string };
}

export interface AssistantProvider {
  name: string;
  ask(action: AssistantAction, ctx: AssistantContext): Promise<AssistantReply>;
}

// ---------- explications d'erreurs ----------
const ERROR_HELP: Partial<Record<ErrorCode, { why: string; fix: string; example?: string }>> = {
  'point-virgule': { why: 'L’ordinateur a besoin du point-virgule pour savoir où se termine chaque instruction.', fix: 'Ajoute ; à la fin de l’instruction signalée.', example: 'a ← 5;' },
  'affectation-egal': { why: 'En algorithmique, = sert à comparer deux valeurs (dans un Si par exemple). Pour ranger une valeur, on utilise la flèche.', fix: 'Remplace = par ← (bouton orange ou Alt + A).', example: 'a ← 5;' },
  'affectation-ascii': { why: 'La flèche d’affectation est un seul symbole : ←.', fix: 'Utilise le bouton ← de la barre de raccourcis.', example: 'a ← 5;' },
  'type-incompatible': { why: 'Chaque variable a un type. Une variable entière ne peut pas contenir de décimales, un nombre ne peut pas contenir de texte.', fix: 'Change la valeur, ou change le type de la variable dans la section Variables.', example: 'moyenne : réel;' },
  'non-declaree': { why: 'Avant d’utiliser une variable, il faut réserver sa case dans la mémoire en la déclarant.', fix: 'Ajoute la variable dans la section Variables (vérifie aussi l’orthographe).', example: 'Variables\n    x : entier;' },
  'non-initialisee': { why: 'La variable existe mais sa case est encore vide : l’ordinateur ne peut pas calculer avec une valeur inconnue.', fix: 'Donne-lui une valeur avec ← ou Lire() avant de l’utiliser.', example: 'somme ← 0;' },
  'deja-declaree': { why: 'Deux cases mémoire ne peuvent pas porter le même nom.', fix: 'Supprime la deuxième déclaration ou choisis un autre nom.' },
  'division-zero': { why: 'Diviser par zéro n’a pas de sens en mathématiques.', fix: 'Vérifie la valeur du diviseur, par exemple avec Si b ≠ 0 Alors.', example: 'Si b ≠ 0 Alors\n    Afficher(a / b);\nFinSi' },
  parenthese: { why: 'Chaque parenthèse ouverte doit être fermée. Lire, Afficher et Écrire ont toujours besoin de parenthèses.', fix: 'Compte les parenthèses ( et ) de la ligne.', example: 'Afficher("Total : ", (a + b) * 2);' },
  guillemet: { why: 'Un texte commence et se termine par un guillemet.', fix: 'Ajoute le guillemet de fermeture.', example: 'Afficher("Bonjour");' },
  'instruction-inconnue': { why: 'L’ordinateur ne connaît que quelques instructions : affectation (←), Lire, Afficher, Écrire, Si, Pour, TantQue, Répéter.', fix: 'Vérifie l’orthographe de l’instruction.' },
  'mot-cle-manquant': { why: 'Chaque structure a ses mots-clés obligatoires (Algorithme, Début, Fin, Alors, Faire…).', fix: 'Ajoute le mot-clé indiqué dans le message.' },
  'structure-incomplete': { why: 'Chaque Si doit être fermé par FinSi, chaque Pour par FinPour, chaque TantQue par FinTantQue.', fix: 'Ajoute le mot de fermeture à la fin du bloc. L’indentation aide à repérer les blocs.' },
  'limite-execution': { why: 'Le programme a tourné trop longtemps : une boucle ne s’arrête probablement jamais.', fix: 'Vérifie que la variable de la condition change à chaque tour de boucle.', example: 'TantQue i ≤ 10 Faire\n    Afficher(i);\n    i ← i + 1;\nFinTantQue' },
  'saisie-invalide': { why: 'La valeur tapée ne correspond pas au type de la variable lue.', fix: 'Tape un nombre entier pour une variable entier, un nombre (avec . ou ,) pour un réel.' },
};

// ---------- explication d'une instruction ----------
function stmtAtLine(code: string, line: number): Stmt | null {
  const { program } = parse(code);
  if (!program) return null;
  const all = allStatements(program.body);
  return all.find((s) => s.line === line) ?? null;
}

function explainStmt(s: Stmt, lineText: string): AssistantReply {
  switch (s.kind) {
    case 'assign':
      return {
        title: 'Une affectation',
        paragraphs: [
          `« ${lineText.trim()} » est une affectation : la variable ${s.target.name} reçoit une nouvelle valeur.`,
          'L’ordinateur calcule d’abord tout ce qui est à droite de la flèche ←, en remplaçant chaque variable par sa valeur actuelle. Ensuite, il range le résultat dans la variable de gauche. L’ancienne valeur est effacée.',
          'Astuce : lance l’exécution pas à pas pour voir chaque étape du calcul.',
        ],
      };
    case 'read':
      return { title: 'Une lecture au clavier', paragraphs: [`« ${lineText.trim()} » met le programme en pause et attend que l’utilisateur tape une valeur.`, 'La valeur tapée est vérifiée (elle doit correspondre au type de la variable) puis rangée dans la variable.', 'Pense à afficher une question avec Écrire() juste avant, pour que l’utilisateur sache quoi taper.'] };
    case 'write':
      return { title: 'Un affichage', paragraphs: [`« ${lineText.trim()} » écrit une ligne dans la console.`, 'Les textes entre guillemets sont affichés tels quels ; les variables sans guillemets sont remplacées par leur valeur ; les calculs sont effectués avant l’affichage. Les éléments sont séparés par des virgules.'] };
    case 'if':
      return { title: 'Une condition', paragraphs: ['Cette ligne commence une structure Si. L’ordinateur évalue la condition : elle vaut VRAI ou FAUX.', 'Si elle est VRAIE, il exécute les instructions situées entre Alors et Sinon (ou FinSi). Sinon, il exécute le bloc Sinon s’il existe, puis continue après FinSi.'] };
    case 'for':
      return { title: 'Une boucle Pour', paragraphs: [`Le compteur ${s.varName} prend successivement chaque valeur de départ à arrivée. À chaque valeur, le corps de la boucle (jusqu’à FinPour) est exécuté.`, 'Utilise cette boucle quand tu connais à l’avance le nombre de répétitions.'] };
    case 'while':
      return { title: 'Une boucle TantQue', paragraphs: ['Avant chaque tour, l’ordinateur vérifie la condition. Tant qu’elle est VRAIE, il exécute le corps de la boucle.', 'Attention : une instruction du corps doit faire évoluer la condition, sinon la boucle ne s’arrête jamais.'] };
    case 'repeat':
      return { title: 'Une boucle Répéter', paragraphs: ['Le corps est exécuté une première fois, puis la condition après JusquÀ est vérifiée. La boucle recommence tant que cette condition est FAUSSE.', 'C’est la boucle idéale pour redemander une saisie incorrecte.'] };
  }
}

function explainLine(code: string, line: number): AssistantReply {
  const text = code.split('\n')[line - 1] ?? '';
  const t = text.trim();
  if (!t) return { title: 'Ligne vide', paragraphs: ['Place le curseur sur une instruction (par exemple une ligne avec ←, Lire ou Afficher), puis redemande-moi de l’expliquer.'] };
  if (t.startsWith('//') || t.startsWith('/*') || t.startsWith('*')) return { title: 'Un commentaire', paragraphs: ['Cette ligne est un commentaire : l’ordinateur l’ignore complètement. Il sert à expliquer le programme aux personnes qui le lisent.'] };
  const w = t.split(/[\s(]/)[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const simple: Record<string, string[]> = {
    algorithme: ['Le mot Algorithme ouvre le programme. Il est suivi du nom de ton algorithme.'],
    variables: ['La section Variables liste toutes les cases mémoire dont le programme a besoin, avec leur type.'],
    debut: ['Début marque le commencement des instructions. Elles seront exécutées de haut en bas.'],
    fin: ['Fin termine le programme. Plus aucune instruction n’est exécutée après.'],
    sinon: ['Sinon introduit les instructions exécutées quand la condition du Si est fausse.'],
    finsi: ['FinSi ferme la structure Si : l’exécution continue ensuite normalement.'],
    finpour: ['FinPour marque la fin du corps de la boucle Pour : le compteur augmente puis on revient au début de la boucle.'],
    fintantque: ['FinTantQue marque la fin du corps de la boucle : on revient vérifier la condition.'],
    repeter: ['Répéter ouvre une boucle dont le corps est exécuté au moins une fois.'],
  };
  if (simple[w]) return { title: `Le mot-clé ${t.split(/\s/)[0]}`, paragraphs: simple[w] };
  if (/^[\p{L}_][\p{L}\p{N}_]*(\s*,\s*[\p{L}_][\p{L}\p{N}_]*)*\s*:/u.test(t))
    return { title: 'Une déclaration', paragraphs: [`« ${t} » réserve une ou plusieurs cases dans la mémoire. Le mot après les deux-points est le type : entier pour les nombres sans virgule, réel pour les nombres à virgule.`] };
  const s = stmtAtLine(code, line);
  if (s) return explainStmt(s, text);
  return { title: 'Je n’arrive pas à lire cette ligne', paragraphs: ['Cette ligne contient peut-être une erreur. Clique sur « Vérifier la syntaxe » puis demande-moi d’expliquer l’erreur.'] };
}

// ---------- concepts ----------
const CONCEPT_EXPLAIN: Partial<Record<ConceptId, AssistantReply>> = {
  affectation: { title: 'L’affectation, avec un exemple', paragraphs: ['Imagine une boîte étiquetée « a ». L’instruction a ← 5; dépose 5 dans la boîte. Si tu écris ensuite a ← 8;, le 5 est retiré et remplacé par 8 : une boîte ne contient qu’une valeur à la fois.'], code: 'a ← 5;\na ← a + 3;   // a vaut maintenant 8' },
  declaration: { title: 'Les variables, avec un exemple', paragraphs: ['Une variable est une case de la mémoire avec un nom et un type. On la déclare avant Début pour que l’ordinateur lui réserve une place.'], code: 'Variables\n    age : entier;\n    taille : réel;' },
  types: { title: 'entier ou réel ?', paragraphs: ['entier : on compte (élèves, buts, années). réel : on mesure (prix, taille, moyenne). Attention : la division / donne toujours un réel ; pour un quotient entier, utilise DIV.'], code: 'n ← 7 DIV 2;   // 3 (entier)\nx ← 7 / 2;     // 3.5 (réel)' },
  entree: { title: 'Lire une valeur', paragraphs: ['Lire(x); met le programme en pause et attend une saisie. C’est comme un serveur qui attend ta commande avant de continuer.'], code: 'Écrire("Ton âge ?");\nLire(age);' },
  sortie: { title: 'Afficher des résultats', paragraphs: ['Afficher écrit dans la console. Ce qui est entre guillemets est affiché tel quel ; une variable est remplacée par sa valeur.'], code: 'Afficher("Total : ", total, " HTG");' },
  conditions: { title: 'Les conditions', paragraphs: ['Une condition, c’est comme au marché : « Si le prix est inférieur à 100 gourdes Alors j’achète, Sinon je négocie ». L’ordinateur choisit un seul chemin selon que la condition est VRAIE ou FAUSSE.'], code: 'Si prix < 100 Alors\n    Afficher("J’achète");\nSinon\n    Afficher("Je négocie");\nFinSi' },
  'boucle-pour': { title: 'La boucle Pour', paragraphs: ['Pour répète un bloc un nombre de fois connu, comme distribuer un cahier à chacun des 30 élèves d’une classe.'], code: 'Pour i ← 1 À 30 Faire\n    Afficher("Cahier pour l’élève ", i);\nFinPour' },
  'boucle-tantque': { title: 'La boucle TantQue', paragraphs: ['TantQue répète tant qu’une condition est vraie, comme remplir un seau tant qu’il n’est pas plein.'], code: 'TantQue litres < 10 Faire\n    litres ← litres + 1;\nFinTantQue' },
  arithmetique: { title: 'Les calculs', paragraphs: ['* et / sont calculés avant + et -. Les parenthèses changent l’ordre. DIV donne le quotient entier, MOD le reste.'], code: 'x ← (2 + 3) * 4;   // 20\nr ← 17 MOD 5;      // 2' },
  structure: { title: 'La structure d’un algorithme', paragraphs: ['Algorithme Nom, puis Variables, puis Début … Fin. Chaque instruction simple se termine par un point-virgule.'], code: 'Algorithme Exemple\nVariables\n    a : entier;\nDébut\n    a ← 1;\n    Afficher(a);\nFin' },
};

const QUESTIONS = [
  { q: 'a ← 3; b ← a; a ← 7; Que vaut b ?', options: ['3', '7', '10'], answer: 0, explain: 'b a reçu une copie de la valeur de a au moment de l’affectation (3). Changer a ensuite ne modifie pas b.' },
  { q: 'Quel type pour une moyenne de 12.75 ?', options: ['entier', 'réel'], answer: 1, explain: '12.75 a une partie décimale : il faut un réel.' },
  { q: 'Combien vaut 2 + 3 * 4 ?', options: ['20', '14', '24'], answer: 1, explain: 'La multiplication passe avant l’addition : 2 + 12 = 14.' },
  { q: 'Quelle instruction est correcte ?', options: ['a = 5;', 'a ← 5;', '5 ← a;'], answer: 1, explain: 'On affecte avec ← et la variable est à gauche de la flèche.' },
  { q: 'Que vaut 17 MOD 5 ?', options: ['3', '2', '3.4'], answer: 1, explain: '17 = 3 × 5 + 2 : le reste est 2.' },
  { q: 'Que fait Lire(n); ?', options: ['Affiche n', 'Attend une valeur et la range dans n', 'Supprime n'], answer: 1, explain: 'Lire met le programme en pause jusqu’à la saisie.' },
  { q: 'Que se passe-t-il si la condition d’un Si est fausse et qu’il n’y a pas de Sinon ?', options: ['Erreur', 'On continue après FinSi', 'Le programme recommence'], answer: 1, explain: 'Le bloc est simplement ignoré.' },
  { q: 'Pour i ← 2 À 5 : combien de tours ?', options: ['3', '4', '5'], answer: 1, explain: 'i vaut 2, 3, 4 puis 5 : quatre tours.' },
];

function guessConcept(code: string): ConceptId {
  const c = code.toLowerCase();
  if (/tantque/.test(c)) return 'boucle-tantque';
  if (/\bpour\b/.test(c)) return 'boucle-pour';
  if (/\bsi\b/.test(c)) return 'conditions';
  if (/lire\s*\(/.test(c)) return 'entree';
  if (/←/.test(c)) return 'affectation';
  return 'structure';
}

export class LocalAssistant implements AssistantProvider {
  name = 'Assistant AIT (hors ligne)';

  async ask(action: AssistantAction, ctx: AssistantContext): Promise<AssistantReply> {
    switch (action) {
      case 'expliquer-instruction':
        return explainLine(ctx.code, ctx.cursorLine);
      case 'expliquer-erreur': {
        const errors = ctx.errors.length ? ctx.errors : compile(ctx.code).errors;
        if (!errors.length) return { title: 'Aucune erreur détectée 👍', paragraphs: ['Ton programme est correct du point de vue de la syntaxe. Exécute-le pour vérifier qu’il fait bien ce que tu veux. Si le résultat n’est pas le bon, essaie l’exécution pas à pas pour suivre chaque étape.'] };
        const e = errors[0];
        const help = ERROR_HELP[e.code];
        return {
          title: `${ERROR_LABELS[e.code]}${e.line ? ` (ligne ${e.line})` : ''}`,
          paragraphs: [e.message, ...(help ? [`Pourquoi ? ${help.why}`, `Comment corriger : ${help.fix}`] : []), ...(errors.length > 1 ? [`Il y a ${errors.length} erreurs en tout. Corrige la première, puis vérifie de nouveau : certaines erreurs disparaissent d’elles-mêmes.`] : [])],
          code: e.suggestion ?? help?.example,
        };
      }
      case 'indice': {
        const ex = ctx.exercise;
        if (ex) {
          const k = Math.min(ctx.hintsShown ?? 0, ex.hints.length - 1);
          return { title: `Indice ${k + 1} sur ${ex.hints.length}`, paragraphs: [ex.hints[k], 'Essaie d’abord par toi-même avant de demander l’indice suivant. Tu peux tout à fait y arriver !'] };
        }
        const errors = compile(ctx.code).errors;
        if (errors.length) return { title: 'Un indice', paragraphs: [`Commence par la ligne ${errors[0].line} : ${errors[0].message}`] };
        return { title: 'Un indice', paragraphs: ['Découpe ton problème en trois étapes : quelles données faut-il demander (Lire), quel calcul faut-il faire (←), et que faut-il afficher (Afficher) ?', 'Écris d’abord les commentaires // Entrée, // Traitement, // Sortie, puis complète chaque partie.'] };
      }
      case 'concept': {
        const c = ctx.concept ?? ctx.exercise?.concept ?? guessConcept(ctx.code);
        return CONCEPT_EXPLAIN[c] ?? CONCEPT_EXPLAIN.affectation!;
      }
      case 'question': {
        const q = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
        return { title: 'Question de compréhension', paragraphs: ['Réponds sans exécuter de code :'], question: q };
      }
      case 'exercice-similaire': {
        const concept = ctx.exercise?.concept ?? guessConcept(ctx.code);
        const pool = EXERCISES.filter((e) => e.concept === concept && e.id !== ctx.exercise?.id && e.kind === 'code');
        const ex = pool[Math.floor(Math.random() * pool.length)] ?? EXERCISES[0];
        return { title: 'Un exercice similaire', paragraphs: [`« ${ex.title} » : ${ex.instruction}`], exerciseId: ex.id };
      }
      case 'memoire': {
        if (!ctx.memory.length) return { title: 'La mémoire', paragraphs: ['La mémoire est vide pour le moment. Exécute ton programme (ou lance le pas à pas) : chaque variable déclarée apparaîtra comme une case avec son nom, son type et sa valeur.'] };
        const lines = ctx.memory.map((m) =>
          m.items ? `${m.name} est un tableau (${m.type}).` : m.initialized ? `${m.name} (${m.type}) contient ${m.value}${m.previous !== '—' ? `. Avant, elle contenait ${m.previous}` : ''}${m.lastLine ? `. Elle a été modifiée à la ligne ${m.lastLine}` : ''}.` : `${m.name} (${m.type}) est déclarée mais n’a pas encore de valeur.`,
        );
        return { title: 'Ce que contient la mémoire', paragraphs: [...lines, 'Rappel : quand une variable change, les variables calculées à partir d’elle auparavant ne changent pas.'] };
      }
    }
  }
}

/** Assistant distant (optionnel) : n'est activé que si un serveur est configuré. */
export class RemoteAssistant implements AssistantProvider {
  name = 'Assistant AIT (en ligne)';
  constructor(
    private endpoint: string,
    private fallback: AssistantProvider,
  ) {}
  async ask(action: AssistantAction, ctx: AssistantContext): Promise<AssistantReply> {
    try {
      const r = await fetch(this.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, code: ctx.code, cursorLine: ctx.cursorLine, errors: ctx.errors, exerciseId: ctx.exercise?.id }),
      });
      if (!r.ok) throw new Error(String(r.status));
      return (await r.json()) as AssistantReply;
    } catch {
      return this.fallback.ask(action, ctx);
    }
  }
}

const local = new LocalAssistant();
const endpoint = import.meta.env?.VITE_ASSISTANT_ENDPOINT as string | undefined;
export const assistant: AssistantProvider = endpoint ? new RemoteAssistant(endpoint, local) : local;
