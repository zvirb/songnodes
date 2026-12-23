/** @vitest-environment jsdom */
import { beforeAll, describe, expect, it } from 'vitest';
import { keyMove } from '../musicLibrary/setBuilder';
import { clashSwaps, clashingPairs, fitCost, pairClash, slotClash, type ClashCheckers } from './keyClash';

let ck: ClashCheckers;
beforeAll(async () => {
  await import('../../styles/design-system/bundle.js');
  const S = (window as unknown as { SongNodes: ClashCheckers }).SongNodes;
  ck = { compat: S.compat, bpmStep: S.bpmStep };
});

const tr = (id: string, k: string | null, bpm: number | null, e: number | null = 6) => ({ id, k, bpm, e });
const CAMELOT = Array.from({ length: 12 }, (_, i) => [`${i + 1}A`, `${i + 1}B`]).flat();

describe('pairClash', () => {
  it('agrees with the set builder keyMove on the 576 key pairs except the -2 move (two methods)', () => {
    const disagree: string[] = [];
    for (const a of CAMELOT) for (const b of CAMELOT) {
      const byDs = !!pairClash(tr('x', a, 124), tr('y', b, 124), ck)?.key;
      const byKeyMove = keyMove(a, b).score < 0;
      if (byDs !== byKeyMove) disagree.push(`${a}->${b}`);
    }
    // The design system calls -2 on the wheel a possible "energy drop"; keyMove scores it as a clash.
    // The checker follows the design system (the transition note's own verdict); the 24 pairs are the whole difference.
    const minusTwo = CAMELOT.map((a) => `${a}->${((parseInt(a, 10) + 9) % 12) + 1}${a.slice(-1)}`);
    expect(disagree.sort()).toEqual(minusTwo.sort());
    expect(ck.compat('3A', '1A')).toMatchObject({ level: 'possible' });
  });

  it('flags a key clash and a BPM step beyond the window, with their words', () => {
    expect(pairClash(tr('a', '8A', 124), tr('b', '11B', 124), ck)).toEqual({ key: true, bpm: false, labels: ['key clash'] });
    expect(pairClash(tr('a', '8A', 120), tr('b', '8A', 131), ck)).toMatchObject({ key: false, bpm: true });
    expect(pairClash(tr('a', '8A', 120), tr('b', '8A', 128), ck)).toBeNull();
  });

  it('never calls an unknown key or BPM a clash', () => {
    expect(pairClash(tr('a', null, null), tr('b', '3B', 140), ck)).toBeNull();
    expect(pairClash(tr('a', '8A', 124), null, ck)).toBeNull();
  });
});

describe('slotClash and clashingPairs', () => {
  const row = [tr('a', '8A', 124), tr('b', '2B', 124), tr('c', '9A', 125), null, tr('d', '9A', 126)];
  it('lists each clashing neighbour pair once', () => {
    expect(clashingPairs(row, ck)).toEqual([1, 2]);
  });
  it('names the side of the clash for a slot', () => {
    expect(slotClash(row, 1, ck)).toMatchObject({ prev: { key: true }, next: { key: true } });
    expect(slotClash(row, 0, ck)).toMatchObject({ prev: null, next: { key: true } });
    expect(slotClash(row, 4, ck)).toBeNull();
  });
});

describe('clashSwaps', () => {
  const row = [tr('a', '8A', 124, 5), tr('b', '2B', 124, 6), tr('c', '9A', 125, 7)];
  const pool = [
    tr('p1', '8A', 124, 6), // same key as before, +1 after: fits
    tr('p2', '9A', 125, 6), // +1 then same: fits
    tr('p3', '3B', 124, 6), // clashes both sides
    tr('p4', '8B', 124, 6), // relative of 8A, but 8B -> 9A clashes
    tr('p5', '8A', 140, 6), // BPM +16 from 124: clash
    tr('p6', '8A', 124, 9), // energy 3 from target 6: outside the Spares window
    tr('p7', null, 124, 6), // key unknown: never offered as a fix
    tr('p8', '9A', 124, 5), // fits, one point off target
    tr('p9', '8A', 123, 6), // fits
    tr('a', '8A', 124, 6), // already in the set
  ];
  it('offers at most three tracks that clash with neither neighbour, best fit first, deterministically', () => {
    const got = clashSwaps(pool, row, 1, new Set(['a', 'b', 'c']), 6, ck).map((t) => t.id);
    expect(got).toEqual(clashSwaps([...pool].reverse(), row, 1, new Set(['a', 'b', 'c']), 6, ck).map((t) => t.id));
    expect(got).toHaveLength(3);
    for (const id of got) expect(['p1', 'p2', 'p8', 'p9']).toContain(id);
    for (const id of got) {
      const t = pool.find((p) => p.id === id)!;
      expect(pairClash(row[0], t, ck)).toBeNull();
      expect(pairClash(t, row[2], ck)).toBeNull();
    }
    expect(got).not.toContain('p8'); // one energy point off costs more than the three exact fits
  });

  it('returns nothing when no pool track fits both neighbours', () => {
    expect(clashSwaps([tr('q', '3B', 124, 6)], row, 1, new Set(), 6, ck)).toEqual([]);
  });

  it('checks only the neighbour that exists at the ends of the set', () => {
    expect(clashSwaps([tr('q', '8A', 124, 6)], row, 0, new Set(), 6, ck)).toEqual([]);
    expect(clashSwaps([tr('q', '3B', 124, 6)], row, 0, new Set(), 6, ck).map((t) => t.id)).toEqual(['q']);
    expect(fitCost(tr('q', '8A', 124), null, row[0], ck)).toBe(0);
  });
});
