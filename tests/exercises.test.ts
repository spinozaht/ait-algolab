import { describe, it, expect } from 'vitest';
import { EXERCISES, PROJECTS, ALL_EXERCISES } from '../src/data/exercises';
import { gradeExercise } from '../src/exercises/grader';
import { compile } from '../src/engine';

describe('banque d’exercices', () => {
  it('contient au moins 50 exercices dont 30 élémentaires', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(50);
    expect(EXERCISES.filter((e) => e.level === 1).length).toBeGreaterThanOrEqual(30);
    expect(PROJECTS.length).toBe(8);
  });
  it('a des identifiants uniques et des champs complets', () => {
    const ids = new Set(ALL_EXERCISES.map((e) => e.id));
    expect(ids.size).toBe(ALL_EXERCISES.length);
    for (const e of ALL_EXERCISES) {
      expect(e.title && e.instruction && e.explanation && e.solution, e.id).toBeTruthy();
      expect(e.hints.length, e.id).toBeGreaterThan(0);
      if (e.kind !== 'qcm') expect(e.tests.length, e.id).toBeGreaterThan(0);
    }
  });
  for (const ex of ALL_EXERCISES) {
    it(`la solution de « ${ex.title} » est valide et acceptée`, () => {
      expect(compile(ex.solution).errors, ex.id).toEqual([]);
      if (ex.kind === 'qcm') return;
      const r = gradeExercise(ex, ex.solution);
      expect(r.items.filter((i) => !i.passed), ex.id).toEqual([]);
    });
    if (ex.kind !== 'qcm') {
      it(`le code de départ de « ${ex.title} » n’est pas déjà accepté`, () => {
        if (ex.id === 'commentaire') return expect(gradeExercise(ex, ex.starter).passed).toBe(false);
        expect(gradeExercise(ex, ex.starter).passed, ex.id).toBe(false);
      });
    }
  }
  it('accepte une solution différente de la solution officielle', () => {
    const ex = EXERCISES.find((e) => e.id === 'somme-saisie')!;
    const other = 'Algorithme Autre\nVariables\n  x, y : entier;\nDébut\n  Lire(x);\n  Lire(y);\n  Afficher("Total = ", x + y);\nFin';
    expect(gradeExercise(ex, other).passed).toBe(true);
  });
  it('refuse un programme qui affiche un résultat écrit à la main', () => {
    const ex = EXERCISES.find((e) => e.id === 'double')!;
    const cheat = 'Algorithme Triche\nVariables\n  n : entier;\nDébut\n  Lire(n);\n  Afficher(10);\nFin';
    expect(gradeExercise(ex, cheat).passed).toBe(false);
  });
});
