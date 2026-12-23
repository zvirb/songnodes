import { describe, expect, it } from 'vitest';
import {
  PackedSpatialIndex,
  buildIndexOffThread,
  handleBuildRequest,
  indexPoints,
  packPositions,
} from './packedSpatialIndex';

/** Small seeded generator so every run checks the same layout. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function randomPoints(count: number, seed: number): Float64Array {
  const random = seeded(seed);
  const points = new Float64Array(count * 2);
  for (let i = 0; i < points.length; i += 2) {
    points[i] = random() * 1600 - 800;
    points[i + 1] = random() * 1200 - 600;
  }
  return points;
}

/** Second method for every query: check every point directly. */
function bruteBox(points: Float64Array, minX: number, minY: number, maxX: number, maxY: number): number[] {
  const found: number[] = [];
  for (let i = 0; i < points.length / 2; i++) {
    const x = points[i * 2];
    const y = points[i * 2 + 1];
    if (x >= minX && x <= maxX && y >= minY && y <= maxY) found.push(i);
  }
  return found;
}

function bruteNearest(points: Float64Array, x: number, y: number, k: number, maxDistance = Infinity): number[] {
  const all: Array<{ i: number; d: number }> = [];
  for (let i = 0; i < points.length / 2; i++) {
    const d = Math.hypot(points[i * 2] - x, points[i * 2 + 1] - y);
    if (d <= maxDistance) all.push({ i, d });
  }
  all.sort((a, b) => a.d - b.d || a.i - b.i);
  return all.slice(0, k).map(entry => entry.i);
}

const sorted = (values: number[]) => [...values].sort((a, b) => a - b);

describe('PackedSpatialIndex viewport (frustum) queries', () => {
  const points = randomPoints(5000, 7);
  const index = indexPoints(points);

  it('returns exactly the tracks inside each viewport, matching a check of every point', () => {
    const viewports: Array<[number, number, number, number]> = [
      [-800, -600, 800, 600],
      [-100, -80, 140, 90],
      [300, 200, 310, 205],
      [-2000, -2000, -900, -900],
      [0, 0, 0, 0],
    ];
    for (const [minX, minY, maxX, maxY] of viewports) {
      expect(sorted(index.search(minX, minY, maxX, maxY))).toEqual(bruteBox(points, minX, minY, maxX, maxY));
    }
  });

  it('returns every track for a viewport larger than the layout and none for one outside it', () => {
    expect(index.search(-1e6, -1e6, 1e6, 1e6)).toHaveLength(5000);
    expect(index.search(5000, 5000, 6000, 6000)).toEqual([]);
  });

  it('applies the filter to tracks only', () => {
    const even = index.search(-800, -600, 800, 600, i => i % 2 === 0);
    expect(even.every(i => i % 2 === 0)).toBe(true);
    expect(even).toHaveLength(2500);
  });

  it('keeps the layout bounds', () => {
    let minX = Infinity;
    let maxX = -Infinity;
    for (let i = 0; i < points.length; i += 2) {
      minX = Math.min(minX, points[i]);
      maxX = Math.max(maxX, points[i]);
    }
    expect(index.minX).toBe(minX);
    expect(index.maxX).toBe(maxX);
  });
});

describe('PackedSpatialIndex nearest-neighbour lookups', () => {
  const points = randomPoints(3000, 11);
  const index = indexPoints(points);

  it('returns the k nearest tracks closest first, matching a sort of every distance', () => {
    const random = seeded(3);
    for (let q = 0; q < 25; q++) {
      const x = random() * 1600 - 800;
      const y = random() * 1200 - 600;
      expect(index.neighbors(x, y, 12)).toEqual(bruteNearest(points, x, y, 12));
    }
  });

  it('stops at the distance limit', () => {
    const found = index.neighbors(0, 0, Infinity, 40);
    expect(found).toEqual(bruteNearest(points, 0, 0, Infinity, 40));
    expect(found.length).toBeGreaterThan(0);
  });

  it('finds the track under a pointer (one result, nearest)', () => {
    const i = 1234;
    expect(index.neighbors(points[i * 2], points[i * 2 + 1], 1)).toEqual([i]);
  });

  it('honours the filter and returns nothing for zero results asked', () => {
    expect(index.neighbors(0, 0, 5, Infinity, i => i > 2000).every(i => i > 2000)).toBe(true);
    expect(index.neighbors(0, 0, 0)).toEqual([]);
  });
});

describe('PackedSpatialIndex buffer', () => {
  it('reads back from its buffer after a zero-copy transfer', () => {
    const points = randomPoints(800, 5);
    const built = indexPoints(points);
    const expected = built.search(-50, -50, 50, 50);
    const byteLength = built.data.byteLength;
    const moved = structuredClone(built.data, { transfer: [built.data] });
    expect(built.data.byteLength).toBe(0);
    const received = PackedSpatialIndex.from(moved);
    expect(moved.byteLength).toBe(byteLength);
    expect(received.numItems).toBe(800);
    expect(received.search(-50, -50, 50, 50)).toEqual(expected);
    expect(received.neighbors(0, 0, 3)).toEqual(bruteNearest(points, 0, 0, 3));
  });

  it('works with fewer tracks than one node holds', () => {
    const points = Float64Array.from([0, 0, 10, 10, -5, 3]);
    const index = indexPoints(points);
    expect(sorted(index.search(-6, -1, 1, 4))).toEqual([0, 2]);
    expect(index.neighbors(9, 9, 2)).toEqual([1, 0]);
    expect(PackedSpatialIndex.from(index.data).search(-100, -100, 100, 100)).toHaveLength(3);
  });

  it('refuses a buffer that is not an index, and searching before finish', () => {
    expect(() => PackedSpatialIndex.from(new ArrayBuffer(16))).toThrow('not a packed spatial index');
    const unfinished = new PackedSpatialIndex(2);
    unfinished.add(0, 0);
    unfinished.add(1, 1);
    expect(() => unfinished.search(0, 0, 1, 1)).toThrow('call finish()');
    expect(() => new PackedSpatialIndex(0)).toThrow('at least one item');
  });
});

describe('worker build', () => {
  it('names the finished buffer for transfer', () => {
    const points = randomPoints(100, 9);
    const { reply, transfer } = handleBuildRequest({ id: 4, points });
    expect('buffer' in reply).toBe(true);
    if ('buffer' in reply) {
      expect(transfer).toEqual([reply.buffer]);
      expect(PackedSpatialIndex.from(reply.buffer).numItems).toBe(100);
    }
  });

  it('answers with the cause instead of throwing', () => {
    const { reply, transfer } = handleBuildRequest({ id: 5, points: new Float64Array(0) });
    expect(reply).toEqual({ id: 5, error: 'A packed spatial index needs at least one item, not 0' });
    expect(transfer).toEqual([]);
  });

  it('builds on this thread when there is no Worker', async () => {
    const index = await buildIndexOffThread(Float64Array.from([1, 2, 3, 4]));
    expect(index.neighbors(3, 4, 1)).toEqual([1]);
  });

  it('packs only tracks with a finite position', () => {
    const { ids, points } = packPositions([
      { id: 'a', x: 1, y: 2 },
      { id: 'b', x: Number.NaN, y: 0 },
      { id: 'c' },
      { id: 'd', x: -3, y: 4 },
    ]);
    expect(ids).toEqual(['a', 'd']);
    expect(Array.from(points)).toEqual([1, 2, -3, 4]);
  });
});
