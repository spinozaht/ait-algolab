/** Accueil : point de départ, prochaine leçon, exercice recommandé et installation sur Android. */
import { CodeXml, GraduationCap, ListChecks, Gamepad2, ArrowRight, Smartphone, Download, Trophy, Flame } from 'lucide-react';
import { Logo } from '@/components/Layout';
import { CodeBlock, ProgressBar } from '@/components/ui';
import { navigate } from '@/lib/router';
import { useProgress, levelInfo, recommendations } from '@/store/progress';
import { LESSONS } from '@/data/curriculum';
import { EXERCISES } from '@/data/exercises';
import { openInSimulator } from '@/store/simulator';
import { isNative } from '@/lib/platform';
import { useInstall, promptInstall, isStandalone } from '@/lib/install';

const DEMO = `Algorithme Decouverte

Variables
    a, b : entier;

Début
    a ← 2;
    b ← a + 3;
    a ← 10;
    Afficher("a = ", a, " et b = ", b);
Fin`;

export function HomePage() {
  const p = useProgress();
  const info = levelInfo(p.xp);
  const nextLesson = LESSONS.find((l) => !p.lessons[l.id]);
  const solved = EXERCISES.filter((e) => p.exercises[e.id]?.status === 'reussi').length;
  const rec = recommendations(p, 1)[0];
  const installEvent = useInstall((s) => s.event);
  const showInstall = !isNative() && !isStandalone();

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl bg-ait-900 text-white shadow-sm">
        <div className="grid gap-6 p-6 sm:p-8 md:grid-cols-[1.1fr_1fr] md:items-center">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <Logo size={48} />
              <div>
                <div className="text-xl font-bold">AIT AlgoLab</div>
                <div className="text-xs text-sky-200">by Azonips Institute of Technology</div>
              </div>
            </div>
            <h1 className="text-3xl font-bold leading-tight sm:text-4xl">
              Apprendre, comprendre <span className="text-orange">et programmer.</span>
            </h1>
            <p className="mt-3 max-w-md text-sky-100">
              Écris tes premiers algorithmes en français, exécute-les pas à pas et regarde la mémoire de l’ordinateur changer sous tes yeux.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button onClick={() => navigate(nextLesson ? `/apprentissage/${nextLesson.id}` : '/apprentissage')} className="btn-orange px-4 py-2.5">
                <GraduationCap size={18} /> {Object.keys(p.lessons).length ? 'Continuer le cours' : 'Commencer le cours'}
              </button>
              <button onClick={() => navigate('/simulateur')} className="btn border border-white/30 px-4 py-2.5 text-white hover:bg-white/10">
                <CodeXml size={18} /> Ouvrir le simulateur
              </button>
            </div>
          </div>
          <div className="hidden md:block">
            <CodeBlock code={DEMO} onTry={() => openInSimulator(DEMO)} lineNumbers />
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Trophy size={16} className="text-orange" /> Niveau {info.level}
          </div>
          <div className="mt-1 text-xl font-bold text-ait-900 dark:text-white">{info.name}</div>
          <ProgressBar value={info.progress} className="mt-2" />
          <div className="mt-1 text-xs text-slate-500">
            {p.xp} XP · encore {info.needed - info.current} XP pour le niveau suivant
          </div>
        </div>
        <div className="card p-4">
          <div className="text-sm text-slate-500">Leçons terminées</div>
          <div className="mt-1 text-2xl font-bold text-ait-900 dark:text-white">
            {Object.keys(p.lessons).length}
            <span className="text-base font-medium text-slate-400"> / {LESSONS.length}</span>
          </div>
          <ProgressBar value={Object.keys(p.lessons).length / LESSONS.length} className="mt-2" color="bg-ait-700" />
        </div>
        <div className="card p-4">
          <div className="text-sm text-slate-500">Exercices réussis</div>
          <div className="mt-1 text-2xl font-bold text-ait-900 dark:text-white">
            {solved}
            <span className="text-base font-medium text-slate-400"> / {EXERCISES.length}</span>
          </div>
          <ProgressBar value={solved / EXERCISES.length} className="mt-2" color="bg-emerald-500" />
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Flame size={16} className="text-orange" /> Badges
          </div>
          <div className="mt-1 text-2xl font-bold text-ait-900 dark:text-white">{Object.keys(p.badges).length}</div>
          <button onClick={() => navigate('/progression')} className="mt-1 text-xs font-medium text-ait-700 hover:underline dark:text-sky-300">
            Voir ma progression →
          </button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {nextLesson && (
          <ActionCard
            icon={<GraduationCap />}
            label={`Leçon suivante · Niveau ${nextLesson.level}`}
            title={nextLesson.title}
            text={nextLesson.summary}
            onClick={() => navigate(`/apprentissage/${nextLesson.id}`)}
          />
        )}
        {rec && <ActionCard icon={<ListChecks />} label="Exercice recommandé" title={`${rec.num}. ${rec.title}`} text={rec.instruction} onClick={() => navigate(`/exercices/${rec.id}`)} />}
        <ActionCard icon={<Gamepad2 />} label="Variable Quest" title="Apprendre en jouant" text="7 mini-jeux pour maîtriser les variables, la mémoire et la syntaxe sans écrire de longs programmes." onClick={() => navigate('/quest')} />
      </section>

      {showInstall && (
        <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <div className="rounded-xl bg-orange-50 p-3 text-orange dark:bg-orange/15">
            <Smartphone size={28} />
          </div>
          <div className="flex-1">
            <h2 className="font-semibold text-ait-900 dark:text-white">Installe AIT AlgoLab sur ton téléphone</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">Une fois installée, l’application fonctionne sans connexion Internet.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {installEvent && (
              <button className="btn-primary" onClick={() => promptInstall()}>
                <Download size={16} /> Installer maintenant
              </button>
            )}
            <a className="btn-orange" href="../#telecharger">
              <Smartphone size={16} /> Télécharger l’APK Android
            </a>
          </div>
        </section>
      )}
    </div>
  );
}

function ActionCard({ icon, label, title, text, onClick }: { icon: React.ReactNode; label: string; title: string; text: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="card group flex flex-col p-5 text-left transition hover:border-ait-700 hover:shadow-md">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-orange">
        <span className="[&>svg]:h-4 [&>svg]:w-4">{icon}</span>
        {label}
      </div>
      <div className="font-semibold text-ait-900 dark:text-white">{title}</div>
      <p className="mt-1 line-clamp-3 flex-1 text-sm text-slate-600 dark:text-slate-400">{text}</p>
      <div className="mt-3 flex items-center gap-1 text-sm font-medium text-ait-700 dark:text-sky-300">
        Y aller <ArrowRight size={14} className="transition group-hover:translate-x-0.5" />
      </div>
    </button>
  );
}
