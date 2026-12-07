/**
 * Gestion pédagogique des erreurs.
 * Chaque erreur porte un code (pour les statistiques d'erreurs fréquentes),
 * une ligne, un message en français simple et éventuellement une correction suggérée.
 */

export type ErrorCode =
  | 'point-virgule'
  | 'affectation-egal'
  | 'affectation-ascii'
  | 'type-incompatible'
  | 'non-declaree'
  | 'non-initialisee'
  | 'deja-declaree'
  | 'division-zero'
  | 'parenthese'
  | 'guillemet'
  | 'commentaire-non-ferme'
  | 'instruction-inconnue'
  | 'mot-cle-manquant'
  | 'structure-incomplete'
  | 'limite-execution'
  | 'saisie-invalide'
  | 'caractere-inconnu'
  | 'syntaxe'
  | 'indice-tableau'
  | 'constante';

export const ERROR_LABELS: Record<ErrorCode, string> = {
  'point-virgule': 'Point-virgule oublié',
  'affectation-egal': 'Affectation avec = au lieu de ←',
  'affectation-ascii': 'Flèche écrite avec <- au lieu de ←',
  'type-incompatible': 'Type incompatible',
  'non-declaree': 'Variable non déclarée',
  'non-initialisee': 'Variable non initialisée',
  'deja-declaree': 'Variable déjà déclarée',
  'division-zero': 'Division par zéro',
  parenthese: 'Parenthèse manquante',
  guillemet: 'Guillemet non fermé',
  'commentaire-non-ferme': 'Commentaire non fermé',
  'instruction-inconnue': 'Instruction inconnue',
  'mot-cle-manquant': 'Mot-clé manquant',
  'structure-incomplete': 'Structure incomplète',
  'limite-execution': "Boucle infinie / limite d'exécution",
  'saisie-invalide': 'Valeur saisie incorrecte',
  'caractere-inconnu': 'Caractère inconnu',
  syntaxe: 'Erreur de syntaxe',
  'indice-tableau': 'Indice de tableau invalide',
  constante: 'Modification d’une constante',
};

export interface AlgoErrorInfo {
  code: ErrorCode;
  line: number;
  col?: number;
  message: string;
  suggestion?: string;
}

export class AlgoError extends Error implements AlgoErrorInfo {
  code: ErrorCode;
  line: number;
  col?: number;
  suggestion?: string;
  constructor(code: ErrorCode, line: number, message: string, suggestion?: string, col?: number) {
    super(message);
    this.code = code;
    this.line = line;
    this.col = col;
    this.suggestion = suggestion;
  }
  toInfo(): AlgoErrorInfo {
    return { code: this.code, line: this.line, col: this.col, message: this.message, suggestion: this.suggestion };
  }
}

/** Formate une erreur pour la console : « Ligne 5 : ... » */
export function formatError(e: AlgoErrorInfo): string {
  return e.line > 0 ? `Ligne ${e.line} : ${e.message}` : e.message;
}
