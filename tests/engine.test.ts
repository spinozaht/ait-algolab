import { describe, it, expect } from 'vitest';
import { compile, runHeadless, tokenize, Interpreter } from '../src/engine';
import { Runner, type RunnerState } from '../src/engine/runner';

const wrap = (decl: string, body: string) => `Algorithme Test\nVariables\n${decl}\nDébut\n${body}\nFin`;

describe('lexer', () => {
  it('reconnaît les mots-clés sans tenir compte de la casse ni des accents', () => {
    const t = tokenize('DEBUT début Debut FinSi finsi JusquÀ Jusqu’à');
    expect(t.filter((x) => x.type === 'keyword').map((x) => x.value)).toEqual(['debut', 'debut', 'debut', 'finsi', 'finsi', 'jusqua', 'jusqua']);
  });
  it('ignore les trois formes de commentaires', () => {
    const src = wrap('a : entier;', '// commentaire\na ← 2; // fin de ligne\n/*\n plusieurs\n lignes\n*/\nAfficher(a);');
    const r = runHeadless(src);
    expect(r.ok).toBe(true);
    expect(r.outputs).toEqual(['2']);
  });
  it('signale un guillemet non fermé', () => {
    const r = compile(wrap('', 'Afficher("Bonjour);'));
    expect(r.errors[0].code).toBe('guillemet');
  });
  it('signale un commentaire non fermé', () => {
    const r = compile(wrap('', '/* oups\nAfficher(1);'));
    expect(r.errors[0].code).toBe('commentaire-non-ferme');
  });
});

describe('déclarations et affectations', () => {
  it('déclare un entier et un réel et affecte avec ←', () => {
    const r = runHeadless(wrap('a : entier;\nb : réel;', 'a ← 2;\nb ← 5.5;\nAfficher(a);\nAfficher(b);'));
    expect(r.ok).toBe(true);
    expect(r.outputs).toEqual(['2', '5.5']);
    expect(r.values.a).toEqual({ t: 'entier', v: 2 });
    expect(r.values.b).toEqual({ t: 'reel', v: 5.5 });
  });
  it('rejette une affectation avec =', () => {
    const r = compile(wrap('a : entier;', 'a = 5;'));
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0].code).toBe('affectation-egal');
    expect(r.errors[0].message).toContain('utilise la flèche ←');
    expect(r.errors[0].suggestion).toBe('a ← 5;');
  });
  it('rejette <- et propose ←', () => {
    const r = compile(wrap('a : entier;', 'a <- 5;'));
    expect(r.errors[0].code).toBe('affectation-ascii');
  });
  it('détecte un point-virgule manquant à la bonne ligne', () => {
    const src = 'Algorithme T\nVariables\n  a : entier;\nDébut\n  a ← 5\n  Afficher(a);\nFin';
    const r = compile(src);
    expect(r.errors[0].code).toBe('point-virgule');
    expect(r.errors[0].line).toBe(5);
    expect(r.errors[0].message).toContain('point-virgule');
    expect(r.errors[0].suggestion).toBe('a ← 5;');
  });
  it('détecte un point-virgule manquant dans une déclaration', () => {
    const r = compile('Algorithme T\nVariables\n  a : entier\nDébut\nFin');
    expect(r.errors[0].code).toBe('point-virgule');
    expect(r.errors[0].line).toBe(3);
  });
  it('refuse une valeur décimale dans un entier', () => {
    const r = compile(wrap('a : entier;', 'a ← 2.5;'));
    expect(r.errors[0].code).toBe('type-incompatible');
    expect(r.errors[0].message).toBe('La variable a est de type entier. Elle ne peut pas recevoir une valeur décimale. Utilise un nombre entier ou déclare a comme réel.');
  });
  it('signale une variable non déclarée', () => {
    const r = compile(wrap('', 'Afficher(x);'));
    expect(r.errors[0].code).toBe('non-declaree');
    expect(r.errors[0].message).toBe("La variable x n’a pas été déclarée. Déclare-la dans la section Variables avant de l’utiliser.");
  });
  it('signale une variable déjà déclarée', () => {
    const r = compile(wrap('a : entier;\na : réel;', ''));
    expect(r.errors[0].code).toBe('deja-declaree');
  });
  it('signale une variable non initialisée à l’exécution', () => {
    const r = runHeadless(wrap('a, b : entier;', 'b ← a + 1;'));
    expect(r.ok).toBe(false);
    expect(r.errors[0].code).toBe('non-initialisee');
    expect(r.errors[0].line).toBe(5);
  });
  it('la copie de a dans b est indépendante', () => {
    const r = runHeadless(wrap('a, b : entier;', 'a ← 2;\nb ← a + 3;\na ← 10;'));
    expect(r.values.a).toEqual({ t: 'entier', v: 10 });
    expect(r.values.b).toEqual({ t: 'entier', v: 5 });
  });
  it('signale un mot-clé manquant (Début, Fin, Algorithme)', () => {
    expect(compile('Algorithme T\nVariables\na : entier;\na ← 1;\nFin').errors[0].code).toBe('mot-cle-manquant');
    expect(compile('Algorithme T\nDébut\nAfficher(1);').errors[0].code).toBe('mot-cle-manquant');
    expect(compile('Début\nAfficher(1);\nFin').errors[0].code).toBe('mot-cle-manquant');
  });
  it('signale une instruction inconnue avec suggestion', () => {
    const r = compile(wrap('', 'Afficherr("x");'));
    expect(r.errors[0].code).toBe('instruction-inconnue');
    expect(r.errors[0].message).toContain('Afficher');
  });
  it('signale une parenthèse manquante', () => {
    expect(compile(wrap('a : entier;', 'a ← (2 + 3;')).errors[0].code).toBe('parenthese');
    expect(compile(wrap('', 'Afficher("x";')).errors[0].code).toBe('parenthese');
  });
  it('signale plusieurs erreurs sur des lignes différentes', () => {
    const r = compile(wrap('a : entier;', 'a = 5;\nAfficher(a)\nAfficher(z);'));
    expect(r.errors.length).toBeGreaterThanOrEqual(2);
  });
  it('accepte les mots-clés en majuscules ou minuscules', () => {
    const r = runHeadless('ALGORITHME t\nVARIABLES\na : ENTIER;\nDEBUT\na ← 1;\nafficher(a);\nfin');
    expect(r.outputs).toEqual(['1']);
  });
});

