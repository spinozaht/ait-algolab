/** Types partagés par le cursus, les exercices et la progression. */

export type ConceptId =
  | 'structure'
  | 'sortie'
  | 'commentaire'
  | 'declaration'
  | 'affectation'
  | 'entree'
  | 'arithmetique'
  | 'types'
  | 'conditions'
  | 'logique'
  | 'boucle-pour'
  | 'boucle-tantque'
  | 'boucle-repeter'
  | 'compteurs'
  | 'tableaux'
  | 'projets';

export const CONCEPTS: Record<ConceptId, string> = {
  structure: 'Structure d’un algorithme',
  sortie: 'Les sorties (Afficher, Écrire)',
  commentaire: 'Les commentaires',
  declaration: 'Déclaration des variables',
  affectation: 'L’affectation ←',
  entree: 'Les entrées (Lire)',
  arithmetique: 'Opérations arithmétiques',
  types: 'Types entier et réel',
  conditions: 'Conditions (Si … Alors … Sinon)',
  logique: 'Comparaisons et opérateurs logiques',
  'boucle-pour': 'Boucle Pour',
  'boucle-tantque': 'Boucle TantQue',
  'boucle-repeter': 'Boucle Répéter',
  compteurs: 'Compteurs et accumulateurs',
  tableaux: 'Tableaux',
  projets: 'Projets pratiques',
};

/** Vérifie une propriété de l'affichage produit par le programme. */
export type OutputMatcher =
  | { type: 'contains'; text: string }
  | { type: 'notContains'; text: string }
  | { type: 'lines'; lines: string[] }
  | { type: 'numbers'; values: number[] }
  | { type: 'lastNumber'; value: number }
  | { type: 'minLines'; count: number }
  | { type: 'distinctLines'; count: number };

/** Vérification sur le code lui-même (exercices de syntaxe). */
export type CodeCheck =
  | { type: 'declares'; name: string; varType?: 'entier' | 'reel' | 'chaine' }
  | { type: 'declaresCount'; count: number; varType?: 'entier' | 'reel' }
  | { type: 'uses'; what: 'comment' | 'lire' | 'afficher' | 'si' | 'sinon' | 'pour' | 'tantque' | 'repeter' | 'div' | 'mod' | 'tableau' | 'et-ou' }
  | { type: 'assigns'; name: string; times?: number }
  | { type: 'selfUpdate'; name: string }
  | { type: 'copies'; from: string; to: string }
  | { type: 'writesVar'; name: string }
  | { type: 'writeCount'; count: number }
  | { type: 'finalValue'; name: string; value: number | string };

export interface TestCase {
  inputs: (number | string)[];
  expect: OutputMatcher[];
  /** description affichée à l'élève */
  label?: string;
}

export interface QcmData {
  question: string;
  code?: string;
  options: string[];
  answer: number;
}

export interface Exercise {
  id: string;
  num: number;
  title: string;
  difficulty: 1 | 2 | 3;
  level: 1 | 2 | 3;
  concept: ConceptId;
  /** leçon associée */
  lesson: string;
  kind: 'code' | 'qcm' | 'projet';
  instruction: string;
  example: string;
  expected: string;
  starter: string;
  hints: string[];
  solution: string;
  explanation: string;
  tests: TestCase[];
  checks?: CodeCheck[];
  qcm?: QcmData;
  /** Cahier des charges (projets) */
  specs?: string[];
}
