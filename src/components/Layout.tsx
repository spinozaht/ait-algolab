/** Structure de l'application : navigation latérale (ordinateur) ou barre inférieure (téléphone). */
import { useState, type ReactNode } from 'react';
import {
  House, CodeXml, GraduationCap, ListChecks, Gamepad2, FolderOpen, TrendingUp, BookOpen, Sun, Moon, Settings, Ellipsis, Smartphone,
} from 'lucide-react';
import { navigate } from '@/lib/router';
import { useSettings } from '@/store/settings';
import { useProgress, levelInfo } from '@/store/progress';
import { Modal, ProgressBar } from './ui';
import { isNative } from '@/lib/platform';

export const NAV = [
  { path: 'accueil', label: 'Accueil', icon: House },
  { path: 'simulateur', label: 'Simulateur', icon: CodeXml },
  { path: 'apprentissage', label: 'Apprentissage', icon: GraduationCap },
  { path: 'exercices', label: 'Exercices', icon: ListChecks },
  { path: 'quest', label: 'Variable Quest', icon: Gamepad2 },
  { path: 'programmes', label: 'Mes programmes', icon: FolderOpen },
  { path: 'progression', label: 'Ma progression', icon: TrendingUp },
  { path: 'documentation', label: 'Documentation', icon: BookOpen },
] as const;

const MOBILE_MAIN = ['simulateur', 'apprentissage', 'exercices', 'quest'];

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#013B83" />
      <path d="M40 22 L24 32 L40 42" fill="none" stroke="#FB6700" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M26 32 H50" stroke="#FB6700" strokeWidth="6" strokeLinecap="round" />
      <circle cx="16" cy="32" r="4" fill="#FFFFFF" />
    </svg>
  );
}

function XpChip() {
  const xp = useProgress((s) => s.xp);
  const info = levelInfo(xp);
  return (
    <button onClick={() => navigate('/progression')} className="flex items-center gap-2 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-600 dark:bg-orange/15 dark:text-orange" title="Ma progression">
      <span>Niv. {info.level}</span>
      <span className="text-slate-500 dark:text-slate-300">{xp} XP</span>
    </button>
  );
}

