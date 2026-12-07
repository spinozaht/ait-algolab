/** Parcours d'apprentissage : liste des niveaux/modules et page de leçon avec quiz. */
import { useState } from 'react';
import { GraduationCap, Lock, CircleCheck, ChevronLeft, ChevronRight, Target, ListChecks } from 'lucide-react';
import { LESSONS, LEVELS, lessonById, type Lesson } from '@/data/curriculum';
import { ALL_EXERCISES } from '@/data/exercises';
import { useProgress } from '@/store/progress';
import { useSettings } from '@/store/settings';
import { navigate } from '@/lib/router';
import { openInSimulator } from '@/store/simulator';
import { CodeBlock, Markdown, PageHeader, ProgressBar, Stars } from '@/components/ui';

export function useLessonUnlocked() {
  const lessons = useProgress((s) => s.lessons);
  const unlockAll = useSettings((s) => s.unlockAll);
  return (id: string) => {
    if (unlockAll) return true;
    const i = LESSONS.findIndex((l) => l.id === id);
    return i <= 0 || !!lessons[LESSONS[i - 1].id];
  };
}

export function LearnPage() {
  const done = useProgress((s) => s.lessons);
  const unlocked = useLessonUnlocked();
  return (
    <div>
      <PageHeader icon={<GraduationCap size={22} />} title="Apprentissage" subtitle="Un parcours progressif, pensé pour ceux qui découvrent l’informatique. Chaque leçon débloque la suivante." />
      <div className="space-y-8">
        {LEVELS.map((lv) => {
          const lessons = LESSONS.filter((l) => l.level === lv.level);
          const n = lessons.filter((l) => done[l.id]).length;
          return (
            <section key={lv.level}>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-ait-900 dark:text-white">{lv.title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{lv.description}</p>
                </div>
                <div className="w-40 text-right text-xs text-slate-500">
                  {n} / {lessons.length} modules
                  <ProgressBar value={n / lessons.length} className="mt-1" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {lessons.map((l) => {
                  const open = unlocked(l.id);
                  const isDone = !!done[l.id];
                  return (
                    <button
                      key={l.id}
                      disabled={!open}
                      onClick={() => navigate(`/apprentissage/${l.id}`)}
                      className={`card flex gap-3 p-4 text-left transition ${open ? 'hover:border-ait-700 hover:shadow-md' : 'opacity-60'}`}
                    >
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${isDone ? 'bg-emerald-500 text-white' : open ? 'bg-ait-900 text-white' : 'bg-slate-200 text-slate-500 dark:bg-night-700'}`}>
                        {isDone ? <CircleCheck size={20} /> : open ? l.module : <Lock size={16} />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-orange">Module {l.module}</div>
                        <div className="font-semibold text-ait-900 dark:text-white">{l.title}</div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">{open ? l.summary : 'Termine le module précédent pour débloquer celui-ci.'}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function LessonPage({ id }: { id: string }) {
  const lesson = lessonById(id);
  const unlocked = useLessonUnlocked();
  if (!lesson) return <p>Leçon introuvable.</p>;
  if (!unlocked(id))
    return (
      <div className="card p-6 text-center">
        <Lock className="mx-auto mb-2 text-slate-400" />
        <p>Cette leçon est encore verrouillée. Termine d’abord le module précédent.</p>
        <button className="btn-primary mt-4" onClick={() => navigate('/apprentissage')}>
          Retour au parcours
        </button>
      </div>
    );
  return <LessonView key={id} lesson={lesson} />;
}

function LessonView({ lesson }: { lesson: Lesson }) {
  const done = useProgress((s) => !!s.lessons[lesson.id]);
  const exProgress = useProgress((s) => s.exercises);
  const completeLesson = useProgress((s) => s.completeLesson);
  const [answers, setAnswers] = useState<(number | null)[]>(lesson.quiz.map(() => null));
  const idx = LESSONS.findIndex((l) => l.id === lesson.id);
  const prev = LESSONS[idx - 1];
  const next = LESSONS[idx + 1];
  const exercises = ALL_EXERCISES.filter((e) => e.lesson === lesson.id);
  const allCorrect = answers.every((a, i) => a === lesson.quiz[i].answer);

  return (
    <article className="mx-auto max-w-3xl">
      <button onClick={() => navigate('/apprentissage')} className="btn-ghost -ml-2 mb-2 px-2 text-xs">
        <ChevronLeft size={14} /> Parcours
      </button>
      <div className="mb-1 text-sm font-semibold text-orange">
        Niveau {lesson.level} · Module {lesson.module}
      </div>
      <h1 className="text-2xl font-bold text-ait-900 sm:text-3xl dark:text-white">{lesson.title}</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">{lesson.summary}</p>

      <div className="card mt-5 p-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-ait-900 dark:text-sky-200">
          <Target size={16} className="text-orange" /> Objectifs
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {lesson.objectives.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
      </div>

      {lesson.sections.map((s, i) => (
        <section key={i} className="mt-7">
          <h2 className="mb-2 text-lg font-semibold text-ait-900 dark:text-white">
            {i + 1}. {s.title}
          </h2>
          <Markdown text={s.body} className="text-[15px]" />
          {s.code && (
            <div className="mt-3">
              <CodeBlock code={s.code} onTry={() => openInSimulator(s.code!)} lineNumbers />
              {s.inputs && <p className="mt-1 text-xs text-slate-500">Valeurs à essayer quand le programme te les demande : {s.inputs.join(', ')}</p>}
            </div>
          )}
        </section>
      ))}

      <section className="card mt-8 p-5">
        <h2 className="mb-1 text-lg font-semibold text-ait-900 dark:text-white">Vérifie ta compréhension</h2>
        <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">Réponds correctement à toutes les questions pour terminer le module.</p>
        <div className="space-y-5">
          {lesson.quiz.map((q, qi) => {
            const a = answers[qi];
            return (
              <div key={qi}>
                <p className="mb-2 font-medium">
                  {qi + 1}. {q.q}
                </p>
                <div className="flex flex-wrap gap-2">
                  {q.options.map((o, oi) => {
                    const chosen = a === oi;
                    const cls = chosen ? (oi === q.answer ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200' : 'border-red-400 bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-200') : 'border-slate-300 bg-white hover:border-ait-700 dark:border-night-700 dark:bg-night-900';
                    return (
                      <button key={oi} onClick={() => setAnswers((arr) => arr.map((x, k) => (k === qi ? oi : x)))} className={`btn border ${cls}`}>
                        {o}
                      </button>
                    );
                  })}
                </div>
                {a !== null && (
                  <p className={`mt-2 text-sm ${a === q.answer ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'}`}>
                    {a === q.answer ? '✅ Bonne réponse. ' : '❌ Ce n’est pas la bonne réponse. Réessaie ! '}
                    {a === q.answer && q.explain}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-5">
          {done ? (
            <p className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-300">
              <CircleCheck size={18} /> Module terminé
            </p>
          ) : (
            <button className="btn-orange" disabled={!allCorrect} onClick={() => completeLesson(lesson.id)}>
              <CircleCheck size={16} /> Terminer le module (+20 XP)
            </button>
          )}
        </div>
      </section>

      {exercises.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-ait-900 dark:text-white">
            <ListChecks size={18} className="text-orange" /> Exercices de ce module
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {exercises.map((e) => (
              <button key={e.id} onClick={() => navigate(`/exercices/${e.id}`)} className="card flex items-center justify-between gap-2 p-3 text-left hover:border-ait-700">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {e.kind === 'projet' ? 'Projet' : `${e.num}.`} {e.title.replace(/^Projet : /, '')}
                  </span>
                  <Stars n={e.difficulty} />
                </span>
                {exProgress[e.id]?.status === 'reussi' && <CircleCheck size={18} className="shrink-0 text-emerald-500" />}
              </button>
            ))}
          </div>
        </section>
      )}

      <nav className="mt-10 flex justify-between gap-2 border-t border-slate-200 pt-4 dark:border-night-700">
        {prev ? (
          <button className="btn-ghost" onClick={() => navigate(`/apprentissage/${prev.id}`)}>
            <ChevronLeft size={16} /> {prev.title}
          </button>
        ) : (
          <span />
        )}
        {next && (
          <button className="btn-primary" onClick={() => navigate(`/apprentissage/${next.id}`)} disabled={!done && !useSettings.getState().unlockAll}>
            {next.title} <ChevronRight size={16} />
          </button>
        )}
      </nav>
    </article>
  );
}