describe('entrées et sorties', () => {
  it('exécute Lire, Afficher et Écrire', () => {
    const src = `Algorithme CalculSomme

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
    Afficher(somme);
    Afficher("Résultat : ", somme);
Fin`;
    const r = runHeadless(src, [3, 4]);
    expect(r.ok).toBe(true);
    expect(r.outputs).toEqual(['Entrez le premier nombre :', 'Entrez le deuxième nombre :', '7', 'Résultat : 7']);
  });
  it('redemande la saisie si le type est incorrect', () => {
    const r = runHeadless(wrap('a : entier;', 'Lire(a);\nAfficher(a);'), ['bonjour', '2.5', '4']);
    expect(r.ok).toBe(true);
    expect(r.invalidInputs).toBe(2);
    expect(r.outputs).toEqual(['4']);
  });
  it('accepte la virgule décimale à la saisie d’un réel', () => {
    const r = runHeadless(wrap('x : réel;', 'Lire(x);\nAfficher(x * 2);'), ['2,5']);
    expect(r.outputs).toEqual(['5']);
  });
  it('accepte les guillemets typographiques', () => {
    expect(runHeadless(wrap('', 'Afficher(“Bonjour”);')).outputs).toEqual(['Bonjour']);
  });
});

describe('opérateurs', () => {
  const calc = (expr: string, type = 'réel') => runHeadless(wrap(`x : ${type};`, `x ← ${expr};\nAfficher(x);`)).outputs[0];
  it('respecte les priorités arithmétiques', () => {
    expect(calc('2 + 3 * 4', 'entier')).toBe('14');
    expect(calc('(2 + 3) * 4', 'entier')).toBe('20');
    expect(calc('10 - 4 - 3', 'entier')).toBe('3');
    expect(calc('-2 * 3', 'entier')).toBe('-6');
    expect(calc('7 / 2')).toBe('3.5');
    expect(calc('0.1 + 0.2')).toBe('0.3');
  });
  it('calcule DIV et MOD', () => {
    expect(calc('17 DIV 5', 'entier')).toBe('3');
    expect(calc('17 mod 5', 'entier')).toBe('2');
    expect(calc('2 + 17 MOD 5 * 2', 'entier')).toBe('6');
  });
  it('refuse / dans un entier avec un message sur DIV', () => {
    const r = compile(wrap('x, a : entier;', 'a ← 4;\nx ← a / 2;'));
    expect(r.errors[0].message).toContain('DIV');
  });
  it('détecte la division par zéro', () => {
    const r = runHeadless(wrap('a, b : entier;', 'a ← 0;\nb ← 5 DIV a;'));
    expect(r.errors[0].code).toBe('division-zero');
  });
  it('évalue les comparaisons et opérateurs logiques', () => {
    const r = runHeadless(wrap('a : entier;', 'a ← 5;\nAfficher(a ≥ 5, " ", a ≠ 5, " ", a > 1 ET a < 10, " ", NON (a = 5) OU a ≤ 4, " ", a <= 5, " ", a <> 4);'));
    expect(r.outputs).toEqual(['VRAI FAUX VRAI FAUX VRAI VRAI']);
  });
  it('refuse d’additionner texte et nombre', () => {
    const r = runHeadless(wrap('a : entier;', 'a ← 1;\nAfficher("x" + a);'));
    expect(r.errors[0].code).toBe('type-incompatible');
  });
});

