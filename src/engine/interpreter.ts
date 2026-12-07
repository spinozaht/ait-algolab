/**
 * Interpréteur du pseudo-code.
 * Il est écrit sous forme de générateur : chaque instruction produit des événements
 * (avant / après / affichage / demande de saisie). Cela permet :
 *  - l'exécution pas à pas (on avance d'un événement à la fois),
 *  - la suspension pendant Lire() (le générateur attend la valeur saisie),
 *  - l'arrêt des boucles infinies (limite d'instructions),
 * sans jamais utiliser eval().
 */
import { AlgoError } from './errors';
import { displayBaseType, typeName, type BaseType, type Expr, type LValue, type Program, type Stmt, type TypeSpec } from './ast';
import { assignTypeMessage, containsDivision, key } from './checker';
import { formatNumber, formatValue, inputHint, isNumeric, parseInput, showValue, type Value } from './values';

export const DEFAULT_MAX_STEPS = 100_000;

export interface Slot {
  name: string;
  type: TypeSpec;
  value?: Value;
  previous?: Value;
  items?: (Value | undefined)[];
  initialized: boolean;
  lastLine: number | null;
  isConst: boolean;
  version: number;
  declLine: number;
}

export type ExecEvent =
  | { kind: 'before'; line: number }
  | { kind: 'after'; line: number; explanation: string[] | null }
  | { kind: 'output'; text: string }
  | { kind: 'input'; line: number; varName: string; type: BaseType; hint: string }
  | { kind: 'input-error'; text: string };

export interface MemoryEntry {
  name: string;
  type: string;
  value: string;
  previous: string;
  initialized: boolean;
  lastLine: number | null;
  version: number;
  isConst: boolean;
  items?: { index: number; value: string }[];
}

type Trace = string[] | null;

const OP_LABEL: Record<string, string> = { div: 'DIV', mod: 'MOD', et: 'ET', ou: 'OU' };

export class Interpreter {
  memory = new Map<string, Slot>();
  steps = 0;
  /** Quand vrai, l'interpréteur construit des explications pédagogiques pour chaque instruction. */
  explain = false;
  maxSteps: number;

  constructor(
    private program: Program,
    opts: { maxSteps?: number; explain?: boolean } = {},
  ) {
    this.maxSteps = opts.maxSteps ?? DEFAULT_MAX_STEPS;
    this.explain = opts.explain ?? false;
    for (const v of program.vars) {
      const slot: Slot = { name: v.name, type: v.type, initialized: false, lastLine: null, isConst: false, version: 0, declLine: v.line };
      if (typeof v.type !== 'string') slot.items = new Array(v.type.hi - v.type.lo + 1).fill(undefined);
      this.memory.set(key(v.name), slot);
    }
  }

  // ---------- mémoire ----------
  snapshot(): MemoryEntry[] {
    return [...this.memory.values()].map((s) => {
      const isArray = typeof s.type !== 'string';
      const entry: MemoryEntry = {
        name: s.name,
        type: s.isConst ? `constante (${typeName(s.type)})` : typeName(s.type),
        value: isArray ? '' : s.value ? showValue(s.value) : '?',
        previous: s.previous ? showValue(s.previous) : '—',
        initialized: s.initialized,
        lastLine: s.lastLine,
        version: s.version,
        isConst: s.isConst,
      };
      if (isArray && typeof s.type !== 'string') {
        const lo = s.type.lo;
        entry.items = (s.items ?? []).map((v, i) => ({ index: lo + i, value: v ? showValue(v) : '?' }));
      }
      return entry;
    });
  }

  /** Valeurs finales (utilisé par la correction automatique et Variable Quest). */
  values(): Record<string, Value | undefined> {
    const out: Record<string, Value | undefined> = {};
    for (const s of this.memory.values()) out[s.name] = s.value;
    return out;
  }

  private slot(name: string, line: number): Slot {
    const s = this.memory.get(key(name));
    if (!s) throw new AlgoError('non-declaree', line, `La variable ${name} n’a pas été déclarée. Déclare-la dans la section Variables avant de l’utiliser.`, `${name} : entier;`);
    return s;
  }

