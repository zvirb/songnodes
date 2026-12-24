import { describe, expect, it } from 'vitest';
import { deltaText, fitBand, fitStep, waveFit } from './energyWave';

describe('fitStep', () => {
  it('buckets the distance from target', () => {
    expect([0, 1, -1, 2, -2, 3, -5].map(fitStep)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
});

describe('waveFit', () => {
  it('scores a set exactly on its wave at 100', () => {
    const fit = waveFit([{ e: 4, tgt: 4 }, { e: 6, tgt: 6 }, { e: 8, tgt: 8 }]);
    expect(fit).toMatchObject({ score: 100, scored: 3, unknown: 0, worst: [], methodsAgree: true });
    expect(fit.counts).toEqual({ 0: 3, 1: 0, 2: 0, 3: 0 });
  });

  it('gives the same score by both methods and names the furthest slots', () => {
    // deltas 0, +1, -2, +4 -> closeness 1, 2/3, 1/3, 0 -> mean 0.5 -> 50; points 3+2+1+0 = 6 of 12 -> 50
    const fit = waveFit([{ e: 5, tgt: 5 }, { e: 7, tgt: 6 }, { e: 5, tgt: 7 }, { e: 9, tgt: 5 }]);
    expect(fit.score).toBe(50);
    expect(fit.methodsAgree).toBe(true);
    expect(fit.worst.map((w) => [w.slot, w.delta])).toEqual([[4, 4], [3, -2]]);
  });

  it('leaves empty slots and unknown energy out of the score', () => {
    const fit = waveFit([{ e: null, tgt: 5 }, { e: 5, tgt: 5 }, { e: Number.NaN, tgt: 6 }]);
    expect(fit).toMatchObject({ score: 100, scored: 1, unknown: 2 });
  });

  it('returns no score when no slot has an energy', () => {
    expect(waveFit([{ e: null, tgt: 4 }, { e: null, tgt: 6 }])).toMatchObject({ score: null, scored: 0, unknown: 2 });
  });

  it('flags a disagreement between the methods for fractional energy', () => {
    expect(waveFit([{ e: 5.5, tgt: 5 }]).methodsAgree).toBe(false);
  });
});

describe('fitBand', () => {
  it('uses the design-system recommendation-score edges', () => {
    expect([100, 80, 79, 60, 59, 40, 39, 0].map((s) => fitBand(s).level)).toEqual(
      ['perfect', 'perfect', 'compatible', 'compatible', 'possible', 'possible', 'clash', 'clash'],
    );
    expect(fitBand(72).label).toBe('Good match');
  });
});

describe('deltaText', () => {
  it('reads like the SetSlot off-target line', () => {
    expect([0, 2, -1].map(deltaText)).toEqual(['on target', '2 over', '1 under']);
  });
});
