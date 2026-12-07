/** Arbre syntaxique abstrait (AST) du pseudo-code. */

export type BaseType = 'entier' | 'reel' | 'chaine' | 'caractere' | 'booleen';

export interface ArrayType {
  kind: 'tableau';
  lo: number;
  hi: number;
  of: BaseType;
}

export type TypeSpec = BaseType | ArrayType;

export interface VarDecl {
  name: string;
  type: TypeSpec;
  line: number;
}

export interface ConstDecl {
  name: string;
  value: Expr;
  line: number;
}

export interface Program {
  name: string;
  line: number;
  vars: VarDecl[];
  consts: ConstDecl[];
  body: Stmt[];
  beginLine: number;
  endLine: number;
}

export type Expr =
  | { kind: 'num'; value: number; isReal: boolean; line: number; raw: string }
  | { kind: 'str'; value: string; line: number }
  | { kind: 'bool'; value: boolean; line: number }
  | { kind: 'var'; name: string; line: number }
  | { kind: 'index'; name: string; index: Expr; line: number }
  | { kind: 'unary'; op: '-' | '+' | 'non'; operand: Expr; line: number }
  | { kind: 'binary'; op: string; left: Expr; right: Expr; line: number }
  | { kind: 'paren'; inner: Expr; line: number };

export type LValue = { kind: 'var'; name: string; line: number } | { kind: 'index'; name: string; index: Expr; line: number };

export type Stmt =
  | { kind: 'assign'; target: LValue; value: Expr; line: number }
  | { kind: 'read'; targets: LValue[]; line: number }
  | { kind: 'write'; args: Expr[]; line: number; keyword: string }
  | {
      kind: 'if';
      branches: { cond: Expr; body: Stmt[]; line: number }[];
      elseBody: Stmt[] | null;
      elseLine: number | null;
      line: number;
      endLine: number;
    }
  | { kind: 'for'; varName: string; from: Expr; to: Expr; step: Expr | null; body: Stmt[]; line: number; endLine: number }
  | { kind: 'while'; cond: Expr; body: Stmt[]; line: number; endLine: number }
  | { kind: 'repeat'; body: Stmt[]; cond: Expr; line: number; untilLine: number };

export function typeName(t: TypeSpec): string {
  if (typeof t === 'string') return displayBaseType(t);
  return `tableau[${t.lo}..${t.hi}] de ${displayBaseType(t.of)}`;
}

export function displayBaseType(t: BaseType): string {
  switch (t) {
    case 'entier':
      return 'entier';
    case 'reel':
      return 'réel';
    case 'chaine':
      return 'chaîne';
    case 'caractere':
      return 'caractère';
    case 'booleen':
      return 'booléen';
  }
}
