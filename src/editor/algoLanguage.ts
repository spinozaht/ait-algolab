/** Coloration syntaxique du pseudo-code pour CodeMirror et pour les extraits statiques. */
import { StreamLanguage, HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { normalizeWord } from '@/engine/lexer';

const STRUCT = new Set([
  'algorithme', 'variables', 'variable', 'constantes', 'constante', 'debut', 'fin', 'si', 'alors', 'sinon', 'sinonsi', 'finsi', 'pour', 'pas',
  'faire', 'finpour', 'tantque', 'fintantque', 'repeter', 'jusqua', 'de',
]);
const TYPES = new Set(['entier', 'reel', 'chaine', 'caractere', 'booleen', 'tableau']);
const IO = new Set(['lire', 'afficher', 'ecrire']);
const OPS = new Set(['div', 'mod', 'et', 'ou', 'non', 'vrai', 'faux']);

export type TokClass = 'kw' | 'type' | 'io' | 'str' | 'num' | 'com' | 'arrow' | 'op' | 'plain';

interface State {
  inComment: boolean;
}

export function classifyWord(word: string): TokClass {
  const w = normalizeWord(word);
  if (STRUCT.has(w) || w === 'jusqu') return 'kw';
  if (TYPES.has(w)) return 'type';
  if (IO.has(w)) return 'io';
  if (OPS.has(w)) return 'kw';
  return 'plain';
}

const algoStream = StreamLanguage.define<State>({
  name: 'algo',
  startState: () => ({ inComment: false }),
  token(stream, state) {
    if (state.inComment) {
      if (stream.skipTo('*/')) {
        stream.match('*/');
        state.inComment = false;
      } else stream.skipToEnd();
      return 'comment';
    }
    if (stream.eatSpace()) return null;
    if (stream.match('//')) {
      stream.skipToEnd();
      return 'comment';
    }
    if (stream.match('/*')) {
      state.inComment = true;
      if (stream.skipTo('*/')) {
        stream.match('*/');
        state.inComment = false;
      } else stream.skipToEnd();
      return 'comment';
    }
    const ch = stream.peek()!;
    if (ch === '"' || ch === '“' || ch === '«') {
      stream.next();
      while (!stream.eol()) {
        const c = stream.next();
        if (c === '"' || c === '”' || c === '»') break;
      }
      return 'string';
    }
    if (stream.match(/^\d+(\.\d+)?/)) return 'number';
    if (stream.match('←')) return 'operatorKeyword';
    if (stream.match(/^[\p{L}_][\p{L}\p{N}_]*/u)) {
      const c = classifyWord(stream.current());
      if (c === 'kw') return 'keyword';
      if (c === 'type') return 'typeName';
      if (c === 'io') return 'function';
      return 'variableName';
    }
    if (stream.match(/^(<=|>=|<>|[+\-*/=≠≤≥<>])/)) return 'operator';
    stream.next();
    return 'punctuation';
  },
  languageData: { commentTokens: { line: '//', block: { open: '/*', close: '*/' } } },
});

const highlight = HighlightStyle.define([
  { tag: t.keyword, color: '#7cb7ff', fontWeight: '600' },
  { tag: t.typeName, color: '#4ec9b0' },
  { tag: t.function(t.variableName), color: '#ffd866' },
  { tag: t.string, color: '#f9b872' },
  { tag: t.number, color: '#c5a5ff' },
  { tag: t.comment, color: '#7d8ba1', fontStyle: 'italic' },
  { tag: t.operatorKeyword, color: '#fb6700', fontWeight: '700' },
  { tag: t.operator, color: '#e6edf6' },
  { tag: t.variableName, color: '#e6edf6' },
  { tag: t.punctuation, color: '#9fb0c8' },
]);

export const algoLanguage = [algoStream, syntaxHighlighting(highlight)];

/** Découpe un texte en segments colorés (extraits de code dans les leçons). */
export function highlightSegments(code: string): { text: string; cls: TokClass }[] {
  const out: { text: string; cls: TokClass }[] = [];
  const re = /(\/\*[\s\S]*?(?:\*\/|$))|(\/\/[^\n]*)|("[^"\n]*"?|“[^”\n]*”?)|(\d+(?:\.\d+)?)|(←)|([\p{L}_][\p{L}\p{N}_]*)|(<=|>=|<>|[+\-*/=≠≤≥<>])|(\s+)|(.)/gsu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code))) {
    if (m[1] || m[2]) out.push({ text: m[0], cls: 'com' });
    else if (m[3]) out.push({ text: m[0], cls: 'str' });
    else if (m[4]) out.push({ text: m[0], cls: 'num' });
    else if (m[5]) out.push({ text: m[0], cls: 'arrow' });
    else if (m[6]) out.push({ text: m[0], cls: classifyWord(m[0]) });
    else if (m[7]) out.push({ text: m[0], cls: 'op' });
    else out.push({ text: m[0], cls: 'plain' });
  }
  return out;
}
