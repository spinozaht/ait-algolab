/**
 * Espace de travail du simulateur : barre d'outils, raccourcis, éditeur,
 * mémoire dynamique, console interactive et explications pas à pas.
 * Utilisé par le Simulateur et par les Exercices.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Play, StepForward, SkipForward, Pause, Square, RotateCcw, SpellCheck, Save, FilePlus, Upload, Download, Maximize, Minimize, Bot, Ellipsis,
  Cpu, Terminal, Lightbulb, ChevronDown, ChevronUp,
} from 'lucide-react';
import { CodeEditor, type CodeEditorHandle } from '@/editor/CodeEditor';
import { ShortcutBar } from '@/editor/ShortcutBar';
import { Runner, initialRunnerState, type RunnerState } from '@/engine/runner';
import { compile, type AlgoErrorInfo } from '@/engine';
import { MemoryView, ConsoleView, ExplanationView, ProblemsList, PanelTitle, StatusBadge } from './panels';
import { AssistantPanel } from './AssistantPanel';
import { useSettings } from '@/store/settings';
import { useProgress } from '@/store/progress';
import { toast } from '@/store/toast';
import type { Exercise } from '@/data/types';

export function useIsDesktop() {
  const q = '(min-width: 1024px)';
  const [d, setD] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setD(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return d;
}

export interface FileActions {
  onSave: () => void;
  onNew: () => void;
  onImport: () => void;
  onExport: () => void;
}

interface Props {
  code: string;
  onCodeChange: (code: string) => void;
  fileActions?: FileActions;
  exercise?: Exercise | null;
  hintsShown?: number;
  onHintShown?: () => void;
  /** contenu supplémentaire dans la barre d'outils (ex. « Vérifier ma solution ») */
  extraActions?: ReactNode;
  title?: ReactNode;
}

type MobileTab = 'memoire' | 'console' | 'pas';