describe('structures de contrôle', () => {
  it('exécute Si ... Alors ... Sinon', () => {
    const src = wrap('moyenne : réel;', 'Lire(moyenne);\nSi moyenne ≥ 10 Alors\n  Afficher("Admis");\nSinon\n  Afficher("Non admis");\nFinSi');
    expect(runHeadless(src, [12]).outputs).toEqual(['Admis']);
    expect(runHeadless(src, [8.5]).outputs).toEqual(['Non admis']);
  });
  it('exécute les conditions imbriquées et SinonSi', () => {
    const src = wrap(
      'n : entier;',
      'Lire(n);\nSi n > 0 Alors\n  Afficher("positif");\nSinonSi n < 0 Alors\n  Afficher("négatif");\nSinon\n  Si n = 0 Alors\n    Afficher("nul");\n  FinSi\nFinSi',
    );
    expect(runHeadless(src, [5]).outputs).toEqual(['positif']);
    expect(runHeadless(src, [-5]).outputs).toEqual(['négatif']);
    expect(runHeadless(src, [0]).outputs).toEqual(['nul']);
  });
  it('exécute la boucle Pour (avec pas)', () => {
    expect(runHeadless(wrap('i : entier;', 'Pour i ← 1 À 5 Faire\n  Afficher(i);\nFinPour')).outputs).toEqual(['1', '2', '3', '4', '5']);
    expect(runHeadless(wrap('i : entier;', 'Pour i ← 10 À 1 Pas -3 Faire\n  Afficher(i);\nFinPour')).outputs).toEqual(['10', '7', '4', '1']);
    expect(runHeadless(wrap('i : entier;', 'Pour i ← 1 a 3 Faire\n  Afficher(i);\nFinPour')).outputs).toEqual(['1', '2', '3']);
  });
  it('exécute la boucle TantQue', () => {
    expect(runHeadless(wrap('i : entier;', 'i ← 1;\nTantQue i ≤ 3 Faire\n  Afficher(i);\n  i ← i + 1;\nFinTantQue')).outputs).toEqual(['1', '2', '3']);
  });
  it('exécute la boucle Répéter', () => {
    const r = runHeadless(wrap('nombre : entier;', 'Répéter\n  Lire(nombre);\nJusquÀ nombre > 0;\nAfficher(nombre);'), [-1, 0, 7]);
    expect(r.outputs).toEqual(['7']);
  });
  it('arrête une boucle infinie', () => {
    const r = runHeadless(wrap('i : entier;', 'i ← 1;\nTantQue i > 0 Faire\n  i ← i + 1;\nFinTantQue'), [], { maxSteps: 5000 });
    expect(r.ok).toBe(false);
    expect(r.errors[0].code).toBe('limite-execution');
  });
  it('signale une structure incomplète', () => {
    expect(compile(wrap('a : entier;', 'a ← 1;\nSi a > 0 Alors\n  Afficher(a);')).errors.some((e) => e.code === 'structure-incomplete')).toBe(true);
    expect(compile(wrap('a : entier;', 'a ← 1;\nSi a > 0\n  Afficher(a);\nFinSi')).errors[0].code).toBe('mot-cle-manquant');
    expect(compile(wrap('i : entier;', 'Pour i ← 1 À 3 Faire\n  Afficher(i);\nFin')).errors.length).toBeGreaterThan(0);
  });
  it('gère les tableaux', () => {
    const src = wrap('t : tableau[1..3] de entier;\ni, s : entier;', 's ← 0;\nPour i ← 1 À 3 Faire\n  t[i] ← i * 10;\n  s ← s + t[i];\nFinPour\nAfficher(s);');
    expect(runHeadless(src).outputs).toEqual(['60']);
    expect(runHeadless(wrap('t : tableau[1..3] de entier;', 't[4] ← 1;')).errors[0].code).toBe('indice-tableau');
  });
  it('gère les constantes et les chaînes', () => {
    const src = 'Algorithme C\nConstantes\n  TAUX = 0.1;\nVariables\n  nom : chaîne;\n  p : réel;\nDébut\n  nom ← "Ana";\n  p ← 200 * TAUX;\n  Afficher("Bonjour " + nom, " : ", p);\nFin';
    expect(runHeadless(src).outputs).toEqual(['Bonjour Ana : 20']);
  });
});

