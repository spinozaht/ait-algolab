/** Panneaux du simulateur : mémoire dynamique, console interactive, explications pas à pas, erreurs. */
import { useEffect, useRef, useState } from 'react';
import { Cpu, Terminal, Lightbulb, CornerDownLeft, TriangleAlert } from 'lucide-react';
import type { MemoryEntry, AlgoErrorInfo } from '@/engine';
import type { ConsoleLine, RunnerState } from '@/engine/runner';

export function PanelTitle({ icon, title, extra }: { icon: React.ReactNode; title: string; extra?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-night-700 dark:bg-night-800">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ait-900 dark:text-sky-200">
        {icon}
        {title}
      </div>
      {extra}
    </div>
  );
}

/** Mémoire dynamique : une case par variable, mise en évidence quand elle change. */
export function MemoryView({ memory, showTitle = true }: { memory: MemoryEntry[]; showTitle?: boolean }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      {showTitle && <PanelTitle icon={<Cpu size={14} />} title="Mémoire" extra={<span className="text-xs text-slate-500">{memory.length} variable{memory.length > 1 ? 's' : ''}</span>} />}
      <div className="min-h-0 flex-1 overflow-auto p-2">
        {memory.length === 0 ? (
          <p className="p-3 text-sm text-slate-500 dark:text-slate-400">
            La mémoire est vide. Exécute le programme : chaque variable déclarée apparaîtra ici avec son type et sa valeur.
          </p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
            {memory.map((m) => (
              <MemoryCell key={m.name} m={m} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MemoryCell({ m }: { m: MemoryEntry }) {
  return (
    <div className={`rounded-lg border p-2 ${m.initialized ? 'border-ait-700/40 bg-white dark:border-sky-400/30 dark:bg-night-900' : 'border-dashed border-slate-300 bg-slate-50 dark:border-night-700 dark:bg-night-800/60'}`}>
      <div className="flex items-baseline justify-between gap-1">
        <span className="truncate font-mono text-sm font-bold text-ait-900 dark:text-sky-200">{m.name}</span>
        <span className="truncate text-[11px] text-slate-500">{m.type}</span>
      </div>
      {m.items ? (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {m.items.map((it) => (
            <div key={`${it.index}-${m.version}-${it.value}`} className="min-w-9 rounded border border-slate-200 text-center dark:border-night-700">
              <div className="bg-slate-100 px-1 text-[10px] text-slate-500 dark:bg-night-800">{it.index}</div>
              <div className={`px-1 font-mono text-xs ${it.value === '?' ? 'text-slate-400' : 'text-ink dark:text-white'}`}>{it.value}</div>
            </div>
          ))}
        </div>
      ) : (
        <div key={m.version} className={`mt-1 rounded-md px-2 py-1.5 font-mono text-lg font-semibold ${m.version > 0 ? 'flash' : ''} ${m.initialized ? 'text-ink dark:text-white' : 'text-slate-400'}`}>
          {m.initialized ? m.value : '?'}
        </div>
      )}
      <div className="mt-1 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
        {!m.items && (
          <div>
            Précédente : <span className="font-mono">{m.previous}</span>
          </div>
        )}
        <div className="flex justify-between gap-1">
          <span className={m.initialized ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>{m.initialized ? 'initialisée' : 'non initialisée'}</span>
          {m.lastLine && <span>ligne {m.lastLine}</span>}
        </div>
      </div>
    </div>
  );
}

/** Console interactive avec champ de saisie pour Lire(). */
export function ConsoleView({ state, onInput, showTitle = true }: { state: RunnerState; onInput: (v: string) => void; showTitle?: boolean }) {
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');
  const pending = state.pendingInput;

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [state.console.length, pending]);
  useEffect(() => {
    if (pending) {
      setValue('');
      setTimeout(() => input.current?.focus(), 30);
    }
  }, [pending]);

  const submit = () => {
    if (!pending) return;
    onInput(value);
    setValue('');
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {showTitle && <PanelTitle icon={<Terminal size={14} />} title="Console" extra={<StatusBadge status={state.status} />} />}
      <div className="min-h-0 flex-1 overflow-auto bg-[#0a1220] p-3 font-mono text-[13px] leading-relaxed" aria-live="polite">
        {state.console.length === 0 && <div className="text-slate-500">Clique sur « Exécuter » pour lancer ton programme.</div>}
        {state.console.map((l) => (
          <ConsoleRow key={l.id} line={l} />
        ))}
        {pending && (
          <form
            className="mt-2 rounded-lg border border-orange/60 bg-orange/10 p-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <label className="mb-1 block font-sans text-xs text-orange" htmlFor="console-input">
              Lire({pending.varName}) — saisis {pending.hint}, puis Entrée
            </label>
            <div className="flex gap-2">
              <input
                id="console-input"
                ref={input}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                inputMode={pending.type === 'entier' || pending.type === 'reel' ? 'decimal' : 'text'}
                autoComplete="off"
                autoCapitalize="off"
                className="min-w-0 flex-1 rounded-md border border-night-700 bg-night-900 px-2 py-1.5 text-white outline-none focus:border-orange"
                placeholder={pending.type === 'entier' ? 'ex. 12' : pending.type === 'reel' ? 'ex. 12.5' : ''}
              />
              <button type="submit" className="inline-flex items-center gap-1 rounded-md bg-orange px-3 font-sans text-sm font-semibold text-white">
                <CornerDownLeft size={14} /> Valider
              </button>
            </div>
          </form>
        )}
        <div ref={end} />
      </div>
    </div>
  );
}

function ConsoleRow({ line }: { line: ConsoleLine }) {
  const cls = {
    output: 'text-slate-100',
    input: 'text-orange',
    error: 'text-red-400',
    info: 'text-sky-400/80 italic',
    warn: 'text-amber-300',
  }[line.kind];
  return (
    <div className={`whitespace-pre-wrap break-words ${cls}`}>
      {line.kind === 'input' ? `› ${line.text}` : line.text === '' ? ' ' : line.text}
    </div>
  );
}

export function StatusBadge({ status }: { status: RunnerState['status'] }) {
  const map: Record<RunnerState['status'], [string, string]> = {
    idle: ['Prêt', 'bg-slate-200 text-slate-700 dark:bg-night-700 dark:text-slate-300'],
    running: ['En cours…', 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200'],
    paused: ['En pause', 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'],
    'waiting-input': ['Attend une saisie', 'bg-orange-50 text-orange-600 dark:bg-orange/20 dark:text-orange'],
    finished: ['Terminé', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'],
    error: ['Erreur', 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200'],
    stopped: ['Arrêté', 'bg-slate-200 text-slate-700 dark:bg-night-700 dark:text-slate-300'],
  };
  const [label, cls] = map[status];
  return <span className={`chip ${cls}`}>{label}</span>;
}

/** Explication en français simple de l'instruction exécutée (mode pas à pas). */
export function ExplanationView({ state, code, showTitle = true }: { state: RunnerState; code: string; showTitle?: boolean }) {
  const lines = code.split('\n');
  const line = state.explainedLine;
  return (
    <div className="flex h-full min-h-0 flex-col">
      {showTitle && <PanelTitle icon={<Lightbulb size={14} />} title="Pas à pas" extra={state.steps > 0 ? <span className="text-xs text-slate-500">{state.steps} instruction{state.steps > 1 ? 's' : ''}</span> : undefined} />}
      <div className="min-h-0 flex-1 overflow-auto p-3 text-sm">
        {!state.explanation || !line ? (
          <p className="text-slate-500 dark:text-slate-400">
            Lance « Pas à pas » puis clique sur « Suivant » : chaque instruction sera surlignée et expliquée ici, avec les valeurs de la mémoire avant et après.
            {state.nextLine && (
              <span className="mt-2 block font-medium text-ait-700 dark:text-sky-300">▶ Prochaine instruction : ligne {state.nextLine}</span>
            )}
          </p>
        ) : (
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="chip bg-orange text-white">Ligne {line}</span>
              <code className="truncate rounded bg-[#0d1726] px-2 py-0.5 font-mono text-xs text-slate-100">{lines[line - 1]?.trim()}</code>
            </div>
            <ol className="space-y-1.5">
              {state.explanation.map((e, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ait-100 text-[11px] font-bold text-ait-900 dark:bg-night-700 dark:text-sky-200">{i + 1}</span>
                  <span className="leading-snug">{e}</span>
                </li>
              ))}
            </ol>
            {state.nextLine && (
              <p className="mt-3 rounded-md bg-ait-50 px-2 py-1.5 text-xs text-ait-700 dark:bg-night-800 dark:text-sky-300">
                ▶ Prochaine instruction : ligne {state.nextLine} — <code className="font-mono">{lines[state.nextLine - 1]?.trim()}</code>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Liste des erreurs avec message pédagogique et correction suggérée. */
export function ProblemsList({ errors, onGoto }: { errors: AlgoErrorInfo[]; onGoto?: (line: number) => void }) {
  if (!errors.length) return null;
  return (
    <div className="max-h-48 space-y-2 overflow-auto border-b border-red-200 bg-red-50 p-2 dark:border-red-900/50 dark:bg-red-950/30">
      {errors.map((e, i) => (
        <div key={i} className="rounded-md bg-white p-2 text-sm shadow-sm dark:bg-night-900">
          <div className="flex items-start gap-2">
            <TriangleAlert size={16} className="mt-0.5 shrink-0 text-red-500" />
            <div className="min-w-0">
              <button className="font-semibold text-red-700 hover:underline dark:text-red-300" onClick={() => onGoto?.(e.line)} disabled={!e.line}>
                {e.line ? `Ligne ${e.line}` : 'Erreur'}
              </button>
              <span className="text-slate-700 dark:text-slate-200"> : {e.message}</span>
              {e.suggestion && (
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Correction suggérée : <code className="rounded bg-[#0d1726] px-1.5 py-0.5 font-mono text-slate-100">{e.suggestion}</code>
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
