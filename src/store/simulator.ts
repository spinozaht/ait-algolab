/** État persistant du simulateur : brouillon auto-sauvegardé et programme ouvert. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { navigate } from '@/lib/router';

export const DEFAULT_PROGRAM = `Algorithme CalculSomme

Variables
    a, b, somme : entier;

Début
    // Saisie des données
    Écrire("Entrez le premier nombre :");
    Lire(a);

    Écrire("Entrez le deuxième nombre :");
    Lire(b);

    // Traitement
    somme ← a + b;

    // Affichage
    Afficher("Résultat : ", somme);
Fin
`;

export const EMPTY_PROGRAM = `Algorithme MonProgramme

Variables
    // déclare tes variables ici

Début
    // écris tes instructions ici
Fin
`;

interface SimState {
  code: string;
  programId: string | null;
  programName: string | null;
  /** valeurs à proposer lors d'un Lire (exemples de leçons) */
  setCode: (code: string) => void;
  open: (code: string, programId?: string | null, programName?: string | null) => void;
}

export const useSimulator = create<SimState>()(
  persist(
    (set) => ({
      code: DEFAULT_PROGRAM,
      programId: null,
      programName: null,
      setCode: (code) => set({ code }),
      open: (code, programId = null, programName = null) => set({ code, programId, programName }),
    }),
    { name: 'algolab-draft' },
  ),
);

/** Ouvre un code dans le simulateur (bouton « Essayer dans le simulateur »). */
export function openInSimulator(code: string, programId: string | null = null, programName: string | null = null) {
  useSimulator.getState().open(code, programId, programName);
  navigate('/simulateur');
}
