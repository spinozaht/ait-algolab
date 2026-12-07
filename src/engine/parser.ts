/**
 * Analyseur syntaxique (parser) : construit l'AST à partir des jetons.
 * Il récupère après une erreur pour pouvoir signaler plusieurs erreurs à la fois
 * (bouton « Vérifier la syntaxe »).
 */
import { AlgoError, type AlgoErrorInfo } from './errors';
import { tokenize, normalizeWord, type Token } from './lexer';
import type { BaseType, ConstDecl, Expr, LValue, Program, Stmt, TypeSpec, VarDecl } from './ast';

const CLOSERS = new Set(['fin', 'finsi', 'sinon', 'sinonsi', 'finpour', 'fintantque', 'jusqua']);
const MAX_ERRORS = 12;

const CLOSER_LABEL: Record<string, string> = {
  fin: 'Fin',
  finsi: 'FinSi',
  sinon: 'Sinon',
  sinonsi: 'SinonSi',
  finpour: 'FinPour',
  fintantque: 'FinTantQue',
  jusqua: 'JusquÀ',
};

const INSTRUCTION_WORDS = ['Afficher', 'Écrire', 'Lire', 'Si', 'Sinon', 'FinSi', 'Pour', 'FinPour', 'TantQue', 'FinTantQue', 'Répéter', 'JusquÀ', 'Début', 'Fin', 'Variables', 'Algorithme', 'entier', 'réel', 'Alors', 'Faire'];

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