describe('mémoire et pas à pas', () => {
  it('met à jour la mémoire avec valeur précédente et ligne', () => {
    const c = compile(wrap('a : entier;', 'a ← 2;\na ← a + 3;'));
    const it2 = new Interpreter(c.program!, { explain: true });
    const gen = it2.run();
    const events = [...gen];
    const snap = it2.snapshot();
    expect(snap[0]).toMatchObject({ name: 'a', type: 'entier', value: '5', previous: '2', initialized: true, lastLine: 6 });
    const after = events.filter((e) => e.kind === 'after');
    const expl = (after[1] as { explanation: string[] }).explanation;
    expect(expl).toEqual([
      'L’ordinateur récupère la valeur actuelle de a : 2.',
      'Il calcule 2 + 3 = 5.',
      'Il obtient 5.',
      'Il remplace l’ancienne valeur de a (2) par 5.',
    ]);
  });

  it('le Runner avance instruction par instruction et attend la saisie', async () => {
    let state: RunnerState | null = null;
    const runner = new Runner((s) => (state = s));
    runner.start(wrap('a : entier;', 'Lire(a);\na ← a + 3;\nAfficher(a);'), 'step');
    expect(state!.status).toBe('paused');
    expect(state!.nextLine).toBe(5);
    runner.step();
    expect(state!.status).toBe('waiting-input');
    runner.provideInput('5');
    expect(state!.status).toBe('paused');
    expect(state!.currentLine).toBe(5);
    expect(state!.nextLine).toBe(6);
    expect(state!.memory[0].value).toBe('5');
    runner.step();
    expect(state!.currentLine).toBe(6);
    expect(state!.memory[0].value).toBe('8');
    expect(state!.explanation).toContain('Il calcule 5 + 3 = 8.');
    runner.step();
    expect(state!.status).toBe('finished');
    expect(state!.console.filter((l) => l.kind === 'output').map((l) => l.text)).toEqual(['8']);
  });

  it('le Runner peut suspendre puis arrêter une boucle infinie sans bloquer', async () => {
    let state: RunnerState | null = null;
    const runner = new Runner((s) => (state = s));
    runner.setMaxSteps(1_000_000);
    runner.start(wrap('i : entier;', 'i ← 0;\nTantQue VRAI Faire\n  i ← i + 1;\nFinTantQue'), 'run');
    await new Promise((r) => setTimeout(r, 20));
    expect(state!.status).toBe('running');
    runner.pause();
    await new Promise((r) => setTimeout(r, 20));
    expect(state!.status).toBe('paused');
    runner.stop();
    expect(state!.status).toBe('stopped');
  });
});