  private tick(line: number) {
    this.steps++;
    if (this.steps > this.maxSteps) {
      throw new AlgoError(
        'limite-execution',
        line,
        `Le programme a exécuté plus de ${this.maxSteps.toLocaleString('fr-FR')} instructions et a été arrêté. Il y a probablement une boucle infinie : vérifie que la condition de ta boucle finit par devenir fausse (par exemple que le compteur augmente bien).`,
      );
    }
  }

  // ---------- évaluation des expressions ----------
  private read(e: Expr & { kind: 'var' | 'index' }, trace: Trace): Value {
    const s = this.slot(e.name, e.line);
    if (e.kind === 'index') {
      const { slotIndex, idx } = this.arrayIndex(s, e.index, e.line, trace);
      const v = s.items![slotIndex];
      if (!v)
        throw new AlgoError('non-initialisee', e.line, `La case ${s.name}[${idx}] n’a pas encore de valeur. Remplis-la avant de l’utiliser.`);
      trace?.push(`L’ordinateur récupère la valeur de ${s.name}[${idx}] : ${showValue(v)}.`);
      return v;
    }
    if (typeof s.type !== 'string') throw new AlgoError('syntaxe', e.line, `${s.name} est un tableau. Indique la case voulue, par exemple ${s.name}[1].`);
    if (!s.initialized || !s.value) {
      throw new AlgoError(
        'non-initialisee',
        e.line,
        `La variable ${s.name} n’a pas encore de valeur. Donne-lui une valeur avec ${s.name} ← ...; ou Lire(${s.name}); avant de l’utiliser.`,
      );
    }
    trace?.push(`L’ordinateur récupère la valeur actuelle de ${s.name} : ${showValue(s.value)}.`);
    return s.value;
  }

  private arrayIndex(s: Slot, indexExpr: Expr, line: number, trace: Trace): { slotIndex: number; idx: number } {
    if (typeof s.type === 'string') throw new AlgoError('syntaxe', line, `${s.name} n’est pas un tableau : on ne peut pas utiliser de crochets [ ].`);
    const iv = this.evaluate(indexExpr, trace);
    if (iv.t !== 'entier') throw new AlgoError('indice-tableau', line, `L’indice d’un tableau doit être un nombre entier.`);
    const idx = iv.v;
    if (idx < s.type.lo || idx > s.type.hi) {
      throw new AlgoError('indice-tableau', line, `La case ${s.name}[${idx}] n’existe pas. Les indices de ${s.name} vont de ${s.type.lo} à ${s.type.hi}.`);
    }
    return { slotIndex: idx - s.type.lo, idx };
  }

  evaluate(e: Expr, trace: Trace = null): Value {
    switch (e.kind) {
      case 'num':
        return e.isReal ? { t: 'reel', v: e.value } : { t: 'entier', v: e.value };
      case 'str':
        return [...e.value].length === 1 ? { t: 'chaine', v: e.value } : { t: 'chaine', v: e.value };
      case 'bool':
        return { t: 'booleen', v: e.value };
      case 'var':
      case 'index':
        return this.read(e, trace);
      case 'paren':
        return this.evaluate(e.inner, trace);
      case 'unary': {
        const v = this.evaluate(e.operand, trace);
        if (e.op === 'non') {
          if (v.t !== 'booleen') throw new AlgoError('type-incompatible', e.line, 'NON s’applique à une condition (VRAI ou FAUX), pas à un nombre ou un texte.');
          const r: Value = { t: 'booleen', v: !v.v };
          trace?.push(`Il calcule NON ${formatValue(v)} = ${formatValue(r)}.`);
          return r;
        }
        if (!isNumeric(v)) throw new AlgoError('type-incompatible', e.line, `Le signe ${e.op} s’applique seulement à un nombre.`);
        return e.op === '-' ? { t: v.t, v: -v.v } : v;
      }
      case 'binary':
        return this.binary(e, trace);
    }
  }