/** Propose le mot-clé le plus proche d'un mot mal orthographié. */
export function closestKeyword(word: string): string | null {
  const w = normalizeWord(word);
  let best: string | null = null;
  let bestD = Infinity;
  for (const k of INSTRUCTION_WORDS) {
    const d = levenshtein(w, normalizeWord(k));
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return bestD <= Math.max(1, Math.floor(w.length / 3)) ? best : null;
}

export interface ParseResult {
  program: Program | null;
  errors: AlgoErrorInfo[];
}

export function parse(source: string): ParseResult {
  let tokens: Token[];
  try {
    tokens = tokenize(source);
  } catch (e) {
    if (e instanceof AlgoError) return { program: null, errors: [e.toInfo()] };
    throw e;
  }
  const p = new Parser(tokens, source);
  const program = p.parseProgram();
  return { program: p.errors.length ? program : program, errors: p.errors };
}

class Parser {
  pos = 0;
  errors: AlgoErrorInfo[] = [];
  private lines: string[];

  constructor(
    private tokens: Token[],
    source: string,
  ) {
    this.lines = source.split('\n');
  }

  // ---------- utilitaires ----------
  peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }
  prev(): Token {
    return this.tokens[Math.max(0, this.pos - 1)];
  }
  next(): Token {
    const t = this.tokens[this.pos];
    if (this.pos < this.tokens.length - 1) this.pos++;
    return t;
  }
  isKw(v: string, t = this.peek()): boolean {
    return t.type === 'keyword' && t.value === v;
  }
  isPunct(v: string, t = this.peek()): boolean {
    return t.type === 'punct' && t.value === v;
  }
  isOp(v: string, t = this.peek()): boolean {
    return t.type === 'op' && t.value === v;
  }
  atEnd(): boolean {
    return this.peek().type === 'eof';
  }

  report(err: AlgoErrorInfo) {
    if (this.errors.length >= MAX_ERRORS) return;
    // une seule erreur par ligne pour ne pas noyer l'élève
    if (this.errors.some((e) => e.line === err.line)) return;
    this.errors.push(err);
  }

  fail(code: AlgoError['code'], line: number, message: string, suggestion?: string): never {
    throw new AlgoError(code, line, message, suggestion);
  }

  lineText(line: number): string {
    const raw = this.lines[line - 1] ?? '';
    return raw.replace(/\/\/.*$/, '').trimEnd();
  }

  /** Saute les jetons jusqu'à la fin de la ligne fautive ou au prochain « ; ». */
  synchronize(errLine: number) {
    while (!this.atEnd()) {
      const t = this.peek();
      if (this.isPunct(';', t)) {
        this.next();
        return;
      }
      if (t.line > errLine) return;
      this.next();
    }
  }

  expectSemicolon() {
    if (this.isPunct(';')) {
      this.next();
      return;
    }
    const last = this.prev();
    const t = this.peek();
    if (t.line > last.endLine || t.type === 'eof') {
      this.fail(
        'point-virgule',
        last.endLine,
        'tu as oublié le point-virgule à la fin de ton instruction.',
        `${this.lineText(last.endLine).trim()};`,
      );
    }
    if (this.isOp('=')) {
      this.fail('affectation-egal', t.line, 'Tu as utilisé le symbole = pour affecter une valeur. En algorithmique, utilise la flèche ←.');
    }
    this.fail(
      'syntaxe',
      t.line,
      `je ne comprends pas « ${t.raw} » à cet endroit. Il manque peut-être un point-virgule, un opérateur ou une virgule.`,
    );
  }

  /** Tolère un « ; » inutile après un mot-clé de structure (FinSi; ...). */
  skipOptionalSemicolon() {
    const last = this.prev();
    if (this.isPunct(';') && this.peek().line === last.line) this.next();
  }

  // ---------- programme ----------
  parseProgram(): Program {
    const prog: Program = { name: '', line: 1, vars: [], consts: [], body: [], beginLine: 0, endLine: 0 };

    if (this.isKw('algorithme')) {
      const t = this.next();
      prog.line = t.line;
      if ((this.peek().type === 'ident' || this.peek().type === 'keyword') && this.peek().line === t.line) {
        prog.name = this.next().raw;
      } else {
        this.report({
          code: 'mot-cle-manquant',
          line: t.line,
          message: 'Donne un nom à ton algorithme juste après le mot Algorithme, par exemple : Algorithme CalculSomme',
          suggestion: 'Algorithme MonProgramme',
        });
        while (!this.atEnd() && this.peek().line === t.line) this.next();
      }
      this.skipOptionalSemicolon();
    } else {
      const t = this.peek();
      this.report({
        code: 'mot-cle-manquant',
        line: t.line,
        message: 'Un algorithme commence toujours par le mot-clé Algorithme suivi de son nom.',
        suggestion: 'Algorithme MonProgramme',
      });
      // on essaie de continuer si l'élève a quand même écrit Variables ou Début
      while (!this.atEnd() && !this.isKw('variables') && !this.isKw('variable') && !this.isKw('debut') && !this.isKw('constantes') && !this.isKw('constante')) {
        if (this.peek().line > t.line) break;
        this.next();
      }
    }

    // Sections de déclarations
    let sawSection = true;
    while (sawSection) {
      sawSection = false;
      if (this.isKw('variables') || this.isKw('variable')) {
        this.next();
        this.skipOptionalSemicolon();
        this.parseVarDecls(prog.vars);
        sawSection = true;
      } else if (this.isKw('constantes') || this.isKw('constante')) {
        this.next();
        this.skipOptionalSemicolon();
        this.parseConstDecls(prog.consts);
        sawSection = true;
      }
    }

    if (this.isKw('debut')) {
      prog.beginLine = this.next().line;
      this.skipOptionalSemicolon();
    } else {
      const t = this.peek();
      this.report({
        code: 'mot-cle-manquant',
        line: t.line,
        message: 'Il manque le mot-clé Début avant les instructions du programme.',
        suggestion: 'Début',
      });
      prog.beginLine = t.line;
    }

    prog.body = this.parseBlock(new Set(['fin']), 'top');

    if (this.isKw('fin')) {
      prog.endLine = this.next().line;
      this.skipOptionalSemicolon();
      if (!this.atEnd()) {
        const t = this.peek();
        this.report({
          code: 'syntaxe',
          line: t.line,
          message: 'Il y a encore du code après le mot Fin. Toutes les instructions doivent être placées entre Début et Fin.',
        });
      }
    } else {
      const last = this.prev();
      this.report({
        code: 'mot-cle-manquant',
        line: Math.max(1, last.line),
        message: 'Il manque le mot-clé Fin à la fin de ton algorithme.',
        suggestion: 'Fin',
      });
      prog.endLine = last.line;
    }
    return prog;
  }

  parseType(): TypeSpec {
    const t = this.peek();
    if (t.type === 'keyword') {
      const map: Record<string, BaseType> = { entier: 'entier', reel: 'reel', chaine: 'chaine', caractere: 'caractere', booleen: 'booleen' };
      if (map[t.value]) {
        this.next();
        return map[t.value];
      }
      if (t.value === 'tableau') {
        this.next();
        if (!this.isPunct('[')) this.fail('syntaxe', t.line, 'Un tableau se déclare ainsi : notes : tableau[1..5] de réel;', 'notes : tableau[1..5] de réel;');
        this.next();
        let lo = 1;
        let hi: number;
        const a = this.next();
        if (a.type !== 'int') this.fail('syntaxe', t.line, 'La taille d’un tableau doit être un nombre entier, par exemple tableau[1..10].');
        if (this.isPunct('..')) {
          this.next();
          const b = this.next();
          if (b.type !== 'int') this.fail('syntaxe', t.line, 'La borne supérieure du tableau doit être un nombre entier.');
          lo = parseInt(a.value, 10);
          hi = parseInt(b.value, 10);
        } else {
          hi = parseInt(a.value, 10);
        }
        if (hi < lo) this.fail('syntaxe', t.line, 'La borne supérieure du tableau doit être plus grande que la borne inférieure.');
        if (hi - lo > 10000) this.fail('syntaxe', t.line, 'Ce tableau est trop grand (10 000 cases au maximum).');
        if (!this.isPunct(']')) this.fail('parenthese', t.line, 'Il manque le crochet fermant ] dans la déclaration du tableau.');
        this.next();
        if (!this.isKw('de')) this.fail('mot-cle-manquant', t.line, 'Il manque le mot « de » : tableau[1..5] de entier;');
        this.next();
        const of = this.parseType();
        if (typeof of !== 'string') this.fail('syntaxe', t.line, 'Les tableaux de tableaux ne sont pas pris en charge.');
        return { kind: 'tableau', lo, hi, of };
      }
    }
    const word = t.raw || 'rien';
    const w = normalizeWord(word);
    let hint = 'Utilise entier ou réel.';
    if (w.startsWith('ent') || w === 'int' || w === 'integer') hint = 'Voulais-tu écrire entier ?';
    else if (w.startsWith('re') || w === 'float' || w === 'double' || w === 'decimal') hint = 'Voulais-tu écrire réel ?';
    else if (w.startsWith('chai') || w === 'string' || w === 'texte') hint = 'Voulais-tu écrire chaîne ?';
    this.fail('syntaxe', t.line, `Le type « ${word} » n’existe pas. ${hint}`);
  }

  parseVarDecls(out: VarDecl[]) {
    while (this.peek().type === 'ident') {
      // une instruction (a ← 1;) à la place d'une déclaration : il manque sans doute Début
      if (this.isOp('←', this.peek(1)) || this.isPunct('(', this.peek(1))) return;
      const startLine = this.peek().line;
      try {
        const names: { name: string; line: number }[] = [];
        names.push({ name: this.next().raw, line: startLine });
        while (this.isPunct(',')) {
          this.next();
          const t = this.peek();
          if (t.type !== 'ident') this.fail('syntaxe', t.line, 'Après une virgule, il faut écrire le nom d’une autre variable.');
          names.push({ name: this.next().raw, line: t.line });
        }
        if (!this.isPunct(':')) {
          const t = this.peek();
          if (t.type === 'keyword' && ['entier', 'reel', 'chaine', 'caractere', 'booleen'].includes(t.value)) {
            this.fail('syntaxe', startLine, 'Il manque les deux-points « : » entre le nom de la variable et son type.', `${names.map((n) => n.name).join(', ')} : ${t.raw};`);
          }
          if (this.isOp('←') || this.isOp('=')) {
            this.fail('syntaxe', startLine, 'Dans la section Variables, on déclare seulement le nom et le type. Les valeurs se donnent après Début avec ←.', `${names[0].name} : entier;`);
          }
          this.fail('syntaxe', startLine, 'Une déclaration s’écrit : nom : type;  par exemple  a : entier;', `${names[0].name} : entier;`);
        }
        this.next();
        const type = this.parseType();
        this.expectSemicolon();
        for (const n of names) out.push({ name: n.name, type, line: n.line });
      } catch (e) {
        if (!(e instanceof AlgoError)) throw e;
        this.report(e.toInfo());
        this.synchronize(e.line);
      }
    }
    // mot inattendu dans la section Variables
    const t = this.peek();
    if (t.type !== 'eof' && !this.isKw('debut') && !this.isKw('constantes') && !this.isKw('constante') && !this.isKw('variables')) {
      if (t.type === 'keyword' && ['entier', 'reel'].includes(t.value)) {
        this.report({ code: 'syntaxe', line: t.line, message: 'Le nom de la variable doit venir avant son type : a : entier;', suggestion: 'a : entier;' });
        this.synchronize(t.line);
        this.parseVarDecls(out);
      }
    }
  }

  parseConstDecls(out: ConstDecl[]) {
    while (this.peek().type === 'ident') {
      const t = this.next();
      try {
        if (!this.isOp('=') && !this.isOp('←')) this.fail('syntaxe', t.line, 'Une constante se déclare ainsi : PI = 3.14;', 'PI = 3.14;');
        this.next();
        const value = this.parseExpr();
        this.expectSemicolon();
        out.push({ name: t.raw, value, line: t.line });
      } catch (e) {
        if (!(e instanceof AlgoError)) throw e;
        this.report(e.toInfo());
        this.synchronize(e.line);
      }
    }
  }

  // ---------- instructions ----------
  parseBlock(terms: Set<string>, ctx: 'top' | 'inner'): Stmt[] {
    const body: Stmt[] = [];
    while (!this.atEnd()) {
      const t = this.peek();
      if (t.type === 'keyword' && terms.has(t.value)) break;
      if (t.type === 'keyword' && CLOSERS.has(t.value)) {
        if (ctx === 'inner') break; // le parent gère la fermeture incorrecte
        this.report({
          code: 'structure-incomplete',
          line: t.line,
          message: `${CLOSER_LABEL[t.value]} apparaît ici sans structure ouverte correspondante.`,
        });
        this.next();
        this.skipOptionalSemicolon();
        continue;
      }
      if (this.isPunct(';')) {
        this.next();
        continue;
      }
      try {
        const s = this.parseStatement();
        if (s) body.push(s);
      } catch (e) {
        if (!(e instanceof AlgoError)) throw e;
        this.report(e.toInfo());
        this.synchronize(e.line);
      }
      if (this.errors.length >= MAX_ERRORS) {
        while (!this.atEnd()) this.next();
      }
    }
    return body;
  }

  parseStatement(): Stmt | null {
    const t = this.peek();
    if (t.type === 'keyword') {
      switch (t.value) {
        case 'si':
          return this.parseIf();
        case 'pour':
          return this.parseFor();
        case 'tantque':
          return this.parseWhile();
        case 'repeter':
          return this.parseRepeat();
        case 'lire': {
          const s = this.parseRead();
          this.expectSemicolon();
          return s;
        }
        case 'afficher':
        case 'ecrire': {
          const s = this.parseWrite();
          this.expectSemicolon();
          return s;
        }
        case 'variables':
        case 'variable':
          this.fail('syntaxe', t.line, 'Les variables se déclarent avant Début, dans la section Variables.');
        // falls through
        case 'entier':
        case 'reel':
        case 'chaine':
        case 'booleen':
        case 'caractere':
          this.fail('syntaxe', t.line, 'Les déclarations de variables se font dans la section Variables, avant Début.');
        // falls through
        case 'debut':
          this.fail('syntaxe', t.line, 'Le mot Début ne doit apparaître qu’une seule fois.');
        // falls through
        case 'alors':
          this.fail('structure-incomplete', t.line, 'Le mot Alors doit suivre la condition d’un Si : Si condition Alors');
        // falls through
        case 'faire':
          this.fail('structure-incomplete', t.line, 'Le mot Faire doit suivre l’en-tête d’une boucle Pour ou TantQue.');
        // falls through
        default:
          this.fail('instruction-inconnue', t.line, `Le mot « ${t.raw} » ne peut pas commencer une instruction.`);
      }
    }
    if (t.type === 'ident') {
      // Instruction inconnue du type  Afficherr("x");
      if (this.isPunct('(', this.peek(1))) {
        const guess = closestKeyword(t.raw);
        this.fail(
          'instruction-inconnue',
          t.line,
          `Je ne connais pas l’instruction « ${t.raw} ».${guess ? ` Voulais-tu écrire ${guess} ?` : ' Les instructions disponibles sont Lire, Afficher et Écrire.'}`,
          guess ? this.lineText(t.line).trim().replace(t.raw, guess) : undefined,
        );
      }
      return this.parseAssign();
    }
    if (t.type === 'string') {
      this.fail('instruction-inconnue', t.line, 'Un texte seul n’est pas une instruction. Pour l’afficher, écris Afficher("ton texte");', `Afficher(${t.raw});`);
    }
    this.fail('instruction-inconnue', t.line, `Je ne comprends pas cette instruction qui commence par « ${t.raw} ».`);
  }

  parseLValue(): LValue {
    const t = this.next();
    if (this.isPunct('[')) {
      this.next();
      const index = this.parseExpr();
      if (!this.isPunct(']')) this.fail('parenthese', t.line, 'Il manque le crochet fermant ] après l’indice du tableau.');
      this.next();
      return { kind: 'index', name: t.raw, index, line: t.line };
    }
    return { kind: 'var', name: t.raw, line: t.line };
  }

  parseAssign(): Stmt {
    const first = this.peek();
    const target = this.parseLValue();
    const op = this.peek();
    if (this.isOp('←')) {
      this.next();
      if (this.isPunct(';') || this.atEnd() || this.peek().line > op.line) {
        this.fail('syntaxe', op.line, `Après la flèche ←, il faut écrire la valeur à ranger dans ${target.name}.`, `${target.name} ← 0;`);
      }
      const value = this.parseExpr();
      this.expectSemicolon();
      return { kind: 'assign', target, value, line: first.line };
    }
    if (this.isOp('=') || this.isOp(':=') || this.isOp('==')) {
      const text = this.lineText(op.line).trim();
      const fixed = text.replace(/\s*(:=|==|=)\s*/, ' ← ');
      this.fail(
        'affectation-egal',
        op.line,
        'Tu as utilisé le symbole = pour affecter une valeur. En algorithmique, utilise la flèche ←.',
        fixed.endsWith(';') ? fixed : `${fixed};`,
      );
    }
    if (this.isOp('<') && this.isOp('-', this.peek(1)) && this.peek(1).col === op.col + 1 && this.peek(1).line === op.line) {
      const text = this.lineText(op.line).trim();
      this.fail(
        'affectation-ascii',
        op.line,
        'La flèche d’affectation s’écrit avec le symbole ← (bouton ← ou Alt + A), pas avec <-.',
        text.replace('<-', '←'),
      );
    }
    if (this.isPunct(':')) {
      this.fail('syntaxe', op.line, 'Les déclarations de variables se font dans la section Variables, avant Début.');
    }
    if (this.isPunct(';') || op.line > first.line || op.type === 'eof') {
      this.fail(
        'instruction-inconnue',
        first.line,
        `« ${first.raw} » seul n’est pas une instruction. Pour donner une valeur à ${first.raw}, écris ${first.raw} ← valeur;  Pour l’afficher, écris Afficher(${first.raw});`,
      );
    }
    this.fail('instruction-inconnue', first.line, `Je ne comprends pas cette instruction. Pour donner une valeur à ${first.raw}, écris : ${first.raw} ← valeur;`);
  }

  parseRead(): Stmt {
    const kw = this.next();
    if (!this.isPunct('(')) {
      this.fail('parenthese', kw.line, 'Les parenthèses sont obligatoires avec Lire : Lire(a);', `Lire(${this.peek().type === 'ident' ? this.peek().raw : 'a'});`);
    }
    this.next();
    const targets: LValue[] = [];
    if (this.isPunct(')')) this.fail('syntaxe', kw.line, 'Indique entre les parenthèses la variable qui va recevoir la valeur : Lire(a);', 'Lire(a);');
    do {
      if (targets.length) this.next(); // virgule
      const t = this.peek();
      if (t.type !== 'ident') {
        if (t.type === 'string') this.fail('syntaxe', kw.line, 'Lire() reçoit une variable, pas un message. Pour afficher une question, utilise d’abord Écrire("...");');
        this.fail('syntaxe', kw.line, 'Lire() doit contenir le nom d’une variable.');
      }
      targets.push(this.parseLValue());
    } while (this.isPunct(','));
    if (!this.isPunct(')')) this.fail('parenthese', kw.line, 'Il manque la parenthèse fermante ) à la fin de Lire(...).', `${this.lineText(kw.line).trim().replace(/;?$/, '')});`);
    this.next();
    return { kind: 'read', targets, line: kw.line };
  }

  parseWrite(): Stmt {
    const kw = this.next();
    if (!this.isPunct('(')) {
      this.fail('parenthese', kw.line, `Les parenthèses sont obligatoires : ${kw.raw}("Bonjour");`, `${kw.raw}("Bonjour");`);
    }
    this.next();
    const args: Expr[] = [];
    if (!this.isPunct(')')) {
      args.push(this.parseExpr());
      while (this.isPunct(',')) {
        this.next();
        args.push(this.parseExpr());
      }
    }
    if (!this.isPunct(')')) {
      const t = this.peek();
      if (t.type === 'string' || t.type === 'ident' || t.type === 'int' || t.type === 'real') {
        this.fail('syntaxe', kw.line, `Pour afficher plusieurs éléments, sépare-les par des virgules : ${kw.raw}("Résultat : ", x);`);
      }
      this.fail('parenthese', kw.line, `Il manque la parenthèse fermante ) à la fin de ${kw.raw}(...).`, `${this.lineText(kw.line).trim().replace(/;?$/, '')});`);
    }
    this.next();
    return { kind: 'write', args, line: kw.line, keyword: kw.raw };
  }

  /** Lit une condition puis le mot-clé attendu (Alors / Faire) en récupérant proprement les erreurs. */
  parseHeaderCond(kwLine: number, expected: 'alors' | 'faire', structure: string): Expr {
    let cond: Expr = { kind: 'bool', value: false, line: kwLine };
    try {
      if ((this.isKw(expected) || this.peek().line > kwLine) && !this.atEnd()) {
        this.fail('syntaxe', kwLine, `Il manque la condition après ${structure}.`);
      }
      cond = this.parseExpr();
    } catch (e) {
      if (!(e instanceof AlgoError)) throw e;
      this.report(e.toInfo());
      while (!this.atEnd() && this.peek().line === kwLine && !this.isKw(expected)) this.next();
    }
    if (this.isKw(expected)) {
      this.next();
    } else {
      const label = expected === 'alors' ? 'Alors' : 'Faire';
      this.report({
        code: 'mot-cle-manquant',
        line: kwLine,
        message: `Il manque le mot-clé ${label} à la fin de la ligne ${structure}.`,
        suggestion: `${this.lineText(kwLine).trim()} ${label}`,
      });
      while (!this.atEnd() && this.peek().line === kwLine) this.next();
    }
    return cond;
  }

  parseIf(): Stmt {
    const kw = this.next();
    const branches: { cond: Expr; body: Stmt[]; line: number }[] = [];
    const cond = this.parseHeaderCond(kw.line, 'alors', 'Si');
    const terms = new Set(['sinon', 'sinonsi', 'finsi']);
    branches.push({ cond, body: this.parseBlock(terms, 'inner'), line: kw.line });
    let elseBody: Stmt[] | null = null;
    let elseLine: number | null = null;
    while (this.isKw('sinonsi')) {
      const s = this.next();
      const c = this.parseHeaderCond(s.line, 'alors', 'SinonSi');
      branches.push({ cond: c, body: this.parseBlock(terms, 'inner'), line: s.line });
    }
    if (this.isKw('sinon')) {
      const s = this.next();
      elseLine = s.line;
      if (this.isKw('alors')) this.next(); // « Sinon Alors » toléré
      elseBody = this.parseBlock(new Set(['finsi']), 'inner');
      if (this.isKw('sinon') || this.isKw('sinonsi')) {
        this.report({ code: 'structure-incomplete', line: this.peek().line, message: 'Un Si ne peut avoir qu’un seul Sinon. Ferme le premier Si avec FinSi.' });
      }
    }
    let endLine = this.peek().line;
    if (this.isKw('finsi')) {
      endLine = this.next().line;
      this.skipOptionalSemicolon();
    } else {
      this.report({
        code: 'structure-incomplete',
        line: kw.line,
        message: `Le Si de la ligne ${kw.line} n’est pas fermé. Ajoute FinSi à la fin du bloc.`,
        suggestion: 'FinSi',
      });
    }
    return { kind: 'if', branches, elseBody, elseLine, line: kw.line, endLine };
  }

  parseFor(): Stmt {
    const kw = this.next();
    let varName = '?';
    let from: Expr = { kind: 'num', value: 0, isReal: false, line: kw.line, raw: '0' };
    let to: Expr = from;
    let step: Expr | null = null;
    try {
      const v = this.peek();
      if (v.type !== 'ident') this.fail('syntaxe', kw.line, 'Après Pour, écris le nom du compteur : Pour i ← 1 À 10 Faire');
      varName = this.next().raw;
      if (this.isOp('←') || this.isKw('de')) this.next();
      else if (this.isOp('=')) this.fail('affectation-egal', kw.line, 'Dans une boucle Pour, le compteur reçoit sa valeur de départ avec ← : Pour i ← 1 À 10 Faire');
      else this.fail('syntaxe', kw.line, 'La boucle Pour s’écrit : Pour i ← 1 À 10 Faire');
      from = this.parseExpr();
      const a = this.peek();
      if ((a.type === 'ident' && normalizeWord(a.raw) === 'a') || (a.type === 'keyword' && a.value === 'jusqua')) this.next();
      else this.fail('mot-cle-manquant', kw.line, 'Il manque le mot À entre la valeur de départ et la valeur d’arrivée : Pour i ← 1 À 10 Faire');
      to = this.parseExpr();
      if (this.isKw('pas')) {
        this.next();
        step = this.parseExpr();
      }
    } catch (e) {
      if (!(e instanceof AlgoError)) throw e;
      this.report(e.toInfo());
      while (!this.atEnd() && this.peek().line === kw.line && !this.isKw('faire')) this.next();
    }
    if (this.isKw('faire')) this.next();
    else {
      this.report({ code: 'mot-cle-manquant', line: kw.line, message: 'Il manque le mot-clé Faire à la fin de la ligne Pour.', suggestion: `${this.lineText(kw.line).trim()} Faire` });
      while (!this.atEnd() && this.peek().line === kw.line) this.next();
    }
    const body = this.parseBlock(new Set(['finpour']), 'inner');
    let endLine = this.peek().line;
    if (this.isKw('finpour')) {
      endLine = this.next().line;
      this.skipOptionalSemicolon();
    } else {
      this.report({ code: 'structure-incomplete', line: kw.line, message: `La boucle Pour de la ligne ${kw.line} n’est pas fermée. Ajoute FinPour à la fin de la boucle.`, suggestion: 'FinPour' });
    }
    return { kind: 'for', varName, from, to, step, body, line: kw.line, endLine };
  }

  parseWhile(): Stmt {
    const kw = this.next();
    const cond = this.parseHeaderCond(kw.line, 'faire', 'TantQue');
    const body = this.parseBlock(new Set(['fintantque']), 'inner');
    let endLine = this.peek().line;
    if (this.isKw('fintantque')) {
      endLine = this.next().line;
      this.skipOptionalSemicolon();
    } else {
      this.report({ code: 'structure-incomplete', line: kw.line, message: `La boucle TantQue de la ligne ${kw.line} n’est pas fermée. Ajoute FinTantQue à la fin de la boucle.`, suggestion: 'FinTantQue' });
    }
    return { kind: 'while', cond, body, line: kw.line, endLine };
  }

  parseRepeat(): Stmt {
    const kw = this.next();
    this.skipOptionalSemicolon();
    const body = this.parseBlock(new Set(['jusqua']), 'inner');
    if (!this.isKw('jusqua')) {
      this.report({ code: 'structure-incomplete', line: kw.line, message: `La boucle Répéter de la ligne ${kw.line} doit se terminer par JusquÀ condition;`, suggestion: 'JusquÀ condition;' });
      return { kind: 'repeat', body, cond: { kind: 'bool', value: true, line: kw.line }, line: kw.line, untilLine: kw.line };
    }
    const u = this.next();
    let cond: Expr = { kind: 'bool', value: true, line: u.line };
    try {
      cond = this.parseExpr();
      this.expectSemicolon();
    } catch (e) {
      if (!(e instanceof AlgoError)) throw e;
      this.report(e.toInfo());
      this.synchronize(e.line);
    }
    return { kind: 'repeat', body, cond, line: kw.line, untilLine: u.line };
  }

  // ---------- expressions ----------
  parseExpr(): Expr {
    return this.parseOr();
  }

  parseOr(): Expr {
    let left = this.parseAnd();
    while (this.isKw('ou')) {
      const t = this.next();
      const right = this.parseAnd();
      left = { kind: 'binary', op: 'ou', left, right, line: t.line };
    }
    return left;
  }

  parseAnd(): Expr {
    let left = this.parseNot();
    while (this.isKw('et')) {
      const t = this.next();
      const right = this.parseNot();
      left = { kind: 'binary', op: 'et', left, right, line: t.line };
    }
    return left;
  }

  parseNot(): Expr {
    if (this.isKw('non')) {
      const t = this.next();
      return { kind: 'unary', op: 'non', operand: this.parseNot(), line: t.line };
    }
    return this.parseComparison();
  }

  parseComparison(): Expr {
    const left = this.parseAdditive();
    const t = this.peek();
    if (t.type === 'op' && ['=', '≠', '<', '>', '≤', '≥', '=='].includes(t.value)) {
      if (t.value === '==') this.fail('syntaxe', t.line, 'En algorithmique, la comparaison s’écrit avec un seul signe = .');
      if (t.value === '<' && this.isOp('-', this.peek(1)) && this.peek(1).col === t.col + 1) {
        this.fail('affectation-ascii', t.line, 'La flèche d’affectation s’écrit avec le symbole ← (bouton ← ou Alt + A), pas avec <-.');
      }
      this.next();
      const right = this.parseAdditive();
      const n = this.peek();
      if (n.type === 'op' && ['=', '≠', '<', '>', '≤', '≥'].includes(n.value)) {
        this.fail('syntaxe', n.line, 'On ne peut pas enchaîner deux comparaisons comme 1 < x < 10. Écris plutôt : x > 1 ET x < 10');
      }
      return { kind: 'binary', op: t.value, left, right, line: t.line };
    }
    return left;
  }

  parseAdditive(): Expr {
    let left = this.parseMultiplicative();
    while (this.isOp('+') || this.isOp('-')) {
      const t = this.next();
      const right = this.parseMultiplicative();
      left = { kind: 'binary', op: t.value, left, right, line: t.line };
    }
    return left;
  }

  parseMultiplicative(): Expr {
    let left = this.parseUnary();
    while (this.isOp('*') || this.isOp('/') || this.isKw('div') || this.isKw('mod')) {
      const t = this.next();
      const right = this.parseUnary();
      left = { kind: 'binary', op: t.value, left, right, line: t.line };
    }
    return left;
  }

  parseUnary(): Expr {
    if (this.isOp('-') || this.isOp('+')) {
      const t = this.next();
      return { kind: 'unary', op: t.value as '-' | '+', operand: this.parseUnary(), line: t.line };
    }
    return this.parsePrimary();
  }

  parsePrimary(): Expr {
    const t = this.peek();
    switch (t.type) {
      case 'int':
        this.next();
        return { kind: 'num', value: parseInt(t.value, 10), isReal: false, line: t.line, raw: t.raw };
      case 'real':
        this.next();
        return { kind: 'num', value: parseFloat(t.value), isReal: true, line: t.line, raw: t.raw };
      case 'string':
        this.next();
        return { kind: 'str', value: t.value, line: t.line };
      case 'keyword':
        if (t.value === 'vrai' || t.value === 'faux') {
          this.next();
          return { kind: 'bool', value: t.value === 'vrai', line: t.line };
        }
        break;
      case 'ident': {
        this.next();
        if (this.isPunct('(')) {
          this.fail('instruction-inconnue', t.line, `« ${t.raw}(...) » n’existe pas en pseudo-code. Les fonctions ne sont pas disponibles ici.`);
        }
        if (this.isPunct('[')) {
          this.next();
          const index = this.parseExpr();
          if (!this.isPunct(']')) this.fail('parenthese', t.line, 'Il manque le crochet fermant ] après l’indice du tableau.');
          this.next();
          return { kind: 'index', name: t.raw, index, line: t.line };
        }
        return { kind: 'var', name: t.raw, line: t.line };
      }
      case 'punct':
        if (t.value === '(') {
          this.next();
          const inner = this.parseExpr();
          if (!this.isPunct(')')) {
            this.fail('parenthese', t.line, 'Il manque une parenthèse fermante « ) ». Chaque parenthèse ouverte doit être fermée.');
          }
          this.next();
          return { kind: 'paren', inner, line: t.line };
        }
        break;
    }
    const prev = this.prev();
    if (t.type === 'punct' && t.value === ')') {
      this.fail('parenthese', t.line, 'Il y a une parenthèse fermante « ) » en trop, ou il manque une valeur avant elle.');
    }
    if (prev.type === 'op' || (prev.type === 'keyword' && ['div', 'mod', 'et', 'ou', 'non'].includes(prev.value))) {
      this.fail('syntaxe', prev.line, `Il manque une valeur ou une variable après « ${prev.raw} ».`);
    }
    if (t.type === 'eof') this.fail('syntaxe', prev.line, 'Le programme s’arrête au milieu d’une instruction.');
    if (t.type === 'op' && t.value === '←') this.fail('syntaxe', t.line, 'La flèche ← ne peut pas être utilisée ici. Elle sert seulement à affecter une valeur : a ← 5;');
    this.fail('syntaxe', t.line, `« ${t.raw} » n’est pas attendu ici. Il manque peut-être une valeur ou une variable.`);
  }
}
