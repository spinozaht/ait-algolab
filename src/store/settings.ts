/** Préférences de l'élève : thème, taille du texte, limite d'exécution. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'light' | 'dark';

interface SettingsState {
  theme: Theme;
  fontSize: number;
  maxSteps: number;
  /** Mode enseignant : toutes les leçons sont débloquées. */
  unlockAll: boolean;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  setFontSize: (n: number) => void;
  setMaxSteps: (n: number) => void;
  setUnlockAll: (b: boolean) => void;
}

function applyTheme(t: Theme) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', t === 'dark');
  try {
    localStorage.setItem('algolab-theme', t);
  } catch {
    /* ignore */
  }
}

const initialTheme: Theme =
  typeof document !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'light';

export const useSettings = create<SettingsState>()(
  persist(
    (set, get) => ({
      theme: initialTheme,
      fontSize: 15,
      maxSteps: 100000,
      unlockAll: false,
      setTheme: (t) => {
        applyTheme(t);
        set({ theme: t });
      },
      toggleTheme: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
      setFontSize: (n) => set({ fontSize: Math.min(22, Math.max(12, n)) }),
      setMaxSteps: (n) => set({ maxSteps: Math.min(5_000_000, Math.max(1000, Math.round(n))) }),
      setUnlockAll: (b) => set({ unlockAll: b }),
    }),
    {
      name: 'algolab-settings',
      onRehydrateStorage: () => (s) => {
        if (s) applyTheme(s.theme);
      },
    },
  ),
);