  private binary(e: Expr & { kind: 'binary' }, trace: Trace): Value {
    const op = e.op;
    // ET / OU : évaluation complète (plus simple à comprendre pour un débutant)
    const l = this.evaluate(e.left, trace);
    const r = this.evaluate(e.right, trace);
    const label = OP_LABEL[op] ?? op;
    const note = (res: Value) => {
      if (trace) {
        if (res.t === 'booleen' && ['=', '≠', '<', '>', '≤', '≥'].includes(op)) trace.push(`Il compare ${showValue(l)} ${label} ${showValue(r)} : c’est ${formatValue(res)}.`);
        else trace.push(`Il calcule ${showValue(l)} ${label} ${showValue(r)} = ${showValue(res)}.`);
      }
      return res;
    };

    if (op === 'et' || op === 'ou') {
      if (l.t !== 'booleen' || r.t !== 'booleen')
        throw new AlgoError('type-incompatible', e.line, `${label} relie deux conditions (VRAI ou FAUX), par exemple : x > 0 ${label} x < 10.`);
      return note({ t: 'booleen', v: op === 'et' ? l.v && r.v : l.v || r.v });
    }

    if (['=', '≠', '<', '>', '≤', '≥'].includes(op)) {
      let a: number | string | boolean;
      let b: number | string | boolean;
      if (isNumeric(l) && isNumeric(r)) {
        a = l.v;
        b = r.v;
      } else if ((l.t === 'chaine' || l.t === 'caractere') && (r.t === 'chaine' || r.t === 'caractere')) {
        a = l.v;
        b = r.v;
      } else if (l.t === 'booleen' && r.t === 'booleen' && (op === '=' || op === '≠')) {
        a = l.v;
        b = r.v;
      } else {
        throw new AlgoError('type-incompatible', e.line, `On ne peut pas comparer ${showValue(l)} et ${showValue(r)} : ce ne sont pas des valeurs du même type.`);
      }
      let res: boolean;
      switch (op) {
        case '=':
          res = typeof a === 'number' ? Math.abs(a - (b as number)) < 1e-9 : a === b;
          break;
        case '≠':
          res = typeof a === 'number' ? Math.abs(a - (b as number)) >= 1e-9 : a !== b;
          break;
        case '<':
          res = a < b;
          break;
        case '>':
          res = a > b;
          break;
        case '≤':
          res = a <= b;
          break;
        default:
          res = a >= b;
      }
      return note({ t: 'booleen', v: res });
    }

    if (op === '+' && (l.t === 'chaine' || l.t === 'caractere') && (r.t === 'chaine' || r.t === 'caractere')) {
      return note({ t: 'chaine', v: l.v + r.v });
    }

    if (!isNumeric(l) || !isNumeric(r)) {
      if (op === '+' && (l.t === 'chaine' || r.t === 'chaine'))
        throw new AlgoError(
          'type-incompatible',
          e.line,
          'On ne peut pas additionner un texte et un nombre. Pour les afficher ensemble, sépare-les par une virgule : Afficher("Total : ", x);',
        );
      throw new AlgoError('type-incompatible', e.line, `L’opération ${label} s’utilise seulement avec des nombres.`);
    }

    const bothInt = l.t === 'entier' && r.t === 'entier';
    switch (op) {
      case '+':
        return note({ t: bothInt ? 'entier' : 'reel', v: l.v + r.v });
      case '-':
        return note({ t: bothInt ? 'entier' : 'reel', v: l.v - r.v });
      case '*':
        return note({ t: bothInt ? 'entier' : 'reel', v: l.v * r.v });
      case '/':
        if (r.v === 0) throw new AlgoError('division-zero', e.line, 'Division par zéro : on ne peut pas diviser un nombre par 0. Vérifie la valeur du diviseur.');
        return note({ t: 'reel', v: l.v / r.v });
      case 'div':
      case 'mod':
        if (!bothInt) throw new AlgoError('type-incompatible', e.line, `${label} s’utilise seulement avec des nombres entiers.`);
        if (r.v === 0) throw new AlgoError('division-zero', e.line, `Division par zéro : on ne peut pas calculer ${label} 0.`);
        return note({ t: 'entier', v: op === 'div' ? Math.trunc(l.v / r.v) : l.v % r.v });
    }
    throw new AlgoError('syntaxe', e.line, `Opérateur inconnu : ${op}`);
  }

