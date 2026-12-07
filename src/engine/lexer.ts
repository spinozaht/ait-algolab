/**
 * Analyseur lexical (lexer) du pseudo-code français.
 * Transforme le texte source en une suite de jetons (tokens).
 * Les mots-clés ne sont pas sensibles à la casse ni aux accents (Début = debut = DEBUT).
 */
import { AlgoError } from './errors';

export type TokenType =
  | 'keyword'
  | 'ident'
  | 'int'
  | 'real'
  | 'string'
  | 'op'
  | 'punct'
  | 'eof';

export interface Token {
  type: TokenType;
  /** Texte normalisé : mot-clé en minuscules sans accents, opérateur canonique. */
  value: string;
  /** Texte exact tel qu'écrit par l'élève. */
  raw: string;
  line: number;
  col: number;
  endLine: number;
  endCol: number;
}

/** Supprime les accents et met en minuscules. */
export function normalizeWord(w: string): string {
  return w
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export const KEYWORDS = new Set([
  'algorithme',
  'variables',
  'variable',
  'constantes',
  'constante',
  'debut',
  'fin',
  'entier',
  'reel',
  'chaine',
  'caractere',
  'booleen',
  'tableau',
  'de',
  'lire',
  'afficher',
  'ecrire',
  'si',
  'alors',
  'sinon',
  'sinonsi',
  'finsi',
  'pour',
  'pas',
  'faire',
  'finpour',
  'tantque',
  'fintantque',
  'repeter',
  'jusqua',
  'div',
  'mod',
  'et',
  'ou',
  'non',
  'vrai',
  'faux',
]);

/** Mots-clés écrits en un seul mot dont l'élève sépare souvent les parties. */
const IDENT_START = /[\p{L}_]/u;
const IDENT_PART = /[\p{L}\p{N}_]/u;

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;
  let col = 1;
  const n = source.length;

  const advance = (count = 1) => {
    for (let k = 0; k < count; k++) {
      if (source[i] === '\n') {
        line++;
        col = 1;
      } else {
        col++;
      }
      i++;
    }
  };

  const push = (type: TokenType, value: string, raw: string, sl: number, sc: number) => {
    tokens.push({ type, value, raw, line: sl, col: sc, endLine: line, endCol: col });
  };

  while (i < n) {
    const c = source[i];

    // Espaces et retours à la ligne
    if (c === ' ' || c === '\t' || c === '\r' || c === '\n' || c === ' ') {
      advance();
      continue;
    }

    // Commentaire de ligne
    if (c === '/' && source[i + 1] === '/') {
      while (i < n && source[i] !== '\n') advance();
      continue;
    }

    // Commentaire multiligne
    if (c === '/' && source[i + 1] === '*') {
      const sl = line;
      advance(2);
      while (i < n && !(source[i] === '*' && source[i + 1] === '/')) advance();
      if (i >= n) {
        throw new AlgoError(
          'commentaire-non-ferme',
          sl,
          'Ce commentaire commence par /* mais n’est jamais fermé. Ajoute */ à la fin du commentaire.',
          '/* ton commentaire */',
        );
      }
      advance(2);
      continue;
    }

    const sl = line;
    const sc = col;

    // Chaînes de caractères (guillemets droits ou typographiques)
    if (c === '"' || c === '“' || c === '”' || c === '«') {
      const close = c === '«' ? '»' : c === '"' ? '"' : '”';
      advance();
      let text = '';
      while (i < n && source[i] !== '\n') {
        const ch = source[i];
        if (ch === close || (close === '”' && ch === '"') || (close === '"' && ch === '”')) break;
        text += ch;
        advance();
      }
      if (i >= n || source[i] === '\n') {
        throw new AlgoError(
          'guillemet',
          sl,
          'Le texte qui commence ici n’a pas de guillemet de fermeture. Un message doit être entouré de deux guillemets.',
          `"${text.replace(/[);]+\s*$/, '')}"`,
          sc,
        );
      }
      advance();
      push('string', text, `"${text}"`, sl, sc);
      continue;
    }

    // Nombres
    if (/[0-9]/.test(c)) {
      let text = '';
      while (i < n && /[0-9]/.test(source[i])) {
        text += source[i];
        advance();
      }
      let isReal = false;
      if (source[i] === '.' && /[0-9]/.test(source[i + 1] ?? '')) {
        isReal = true;
        text += '.';
        advance();
        while (i < n && /[0-9]/.test(source[i])) {
          text += source[i];
          advance();
        }
      }
      push(isReal ? 'real' : 'int', text, text, sl, sc);
      continue;
    }

    // Identifiants et mots-clés
    if (IDENT_START.test(c)) {
      let text = '';
      while (i < n && IDENT_PART.test(source[i])) {
        text += source[i];
        advance();
      }
      let norm = normalizeWord(text);
      // Jusqu'à / Jusqu’à  →  jusqua
      if (norm === 'jusqu' && (source[i] === "'" || source[i] === '’')) {
        const rest = source.slice(i + 1, i + 2);
        if (normalizeWord(rest) === 'a') {
          text += source[i] + rest;
          advance(2);
          norm = 'jusqua';
        }
      }
      if (KEYWORDS.has(norm)) {
        push('keyword', norm, text, sl, sc);
      } else {
        push('ident', text, text, sl, sc);
      }
      continue;
    }

    // Opérateurs à deux caractères
    const two = source.slice(i, i + 2);
    const twoMap: Record<string, string> = {
      '<=': '≤',
      '>=': '≥',
      '<>': '≠',
      '!=': '≠',
      ':=': ':=',
      '==': '==',
      '..': '..',
    };
    if (twoMap[two]) {
      advance(2);
      push(two === '..' ? 'punct' : 'op', twoMap[two], two, sl, sc);
      continue;
    }

    const opChars: Record<string, string> = {
      '←': '←',
      '+': '+',
      '-': '-',
      '−': '-',
      '*': '*',
      '×': '*',
      '/': '/',
      '÷': '/',
      '=': '=',
      '≠': '≠',
      '≤': '≤',
      '≥': '≥',
      '<': '<',
      '>': '>',
    };
    if (opChars[c]) {
      advance();
      push('op', opChars[c], c, sl, sc);
      continue;
    }

    const punct = '();:,[]';
    if (punct.includes(c)) {
      advance();
      push('punct', c, c, sl, sc);
      continue;
    }

    throw new AlgoError(
      'caractere-inconnu',
      sl,
      `Le caractère « ${c} » n’est pas reconnu en pseudo-code. Supprime-le ou remplace-le.`,
      undefined,
      sc,
    );
  }

  tokens.push({ type: 'eof', value: '', raw: '', line, col, endLine: line, endCol: col });
  return tokens;
}
