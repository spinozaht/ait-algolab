import { describe, it, expect } from 'vitest';
import {
  BUG_HUNTS, reportedLines, genMemoryRound, makeRng, genTypeRound, genSemicolonRound, applySemicolons,
  genShuffleRound, checkShuffle, genConsoleRound, sameOutput,
} from '../src/quest/games';
import { compile, runHeadless } from '../src/engine';

describe('Variable Quest', () => {
  it('chaque programme du chasseur d’erreurs a exactement les erreurs annoncées', () => {
    for (const b of BUG_HUNTS) expect(reportedLines(b.code), b.code).toEqual(b.errorLines);
  });
  it('la mémoire mystérieuse calcule des réponses cohérentes', () => {
    const rng = makeRng(42);
    for (let i = 0; i < 200; i++) {
      const r = genMemoryRound(rng, ((i % 3) + 1) as 1 | 2 | 3);
      expect(r.states).toHaveLength(r.instructions.length);
      for (const v of r.vars) expect(Number.isFinite(r.answer[v])).toBe(true);
    }
  });
  it('le bon type génère des réponses valides', () => {
    const rng = makeRng(1);
    for (let i = 0; i < 100; i++) {
      const r = genTypeRound(rng);
      expect(['entier', 'reel']).toContain(r.answer);
    }
  });
  it('le point-virgule perdu : la bonne réponse redonne un programme valide', () => {
    const rng = makeRng(7);
    for (let i = 0; i < 30; i++) {
      const r = genSemicolonRound(rng);
      expect(compile(applySemicolons(r.lines, new Set(r.needs))).errors).toEqual([]);
      expect(compile(applySemicolons(r.lines, new Set())).errors.length).toBeGreaterThan(0);
    }
  });
  it('l’algorithme mélangé accepte l’ordre original', () => {
    const rng = makeRng(3);
    for (let i = 0; i < 30; i++) {
      const r = genShuffleRound(rng);
      expect(checkShuffle(r, r.body)).toBe(true);
    }
  });
  it('l’algorithme mélangé refuse un ordre incorrect', () => {
    const rng = makeRng(5);
    const r = genShuffleRound(rng);
    expect(checkShuffle(r, [...r.body].reverse())).toBe(false);
  });
  it('prédire la console', () => {
    const rng = makeRng(9);
    for (let i = 0; i < 50; i++) {
      const r = genConsoleRound(rng);
      expect(runHeadless(r.code).ok).toBe(true);
      expect(sameOutput(r.expected, r.expected)).toBe(true);
    }
  });
});
