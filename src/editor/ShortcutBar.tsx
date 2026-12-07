/** Barre de raccourcis syntaxiques : insère symboles et instructions à la position du curseur. */
import type { CodeEditorHandle } from './CodeEditor';

interface Shortcut {
  label: string;
  text: string;
  caret?: number;
  select?: number;
  title: string;
  accent?: boolean;
  extra?: boolean;
}

export const SHORTCUTS: Shortcut[] = [
  { label: '←', text: '←', title: 'Flèche d’affectation (Alt + A)', accent: true },
  { label: ';', text: ';', title: 'Point-virgule : termine une instruction' },
  { label: ':', text: ' : ', title: 'Deux-points : sépare le nom de la variable et son type' },
  { label: '≤', text: '≤', title: 'Inférieur ou égal' },
  { label: '≥', text: '≥', title: 'Supérieur ou égal' },
  { label: '≠', text: '≠', title: 'Différent de' },
  { label: '//', text: '// ', title: 'Commentaire' },
  { label: 'Lire()', text: 'Lire();', caret: 5, title: 'Lire une valeur au clavier' },
  { label: 'Afficher()', text: 'Afficher();', caret: 9, title: 'Afficher une valeur' },
  { label: 'Écrire()', text: 'Écrire("");', caret: 8, title: 'Écrire un message' },
  { label: 'entier', text: 'entier', title: 'Type entier' },
  { label: 'réel', text: 'réel', title: 'Type réel' },
  { label: 'Si … Alors', text: 'Si condition Alors', caret: 3, select: 9, title: 'Début d’une condition' },
  { label: 'Sinon', text: 'Sinon', title: 'Sinon' },
  { label: 'FinSi', text: 'FinSi', title: 'Fin de la condition' },
  // raccourcis supplémentaires utiles sur téléphone
  { label: '" "', text: '""', caret: 1, title: 'Guillemets', extra: true },
  { label: '( )', text: '()', caret: 1, title: 'Parenthèses', extra: true },
  { label: '=', text: ' = ', title: 'Égal (comparaison)', extra: true },
  { label: '<', text: ' < ', title: 'Inférieur', extra: true },
  { label: '>', text: ' > ', title: 'Supérieur', extra: true },
  { label: '+', text: ' + ', title: 'Addition', extra: true },
  { label: '−', text: ' - ', title: 'Soustraction', extra: true },
  { label: '×', text: ' * ', title: 'Multiplication', extra: true },
  { label: '÷', text: ' / ', title: 'Division', extra: true },
  { label: 'DIV', text: ' DIV ', title: 'Division entière', extra: true },
  { label: 'MOD', text: ' MOD ', title: 'Reste de la division', extra: true },
  { label: 'Pour', text: 'Pour i ← 1 À 10 Faire\n\nFinPour', caret: 22, title: 'Boucle Pour', extra: true },
  { label: 'TantQue', text: 'TantQue condition Faire\n\nFinTantQue', caret: 8, select: 9, title: 'Boucle TantQue', extra: true },
  { label: 'Répéter', text: 'Répéter\n\nJusquÀ condition;', caret: 8, title: 'Boucle Répéter', extra: true },
];

export function ShortcutBar({ editor, disabled }: { editor: React.RefObject<CodeEditorHandle | null>; disabled?: boolean }) {
  return (
    <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-white px-2 py-1.5 dark:border-night-700 dark:bg-night-900" role="toolbar" aria-label="Raccourcis syntaxiques">
      {SHORTCUTS.map((s, i) => (
        <span key={s.label} className="contents">
          {i > 0 && s.extra && !SHORTCUTS[i - 1].extra && <span className="mx-1 h-6 w-px shrink-0 bg-slate-300 dark:bg-night-700" />}
          <button
            type="button"
            disabled={disabled}
            title={s.title}
            aria-label={s.title}
            // empêche l'éditeur de perdre le focus (le clavier du téléphone reste ouvert)
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.current?.insert(s.text, s.caret, s.select)}
            className={
              s.accent
                ? 'shrink-0 rounded-lg bg-orange px-4 py-1 font-mono text-xl font-bold leading-7 text-white shadow-sm hover:bg-orange-600'
                : 'shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-sm leading-6 text-ait-900 hover:border-ait-700 hover:bg-ait-50 dark:border-night-700 dark:bg-night-800 dark:text-sky-200 dark:hover:bg-night-700'
            }
          >
            {s.label}
          </button>
        </span>
      ))}
    </div>
  );
}
