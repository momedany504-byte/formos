import { describe, it, expect } from 'vitest';
import { warmupPyramid, calculatePlates, imbalanceWarning, suggestedRestSec } from './gymMath';

describe('warmupPyramid', () => {
  it('working 100kg → 50/70/85', () => {
    const sets = warmupPyramid(100);
    expect(sets.map((s) => s.weight)).toEqual([50, 70, 85]);
    expect(sets.map((s) => s.pctOfWorking)).toEqual([0.5, 0.7, 0.85]);
    expect(sets[0].reps).toBe('8–10');
    expect(sets[1].reps).toBe('5');
    expect(sets[2].reps).toBe('3');
  });

  it('micro-rests 60–90s', () => {
    for (const s of warmupPyramid(60)) {
      expect(s.microRestSec).toEqual([60, 90]);
    }
  });

  it('rounds to 0.1kg', () => {
    const sets = warmupPyramid(73.4);
    expect(sets[0].weight).toBe(36.7);
    expect(sets[1].weight).toBe(51.4);
    expect(sets[2].weight).toBe(62.4);
  });
});

describe('calculatePlates', () => {
  it('100kg metric → largest-first greedy: 25+15 per side (40 kg/side)', () => {
    const r = calculatePlates(100, 'metric');
    expect(r.ok).toBe(true);
    // (100−20)/2 = 40 per side; largest-first greedy picks 25 then 15.
    // (The §12.2 example "25+10+5" is an equal-total alternative decomposition;
    //  the normative §8.5 algorithm is largest-first greedy.)
    expect(r.perSide.sort((a, b) => b - a)).toEqual([25, 15]);
    expect(r.perSide.reduce((a, b) => a + b, 0)).toBe(40);
    expect(r.barWeight).toBe(20);
  });

  it('exactly bar weight → no plates', () => {
    const r = calculatePlates(20, 'metric');
    expect(r.ok).toBe(true);
    expect(r.perSide).toEqual([]);
  });

  it('target below bar → error chip reason', () => {
    const r = calculatePlates(15, 'metric');
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('under_bar');
  });

  it('odd unrepresentable target → nearest + delta', () => {
    const r = calculatePlates(20.1, 'metric');
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('not_representable');
    expect(r.nearestAlternative).toBeDefined();
    expect(r.nearestAlternative!.totalWeight).toBe(20);
    expect(r.nearestAlternative!.delta).toBe(-0.1);
  });

  it('imperial: 225lb → 45+45 per side on 45lb bar', () => {
    const r = calculatePlates(225, 'imperial');
    expect(r.ok).toBe(true);
    // (225−45)/2 = 90 per side → largest-first: 45+45
    expect(r.perSide.sort((a, b) => b - a)).toEqual([45, 45]);
    expect(r.barWeight).toBe(45);
  });

  it('custom plate set respected', () => {
    const r = calculatePlates(60, 'metric', [20, 10]);
    expect(r.ok).toBe(true);
    // (60-20)/2 = 20 per side → two 10s or one 20
    expect(r.perSide.reduce((a, b) => a + b, 0)).toBe(20);
  });
});

describe('imbalanceWarning', () => {
  it('>5% between sides warns', () => {
    expect(imbalanceWarning(50, 60)).toBe(true);
    expect(imbalanceWarning(50, 52)).toBe(false);
  });
  it('one side empty → unilateral, no warning', () => {
    expect(imbalanceWarning(50, undefined)).toBe(false);
    expect(imbalanceWarning(undefined, 50)).toBe(false);
  });
});

describe('suggestedRestSec', () => {
  it('compound heavy → 2–3 min; isolation light → 60–90s', () => {
    expect(suggestedRestSec(true, 0)).toBe(180);
    expect(suggestedRestSec(true, undefined)).toBe(150);
    expect(suggestedRestSec(false, 4)).toBe(75);
    expect(suggestedRestSec(false, 1)).toBe(120);
  });
});