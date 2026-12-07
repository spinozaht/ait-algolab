/**
 * Correction automatique : le programme de l'élève est réellement exécuté avec plusieurs
 * jeux de données, puis l'affichage est analysé. Plusieurs solutions différentes sont donc acceptées.
 * Pour les exercices de syntaxe, on vérifie aussi la présence des notions demandées.
 */
import { compile, runHeadless, formatError, type AlgoErrorInfo, type Expr, type Program, type Stmt } from '@/engine';
import type { CodeCheck, Exercise, OutputMatcher, TestCase } from '@/data/types';

export interface GradeItem {
  label: string;
  passed: boolean;
  message?: string;
}

export interface GradeResult {
  passed: boolean;
  compileErrors: AlgoErrorInfo[];
  items: GradeItem[];
  /** codes d'erreurs rencontrées (statistiques) */
  errorCodes: string[];
}

export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractNumbers(s: string): number[] {
  return (s.match(/-?\d+(?:[.,]\d+)?/g) ?? []).map((x) => parseFloat(x.replace(',', '.')));
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));

function fmt(n: number) {
  return String(n);
}

function checkMatcher(m: OutputMatcher, outputs: string[]): string | null {
  const all = outputs.join('\n');
  const norm = normalizeText(all);
  switch (m.type) {
    case 'contains':
      return norm.includes(normalizeText(m.text)) ? null : `l’affichage devrait contenir « ${m.text} ».`;
    case 'notContains':
      return norm.includes(normalizeText(m.text)) ? `l’affichage ne devrait pas contenir « ${m.text} ».` : null;
    case 'lines': {
      const got = outputs.map(normalizeText).filter((l) => l !== '');
      const exp = m.lines.map(normalizeText);
      const ok = got.length === exp.length && got.every((l, i) => l === exp[i]);
      return ok ? null : `on attendait exactement ${exp.length} ligne${exp.length > 1 ? 's' : ''} : ${m.lines.map((l) => `« ${l} »`).join(', ')}.`;
    }
    case 'numbers': {
      const nums = extractNumbers(all);
      let k = 0;
      for (const x of nums) if (k < m.values.length && near(x, m.values[k])) k++;
      if (k === m.values.length) return null;
      return m.values.length === 1
        ? `le résultat ${fmt(m.values[0])} n’apparaît pas dans l’affichage.`
        : `l’affichage devrait contenir, dans l’ordre, les nombres ${m.values.map(fmt).join(', ')}.`;
    }
    case 'lastNumber': {
      const nums = extractNumbers(all);
      const last = nums[nums.length - 1];
      return last !== undefined && near(last, m.value) ? null : `le résultat affiché devrait être ${fmt(m.value)}${last !== undefined ? ` (ton programme a affiché ${fmt(last)})` : ''}.`;
    }
    case 'minLines': {
      const n = outputs.filter((l) => l.trim() !== '').length;
      return n >= m.count ? null : `ton programme devrait afficher au moins ${m.count} ligne${m.count > 1 ? 's' : ''} (il en affiche ${n}).`;
    }
    case 'distinctLines': {
      const n = new Set(outputs.map(normalizeText).filter((l) => l !== '')).size;
      return n >= m.count ? null : `ton programme devrait afficher ${m.count} messages différents (il en affiche ${n}).`;
    }
  }
}

// ---------- parcours de l'AST ----------
export function allStatements(body: Stmt[]): Stmt[] {
  const out: Stmt[] = [];
  const walk = (list: Stmt[]) => {
    for (const s of list) {
      out.push(s);
      if (s.kind === 'if') {
        s.branches.forEach((b) => walk(b.body));
        if (s.elseBody) walk(s.elseBody);
      } else if (s.kind === 'for' || s.kind === 'while' || s.kind === 'repeat') walk(s.body);
    }
  };
  walk(body);
  return out;
}

function exprs(s: Stmt): Expr[] {
  switch (s.kind) {
    case 'assign':
      return [s.value, ...(s.target.kind === 'index' ? [s.target.index] : [])];
    case 'write':
      return s.args;
    case 'read':
      return [];
    case 'if':
      return s.branches.map((b) => b.cond);
    case 'for':
      return [s.from, s.to, ...(s.step ? [s.step] : [])];
    case 'while':
    case 'repeat':
      return [s.cond];
  }
}

