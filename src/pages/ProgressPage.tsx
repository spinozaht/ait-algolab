/** Tableau de bord de progression : niveau, badges, leçons, exercices, notions maîtrisées et erreurs fréquentes. */
import { TrendingUp, Trophy, CircleCheck, CircleDot, CircleAlert, Circle, ArrowRight, Play, Footprints, Save } from 'lucide-react';
import { useProgress, levelInfo, BADGES, conceptStats, recommendations, type ConceptStat } from '@/store/progress';
import { LESSONS, LEVELS } from '@/data/curriculum';
import { EXERCISES, PROJECTS } from '@/data/exercises';
import { ERROR_LABELS, type ErrorCode } from '@/engine/errors';
import { GAMES } from '@/quest/games';
import { navigate } from '@/lib/router';
import { PageHeader, ProgressBar } from '@/components/ui';

const STATUS: Record<ConceptStat['status'], { label: string; cls: string; icon: typeof Circle }> = {
  maitrisee: { label: 'Maîtrisée', cls: 'text-emerald-600 dark:text-emerald-400', icon: CircleCheck },
  'en-cours': { label: 'En cours', cls: 'text-ait-700 dark:text-sky-300', icon: CircleDot },
  'a-revoir': { label: 'À revoir', cls: 'text-orange', icon: CircleAlert },
  'non-commencee': { label: 'Pas commencée', cls: 'text-slate-400', icon: Circle },
};

