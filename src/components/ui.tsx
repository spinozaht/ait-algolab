/** Petits composants d'interface réutilisables. */
import { Fragment, useEffect, type ReactNode } from 'react';
import { X, Play } from 'lucide-react';
import { highlightSegments } from '@/editor/algoLanguage';
import { useToasts } from '@/store/toast';

/** Rendu d'un mini-markdown : paragraphes, listes, **gras**, `code`. */
export function Markdown({ text, className = '' }: { text: string; className?: string }) {
  const blocks = text.split(/\n\s*\n/);
  return (
    <div className={`prose-algo ${className}`}>
      {blocks.map((b, i) => {
        const lines = b.split('\n');
        if (lines.every((l) => /^\s*-\s+/.test(l))) return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*-\s+/, ''))}</li>)}</ul>;
        if (lines.every((l) => /^\s*\d+\.\s+/.test(l))) return <ol key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*\d+\.\s+/, ''))}</li>)}</ol>;
        return <p key={i}>{lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l)}</Fragment>)}</p>;
      })}
    </div>
  );
}

function inline(s: string): ReactNode[] {
  const parts = s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('`') && p.endsWith('`')) return <code key={i}>{p.slice(1, -1)}</code>;
    return <Fragment key={i}>{p}</Fragment>;
  });
}

/** Extrait de code coloré (lecture seule). */
export function CodeBlock({ code, onTry, lineNumbers = false, highlightLines, onLineClick, className = '' }: {
  code: string;
  onTry?: () => void;
  lineNumbers?: boolean;
  highlightLines?: Set<number>;
  onLineClick?: (line: number) => void;
  className?: string;
}) {
  const lines = code.split('\n');
  return (
    <div className={`overflow-hidden rounded-xl border border-night-700 bg-[#0d1726] ${className}`}>
      <pre className="overflow-x-auto p-3 font-mono text-[13px] leading-relaxed text-slate-100 sm:text-sm">
        {lines.map((l, i) => {
          const n = i + 1;
          const hl = highlightLines?.has(n);
          return (
            <div
              key={i}
              onClick={onLineClick ? () => onLineClick(n) : undefined}
              className={`${onLineClick ? 'cursor-pointer rounded hover:bg-white/5' : ''} ${hl ? 'rounded bg-orange/25 ring-1 ring-orange/60' : ''} -mx-1 px-1`}
            >
              {lineNumbers && <span className="mr-3 inline-block w-5 select-none text-right text-slate-500">{n}</span>}
              {highlightSegments(l).map((seg, j) => (
                <span key={j} className={seg.cls === 'plain' ? '' : `tok-${seg.cls}`}>{seg.text}</span>
              ))}
              {l === '' && ' '}
            </div>
          );
        })}
      </pre>
      {onTry && (
        <div className="flex justify-end border-t border-night-700 bg-night-900 px-2 py-1.5">
          <button onClick={onTry} className="inline-flex items-center gap-1.5 rounded-md bg-orange px-2.5 py-1 text-xs font-semibold text-white hover:bg-orange-600">
            <Play size={13} /> Essayer dans le simulateur
          </button>
        </div>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className={`card max-h-[90vh] w-full overflow-y-auto rounded-b-none p-5 sm:rounded-xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ait-900 dark:text-white">{title}</h2>
          <button onClick={onClose} className="btn-ghost p-1.5" aria-label="Fermer">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toasts() {
  const { toasts, dismiss } = useToasts();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3" aria-live="polite">
      {toasts.map((t) => (
        <button
          key={t.id}
          onClick={() => dismiss(t.id)}
          className={`pointer-events-auto rounded-full px-4 py-2 text-sm font-medium shadow-lg ${
            t.tone === 'xp' ? 'bg-orange text-white' : t.tone === 'badge' ? 'bg-ait-900 text-white' : t.tone === 'error' ? 'bg-red-600 text-white' : t.tone === 'success' ? 'bg-emerald-600 text-white' : 'bg-white text-ink dark:bg-night-800 dark:text-white'
          }`}
        >
          {t.text}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle, icon, actions }: { title: string; subtitle?: string; icon?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {icon && <div className="mt-0.5 rounded-xl bg-ait-900 p-2.5 text-white">{icon}</div>}
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ait-900 dark:text-white">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>}
        </div>
      </div>
      {actions}
    </div>
  );
}

export function ProgressBar({ value, className = '', color = 'bg-orange' }: { value: number; className?: string; color?: string }) {
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-night-700 ${className}`} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }} />
    </div>
  );
}

export function Stars({ n }: { n: number }) {
  return (
    <span className="text-orange" aria-label={`Difficulté ${n} sur 3`}>
      {'★'.repeat(n)}
      <span className="text-slate-300 dark:text-night-700">{'★'.repeat(3 - n)}</span>
    </span>
  );
}
