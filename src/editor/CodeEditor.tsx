/** Éditeur de code professionnel (CodeMirror 6) avec numérotation, coloration et repères d'exécution. */
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Compartment, EditorState, StateEffect, StateField, RangeSetBuilder, type Extension } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
  Decoration,
  type DecorationSet,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { indentUnit, bracketMatching } from '@codemirror/language';
import { setDiagnostics, lintGutter, type Diagnostic } from '@codemirror/lint';
import { algoLanguage } from './algoLanguage';
import type { AlgoErrorInfo } from '@/engine/errors';

export interface ExecMarks {
  current: number | null;
  next: number | null;
  error: number | null;
}

export interface CodeEditorHandle {
  /** Insère du texte à la position du curseur. `caret` = position du curseur dans le texte inséré. */
  insert: (text: string, caret?: number, selectLength?: number) => void;
  focus: () => void;
  getValue: () => string;
  setValue: (v: string) => void;
  cursorLine: () => number;
  gotoLine: (line: number) => void;
}

interface Props {
  value: string;
  onChange?: (v: string) => void;
  marks?: ExecMarks;
  errors?: AlgoErrorInfo[];
  readOnly?: boolean;
  fontSize?: number;
  className?: string;
}

const setMarks = StateEffect.define<ExecMarks>();

const marksField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(setMarks)) {
        const b = new RangeSetBuilder<Decoration>();
        const doc = tr.state.doc;
        const items: [number, string][] = [];
        const { current, next, error } = e.value;
        if (next && next !== current && next <= doc.lines) items.push([next, 'cm-exec-next']);
        if (current && current <= doc.lines) items.push([current, 'cm-exec-current']);
        if (error && error <= doc.lines) items.push([error, 'cm-exec-error']);
        items.sort((a, b2) => a[0] - b2[0]);
        const seen = new Set<number>();
        for (const [ln, cls] of items) {
          if (seen.has(ln)) continue;
          seen.add(ln);
          const line = doc.line(ln);
          b.add(line.from, line.from, Decoration.line({ class: cls }));
        }
        deco = b.finish();
      }
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

/** Saisie « <- » transformée automatiquement en « ← ». */
const arrowInput = EditorView.inputHandler.of((view, from, to, text) => {
  if (text === '-' && from > 0 && view.state.doc.sliceString(from - 1, from) === '<') {
    view.dispatch({ changes: { from: from - 1, to, insert: '←' }, selection: { anchor: from } });
    return true;
  }
  return false;
});

function editorTheme(fontSize: number): Extension {
  return EditorView.theme(
    {
      '&': { height: '100%', fontSize: `${fontSize}px`, backgroundColor: '#0d1726', color: '#e6edf6' },
      '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.65' },
      '.cm-content': { caretColor: '#fb6700', padding: '10px 0' },
      '.cm-cursor': { borderLeftColor: '#fb6700', borderLeftWidth: '2px' },
      '.cm-gutters': { backgroundColor: '#0a1220', color: '#5d6f8a', border: 'none', borderRight: '1px solid #1c2b44' },
      '.cm-activeLine': { backgroundColor: 'rgba(124,183,255,0.06)' },
      '.cm-activeLineGutter': { backgroundColor: 'rgba(124,183,255,0.1)', color: '#c9d6ea' },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(47,123,214,0.35) !important' },
      '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 8px', minWidth: '32px' },
      '.cm-tooltip': { backgroundColor: '#16243a', color: '#e6edf6', border: '1px solid #22334f', borderRadius: '8px' },
      '.cm-diagnostic-error': { borderLeftColor: '#ef4444' },
    },
    { dark: true },
  );
}

export const CodeEditor = forwardRef<CodeEditorHandle, Props>(function CodeEditor(
  { value, onChange, marks, errors, readOnly = false, fontSize = 15, className },
  ref,
) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const roComp = useRef(new Compartment());
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!host.current) return;
    const insertArrow = (v: EditorView) => {
      const { from, to } = v.state.selection.main;
      v.dispatch({ changes: { from, to, insert: '←' }, selection: { anchor: from + 1 } });
      return true;
    };
    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        drawSelection(),
        history(),
        bracketMatching(),
        indentUnit.of('    '),
        lintGutter(),
        keymap.of([{ key: 'Alt-a', run: insertArrow, preventDefault: true }, { key: 'Alt-A', run: insertArrow, preventDefault: true }, indentWithTab, ...defaultKeymap, ...historyKeymap]),
        algoLanguage,
        marksField,
        arrowInput,
        editorTheme(fontSize),
        roComp.current.of([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
        EditorView.contentAttributes.of({ autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'Éditeur de pseudo-code' }),
        EditorView.lineWrapping,
        EditorView.updateListener.of((u) => {
          if (u.docChanged) onChangeRef.current?.(u.state.doc.toString());
        }),
      ],
    });
    view.current = new EditorView({ state, parent: host.current });
    return () => {
      view.current?.destroy();
      view.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontSize]);

  useEffect(() => {
    view.current?.dispatch({ effects: roComp.current.reconfigure([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]) });
  }, [readOnly]);

  // valeur contrôlée depuis l'extérieur (nouveau programme, import…)
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
    }
  }, [value]);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    v.dispatch({ effects: setMarks.of(marks ?? { current: null, next: null, error: null }) });
    const target = marks?.current ?? marks?.next ?? marks?.error;
    if (target && target <= v.state.doc.lines) {
      const line = v.state.doc.line(target);
      v.dispatch({ effects: EditorView.scrollIntoView(line.from, { y: 'nearest' }) });
    }
  }, [marks?.current, marks?.next, marks?.error]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const diags: Diagnostic[] = [];
    for (const e of errors ?? []) {
      if (e.line < 1 || e.line > v.state.doc.lines) continue;
      const line = v.state.doc.line(e.line);
      diags.push({ from: line.from, to: Math.max(line.from, line.to), severity: 'error', message: e.message });
    }
    v.dispatch(setDiagnostics(v.state, diags));
  }, [errors]);

  useImperativeHandle(ref, () => ({
    insert(text, caret, selectLength = 0) {
      const v = view.current;
      if (!v) return;
      const { from, to } = v.state.selection.main;
      const pos = from + (caret ?? text.length);
      v.dispatch({ changes: { from, to, insert: text }, selection: { anchor: pos, head: pos + selectLength }, scrollIntoView: true });
      v.focus();
    },
    focus() {
      view.current?.focus();
    },
    getValue() {
      return view.current?.state.doc.toString() ?? '';
    },
    setValue(s) {
      const v = view.current;
      if (v) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: s } });
    },
    gotoLine(n) {
      const v = view.current;
      if (!v || n < 1 || n > v.state.doc.lines) return;
      const line = v.state.doc.line(n);
      v.dispatch({ selection: { anchor: line.to }, scrollIntoView: true });
      v.focus();
    },
    cursorLine() {
      const v = view.current;
      if (!v) return 1;
      return v.state.doc.lineAt(v.state.selection.main.head).number;
    },
  }));

  return <div ref={host} className={`h-full min-h-0 overflow-hidden ${className ?? ''}`} />;
});
