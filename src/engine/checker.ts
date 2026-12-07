/**
 * Table des symboles et vérification statique (avant l'exécution) :
 * variables non déclarées, déjà déclarées, constantes modifiées, types évidents.
 */
import type { AlgoErrorInfo } from './errors';
import { displayBaseType, type BaseType, type Expr, type LValue, type Program, type Stmt, type TypeSpec } from './ast';

export interface SymbolInfo {
  name: string;
  type: TypeSpec;
  line: number;
  isConst: boolean;
}

export type SymbolTable = Map<string, SymbolInfo>;

export const key = (name: string) => name.toLowerCase();

export function buildSymbols(program: Program, errors: AlgoErrorInfo[]): SymbolTable {
  const table: SymbolTable = new Map();
  for (const c of program.consts) {
    if (table.has(key(c.name))) {
      errors.push({ code: 'deja-declaree', line: c.line, message: `La constante ${c.name} est déjà déclarée. Chaque nom ne peut être déclaré qu’une seule fois.` });
      continue;
    }
    const t = staticType(c.value, table) ?? 'reel';
    table.set(key(c.name), { name: c.name, type: t, line: c.line, isConst: true });
  }
  for (const v of program.vars) {
    const existing = table.get(key(v.name));
    if (existing) {
      errors.push({
        code: 'deja-declaree',
        line: v.line,
        message: `La variable ${v.name} est déjà déclarée (ligne ${existing.line}). Chaque variable ne doit être déclarée qu’une seule fois.`,
      });
      continue;
    }
    table.set(key(v.name), { name: v.name, type: v.type, line: v.line, isConst: false });
  }
  return table;
}

/** Type statique d'une expression quand il peut être déterminé simplement. */
export function staticType(e: Expr, table: SymbolTable): BaseType | null {
  switch (e.kind) {
    case 'num':
      return e.isReal ? 'reel' : 'entier';
    case 'str':
      return 'chaine';
    case 'bool':
      return 'booleen';
    case 'var': {
      const s = table.get(key(e.name));
      return s && typeof s.type === 'string' ? s.type : null;
    }
    case 'index': {
      const s = table.get(key(e.name));
      return s && typeof s.type !== 'string' ? s.type.of : null;
    }
    case 'paren':
      return staticType(e.inner, table);
    case 'unary':
      return e.op === 'non' ? 'booleen' : staticType(e.operand, table);
    case 'binary': {
      if (['=', '≠', '<', '>', '≤', '≥', 'et', 'ou'].includes(e.op)) return 'booleen';
      if (e.op === '/') return 'reel';
      const l = staticType(e.left, table);
      const r = staticType(e.right, table);
      if (l === null || r === null) return null;
      if ((l === 'chaine' || l === 'caractere') && (r === 'chaine' || r === 'caractere')) return 'chaine';
      if (l === 'reel' || r === 'reel') return 'reel';
      if (l === 'entier' && r === 'entier') return 'entier';
      return null;
    }
  }
}

export function containsDivision(e: Expr): boolean {
  switch (e.kind) {
    case 'binary':
      return e.op === '/' || containsDivision(e.left) || containsDivision(e.right);
    case 'paren':
      return containsDivision(e.inner);
    case 'unary':
      return containsDivision(e.operand);
    default:
      return false;
  }
}

/** Message pédagogique pour une affectation de type incorrect. */
export function assignTypeMessage(name: string, target: BaseType, value: BaseType, expr: Expr | null): string | null {
  if (target === value) return null;
  if (target === 'reel' && value === 'entier') return null;
  if (target === 'chaine' && value === 'caractere') return null;
  if (target === 'caractere' && value === 'chaine') return null; // vérifié à l'exécution (longueur 1)
  if (target === 'entier' && value === 'reel') {
    if (expr && containsDivision(expr) && !(expr.kind === 'num')) {
      return `La variable ${name} est de type entier, mais la division / donne toujours un résultat réel. Utilise DIV pour une division entière, ou déclare ${name} comme réel.`;
    }
    return `La variable ${name} est de type entier. Elle ne peut pas recevoir une valeur décimale. Utilise un nombre entier ou déclare ${name} comme réel.`;
  }
  if ((target === 'entier' || target === 'reel') && (value === 'chaine' || value === 'caractere')) {
    return `La variable ${name} est de type ${displayBaseType(target)}. Elle ne peut pas recevoir un texte. Enlève les guillemets si tu voulais écrire un nombre.`;
  }
  return `La variable ${name} est de type ${displayBaseType(target)}. Elle ne peut pas recevoir une valeur de type ${displayBaseType(value)}.`;
}

