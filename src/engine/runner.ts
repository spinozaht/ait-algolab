/**
 * Pilote d'exécution pour l'interface : exécution continue (par tranches pour garder
 * l'application réactive), pas à pas, suspension, arrêt et saisie interactive.
 */
import { compile } from './index';
import { AlgoError, type AlgoErrorInfo } from './errors';
import { Interpreter, DEFAULT_MAX_STEPS, type ExecEvent, type MemoryEntry } from './interpreter';
import type { BaseType } from './ast';

export type RunStatus = 'idle' | 'running' | 'paused' | 'waiting-input' | 'finished' | 'error' | 'stopped';

export interface ConsoleLine {
  id: number;
  kind: 'output' | 'input' | 'error' | 'info' | 'warn';
  text: string;
}

export interface RunnerState {
  status: RunStatus;
  mode: 'run' | 'step';
  console: ConsoleLine[];
  memory: MemoryEntry[];
  /** ligne qui vient d'être exécutée */
  currentLine: number | null;
  /** prochaine ligne à exécuter (mode pas à pas) */
  nextLine: number | null;
  explanation: string[] | null;
  explainedLine: number | null;
  errors: AlgoErrorInfo[];
  pendingInput: { varName: string; type: BaseType; hint: string; line: number } | null;
  steps: number;
}

const MAX_CONSOLE = 2000;
const CHUNK = 3000;

export function initialRunnerState(): RunnerState {
  return {
    status: 'idle',
    mode: 'run',
    console: [],
    memory: [],
    currentLine: null,
    nextLine: null,
    explanation: null,
    explainedLine: null,
    errors: [],
    pendingInput: null,
    steps: 0,
  };
}

export class Runner {
  state: RunnerState = initialRunnerState();
  private interp: Interpreter | null = null;
  private gen: Generator<ExecEvent, void, string | undefined> | null = null;
  private pendingSend: string | undefined;
  private lineId = 0;
  private pauseRequested = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private stepGotAfter = false;
  maxSteps = DEFAULT_MAX_STEPS;
  /** Appelé quand une erreur se produit (statistiques d'erreurs fréquentes). */
  onError?: (e: AlgoErrorInfo) => void;
  onFinish?: (state: RunnerState) => void;

  constructor(private listener: (s: RunnerState) => void) {}

  private emit() {
    this.state = { ...this.state, memory: this.interp ? this.interp.snapshot() : this.state.memory, steps: this.interp?.steps ?? 0 };
    this.listener(this.state);
  }

  private log(kind: ConsoleLine['kind'], text: string) {
    const lines = this.state.console.length >= MAX_CONSOLE ? this.state.console.slice(-MAX_CONSOLE + 1) : this.state.console.slice();
    lines.push({ id: ++this.lineId, kind, text });
    this.state.console = lines;
  }

  /** Remet à zéro la console et la mémoire. */
  reset() {
    this.halt();
    this.state = initialRunnerState();
    this.interp = null;
    this.emit();
  }