function walkExpr(e: Expr, f: (e: Expr) => void) {
  f(e);
  if (e.kind === 'binary') {
    walkExpr(e.left, f);
    walkExpr(e.right, f);
  } else if (e.kind === 'unary') walkExpr(e.operand, f);
  else if (e.kind === 'paren') walkExpr(e.inner, f);
  else if (e.kind === 'index') walkExpr(e.index, f);
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function exprUsesVar(e: Expr, name: string): boolean {
  let found = false;
  walkExpr(e, (x) => {
    if ((x.kind === 'var' || x.kind === 'index') && same(x.name, name)) found = true;
  });
  return found;
}

function stripStrings(code: string): string {
  return code.replace(/"[^"\n]*"|“[^”\n]*”/g, '""');
}

const TYPE_LABEL = { entier: 'entier', reel: 'réel', chaine: 'chaîne' } as const;

function runCheck(c: CodeCheck, program: Program, code: string, ex: Exercise): string | null {
  const stmts = allStatements(program.body);
  switch (c.type) {
    case 'declares': {
      const v = program.vars.find((x) => same(x.name, c.name));
      if (!v) return `déclare la variable ${c.name} dans la section Variables.`;
      if (c.varType && v.type !== c.varType) return `la variable ${c.name} doit être de type ${TYPE_LABEL[c.varType]}.`;
      return null;
    }
    case 'declaresCount': {
      const n = program.vars.filter((v) => !c.varType || v.type === c.varType).length;
      return n >= c.count ? null : `déclare au moins ${c.count} variable${c.count > 1 ? 's' : ''}${c.varType ? ` de type ${TYPE_LABEL[c.varType]}` : ''}.`;
    }
    case 'uses': {
      const has = (() => {
        switch (c.what) {
          case 'comment':
            return /\/\/|\/\*/.test(stripStrings(code));
          case 'lire':
            return stmts.some((s) => s.kind === 'read');
          case 'afficher':
            return stmts.some((s) => s.kind === 'write');
          case 'si':
            return stmts.some((s) => s.kind === 'if');
          case 'sinon':
            return stmts.some((s) => s.kind === 'if' && (s.elseBody !== null || s.branches.length > 1));
          case 'pour':
            return stmts.some((s) => s.kind === 'for');
          case 'tantque':
            return stmts.some((s) => s.kind === 'while');
          case 'repeter':
            return stmts.some((s) => s.kind === 'repeat');
          case 'tableau':
            return program.vars.some((v) => typeof v.type !== 'string');
          case 'div':
          case 'mod':
          case 'et-ou': {
            let f = false;
            stmts.forEach((s) =>
              exprs(s).forEach((e) =>
                walkExpr(e, (x) => {
                  if (x.kind === 'binary' && (c.what === 'et-ou' ? x.op === 'et' || x.op === 'ou' : x.op === c.what)) f = true;
                }),
              ),
            );
            return f;
          }
        }
      })();
      const names: Record<string, string> = {
        comment: 'un commentaire (// ou /* */)',
        lire: 'l’instruction Lire()',
        afficher: 'l’instruction Afficher() ou Écrire()',
        si: 'une structure Si … Alors … FinSi',
        sinon: 'un bloc Sinon',
        pour: 'une boucle Pour',
        tantque: 'une boucle TantQue',
        repeter: 'une boucle Répéter … JusquÀ',
        div: 'l’opérateur DIV',
        mod: 'l’opérateur MOD',
        tableau: 'un tableau',
        'et-ou': 'un opérateur logique ET ou OU',
      };
      return has ? null : `ton programme doit utiliser ${names[c.what]}.`;
    }
    case 'assigns': {
      const n = stmts.filter((s) => s.kind === 'assign' && same(s.target.name, c.name)).length;
      const need = c.times ?? 1;
      return n >= need ? null : need === 1 ? `utilise la flèche ← pour donner une valeur à ${c.name}.` : `donne au moins ${need} fois une valeur à ${c.name} avec ←.`;
    }
    case 'selfUpdate': {
      const ok = stmts.some((s) => s.kind === 'assign' && same(s.target.name, c.name) && exprUsesVar(s.value, c.name));
      return ok ? null : `utilise une affectation de la forme ${c.name} ← ${c.name} + … ; pour modifier ${c.name} à partir de sa propre valeur.`;
    }
    case 'copies': {
      const ok = stmts.some(
        (s) => s.kind === 'assign' && same(s.target.name, c.to) && (s.value.kind === 'var' || s.value.kind === 'paren') && exprUsesVar(s.value, c.from),
      );
      return ok ? null : `copie la valeur de ${c.from} dans ${c.to} avec l’instruction ${c.to} ← ${c.from};`;
    }
    case 'writesVar': {
      const ok = stmts.some((s) => s.kind === 'write' && s.args.some((a) => exprUsesVar(a, c.name)));
      return ok ? null : `affiche la variable ${c.name} elle-même (et non sa valeur écrite à la main) : Afficher(${c.name});`;
    }
    case 'writeCount': {
      const n = stmts.filter((s) => s.kind === 'write').length;
      return n >= c.count ? null : `utilise au moins ${c.count} instructions Afficher/Écrire.`;
    }
    case 'finalValue': {
      const r = runHeadless(code, ex.tests[0]?.inputs ?? []);
      const v = Object.entries(r.values).find(([k]) => same(k, c.name))?.[1];
      if (!v) return `à la fin du programme, ${c.name} devrait contenir ${c.value}.`;
      const ok = typeof c.value === 'number' ? typeof v.v === 'number' && near(v.v, c.value) : String(v.v) === c.value;
      return ok ? null : `à la fin du programme, ${c.name} devrait contenir ${c.value} (elle contient ${String(v.v)}).`;
    }
  }
}

function describeInputs(t: TestCase): string {
  if (!t.inputs.length) return '';
  return ` (valeur${t.inputs.length > 1 ? 's' : ''} saisie${t.inputs.length > 1 ? 's' : ''} : ${t.inputs.join(', ')})`;
}

export function gradeExercise(ex: Exercise, code: string): GradeResult {
  const res: GradeResult = { passed: false, compileErrors: [], items: [], errorCodes: [] };
  const c = compile(code);
  if (!c.program) {
    res.compileErrors = c.errors;
    res.errorCodes = c.errors.map((e) => e.code);
    res.items.push({ label: 'Syntaxe', passed: false, message: `ton programme contient une erreur. ${c.errors[0] ? formatError(c.errors[0]) : ''}` });
    return res;
  }
  res.items.push({ label: 'Syntaxe', passed: true });

  ex.tests.forEach((t, i) => {
    const label = t.label ?? `Test ${i + 1}${describeInputs(t)}`;
    const r = runHeadless(code, t.inputs, { maxSteps: 200_000 });
    if (!r.ok) {
      const e = r.errors[0];
      if (e) res.errorCodes.push(e.code);
      if (r.missingInput) {
        res.items.push({ label, passed: false, message: `ton programme demande plus de valeurs que prévu : ce test fournit ${t.inputs.length} valeur${t.inputs.length > 1 ? 's' : ''}.` });
      } else {
        res.items.push({ label, passed: false, message: `ton programme s’est arrêté avec une erreur. ${e ? formatError(e) : ''}` });
      }
      return;
    }
    if (r.inputsUsed < t.inputs.length) {
      res.items.push({ label, passed: false, message: `ton programme devrait lire ${t.inputs.length} valeur${t.inputs.length > 1 ? 's' : ''} avec Lire(), mais il n’en lit que ${r.inputsUsed}.` });
      return;
    }
    for (const m of t.expect) {
      const msg = checkMatcher(m, r.outputs);
      if (msg) {
        res.items.push({ label, passed: false, message: msg });
        return;
      }
    }
    res.items.push({ label, passed: true });
  });

  for (const chk of ex.checks ?? []) {
    const msg = runCheck(chk, c.program, code, ex);
    res.items.push({ label: 'Notion demandée', passed: msg === null, message: msg ?? undefined });
  }

  res.passed = res.items.every((i) => i.passed);
  return res;
}