function undeclared(name: string, line: number): AlgoErrorInfo {
  return {
    code: 'non-declaree',
    line,
    message: `La variable ${name} n’a pas été déclarée. Déclare-la dans la section Variables avant de l’utiliser.`,
    suggestion: `${name} : entier;`,
  };
}

export function checkProgram(program: Program): { symbols: SymbolTable; errors: AlgoErrorInfo[] } {
  const errors: AlgoErrorInfo[] = [];
  const symbols = buildSymbols(program, errors);
  const seen = new Set<string>();
  const push = (e: AlgoErrorInfo) => {
    const k = `${e.line}:${e.code}:${e.message}`;
    if (seen.has(k)) return;
    seen.add(k);
    errors.push(e);
  };

  const checkExpr = (e: Expr) => {
    switch (e.kind) {
      case 'var': {
        const s = symbols.get(key(e.name));
        if (!s) push(undeclared(e.name, e.line));
        else if (typeof s.type !== 'string')
          push({ code: 'syntaxe', line: e.line, message: `${s.name} est un tableau. Indique la case voulue, par exemple ${s.name}[1].` });
        break;
      }
      case 'index': {
        const s = symbols.get(key(e.name));
        if (!s) push(undeclared(e.name, e.line));
        else if (typeof s.type === 'string') push({ code: 'syntaxe', line: e.line, message: `${s.name} n’est pas un tableau : on ne peut pas utiliser de crochets [ ].` });
        checkExpr(e.index);
        break;
      }
      case 'paren':
        checkExpr(e.inner);
        break;
      case 'unary':
        checkExpr(e.operand);
        break;
      case 'binary':
        checkExpr(e.left);
        checkExpr(e.right);
        break;
    }
  };

  const checkTarget = (tt: LValue, line: number): SymbolInfo | null => {
    const s = symbols.get(key(tt.name));
    if (!s) {
      push(undeclared(tt.name, line));
      return null;
    }
    if (s.isConst) {
      push({ code: 'constante', line, message: `${s.name} est une constante : sa valeur ne peut pas être modifiée.` });
      return null;
    }
    if (tt.kind === 'index') {
      if (typeof s.type === 'string') push({ code: 'syntaxe', line, message: `${s.name} n’est pas un tableau : on ne peut pas utiliser de crochets [ ].` });
      checkExpr(tt.index);
    } else if (typeof s.type !== 'string') {
      push({ code: 'syntaxe', line, message: `${s.name} est un tableau. Indique la case à modifier, par exemple ${s.name}[1] ← 0;` });
      return null;
    }
    return s;
  };

  const checkBlock = (body: Stmt[]) => body.forEach(checkStmt);

  const checkStmt = (s: Stmt) => {
    switch (s.kind) {
      case 'assign': {
        checkExpr(s.value);
        const sym = checkTarget(s.target, s.line);
        if (sym) {
          const targetType = typeof sym.type === 'string' ? sym.type : sym.type.of;
          const vt = staticType(s.value, symbols);
          if (vt) {
            const msg = assignTypeMessage(sym.name, targetType, vt, s.value);
            if (msg) push({ code: 'type-incompatible', line: s.line, message: msg });
          }
        }
        break;
      }
      case 'read':
        s.targets.forEach((t) => checkTarget(t, s.line));
        break;
      case 'write':
        s.args.forEach(checkExpr);
        break;
      case 'if':
        s.branches.forEach((b) => {
          checkExpr(b.cond);
          checkBlock(b.body);
        });
        if (s.elseBody) checkBlock(s.elseBody);
        break;
      case 'for': {
        const sym = symbols.get(key(s.varName));
        if (!sym) push(undeclared(s.varName, s.line));
        else if (sym.type !== 'entier')
          push({ code: 'type-incompatible', line: s.line, message: `Le compteur ${sym.name} d’une boucle Pour doit être déclaré de type entier.` });
        checkExpr(s.from);
        checkExpr(s.to);
        if (s.step) checkExpr(s.step);
        checkBlock(s.body);
        break;
      }
      case 'while':
        checkExpr(s.cond);
        checkBlock(s.body);
        break;
      case 'repeat':
        checkBlock(s.body);
        checkExpr(s.cond);
        break;
    }
  };

  program.consts.forEach((c) => checkExpr(c.value));
  checkBlock(program.body);
  return { symbols, errors };
}