export function Workspace({ code, onCodeChange, fileActions, exercise, hintsShown, onHintShown, extraActions, title }: Props) {
  const editor = useRef<CodeEditorHandle>(null);
  const [state, setState] = useState<RunnerState>(initialRunnerState());
  const [checkErrors, setCheckErrors] = useState<AlgoErrorInfo[]>([]);
  const [fullscreen, setFullscreen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState<MobileTab>('console');
  const [panelOpen, setPanelOpen] = useState(true);
  const desktop = useIsDesktop();
  const fontSize = useSettings((s) => s.fontSize);
  const maxSteps = useSettings((s) => s.maxSteps);
  const container = useRef<HTMLDivElement>(null);

  const runner = useMemo(() => new Runner(setState), []);
  useEffect(() => {
    runner.onError = (e) => useProgress.getState().recordError(e.code);
    return () => runner.stop();
  }, [runner]);
  useEffect(() => runner.setMaxSteps(maxSteps), [runner, maxSteps]);

  const active = state.status === 'running' || state.status === 'paused' || state.status === 'waiting-input';
  const errors = checkErrors.length ? checkErrors : state.status === 'error' ? state.errors : [];

  // sur mobile, on bascule automatiquement vers le panneau utile
  useEffect(() => {
    if (desktop) return;
    if (state.status === 'waiting-input' || state.status === 'error') {
      setTab('console');
      setPanelOpen(true);
    }
  }, [state.status, desktop]);

  const handleChange = useCallback(
    (v: string) => {
      setCheckErrors([]);
      onCodeChange(v);
    },
    [onCodeChange],
  );

  const run = () => {
    setCheckErrors([]);
    if (state.status === 'paused') {
      runner.resume();
      return;
    }
    if (runner.start(code, 'run')) useProgress.getState().recordRun('run');
    if (!desktop) setTab('console');
  };
  const startStep = () => {
    setCheckErrors([]);
    if (runner.start(code, 'step')) {
      useProgress.getState().recordRun('step');
      if (!desktop) {
        setTab('pas');
        setPanelOpen(true);
      }
    }
  };
  const check = () => {
    const r = compile(code);
    setCheckErrors(r.errors);
    if (r.errors.length) {
      useProgress.getState().recordError(r.errors[0].code);
      toast(`${r.errors.length} erreur${r.errors.length > 1 ? 's' : ''} trouvée${r.errors.length > 1 ? 's' : ''}`, 'error');
      if (!desktop) {
        setTab('console');
        setPanelOpen(true);
      }
    } else toast('✔ Aucune erreur de syntaxe', 'success');
  };
  const reset = () => {
    runner.reset();
    setCheckErrors([]);
  };

  const toggleFullscreen = async () => {
    const next = !fullscreen;
    setFullscreen(next);
    try {
      if (next && container.current?.requestFullscreen && !document.fullscreenElement) await container.current.requestFullscreen();
      else if (!next && document.fullscreenElement) await document.exitFullscreen();
    } catch {
      /* le mode « focus » CSS suffit si l'API plein écran n'est pas disponible */
    }
  };
  useEffect(() => {
    const on = () => {
      if (!document.fullscreenElement) setFullscreen(false);
    };
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  const gotoLine = (line: number) => {
    if (!desktop) setPanelOpen(false);
    editor.current?.gotoLine(line);
  };

  const marks = {
    current: state.status === 'error' ? null : state.currentLine,
    next: state.nextLine,
    error: errors[0]?.line ?? null,
  };

  // Raccourcis clavier globaux (F5 exécuter, F10 instruction suivante)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'F5') {
        e.preventDefault();
        run();
      } else if (e.key === 'F10') {
        e.preventDefault();
        if (state.status === 'paused') runner.step();
        else if (!active) startStep();
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const Btn = ({ onClick, icon, label, disabled, variant = 'ghost', title: t, hideLabel }: { onClick: () => void; icon: ReactNode; label: string; disabled?: boolean; variant?: 'ghost' | 'primary' | 'orange'; title?: string; hideLabel?: boolean }) => (
    <button
      onClick={onClick}
      disabled={disabled}
      title={t ?? label}
      aria-label={label}
      className={`${variant === 'primary' ? 'btn-primary' : variant === 'orange' ? 'btn-orange' : 'btn-ghost'} shrink-0 px-2.5 py-1.5`}
    >
      {icon}
      <span className={hideLabel ? 'hidden xl:inline' : 'hidden sm:inline'}>{label}</span>
    </button>
  );

  const secondary: { label: string; icon: ReactNode; onClick: () => void; disabled?: boolean }[] = [
    { label: 'Réinitialiser', icon: <RotateCcw size={16} />, onClick: reset },
    { label: 'Vérifier la syntaxe', icon: <SpellCheck size={16} />, onClick: check },
    ...(fileActions
      ? [
          { label: 'Enregistrer', icon: <Save size={16} />, onClick: fileActions.onSave },
          { label: 'Nouveau programme', icon: <FilePlus size={16} />, onClick: fileActions.onNew, disabled: active },
          { label: 'Importer', icon: <Upload size={16} />, onClick: fileActions.onImport, disabled: active },
          { label: 'Exporter', icon: <Download size={16} />, onClick: fileActions.onExport },
        ]
      : []),
    { label: fullscreen ? 'Quitter le plein écran' : 'Plein écran', icon: fullscreen ? <Minimize size={16} /> : <Maximize size={16} />, onClick: toggleFullscreen },
  ];

  const toolbar = (
    <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-2 py-1.5 no-scrollbar dark:border-night-700 dark:bg-night-900">
      {title && <div className="mr-2 hidden min-w-0 shrink truncate text-sm font-semibold text-ait-900 md:block dark:text-white">{title}</div>}
      <Btn onClick={run} icon={<Play size={16} />} label={state.status === 'paused' ? 'Continuer' : 'Exécuter'} variant="primary" disabled={state.status === 'running' || state.status === 'waiting-input'} title="Exécuter (F5)" />
      <Btn onClick={startStep} icon={<StepForward size={16} />} label="Pas à pas" disabled={state.status === 'running' || state.status === 'waiting-input'} title="Exécuter pas à pas" />
      <Btn onClick={() => runner.step()} icon={<SkipForward size={16} />} label="Suivant" variant={state.status === 'paused' ? 'orange' : 'ghost'} disabled={state.status !== 'paused'} title="Instruction suivante (F10)" />
      <Btn onClick={() => runner.pause()} icon={<Pause size={16} />} label="Suspendre" disabled={state.status !== 'running'} hideLabel />
      <Btn onClick={() => runner.stop()} icon={<Square size={16} />} label="Arrêter" disabled={!active} hideLabel />
      {desktop ? (
        <>
          <span className="mx-1 h-6 w-px shrink-0 bg-slate-200 dark:bg-night-700" />
          {secondary.map((s) => (
            <Btn key={s.label} onClick={s.onClick} icon={s.icon} label={s.label} disabled={s.disabled} hideLabel />
          ))}
        </>
      ) : (
        <div className="relative">
          <button className="btn-ghost px-2 py-1.5" onClick={() => setMenuOpen((o) => !o)} aria-label="Plus d’actions" aria-expanded={menuOpen}>
            <Ellipsis size={18} />
          </button>
        </div>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1 pl-1">
        {extraActions}
        <Btn onClick={() => setAssistantOpen(true)} icon={<Bot size={16} />} label="Assistant" hideLabel />
      </div>
    </div>
  );

  const mobileMenu = menuOpen && !desktop && (
    <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)}>
      <div className="card absolute left-2 right-2 top-28 grid grid-cols-2 gap-1 p-2 shadow-xl" onClick={(e) => e.stopPropagation()}>
        {secondary.map((s) => (
          <button
            key={s.label}
            className="btn-ghost justify-start"
            disabled={s.disabled}
            onClick={() => {
              setMenuOpen(false);
              s.onClick();
            }}
          >
            {s.icon}
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );

  const editorPane = (
    <div className="flex min-h-0 flex-1 flex-col bg-[#0d1726]">
      <CodeEditor ref={editor} value={code} onChange={handleChange} marks={marks} errors={errors} readOnly={active} fontSize={fontSize} className="flex-1" />
      {active && (
        <div className="border-t border-night-700 bg-night-900 px-3 py-1 text-[11px] text-slate-400">
          Exécution en cours : arrête-la pour modifier le code. <span className="text-orange">■</span> ligne exécutée <span className="text-sky-400">■</span> prochaine ligne
        </div>
      )}
    </div>
  );

  const consolePanel = (title: boolean) => (
    <div className="flex h-full min-h-0 flex-col">
      {title && <PanelTitle icon={<Terminal size={14} />} title="Console" extra={<StatusBadge status={state.status} />} />}
      <ProblemsList errors={errors} onGoto={gotoLine} />
      <div className="min-h-0 flex-1">
        <ConsoleView state={state} onInput={(v) => runner.provideInput(v)} showTitle={false} />
      </div>
    </div>
  );

  const ctx = () => ({
    code,
    cursorLine: editor.current?.cursorLine() ?? 1,
    errors,
    memory: state.memory,
    exercise,
    hintsShown,
  });

  return (
    <div ref={container} className={`flex min-h-0 flex-col bg-white dark:bg-night-900 ${fullscreen ? 'fixed inset-0 z-40' : 'h-full'}`}>
      {toolbar}
      {mobileMenu}
      <ShortcutBar editor={editor} disabled={active} />
      {desktop ? (
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.3fr)_minmax(340px,1fr)]">
          {editorPane}
          <div className="flex min-h-0 flex-col border-l border-slate-200 dark:border-night-700">
            {(state.mode === 'step' && state.status !== 'idle') || state.explanation ? (
              <div className="h-[30%] min-h-36 border-b border-slate-200 dark:border-night-700">
                <ExplanationView state={state} code={code} />
              </div>
            ) : null}
            <div className="min-h-0 flex-1 border-b border-slate-200 dark:border-night-700">
              <MemoryView memory={state.memory} />
            </div>
            <div className="min-h-0 flex-1">{consolePanel(true)}</div>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className={`flex min-h-0 flex-col ${panelOpen ? 'h-[58%]' : 'flex-1'}`}>{editorPane}</div>
          <div className={`flex min-h-0 flex-col border-t border-slate-200 dark:border-night-700 ${panelOpen ? 'flex-1' : ''}`}>
            <div className="flex items-center border-b border-slate-200 bg-slate-50 dark:border-night-700 dark:bg-night-800" role="tablist">
              {(
                [
                  ['console', 'Console', <Terminal size={14} key="c" />],
                  ['memoire', 'Mémoire', <Cpu size={14} key="m" />],
                  ['pas', 'Pas à pas', <Lightbulb size={14} key="p" />],
                ] as [MobileTab, string, ReactNode][]
              ).map(([id, label, icon]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => {
                    setTab(id);
                    setPanelOpen(true);
                  }}
                  className={`flex flex-1 items-center justify-center gap-1.5 py-2 text-xs font-semibold ${tab === id && panelOpen ? 'border-b-2 border-orange text-ait-900 dark:text-white' : 'text-slate-500'}`}
                >
                  {icon}
                  {label}
                  {id === 'console' && state.status === 'waiting-input' && <span className="h-2 w-2 rounded-full bg-orange" />}
                  {id === 'console' && errors.length > 0 && <span className="h-2 w-2 rounded-full bg-red-500" />}
                </button>
              ))}
              <button className="px-3 py-2 text-slate-500" onClick={() => setPanelOpen((o) => !o)} aria-label={panelOpen ? 'Réduire le panneau' : 'Agrandir le panneau'}>
                {panelOpen ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
              </button>
            </div>
            {panelOpen && (
              <div className="min-h-0 flex-1">
                {tab === 'console' && consolePanel(false)}
                {tab === 'memoire' && <MemoryView memory={state.memory} showTitle={false} />}
                {tab === 'pas' && (
                  <div className="flex h-full min-h-0 flex-col">
                    <div className="min-h-0 flex-1">
                      <ExplanationView state={state} code={code} showTitle={false} />
                    </div>
                    {state.memory.length > 0 && (
                      <div className="max-h-[45%] min-h-0 border-t border-slate-200 dark:border-night-700">
                        <MemoryView memory={state.memory} showTitle={false} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <AssistantPanel open={assistantOpen} onClose={() => setAssistantOpen(false)} getContext={ctx} onHintShown={onHintShown} />
    </div>
  );
}