  private halt() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    try {
      this.gen?.return();
    } catch {
      /* ignore */
    }
    this.gen = null;
  }

  /** Démarre une nouvelle exécution. Renvoie false si le programme contient des erreurs. */
  start(source: string, mode: 'run' | 'step'): boolean {
    this.halt();
    this.state = initialRunnerState();
    this.state.mode = mode;
    const c = compile(source);
    if (!c.program) {
      this.interp = null;
      this.state.status = 'error';
      this.state.errors = c.errors;
      this.log('error', `Le programme contient ${c.errors.length} erreur${c.errors.length > 1 ? 's' : ''}. Corrige-${c.errors.length > 1 ? 'les' : 'la'} avant de l’exécuter.`);
      c.errors.forEach((e) => this.onError?.(e));
      this.emit();
      return false;
    }
    this.interp = new Interpreter(c.program, { maxSteps: this.maxSteps, explain: mode === 'step' });
    this.gen = this.interp.run();
    this.pendingSend = undefined;
    this.log('info', mode === 'step' ? '▶ Exécution pas à pas. Clique sur « Instruction suivante ».' : '▶ Exécution du programme…');
    if (mode === 'run') {
      this.state.status = 'running';
      this.emit();
      this.schedule();
    } else {
      this.state.status = 'paused';
      this.stepGotAfter = true; // au départ, on s'arrête simplement au premier « before »
      this.pump();
    }
    return true;
  }

  /** Continue en exécution normale (depuis la pause ou le pas à pas). */
  resume() {
    if (!this.gen || !this.interp) return;
    if (this.state.status !== 'paused') return;
    this.state.mode = 'run';
    this.interp.explain = false;
    this.state.status = 'running';
    this.state.nextLine = null;
    this.emit();
    this.schedule();
  }

  /** Exécute l'instruction suivante. */
  step() {
    if (!this.gen || !this.interp) return;
    if (this.state.status !== 'paused') return;
    this.state.mode = 'step';
    this.interp.explain = true;
    this.stepGotAfter = false;
    this.pump();
  }

  pause() {
    if (this.state.status === 'running') this.pauseRequested = true;
  }

  stop() {
    if (!this.gen) return;
    this.halt();
    this.state.status = 'stopped';
    this.state.pendingInput = null;
    this.state.nextLine = null;
    this.log('warn', '■ Exécution arrêtée.');
    this.emit();
  }

  provideInput(raw: string) {
    if (this.state.status !== 'waiting-input' || !this.state.pendingInput) return;
    this.log('input', raw);
    this.pendingSend = raw;
    this.state.pendingInput = null;
    if (this.state.mode === 'run') {
      this.state.status = 'running';
      this.emit();
      this.schedule();
    } else {
      this.state.status = 'paused';
      this.pump();
    }
  }

  setMaxSteps(n: number) {
    this.maxSteps = n;
    if (this.interp) this.interp.maxSteps = n;
  }

  private schedule() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.pump();
    }, 0);
  }

  /** Fait avancer le générateur selon le mode courant. */
  private pump() {
    if (!this.gen || !this.interp) return;
    const stepMode = this.state.mode === 'step' || this.state.status === 'paused';
    let budget = CHUNK;
    try {
      for (;;) {
        if (!stepMode) {
          if (this.pauseRequested) {
            this.pauseRequested = false;
            this.state.status = 'paused';
            this.state.mode = 'step';
            this.interp.explain = true;
            this.log('info', '⏸ Exécution suspendue. Tu peux continuer pas à pas ou relancer.');
            this.stepGotAfter = true;
            // on avance jusqu'au prochain « before » pour connaître la prochaine ligne
            this.pumpToNextBefore();
            this.emit();
            return;
          }
          if (budget-- <= 0) {
            this.emit();
            this.schedule();
            return;
          }
        }
        const r = this.gen.next(this.pendingSend);
        this.pendingSend = undefined;
        if (r.done) {
          this.finish();
          return;
        }
        const ev = r.value;
        if (this.handle(ev, stepMode)) return;
      }
    } catch (e) {
      this.fail(e);
    }
  }

  private pumpToNextBefore() {
    if (!this.gen) return;
    for (;;) {
      const r = this.gen.next(this.pendingSend);
      this.pendingSend = undefined;
      if (r.done) {
        this.finish();
        return;
      }
      if (this.handle(r.value, true)) return;
    }
  }

  /** Traite un événement. Renvoie vrai si la boucle doit s'arrêter. */
  private handle(ev: ExecEvent, stepMode: boolean): boolean {
    switch (ev.kind) {
      case 'output':
        this.log('output', ev.text);
        return false;
      case 'input-error':
        this.log('warn', ev.text);
        this.onError?.({ code: 'saisie-invalide', line: this.state.pendingInput?.line ?? 0, message: ev.text });
        return false;
      case 'input':
        this.state.status = 'waiting-input';
        this.state.pendingInput = { varName: ev.varName, type: ev.type, hint: ev.hint, line: ev.line };
        this.state.currentLine = ev.line;
        this.emit();
        return true;
      case 'after':
        this.state.currentLine = ev.line;
        if (ev.explanation) {
          this.state.explanation = ev.explanation;
          this.state.explainedLine = ev.line;
        }
        if (stepMode) this.stepGotAfter = true;
        return false;
      case 'before':
        if (stepMode && this.stepGotAfter) {
          this.state.nextLine = ev.line;
          this.state.status = 'paused';
          this.emit();
          return true;
        }
        this.state.nextLine = null;
        return false;
    }
  }

  private finish() {
    this.gen = null;
    this.state.status = 'finished';
    this.state.nextLine = null;
    this.state.pendingInput = null;
    this.log('info', `✔ Programme terminé (${this.interp?.steps ?? 0} instruction${(this.interp?.steps ?? 0) > 1 ? 's' : ''} exécutée${(this.interp?.steps ?? 0) > 1 ? 's' : ''}).`);
    this.emit();
    this.onFinish?.(this.state);
  }

  private fail(e: unknown) {
    this.halt();
    this.state.status = 'error';
    this.state.nextLine = null;
    this.state.pendingInput = null;
    if (e instanceof AlgoError) {
      const info = e.toInfo();
      this.state.errors = [info];
      this.state.currentLine = info.line || this.state.currentLine;
      this.log('error', info.line ? `Ligne ${info.line} : ${info.message}` : info.message);
      this.onError?.(info);
    } else {
      console.error(e);
      this.log('error', 'Une erreur inattendue s’est produite dans le simulateur.');
    }
    this.emit();
  }
}