  // ---------- affectation ----------
  private store(target: LValue, value: Value, line: number, expr: Expr | null, trace: Trace): string {
    const s = this.slot(target.name, line);
    if (s.isConst) throw new AlgoError('constante', line, `${s.name} est une constante : sa valeur ne peut pas être modifiée.`);
    let baseType: BaseType;
    let slotIndex = -1;
    let label = s.name;
    if (target.kind === 'index') {
      const r = this.arrayIndex(s, target.index, line, trace);
      slotIndex = r.slotIndex;
      label = `${s.name}[${r.idx}]`;
      baseType = (s.type as { of: BaseType }).of;
    } else {
      if (typeof s.type !== 'string') throw new AlgoError('syntaxe', line, `${s.name} est un tableau. Indique la case à modifier, par exemple ${s.name}[1] ← 0;`);
      baseType = s.type;
    }
    const msg = assignTypeMessage(label, baseType, value.t, expr);
    if (msg) throw new AlgoError('type-incompatible', line, msg);
    let stored: Value = value;
    if (baseType === 'reel' && value.t === 'entier') stored = { t: 'reel', v: value.v };
    if (baseType === 'caractere') {
      if ([...String(value.v)].length !== 1) throw new AlgoError('type-incompatible', line, `${label} est de type caractère : elle ne peut contenir qu’un seul caractère.`);
      stored = { t: 'caractere', v: String(value.v) };
    }
    if (baseType === 'chaine' && value.t === 'caractere') stored = { t: 'chaine', v: value.v };

    let old: Value | undefined;
    if (slotIndex >= 0) {
      old = s.items![slotIndex];
      s.items![slotIndex] = stored;
      s.initialized = true;
      s.previous = old;
    } else {
      old = s.value;
      s.previous = s.value;
      s.value = stored;
      s.initialized = true;
    }
    s.lastLine = line;
    s.version++;
    if (!trace) return '';
    return old
      ? `Il remplace l’ancienne valeur de ${label} (${showValue(old)}) par ${showValue(stored)}.`
      : `Il range ${showValue(stored)} dans ${label} (qui n’avait pas encore de valeur).`;
  }

  // ---------- exécution ----------
  *run(): Generator<ExecEvent, void, string | undefined> {
    for (const c of this.program.consts) {
      const v = this.evaluate(c.value);
      const s: Slot = { name: c.name, type: v.t, value: v, initialized: true, lastLine: c.line, isConst: true, version: 1, declLine: c.line };
      this.memory.set(key(c.name), s);
    }
    yield* this.block(this.program.body);
  }

  private *block(body: Stmt[]): Generator<ExecEvent, void, string | undefined> {
    for (const s of body) yield* this.stmt(s);
  }

  private exprText(e: Expr): string {
    switch (e.kind) {
      case 'num':
        return e.raw;
      case 'str':
        return `"${e.value}"`;
      case 'bool':
        return e.value ? 'VRAI' : 'FAUX';
      case 'var':
        return e.name;
      case 'index':
        return `${e.name}[${this.exprText(e.index)}]`;
      case 'paren':
        return `(${this.exprText(e.inner)})`;
      case 'unary':
        return e.op === 'non' ? `NON ${this.exprText(e.operand)}` : `${e.op}${this.exprText(e.operand)}`;
      case 'binary':
        return `${this.exprText(e.left)} ${OP_LABEL[e.op] ?? e.op} ${this.exprText(e.right)}`;
    }
  }

  private cond(e: Expr, line: number, trace: Trace, what: string): boolean {
    const v = this.evaluate(e, trace);
    if (v.t !== 'booleen')
      throw new AlgoError('type-incompatible', line, `La condition ${what} doit être VRAIE ou FAUSSE. Utilise une comparaison, par exemple : x > 0.`);
    return v.v;
  }

