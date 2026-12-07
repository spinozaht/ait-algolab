/** Point d'entrée du moteur : compilation (analyse + vérification) et exécution sans interface. */
import { parse } from './parser';
import { checkProgram } from './checker';
import { AlgoError, type AlgoErrorInfo } from './errors';
import { Interpreter, DEFAULT_MAX_STEPS } from './interpreter';
import type { Program } from './ast';
import type { Value } from './values';

export * from './errors';
export * from './ast';
export * from './values';
export { Interpreter, DEFAULT_MAX_STEPS } from './interpreter';
export type { ExecEvent, MemoryEntry } from './interpreter';
export { tokenize, normalizeWord } from './lexer';
export { parse } from './parser';

export interface CompileResult {
  program: Program | null;
  errors: AlgoErrorInfo[];
}

/** Analyse lexicale + syntaxique + vérification des déclarations et des types. */
export function compile(source: string): CompileResult {
  const { program, errors } = parse(source);
  if (errors.length || !program) return { program: errors.length ? null : program, errors: sortErrors(errors) };
  const check = checkProgram(program);
  if (check.errors.length) return { program: null, errors: sortErrors(check.errors) };
  return { program, errors: [] };
}

function sortErrors(errors: AlgoErrorInfo[]): AlgoErrorInfo[] {
  return [...errors].sort((a, b) => a.line - b.line);
}

export interface HeadlessResult {
  ok: boolean;
  outputs: string[];
  /** Toutes les lignes de la console, y compris les messages de saisie invalide. */
  errors: AlgoErrorInfo[];
  values: Record<string, Value | undefined>;
  inputsUsed: number;
  steps: number;
  program: Program | null;
  /** vrai si le programme a demandé plus de valeurs que fournies */
  missingInput: boolean;
  invalidInputs: number;
}

/** Exécute un programme d'un seul coup avec des entrées prédéfinies (correction automatique, tests, jeux). */
export function runHeadless(source: string, inputs: (string | number)[] = [], opts: { maxSteps?: number } = {}): HeadlessResult {
  const res: HeadlessResult = {
    ok: false,
    outputs: [],
    errors: [],
    values: {},
    inputsUsed: 0,
    steps: 0,
    program: null,
    missingInput: false,
    invalidInputs: 0,
  };
  const c = compile(source);
  if (!c.program) {
    res.errors = c.errors;
    return res;
  }
  res.program = c.program;
  const interp = new Interpreter(c.program, { maxSteps: opts.maxSteps ?? DEFAULT_MAX_STEPS });
  const gen = interp.run();
  let send: string | undefined;
  try {
    for (;;) {
      const r = gen.next(send);
      send = undefined;
      if (r.done) break;
      const ev = r.value;
      if (ev.kind === 'output') res.outputs.push(ev.text);
      else if (ev.kind === 'input-error') {
        res.invalidInputs++;
        if (res.invalidInputs > 20) throw new AlgoError('saisie-invalide', 0, 'Trop de saisies invalides.');
      } else if (ev.kind === 'input') {
        if (res.inputsUsed >= inputs.length) {
          res.missingInput = true;
          throw new AlgoError('saisie-invalide', ev.line, 'Le programme demande plus de valeurs que prévu par le test.');
        }
        send = String(inputs[res.inputsUsed++]);
      }
    }
    res.ok = true;
  } catch (e) {
    if (e instanceof AlgoError) res.errors.push(e.toInfo());
    else throw e;
  }
  res.values = interp.values();
  res.steps = interp.steps;
  return res;
}
