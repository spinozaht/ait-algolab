/** Programmes enregistrés par l'élève (IndexedDB) + brouillon du simulateur. */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { idbStorage } from '@/lib/idbStorage';

export interface SavedProgram {
  id: string;
  name: string;
  code: string;
  createdAt: number;
  updatedAt: number;
}

interface ProgramsState {
  programs: SavedProgram[];
  hydrated: boolean;
  create: (name: string, code: string) => SavedProgram;
  update: (id: string, patch: Partial<Pick<SavedProgram, 'name' | 'code'>>) => void;
  duplicate: (id: string) => SavedProgram | null;
  remove: (id: string) => void;
  get: (id: string) => SavedProgram | undefined;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const usePrograms = create<ProgramsState>()(
  persist(
    (set, get) => ({
      programs: [],
      hydrated: false,
      create: (name, code) => {
        const now = Date.now();
        const p: SavedProgram = { id: uid(), name: name.trim() || 'Sans titre', code, createdAt: now, updatedAt: now };
        set((s) => ({ programs: [p, ...s.programs] }));
        return p;
      },
      update: (id, patch) =>
        set((s) => ({ programs: s.programs.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p)) })),
      duplicate: (id) => {
        const src = get().programs.find((p) => p.id === id);
        if (!src) return null;
        return get().create(`${src.name} (copie)`, src.code);
      },
      remove: (id) => set((s) => ({ programs: s.programs.filter((p) => p.id !== id) })),
      get: (id) => get().programs.find((p) => p.id === id),
    }),
    {
      name: 'algolab-programs',
      storage: createJSONStorage(() => idbStorage),
      partialize: (s) => ({ programs: s.programs }),
      onRehydrateStorage: () => () => usePrograms.setState({ hydrated: true }),
    },
  ),
);

/** Extrait le nom déclaré après « Algorithme » pour proposer un nom de fichier. */
export function algoName(code: string): string | null {
  const m = /^\s*algorithme\s+([\p{L}_][\p{L}\p{N}_]*)/imu.exec(code);
  return m ? m[1] : null;
}
