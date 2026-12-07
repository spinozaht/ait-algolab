/** Assistant pédagogique : guide l'élève sans écrire le programme à sa place. */
import { useState } from 'react';
import { Bot, MessageCircleQuestion, Lightbulb, TriangleAlert, BookOpen, Cpu, Dumbbell, HelpCircle } from 'lucide-react';
import { assistant, type AssistantAction, type AssistantContext, type AssistantReply } from '@/assistant/assistant';
import { CodeBlock, Modal } from './ui';
import { navigate } from '@/lib/router';

const ACTIONS: { id: AssistantAction; label: string; icon: React.ReactNode }[] = [
  { id: 'expliquer-instruction', label: 'Expliquer la ligne du curseur', icon: <HelpCircle size={16} /> },
  { id: 'expliquer-erreur', label: 'Expliquer mon erreur', icon: <TriangleAlert size={16} /> },
  { id: 'indice', label: 'Donne-moi un indice', icon: <Lightbulb size={16} /> },
  { id: 'concept', label: 'Explique la notion avec un exemple', icon: <BookOpen size={16} /> },
  { id: 'memoire', label: 'Aide-moi à comprendre la mémoire', icon: <Cpu size={16} /> },
  { id: 'question', label: 'Pose-moi une question', icon: <MessageCircleQuestion size={16} /> },
  { id: 'exercice-similaire', label: 'Propose un exercice similaire', icon: <Dumbbell size={16} /> },
];

export function AssistantPanel({ open, onClose, getContext, onHintShown }: { open: boolean; onClose: () => void; getContext: () => AssistantContext; onHintShown?: () => void }) {
  const [reply, setReply] = useState<AssistantReply | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const ask = async (a: AssistantAction) => {
    setBusy(true);
    setChosen(null);
    try {
      const ctx = getContext();
      setReply(await assistant.ask(a, ctx));
      if (a === 'indice' && ctx.exercise) onHintShown?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Assistant pédagogique" wide>
      <div className="mb-3 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
        <Bot size={18} className="text-orange" />
        Je t’aide à comprendre, sans écrire le programme à ta place. Que veux-tu ?
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {ACTIONS.map((a) => (
          <button key={a.id} onClick={() => ask(a.id)} disabled={busy} className="btn-outline justify-start text-left">
            <span className="text-ait-700 dark:text-sky-300">{a.icon}</span>
            {a.label}
          </button>
        ))}
      </div>
      {reply && (
        <div className="mt-4 rounded-xl border border-ait-100 bg-ait-50 p-4 dark:border-night-700 dark:bg-night-800">
          <h3 className="mb-2 font-semibold text-ait-900 dark:text-sky-200">{reply.title}</h3>
          <div className="space-y-2 text-sm leading-relaxed">
            {reply.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          {reply.code && <CodeBlock code={reply.code} className="mt-3" />}
          {reply.question && (
            <div className="mt-3 space-y-2">
              <p className="font-medium">{reply.question.q}</p>
              <div className="flex flex-wrap gap-2">
                {reply.question.options.map((o, i) => (
                  <button
                    key={i}
                    onClick={() => setChosen(i)}
                    className={`btn border ${chosen === null ? 'border-slate-300 bg-white dark:border-night-700 dark:bg-night-900' : i === reply.question!.answer ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200' : chosen === i ? 'border-red-400 bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-200' : 'border-slate-200 opacity-60 dark:border-night-700'}`}
                  >
                    {o}
                  </button>
                ))}
              </div>
              {chosen !== null && (
                <p className="text-sm">
                  {chosen === reply.question.answer ? '✅ Bravo ! ' : '❌ Pas tout à fait. '}
                  {reply.question.explain}
                </p>
              )}
            </div>
          )}
          {reply.exerciseId && (
            <button
              className="btn-orange mt-3"
              onClick={() => {
                onClose();
                navigate(`/exercices/${reply.exerciseId}`);
              }}
            >
              Ouvrir l’exercice
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}