export function ProgressPage() {
  const p = useProgress();
  const info = levelInfo(p.xp);
  const exStats = EXERCISES.map((e) => p.exercises[e.id]);
  const solved = exStats.filter((e) => e?.status === 'reussi').length;
  const inProgress = exStats.filter((e) => e && e.status !== 'reussi' && e.attempts > 0).length;
  const attempts = Object.values(p.exercises).reduce((n, e) => n + e.attempts, 0);
  const projectsDone = PROJECTS.filter((x) => p.exercises[x.id]?.status === 'reussi').length;
  const stats = conceptStats(p);
  const recs = recommendations(p, 4);
  const errors = Object.entries(p.errors)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const maxErr = errors[0]?.[1] ?? 1;

  return (
    <div className="space-y-6">
      <PageHeader icon={<TrendingUp size={22} />} title="Ma progression" subtitle="Les points récompensent la compréhension et la persévérance, jamais la vitesse." />

      <section className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <div className="card p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ait-900 text-xl font-bold text-white">{info.level}</div>
            <div className="flex-1">
              <div className="text-sm text-slate-500">Niveau {info.level}</div>
              <div className="text-xl font-bold text-ait-900 dark:text-white">{info.name}</div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-orange">{p.xp}</div>
              <div className="text-xs text-slate-500">XP</div>
            </div>
          </div>
          <ProgressBar value={info.progress} className="mt-4" />
          <div className="mt-1 text-xs text-slate-500">Encore {info.needed - info.current} XP pour atteindre le niveau suivant.</div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
            <Mini icon={<Play size={14} />} n={p.runs} label="exécutions" />
            <Mini icon={<Footprints size={14} />} n={p.stepRuns} label="pas à pas" />
            <Mini icon={<Save size={14} />} n={p.savedPrograms} label="programmes" />
          </div>
        </div>
        <div className="card p-5">
          <h2 className="mb-3 font-semibold text-ait-900 dark:text-white">Exercices</h2>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Big n={solved} label="réussis" cls="text-emerald-600 dark:text-emerald-400" />
            <Big n={inProgress} label="en cours" cls="text-ait-700 dark:text-sky-300" />
            <Big n={attempts} label="tentatives" cls="text-slate-700 dark:text-slate-200" />
          </div>
          <ProgressBar value={solved / EXERCISES.length} className="mt-4" color="bg-emerald-500" />
          <div className="mt-1 text-xs text-slate-500">
            {solved} / {EXERCISES.length} exercices · {projectsDone} / {PROJECTS.length} projets pratiques
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-semibold text-ait-900 dark:text-white">Leçons terminées</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {LEVELS.map((lv) => {
            const ls = LESSONS.filter((l) => l.level === lv.level);
            const n = ls.filter((l) => p.lessons[l.id]).length;
            return (
              <div key={lv.level}>
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{lv.title}</span>
                  <span className="text-slate-500">
                    {n}/{ls.length}
                  </span>
                </div>
                <ProgressBar value={n / ls.length} className="mt-1" color="bg-ait-700" />
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 font-semibold text-ait-900 dark:text-white">Notions</h2>
          <ul className="space-y-2">
            {stats
              .filter((s) => s.total > 0)
              .map((s) => {
                const st = STATUS[s.status];
                const Icon = st.icon;
                return (
                  <li key={s.id} className="flex items-center gap-2 text-sm">
                    <Icon size={16} className={`shrink-0 ${st.cls}`} />
                    <span className="flex-1">{s.label}</span>
                    <span className="text-xs text-slate-500">
                      {s.solved}/{s.total}
                    </span>
                    <span className={`w-24 text-right text-xs font-medium ${st.cls}`}>{st.label}</span>
                  </li>
                );
              })}
          </ul>
        </div>
        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="mb-3 font-semibold text-ait-900 dark:text-white">Erreurs fréquentes</h2>
            {errors.length === 0 ? (
              <p className="text-sm text-slate-500">Aucune erreur enregistrée pour l’instant. Les erreurs servent à apprendre : n’aie pas peur d’essayer !</p>
            ) : (
              <ul className="space-y-2">
                {errors.map(([code, n]) => (
                  <li key={code} className="text-sm">
                    <div className="flex justify-between">
                      <span>{ERROR_LABELS[code as ErrorCode] ?? code}</span>
                      <span className="text-xs text-slate-500">{n}×</span>
                    </div>
                    <ProgressBar value={n / maxErr} className="mt-1" />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card p-5">
            <h2 className="mb-3 font-semibold text-ait-900 dark:text-white">Exercices recommandés</h2>
            {recs.length === 0 ? (
              <p className="text-sm text-slate-500">Bravo, tu as tout réussi !</p>
            ) : (
              <ul className="space-y-1">
                {recs.map((e) => (
                  <li key={e.id}>
                    <button onClick={() => navigate(`/exercices/${e.id}`)} className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-night-800">
                      <span className="truncate">
                        {e.kind === 'projet' ? 'Projet' : `${e.num}.`} {e.title.replace(/^Projet : /, '')}
                      </span>
                      <ArrowRight size={14} className="shrink-0 text-ait-700" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-semibold text-ait-900 dark:text-white">Variable Quest</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {GAMES.map((g) => {
            const s = p.games[g.id];
            return (
              <button key={g.id} onClick={() => navigate(`/quest/${g.id}`)} className="rounded-lg border border-slate-200 p-3 text-left text-sm hover:border-ait-700 dark:border-night-700">
                <div className="font-medium">{g.title}</div>
                <div className="text-xs text-slate-500">{s ? `${s.correct} bonne(s) réponse(s) sur ${s.played} · meilleure série ${s.bestStreak}` : 'Pas encore joué'}</div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-ait-900 dark:text-white">
          <Trophy size={18} className="text-orange" /> Badges ({Object.keys(p.badges).length} / {BADGES.length})
        </h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {BADGES.map((b) => {
            const got = p.badges[b.id];
            return (
              <div key={b.id} className={`flex items-center gap-3 rounded-lg border p-3 ${got ? 'border-orange/40 bg-orange-50 dark:bg-orange/10' : 'border-slate-200 opacity-60 dark:border-night-700'}`}>
                <span className={`text-2xl ${got ? '' : 'grayscale'}`} aria-hidden="true">
                  {b.icon}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{b.title}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">{b.description}</div>
                  {got && <div className="text-[11px] text-orange-600 dark:text-orange">Obtenu le {new Date(got).toLocaleDateString('fr-FR')}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Mini({ icon, n, label }: { icon: React.ReactNode; n: number; label: string }) {
  return (
    <div className="rounded-lg bg-slate-50 p-2 dark:bg-night-800">
      <div className="flex items-center justify-center gap-1 font-semibold text-ait-900 dark:text-white">
        {icon} {n}
      </div>
      <div className="text-slate-500">{label}</div>
    </div>
  );
}

function Big({ n, label, cls }: { n: number; label: string; cls: string }) {
  return (
    <div>
      <div className={`text-2xl font-bold ${cls}`}>{n}</div>
      <div className="text-xs text-slate-500">{label}</div>
    </div>
  );
}
