/** Documentation : dictionnaire interactif du pseudo-code, chaque exemple peut être testé dans le simulateur. */
import { useMemo, useState } from 'react';
import { BookOpen, Search, TriangleAlert } from 'lucide-react';
import { DOCS, type DocEntry } from '@/data/docs';
import { openInSimulator } from '@/store/simulator';
import { CodeBlock, Markdown, PageHeader } from '@/components/ui';
import { normalizeWord } from '@/engine/lexer';

const CATEGORIES: DocEntry['category'][] = ['Structure', 'Types', 'Instructions', 'Conditions', 'Boucles', 'Opérateurs', 'Syntaxe'];

export function DocsPage({ id }: { id?: string }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<DocEntry['category'] | null>(null);

  const list = useMemo(() => {
    const q = normalizeWord(query.trim());
    return DOCS.filter((d) => (!cat || d.category === cat) && (!q || normalizeWord(`${d.word} ${d.definition} ${d.syntax}`).includes(q)));
  }, [query, cat]);

  return (
    <div>
      <PageHeader icon={<BookOpen size={22} />} title="Documentation" subtitle="Le dictionnaire du pseudo-code : définition, syntaxe, exemple et erreurs fréquentes." />
      <div className="relative mb-3">
        <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
        <input className="input pl-9" placeholder="Chercher un mot : Lire, Pour, DIV…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Rechercher dans la documentation" />
      </div>
      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
        <button className={`chip ${!cat ? 'bg-ait-900 text-white' : ''}`} onClick={() => setCat(null)}>
          Tout
        </button>
        {CATEGORIES.map((c) => (
          <button key={c} className={`chip ${cat === c ? 'bg-ait-900 text-white' : ''}`} onClick={() => setCat(cat === c ? null : c)}>
            {c}
          </button>
        ))}
      </div>

      {list.length === 0 && <p className="text-sm text-slate-500">Aucun mot ne correspond à ta recherche.</p>}
      <div className="space-y-4">
        {list.map((d) => (
          <DocCard key={d.id} d={d} highlight={d.id === id} />
        ))}
      </div>
    </div>
  );
}

function DocCard({ d, highlight }: { d: DocEntry; highlight: boolean }) {
  return (
    <article id={`doc-${d.id}`} className={`card p-5 ${highlight ? 'ring-2 ring-orange' : ''}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-mono text-lg font-bold text-ait-900 dark:text-white">{d.word}</h2>
        <span className="text-xs font-medium text-orange">{d.category}</span>
      </div>
      <Markdown text={d.definition} className="mt-1 text-sm" />
      <div className="mt-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">Syntaxe</div>
      <pre className="mt-1 overflow-x-auto rounded-md bg-slate-100 p-2 font-mono text-sm dark:bg-night-950">{d.syntax}</pre>
      <div className="mt-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">Exemple</div>
      <div className="mt-1">
        <CodeBlock code={d.example} onTry={() => openInSimulator(d.example)} lineNumbers />
        {d.inputs && <p className="mt-1 text-xs text-slate-500">Valeurs à saisir quand le programme les demande : {d.inputs.join(', ')}</p>}
      </div>
      {d.mistakes.length > 0 && (
        <div className="mt-3 rounded-lg bg-orange-50 p-3 text-sm dark:bg-orange/10">
          <div className="mb-1 flex items-center gap-1 font-semibold text-orange-600 dark:text-orange">
            <TriangleAlert size={14} /> Erreurs fréquentes
          </div>
          <ul className="list-disc space-y-0.5 pl-5">
            {d.mistakes.map((m) => (
              <li key={m}>
                <Markdown text={m} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