export function Layout({ route, children, fullBleed }: { route: string; children: ReactNode; fullBleed?: boolean }) {
  const { theme, toggleTheme } = useSettings();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const xp = useProgress((s) => s.xp);
  const info = levelInfo(xp);

  return (
    <div className="flex h-full">
      {/* Navigation latérale (écrans larges) */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex dark:border-night-700 dark:bg-night-900">
        <button onClick={() => navigate('/accueil')} className="flex items-center gap-3 px-4 py-4 text-left">
          <Logo />
          <div>
            <div className="text-base font-bold leading-tight text-ait-900 dark:text-white">AIT AlgoLab</div>
            <div className="text-[11px] leading-tight text-slate-500">by Azonips Institute of Technology</div>
          </div>
        </button>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2" aria-label="Navigation principale">
          {NAV.map((n) => {
            const Icon = n.icon;
            const activeItem = route === n.path;
            return (
              <button
                key={n.path}
                onClick={() => navigate(`/${n.path}`)}
                aria-current={activeItem ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${activeItem ? 'bg-ait-900 text-white' : 'text-slate-700 hover:bg-ait-50 dark:text-slate-300 dark:hover:bg-night-800'}`}
              >
                <Icon size={18} className={activeItem ? 'text-orange' : ''} />
                {n.label}
              </button>
            );
          })}
        </nav>
        <div className="space-y-3 border-t border-slate-200 p-3 dark:border-night-700">
          <button onClick={() => navigate('/progression')} className="block w-full text-left">
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-semibold text-ait-900 dark:text-white">
                Niveau {info.level} · {info.name}
              </span>
              <span className="text-slate-500">{xp} XP</span>
            </div>
            <ProgressBar value={info.progress} />
          </button>
          <div className="flex gap-1">
            <button onClick={toggleTheme} className="btn-ghost flex-1" aria-label="Changer de thème">
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              {theme === 'dark' ? 'Clair' : 'Sombre'}
            </button>
            <button onClick={() => setSettingsOpen(true)} className="btn-ghost flex-1" aria-label="Paramètres">
              <Settings size={16} /> Réglages
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* En-tête mobile */}
        <header className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 lg:hidden dark:border-night-700 dark:bg-night-900" style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}>
          <button onClick={() => navigate('/accueil')} className="flex items-center gap-2">
            <Logo size={30} />
            <span className="font-bold text-ait-900 dark:text-white">AIT AlgoLab</span>
          </button>
          <div className="ml-auto flex items-center gap-1">
            <XpChip />
            <button onClick={toggleTheme} className="btn-ghost p-2" aria-label="Changer de thème">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        <main id="main-scroll" className={`min-h-0 flex-1 ${fullBleed ? 'overflow-hidden' : 'overflow-y-auto'}`}>
          {fullBleed ? children : <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8">{children}</div>}
        </main>

        {/* Barre de navigation inférieure (téléphone) */}
        <nav className="safe-bottom flex border-t border-slate-200 bg-white lg:hidden dark:border-night-700 dark:bg-night-900" aria-label="Navigation principale">
          {NAV.filter((n) => MOBILE_MAIN.includes(n.path)).map((n) => {
            const Icon = n.icon;
            const a = route === n.path;
            return (
              <button key={n.path} onClick={() => navigate(`/${n.path}`)} aria-current={a ? 'page' : undefined} className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium ${a ? 'text-ait-900 dark:text-white' : 'text-slate-500'}`}>
                <Icon size={20} className={a ? 'text-orange' : ''} />
                {n.label === 'Variable Quest' ? 'Quest' : n.label === 'Apprentissage' ? 'Apprendre' : n.label}
              </button>
            );
          })}
          <button onClick={() => setMoreOpen(true)} className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium ${!MOBILE_MAIN.includes(route) ? 'text-ait-900 dark:text-white' : 'text-slate-500'}`}>
            <Ellipsis size={20} className={!MOBILE_MAIN.includes(route) ? 'text-orange' : ''} />
            Plus
          </button>
        </nav>
      </div>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="Menu">
        <div className="grid grid-cols-2 gap-2">
          {NAV.filter((n) => !MOBILE_MAIN.includes(n.path)).map((n) => {
            const Icon = n.icon;
            return (
              <button
                key={n.path}
                className="btn-outline flex-col py-4"
                onClick={() => {
                  setMoreOpen(false);
                  navigate(`/${n.path}`);
                }}
              >
                <Icon size={22} className="text-ait-700 dark:text-sky-300" />
                {n.label}
              </button>
            );
          })}
          <button
            className="btn-outline flex-col py-4"
            onClick={() => {
              setMoreOpen(false);
              setSettingsOpen(true);
            }}
          >
            <Settings size={22} className="text-ait-700 dark:text-sky-300" />
            Réglages
          </button>
        </div>
      </Modal>
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useSettings();
  const resetProgress = useProgress((p) => p.reset);
  return (
    <Modal open={open} onClose={onClose} title="Réglages">
      <div className="space-y-5 text-sm">
        <div>
          <div className="mb-2 font-medium">Thème</div>
          <div className="flex gap-2">
            <button className={s.theme === 'light' ? 'btn-primary' : 'btn-outline'} onClick={() => s.setTheme('light')}>
              <Sun size={16} /> Clair
            </button>
            <button className={s.theme === 'dark' ? 'btn-primary' : 'btn-outline'} onClick={() => s.setTheme('dark')}>
              <Moon size={16} /> Sombre
            </button>
          </div>
        </div>
        <div>
          <label className="mb-2 block font-medium" htmlFor="font-size">
            Taille du texte de l’éditeur : {s.fontSize} px
          </label>
          <input id="font-size" type="range" min={12} max={22} value={s.fontSize} onChange={(e) => s.setFontSize(Number(e.target.value))} className="w-full accent-orange" />
        </div>
        <div>
          <label className="mb-1 block font-medium" htmlFor="max-steps">
            Limite d’instructions par exécution
          </label>
          <p className="mb-2 text-xs text-slate-500">Protège contre les boucles infinies. Valeur par défaut : 100 000.</p>
          <select id="max-steps" className="input" value={s.maxSteps} onChange={(e) => s.setMaxSteps(Number(e.target.value))}>
            {[10000, 100000, 500000, 1000000, 5000000].map((n) => (
              <option key={n} value={n}>
                {n.toLocaleString('fr-FR')}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1 accent-orange" checked={s.unlockAll} onChange={(e) => s.setUnlockAll(e.target.checked)} />
          <span>
            <span className="font-medium">Mode enseignant</span>
            <span className="block text-xs text-slate-500">Débloque toutes les leçons sans suivre l’ordre du cursus.</span>
          </span>
        </label>
        <div className="border-t border-slate-200 pt-4 dark:border-night-700">
          <button
            className="btn border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
            onClick={() => {
              if (window.confirm('Effacer toute ta progression (XP, badges, exercices) ? Tes programmes enregistrés sont conservés.')) {
                resetProgress();
                onClose();
              }
            }}
          >
            Réinitialiser ma progression
          </button>
        </div>
        <div className="border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-night-700">
          <p className="font-semibold text-ait-900 dark:text-white">AIT AlgoLab — by Azonips Institute of Technology</p>
          <p>Apprendre, comprendre et programmer.</p>
          <p className="mt-1">Build by : Ingénieur Louis M. Georges Spinoza Silé</p>
          <p className="mt-1 flex items-center gap-1">
            <Smartphone size={12} /> {isNative() ? 'Application Android' : 'Version web (installable)'} · v{__APP_VERSION__}
          </p>
        </div>
      </div>
    </Modal>
  );
}