  private *stmt(s: Stmt): Generator<ExecEvent, void, string | undefined> {
    switch (s.kind) {
      case 'assign': {
        yield { kind: 'before', line: s.line };
        this.tick(s.line);
        const trace: Trace = this.explain ? [] : null;
        const v = this.evaluate(s.value, trace);
        if (trace && s.value.kind !== 'num' && s.value.kind !== 'str' && s.value.kind !== 'bool') trace.push(`Il obtient ${showValue(v)}.`);
        const msg = this.store(s.target, v, s.line, s.value, trace);
        if (trace) {
          if (trace.length === 0 || (s.value.kind === 'num' || s.value.kind === 'str' || s.value.kind === 'bool')) {
            trace.unshift(`L’instruction ${this.lvText(s.target)} ← ${this.exprText(s.value)} range une valeur dans la variable ${s.target.name}.`);
          }
          trace.push(msg);
          if (s.value.kind === 'var') trace.push(`Attention : ${s.target.name} reçoit une copie de la valeur. Si ${s.value.name} change plus tard, ${s.target.name} ne changera pas.`);
        }
        yield { kind: 'after', line: s.line, explanation: trace };
        return;
      }
      case 'write': {
        yield { kind: 'before', line: s.line };
        this.tick(s.line);
        const trace: Trace = this.explain ? [] : null;
        const text = s.args.map((a) => formatValue(this.evaluate(a, trace))).join('');
        yield { kind: 'output', text };
        if (trace) trace.push(`L’ordinateur affiche dans la console : ${text === '' ? '(une ligne vide)' : text}`);
        yield { kind: 'after', line: s.line, explanation: trace };
        return;
      }
      case 'read': {
        yield { kind: 'before', line: s.line };
        this.tick(s.line);
        const trace: Trace = this.explain ? [] : null;
        for (const t of s.targets) {
          const slot = this.slot(t.name, s.line);
          const type: BaseType = typeof slot.type === 'string' ? slot.type : slot.type.of;
          let value: Value | null = null;
          while (value === null) {
            const raw = yield { kind: 'input', line: s.line, varName: this.lvText(t), type, hint: inputHint(type) };
            if (raw === undefined) throw new AlgoError('saisie-invalide', s.line, 'Aucune valeur n’a été saisie.');
            value = parseInput(raw, type);
            if (value === null) {
              yield {
                kind: 'input-error',
                text: `« ${raw} » n’est pas une valeur correcte pour ${this.lvText(t)} (${displayBaseType(type)}). Saisis ${inputHint(type)}.`,
              };
            }
          }
          trace?.push(`L’ordinateur a attendu une saisie au clavier. Tu as tapé ${showValue(value)}.`);
          const msg = this.store(t, value, s.line, null, trace);
          trace?.push(msg);
        }
        yield { kind: 'after', line: s.line, explanation: trace };
        return;
      }
      case 'if': {
        for (let i = 0; i < s.branches.length; i++) {
          const b = s.branches[i];
          yield { kind: 'before', line: b.line };
          this.tick(b.line);
          const trace: Trace = this.explain ? [] : null;
          const ok = this.cond(b.cond, b.line, trace, i === 0 ? 'du Si' : 'du SinonSi');
          if (trace) {
            trace.unshift(`On évalue la condition : ${this.exprText(b.cond)}`);
            trace.push(
              ok
                ? 'La condition est VRAIE : on exécute les instructions du bloc Alors.'
                : s.branches[i + 1]
                  ? 'La condition est FAUSSE : on passe au SinonSi suivant.'
                  : s.elseBody
                    ? 'La condition est FAUSSE : on exécute les instructions du bloc Sinon.'
                    : 'La condition est FAUSSE : on saute le bloc et on continue après FinSi.',
            );
          }
          yield { kind: 'after', line: b.line, explanation: trace };
          if (ok) {
            yield* this.block(b.body);
            return;
          }
        }
        if (s.elseBody) yield* this.block(s.elseBody);
        return;
      }
      case 'for': {
        yield { kind: 'before', line: s.line };
        this.tick(s.line);
        const trace: Trace = this.explain ? [] : null;
        const from = this.evaluate(s.from, trace);
        const to = this.evaluate(s.to, trace);
        const step = s.step ? this.evaluate(s.step, trace) : ({ t: 'entier', v: 1 } as Value);
        for (const [v, what] of [
          [from, 'de départ'],
          [to, 'd’arrivée'],
          [step, 'du pas'],
        ] as const) {
          if (v.t !== 'entier') throw new AlgoError('type-incompatible', s.line, `La valeur ${what} d’une boucle Pour doit être un nombre entier.`);
        }
        const stepV = (step as { v: number }).v;
        const toV = (to as { v: number }).v;
        if (stepV === 0) throw new AlgoError('limite-execution', s.line, 'Le pas d’une boucle Pour ne peut pas être 0 : la boucle ne s’arrêterait jamais.');
        const target: LValue = { kind: 'var', name: s.varName, line: s.line };
        const msg = this.store(target, from, s.line, null, trace);
        const counter = this.slot(s.varName, s.line);
        let first = true;
        for (;;) {
          const i = (counter.value as { v: number }).v;
          const go = stepV > 0 ? i <= toV : i >= toV;
          if (!first) {
            yield { kind: 'before', line: s.line };
            this.tick(s.line);
          }
          const t2: Trace = first ? trace : this.explain ? [] : null;
          if (t2) {
            if (first) {
              t2.unshift(`Début de la boucle Pour : le compteur ${counter.name} part de ${formatNumber(i)}.`);
              t2.push(msg);
            }
            t2.push(
              go
                ? `${counter.name} vaut ${formatNumber(i)} et ${formatNumber(i)} ${stepV > 0 ? '≤' : '≥'} ${formatNumber(toV)} : on exécute le corps de la boucle.`
                : `${counter.name} vaut ${formatNumber(i)}, ce qui dépasse ${formatNumber(toV)} : la boucle est terminée, on continue après FinPour.`,
            );
          }
          yield { kind: 'after', line: s.line, explanation: t2 };
          if (!go) break;
          yield* this.block(s.body);
          // incrémentation du compteur
          const cur = counter.value as { t: 'entier'; v: number };
          const nextVal: Value = { t: 'entier', v: cur.v + stepV };
          counter.previous = cur;
          counter.value = nextVal;
          counter.version++;
          counter.lastLine = s.line;
          first = false;
        }
        return;
      }
      case 'while': {
        for (;;) {
          yield { kind: 'before', line: s.line };
          this.tick(s.line);
          const trace: Trace = this.explain ? [] : null;
          const ok = this.cond(s.cond, s.line, trace, 'du TantQue');
          if (trace) {
            trace.unshift(`On vérifie la condition de la boucle : ${this.exprText(s.cond)}`);
            trace.push(ok ? 'Elle est VRAIE : on exécute (encore) le corps de la boucle.' : 'Elle est FAUSSE : la boucle s’arrête, on continue après FinTantQue.');
          }
          yield { kind: 'after', line: s.line, explanation: trace };
          if (!ok) return;
          yield* this.block(s.body);
        }
      }
      case 'repeat': {
        let firstPass = true;
        for (;;) {
          if (firstPass) {
            yield { kind: 'before', line: s.line };
            this.tick(s.line);
            yield { kind: 'after', line: s.line, explanation: this.explain ? ['Début de la boucle Répéter : le corps est toujours exécuté au moins une fois.'] : null };
            firstPass = false;
          }
          yield* this.block(s.body);
          yield { kind: 'before', line: s.untilLine };
          this.tick(s.untilLine);
          const trace: Trace = this.explain ? [] : null;
          const done = this.cond(s.cond, s.untilLine, trace, 'du JusquÀ');
          if (trace) {
            trace.unshift(`On vérifie la condition d’arrêt : ${this.exprText(s.cond)}`);
            trace.push(done ? 'Elle est VRAIE : la boucle s’arrête.' : 'Elle est FAUSSE : on recommence le corps de la boucle.');
          }
          yield { kind: 'after', line: s.untilLine, explanation: trace };
          if (done) return;
        }
      }
    }
  }

  private lvText(t: LValue): string {
    return t.kind === 'index' ? `${t.name}[${this.exprText(t.index)}]` : t.name;
  }
}

export { containsDivision };
