import { describe, it, expect } from 'vitest';
import { LESSONS } from '../src/data/curriculum';
import { DOCS } from '../src/data/docs';
import { runHeadless } from '../src/engine';

describe('cursus', () => {
  it('contient les 3 niveaux et 23 modules', () => {
    expect(LESSONS.filter((l) => l.level === 1)).toHaveLength(8);
    expect(LESSONS.filter((l) => l.level === 2)).toHaveLength(8);
    expect(LESSONS.filter((l) => l.level === 3)).toHaveLength(7);
  });
  for (const l of LESSONS) {
    l.sections.filter((s) => s.code).forEach((s, i) => {
      it(`exemple ${i + 1} de « ${l.title} » s’exécute`, () => {
        const r = runHeadless(s.code!, s.inputs ?? []);
        expect(r.errors, `${l.id} / ${s.title}`).toEqual([]);
        expect(r.ok).toBe(true);
      });
    });
    it(`quiz de « ${l.title} » cohérent`, () => {
      for (const q of l.quiz) expect(q.answer).toBeLessThan(q.options.length);
    });
  }
});

describe('documentation', () => {
  it('contient toutes les fiches demandées', () => {
    const words = DOCS.map((d) => d.id);
    for (const w of ['algorithme', 'variables', 'entier', 'reel', 'debut', 'fin', 'lire', 'afficher', 'ecrire', 'affectation', 'si', 'sinon', 'pour', 'tantque', 'div', 'mod', 'commentaires', 'point-virgule'])
      expect(words).toContain(w);
  });
  for (const d of DOCS) {
    it(`l’exemple de la fiche « ${d.word} » s’exécute`, () => {
      const r = runHeadless(d.example, d.inputs ?? []);
      expect(r.errors, d.id).toEqual([]);
    });
  }
});
