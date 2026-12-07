/** Variable Quest : 7 mini-jeux pour comprendre les variables en jouant. */
import { useMemo, useState, type ReactNode } from 'react';
import { Gamepad2, ChevronLeft, ArrowUp, ArrowDown, RefreshCw, CircleCheck, CircleX, Brain, Bug, Hash, Shuffle, Box, Terminal, Spline } from 'lucide-react';
import { navigate } from '@/lib/router';
import { useProgress } from '@/store/progress';
import { CodeBlock, PageHeader } from '@/components/ui';
import {
  GAMES, type GameId, makeRng, genMemoryRound, BUG_HUNTS, genTypeRound, genSemicolonRound, applySemicolons, genShuffleRound, checkShuffle, genConsoleRound, sameOutput, shuffle,
} from '@/quest/games';
import { compile } from '@/engine';
import { highlightSegments } from '@/editor/algoLanguage';

const ICONS: Record<GameId, ReactNode> = {
  memoire: <Brain size={22} />,
  chasseur: <Bug size={22} />,
  type: <Hash size={22} />,
  'point-virgule': <Spline size={22} />,
  melange: <Shuffle size={22} />,
  coffre: <Box size={22} />,
  console: <Terminal size={22} />,
};

export function QuestHub() {
  const games = useProgress((s) => s.games);
  return (
    <div>
      <PageHeader icon={<Gamepad2 size={22} />} title="Variable Quest" subtitle="Apprends à manipuler les variables en jouant. Chaque bonne réponse rapporte des XP : prends ton temps, ici c’est la compréhension qui compte, pas la vitesse." />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {GAMES.map((g) => {
          const st = games[g.id];
          return (
            <button key={g.id} onClick={() => navigate(`/quest/${g.id}`)} className="card flex flex-col p-5 text-left transition hover:border-ait-700 hover:shadow-md">
              <div className="mb-3 flex items-center justify-between">
                <div className="rounded-xl bg-ait-900 p-2.5 text-orange">{ICONS[g.id]}</div>
                <span className="chip bg-orange-50 text-orange-600 dark:bg-orange/15 dark:text-orange">+{g.xp} XP</span>
              </div>
              <div className="font-semibold text-ait-900 dark:text-white">{g.title}</div>
              <p className="mt-1 flex-1 text-sm text-slate-600 dark:text-slate-400">{g.description}</p>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span>{g.skill}</span>
                {st && (
                  <span>
                    {st.correct}/{st.played} · série max {st.bestStreak}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function QuestGame({ id }: { id: GameId }) {
  const info = GAMES.find((g) => g.id === id);
  const st = useProgress((s) => s.games[id]);
  const [round, setRound] = useState(0);
  if (!info) return <p>Jeu introuvable.</p>;
  const finish = (correct: boolean) => useProgress.getState().recordGame(id, correct, info.xp);
  const next = () => setRound((r) => r + 1);
  const props = { key: round, seed: Date.now() + round, onResult: finish, onNext: next };
  return (
    <div className="mx-auto max-w-3xl">
      <button onClick={() => navigate('/quest')} className="btn-ghost -ml-2 mb-2 px-2 text-xs">
        <ChevronLeft size={14} /> Variable Quest
      </button>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-ait-900 p-2.5 text-orange">{ICONS[id]}</div>
          <div>
            <h1 className="text-xl font-bold text-ait-900 dark:text-white">{info.title}</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">{info.description}</p>
          </div>
        </div>
        <div className="flex gap-2 text-xs">
          <span className="chip bg-slate-100 dark:bg-night-800">Réussites : {st?.correct ?? 0}</span>
          <span className="chip bg-orange-50 text-orange-600 dark:bg-orange/15 dark:text-orange">Série : {st?.streak ?? 0}</span>
        </div>
      </div>
      <div className="card p-5">
        {id === 'memoire' && <MemoryGame {...props} />}
        {id === 'chasseur' && <BugGame {...props} />}
        {id === 'type' && <TypeGame {...props} />}
        {id === 'point-virgule' && <SemicolonGame {...props} />}
        {id === 'melange' && <ShuffleGame {...props} />}
        {id === 'coffre' && <VaultGame {...props} />}
        {id === 'console' && <ConsoleGame {...props} />}
      </div>
    </div>
  );
}

interface GameProps {
  seed: number;
  onResult: (correct: boolean) => void;
  onNext: () => void;
}

function Feedback({ ok, children, onNext, onRetry }: { ok: boolean; children?: ReactNode; onNext: () => void; onRetry?: () => void }) {
  return (
    <div className={`mt-4 rounded-lg p-3 text-sm ${ok ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'bg-red-50 dark:bg-red-950/30'}`} aria-live="polite">
      <div className={`mb-1 flex items-center gap-2 font-semibold ${ok ? 'text-emerald-800 dark:text-emerald-200' : 'text-red-800 dark:text-red-200'}`}>
        {ok ? <CircleCheck size={18} /> : <CircleX size={18} />}
        {ok ? 'Bravo, c’est juste !' : 'Ce n’est pas tout à fait ça.'}
      </div>
      {children}
      <div className="mt-3 flex gap-2">
        {!ok && onRetry && (
          <button className="btn-outline" onClick={onRetry}>
            Réessayer
          </button>
        )}
        <button className="btn-primary" onClick={onNext}>
          <RefreshCw size={16} /> Manche suivante
        </button>
      </div>
    </div>
  );
}

/** Le résultat n'est compté qu'une seule fois par manche (première validation). */
function useOnce(onResult: (c: boolean) => void) {
  const [done, setDone] = useState(false);
  return (c: boolean) => {
    if (!done) {
      setDone(true);
      onResult(c);
    }
  };
}

// ---------- 1. Mémoire mystérieuse ----------
function MemoryGame({ seed, onResult, onNext }: GameProps) {
  const difficulty = (((useProgress.getState().games.memoire?.correct ?? 0) >= 10 ? 3 : (useProgress.getState().games.memoire?.correct ?? 0) >= 4 ? 2 : 1) as 1 | 2 | 3);
  const r = useMemo(() => genMemoryRound(makeRng(seed), difficulty), [seed, difficulty]);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<boolean | null>(null);
  const report = useOnce(onResult);
  const check = () => {
    const ok = r.vars.every((v) => Number(vals[v]?.replace(',', '.')) === r.answer[v] && vals[v]?.trim() !== '');
    setChecked(ok);
    report(ok);
  };
  return (
    <div>
      <p className="mb-3 text-sm">Exécute ces instructions dans ta tête, de haut en bas. Quelle est la valeur finale de chaque variable ?</p>
      <CodeBlock code={r.instructions.join('\n')} lineNumbers />
      <div className="mt-4 flex flex-wrap gap-3">
        {r.vars.map((v) => (
          <label key={v} className="flex items-center gap-2">
            <span className="font-mono font-bold text-ait-900 dark:text-sky-200">{v} =</span>
            <input className="input w-24 font-mono" inputMode="decimal" value={vals[v] ?? ''} onChange={(e) => setVals({ ...vals, [v]: e.target.value })} disabled={checked === true} />
          </label>
        ))}
      </div>
      {checked === null && (
        <button className="btn-orange mt-4" onClick={check} disabled={r.vars.some((v) => !vals[v])}>
          Valider
        </button>
      )}
      {checked !== null && (
        <Feedback ok={checked} onNext={onNext} onRetry={() => setChecked(null)}>
          {!checked && <p>Astuce : note la valeur de chaque variable après chaque ligne. Une affectation remplace l’ancienne valeur ; les autres variables ne changent pas.</p>}
          {checked && (
            <p>
              Valeurs finales : {r.vars.map((v) => `${v} = ${r.answer[v]}`).join(', ')}.
            </p>
          )}
        </Feedback>
      )}
    </div>
  );
}

// ---------- 2. Chasseur d'erreurs ----------
function BugGame({ seed, onResult, onNext }: GameProps) {
  const r = useMemo(() => BUG_HUNTS[Math.floor(makeRng(seed)() * BUG_HUNTS.length)], [seed]);
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [checked, setChecked] = useState<boolean | null>(null);
  const report = useOnce(onResult);
  const toggle = (n: number) => {
    if (checked !== null) return;
    const s = new Set(marked);
    if (s.has(n)) s.delete(n);
    else s.add(n);
    setMarked(s);
  };
  const check = () => {
    const ok = marked.size === r.errorLines.length && r.errorLines.every((l) => marked.has(l));
    setChecked(ok);
    report(ok);
  };
  const errors = compile(r.code).errors;
  return (
    <div>
      <p className="mb-3 text-sm">
        Ce programme contient {r.errorLines.length > 1 ? `${r.errorLines.length} erreurs` : 'une erreur'}. Touche {r.errorLines.length > 1 ? 'les lignes fautives' : 'la ligne fautive'} pour {r.errorLines.length > 1 ? 'les' : 'la'} marquer.
      </p>
      <CodeBlock code={r.code} lineNumbers highlightLines={checked === null ? marked : new Set(r.errorLines)} onLineClick={toggle} />
      {checked === null && (
        <button className="btn-orange mt-4" onClick={check} disabled={!marked.size}>
          Valider ({marked.size} ligne{marked.size > 1 ? 's' : ''} marquée{marked.size > 1 ? 's' : ''})
        </button>
      )}
      {checked !== null && (
        <Feedback ok={checked} onNext={onNext} onRetry={() => setChecked(null)}>
          <ul className="list-disc space-y-1 pl-5">
            {r.errorLines.map((l) => (
              <li key={l}>
                <b>Ligne {l}</b> : {r.explanations[l]}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">Message du simulateur : {errors[0]?.message}</p>
        </Feedback>
      )}
    </div>
  );
}

// ---------- 3. Le bon type ----------
function TypeGame({ seed, onResult, onNext }: GameProps) {
  const r = useMemo(() => genTypeRound(makeRng(seed)), [seed]);
  const [choice, setChoice] = useState<'entier' | 'reel' | null>(null);
  const report = useOnce(onResult);
  const choose = (c: 'entier' | 'reel') => {
    setChoice(c);
    report(c === r.answer);
  };
  return (
    <div className="text-center">
      <p className="text-sm text-slate-600 dark:text-slate-400">Quel type de variable faut-il pour…</p>
      <p className="my-5 text-2xl font-bold text-ait-900 dark:text-white">{r.prompt}</p>
      <div className="flex justify-center gap-3">
        {(['entier', 'reel'] as const).map((t) => (
          <button
            key={t}
            disabled={choice !== null}
            onClick={() => choose(t)}
            className={`btn min-w-32 border-2 px-6 py-4 font-mono text-lg ${choice === null ? 'border-ait-700 text-ait-900 hover:bg-ait-50 dark:text-sky-200 dark:hover:bg-night-800' : t === r.answer ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200' : choice === t ? 'border-red-400 bg-red-50 text-red-700 dark:bg-red-900/30' : 'border-slate-200 opacity-50 dark:border-night-700'}`}
          >
            {t === 'reel' ? 'réel' : 'entier'}
          </button>
        ))}
      </div>
      {choice && (
        <div className="text-left">
          <Feedback ok={choice === r.answer} onNext={onNext}>
            <p>{r.explain}</p>
          </Feedback>
        </div>
      )}
    </div>
  );
}

// ---------- 4. Point-virgule perdu ----------
function SemicolonGame({ seed, onResult, onNext }: GameProps) {
  const r = useMemo(() => genSemicolonRound(makeRng(seed)), [seed]);
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [checked, setChecked] = useState<boolean | null>(null);
  const report = useOnce(onResult);
  const need = new Set(r.needs);
  const toggle = (i: number) => {
    if (checked !== null || r.lines[i].trim() === '') return;
    const s = new Set(marked);
    if (s.has(i)) s.delete(i);
    else s.add(i);
    setMarked(s);
  };
  const check = () => {
    const ok = marked.size === need.size && [...need].every((i) => marked.has(i));
    setChecked(ok);
    report(ok);
  };
  const shown = checked === null ? marked : need;
  return (
    <div>
      <p className="mb-3 text-sm">Tous les points-virgules ont disparu ! Touche le bouton <b>;</b> au bout des lignes qui en ont besoin. Attention : les mots-clés de structure (Début, Si, FinSi…) n’en ont pas besoin.</p>
      <div className="overflow-hidden rounded-xl border border-night-700 bg-[#0d1726] p-2 font-mono text-[13px] sm:text-sm">
        {r.lines.map((l, i) => {
          const wrong = checked !== null && marked.has(i) !== need.has(i);
          return (
            <div key={i} className={`flex items-center gap-2 rounded px-1 ${wrong ? 'bg-red-500/20' : ''}`}>
              <span className="w-5 shrink-0 select-none text-right text-slate-500">{i + 1}</span>
              <span className="min-w-0 flex-1 whitespace-pre text-slate-100">
                {highlightSegments(l).map((s, j) => (
                  <span key={j} className={s.cls === 'plain' ? '' : `tok-${s.cls}`}>
                    {s.text}
                  </span>
                ))}
                {shown.has(i) && <span className="font-bold text-orange">;</span>}
              </span>
              {l.trim() !== '' && (
                <button onClick={() => toggle(i)} disabled={checked !== null} className={`h-7 w-7 shrink-0 rounded font-bold ${shown.has(i) ? 'bg-orange text-white' : 'border border-night-700 text-slate-500 hover:border-orange'}`} aria-label={`Point-virgule ligne ${i + 1}`}>
                  ;
                </button>
              )}
            </div>
          );
        })}
      </div>
      {checked === null && (
        <button className="btn-orange mt-4" onClick={check}>
          Valider
        </button>
      )}
      {checked !== null && (
        <Feedback ok={checked} onNext={onNext} onRetry={() => setChecked(null)}>
          <p>{checked ? 'Chaque instruction simple et chaque déclaration se termine par un point-virgule.' : 'Les lignes en rouge sont incorrectes. Le corrigé est affiché.'}</p>
          {!checked && compile(applySemicolons(r.lines, marked)).errors[0] && <p className="mt-1 text-xs">Le simulateur aurait signalé : {compile(applySemicolons(r.lines, marked)).errors[0].message}</p>}
        </Feedback>
      )}
    </div>
  );
}

// ---------- 5. Algorithme mélangé ----------
function ShuffleGame({ seed, onResult, onNext }: GameProps) {
  const r = useMemo(() => genShuffleRound(makeRng(seed)), [seed]);
  const [order, setOrder] = useState<string[]>(r.shuffled);
  const [checked, setChecked] = useState<boolean | null>(null);
  const report = useOnce(onResult);
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    const o = order.slice();
    [o[i], o[j]] = [o[j], o[i]];
    setOrder(o);
    setChecked(null);
  };
  const check = () => {
    const ok = checkShuffle(r, order);
    setChecked(ok);
    report(ok);
  };
  return (
    <div>
      <p className="mb-1 text-sm">
        Programme : <b>{r.title}</b>. Remets les instructions dans un ordre qui fonctionne avec les flèches ↑ ↓. Plusieurs ordres peuvent être corrects : ton programme est exécuté pour vérifier.
      </p>
      <CodeBlock code={r.header.join('\n')} className="mt-3 rounded-b-none" />
      <ol className="space-y-1 border-x border-night-700 bg-[#0d1726] p-2">
        {order.map((l, i) => (
          <li key={`${l}-${i}`} className="flex items-center gap-2 rounded-md bg-night-800 px-2 py-1">
            <span className="min-w-0 flex-1 truncate pl-4 font-mono text-[13px] text-slate-100">
              {highlightSegments(l).map((s, j) => (
                <span key={j} className={s.cls === 'plain' ? '' : `tok-${s.cls}`}>
                  {s.text}
                </span>
              ))}
            </span>
            <button className="rounded p-1.5 text-slate-300 hover:bg-night-700 disabled:opacity-30" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Monter">
              <ArrowUp size={16} />
            </button>
            <button className="rounded p-1.5 text-slate-300 hover:bg-night-700 disabled:opacity-30" onClick={() => move(i, 1)} disabled={i === order.length - 1} aria-label="Descendre">
              <ArrowDown size={16} />
            </button>
          </li>
        ))}
      </ol>
      <CodeBlock code="Fin" className="rounded-t-none" />
      {checked === null && (
        <button className="btn-orange mt-4" onClick={check}>
          Valider l’ordre
        </button>
      )}
      {checked !== null && (
        <Feedback ok={checked} onNext={onNext} onRetry={() => setChecked(null)}>
          <p>{checked ? 'Ton programme produit exactement le résultat attendu.' : 'Avec cet ordre, le programme ne donne pas le bon résultat (ou provoque une erreur). Rappel : une variable doit recevoir une valeur avant d’être utilisée, et on lit les données avant de calculer.'}</p>
        </Feedback>
      )}
    </div>
  );
}

// ---------- 6. Coffre des variables ----------
function VaultGame({ seed, onResult, onNext }: GameProps) {
  const r = useMemo(() => genMemoryRound(makeRng(seed), 2), [seed]);
  const [step, setStep] = useState(0);
  const [boxes, setBoxes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const report = useOnce(onResult);
  const done = step >= r.instructions.length;
  const validate = () => {
    const expected = r.states[step];
    const wrong = r.vars.filter((v) => {
      const want = expected[v];
      const got = boxes[v]?.trim() ?? '';
      return want === null ? got !== '' : Number(got.replace(',', '.')) !== want || got === '';
    });
    if (wrong.length) {
      setError(`Vérifie la case ${wrong.join(' et ')}. Quelle valeur l’instruction y range-t-elle ? Les autres cases ne changent pas.`);
      setMistakes((m) => m + 1);
      return;
    }
    setError(null);
    const n = step + 1;
    setStep(n);
    if (n >= r.instructions.length) report(mistakes === 0);
  };
  return (
    <div>
      <p className="mb-3 text-sm">Tu es l’ordinateur ! Pour chaque instruction surlignée, mets à jour le contenu des cases de la mémoire, puis valide.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-night-700 bg-[#0d1726] p-2 font-mono text-sm">
          {r.instructions.map((l, i) => (
            <div key={i} className={`rounded px-2 py-1 ${i === step ? 'bg-orange/25 ring-1 ring-orange' : i < step ? 'opacity-50' : ''}`}>
              <span className="mr-2 text-slate-500">{i + 1}</span>
              {highlightSegments(l).map((s, j) => (
                <span key={j} className={s.cls === 'plain' ? 'text-slate-100' : `tok-${s.cls}`}>
                  {s.text}
                </span>
              ))}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap content-start gap-3">
          {r.vars.map((v) => (
            <div key={v} className="w-28 rounded-xl border-2 border-ait-700 bg-ait-50 p-2 text-center dark:bg-night-800">
              <div className="font-mono text-sm font-bold text-ait-900 dark:text-sky-200">{v}</div>
              <input
                className="mt-1 w-full rounded-md border border-slate-300 bg-white py-2 text-center font-mono text-lg dark:border-night-700 dark:bg-night-900"
                inputMode="decimal"
                value={boxes[v] ?? ''}
                placeholder="vide"
                disabled={done}
                onChange={(e) => setBoxes({ ...boxes, [v]: e.target.value })}
                aria-label={`Contenu de ${v}`}
              />
            </div>
          ))}
        </div>
      </div>
      {error && <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">{error}</p>}
      {!done && (
        <button className="btn-orange mt-4" onClick={validate}>
          Exécuter l’instruction {step + 1}
        </button>
      )}
      {done && (
        <Feedback ok={mistakes === 0} onNext={onNext}>
          <p>{mistakes === 0 ? 'Sans aucune erreur : tu raisonnes exactement comme l’ordinateur !' : `Coffre rempli, avec ${mistakes} correction${mistakes > 1 ? 's' : ''}. Recommence une manche pour gagner des XP sans faute.`}</p>
        </Feedback>
      )}
    </div>
  );
}

// ---------- 7. Prédire la console ----------
function ConsoleGame({ seed, onResult, onNext }: GameProps) {
  const r = useMemo(() => genConsoleRound(makeRng(seed)), [seed]);
  const [text, setText] = useState('');
  const [checked, setChecked] = useState<boolean | null>(null);
  const report = useOnce(onResult);
  const check = () => {
    const ok = sameOutput(r.expected, text.split('\n'));
    setChecked(ok);
    report(ok);
  };
  void shuffle;
  return (
    <div>
      <p className="mb-3 text-sm">Lis le programme et écris exactement ce qu’il va afficher (une ligne par Afficher).</p>
      <CodeBlock code={r.code} lineNumbers />
      <label className="mt-4 block text-sm font-medium" htmlFor="prediction">
        Ma prédiction de la console :
      </label>
      <textarea id="prediction" rows={Math.max(2, r.expected.length)} className="input mt-1 font-mono" value={text} onChange={(e) => setText(e.target.value)} disabled={checked === true} autoCapitalize="off" spellCheck={false} />
      {checked === null && (
        <button className="btn-orange mt-3" onClick={check} disabled={!text.trim()}>
          Comparer avec l’exécution
        </button>
      )}
      {checked !== null && (
        <Feedback ok={checked} onNext={onNext} onRetry={() => setChecked(null)}>
          <p className="mb-1">Affichage réel du programme :</p>
          <pre className="rounded-md bg-[#0a1220] p-2 font-mono text-xs text-slate-100">{r.expected.join('\n')}</pre>
        </Feedback>
      )}
    </div>
  );
}
