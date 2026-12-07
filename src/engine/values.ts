/** Valeurs manipulées par l'interpréteur. */
import type { BaseType } from './ast';

export type Value =
  | { t: 'entier'; v: number }
  | { t: 'reel'; v: number }
  | { t: 'chaine'; v: string }
  | { t: 'caractere'; v: string }
  | { t: 'booleen'; v: boolean };

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  if (Number.isInteger(n)) return String(n);
  // supprime les erreurs d'arrondi du type 0.1 + 0.2 = 0.30000000000000004
  return String(parseFloat(n.toPrecision(12)));
}

/** Affichage d'une valeur dans la console. */
export function formatValue(v: Value): string {
  switch (v.t) {
    case 'entier':
    case 'reel':
      return formatNumber(v.v);
    case 'booleen':
      return v.v ? 'VRAI' : 'FAUX';
    default:
      return v.v;
  }
}

/** Affichage d'une valeur dans les explications et la mémoire (texte entre guillemets). */
export function showValue(v: Value): string {
  if (v.t === 'chaine') return `"${v.v}"`;
  if (v.t === 'caractere') return `'${v.v}'`;
  return formatValue(v);
}

export function isNumeric(v: Value): v is { t: 'entier'; v: number } | { t: 'reel'; v: number } {
  return v.t === 'entier' || v.t === 'reel';
}

export function valueTypeLabel(t: Value['t'] | BaseType): string {
  switch (t) {
    case 'entier':
      return 'un nombre entier';
    case 'reel':
      return 'un nombre réel';
    case 'chaine':
      return 'un texte';
    case 'caractere':
      return 'un caractère';
    case 'booleen':
      return 'une valeur VRAI/FAUX';
  }
}

/** Convertit une saisie de l'utilisateur selon le type attendu. Renvoie null si la saisie est incorrecte. */
export function parseInput(raw: string, type: BaseType): Value | null {
  const s = raw.trim();
  switch (type) {
    case 'entier':
      if (/^[+-]?\d+$/.test(s)) return { t: 'entier', v: parseInt(s, 10) };
      return null;
    case 'reel':
      if (/^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/.test(s)) return { t: 'reel', v: parseFloat(s.replace(',', '.')) };
      return null;
    case 'chaine':
      return { t: 'chaine', v: raw };
    case 'caractere':
      if ([...raw].length === 1) return { t: 'caractere', v: raw };
      return null;
    case 'booleen': {
      const w = s.toLowerCase();
      if (w === 'vrai' || w === 'v' || w === '1') return { t: 'booleen', v: true };
      if (w === 'faux' || w === 'f' || w === '0') return { t: 'booleen', v: false };
      return null;
    }
  }
}

export function inputHint(type: BaseType): string {
  switch (type) {
    case 'entier':
      return 'un nombre entier (exemple : 12 ou -4)';
    case 'reel':
      return 'un nombre (exemple : 12 ou 5.5)';
    case 'chaine':
      return 'un texte';
    case 'caractere':
      return 'un seul caractère';
    case 'booleen':
      return 'VRAI ou FAUX';
  }
}
