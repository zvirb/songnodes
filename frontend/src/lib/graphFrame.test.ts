import { describe, expect, it } from 'vitest';
import {
  debounce, due, EDGE_DIM, focusKey, focusNeighbours, isRadialLink, LINK_BEND, linkCurveControl, NOW_TAG, nowTagCentreY,
  quadPoint, spotlightAlpha, trimmedEnds,
} from './graphFrame';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('isRadialLink', () => {
  it('is radial only when a link touches the anchor', () => {
    expect(isRadialLink('a', 'b', 'a')).toBe(true);
    expect(isRadialLink('b', 'a', 'a')).toBe(true);
    expect(isRadialLink('b', 'c', 'a')).toBe(false);
    expect(isRadialLink('b', 'c', null)).toBe(false);
  });
});

describe('linkCurveControl', () => {
  it('bends away from the centre by LINK_BEND of the chord', () => {
    const s = { x: 100, y: -50 };
    const t = { x: 100, y: 50 };
    const c = linkCurveControl(s, t)!;
    // Midpoint (100, 0); away from the origin is +x.
    expect(c.y).toBeCloseTo(0);
    expect(c.x).toBeCloseTo(100 + LINK_BEND * 100);
  });

  it('gives the same curve whichever way the link is stored', () => {
    const s = { x: 40, y: 80 };
    const t = { x: -60, y: 30 };
    const a = linkCurveControl(s, t)!;
    const b = linkCurveControl(t, s)!;
    expect(a.x).toBeCloseTo(b.x);
    expect(a.y).toBeCloseTo(b.y);
  });

  it('agrees with a second method: the control point is equidistant from both ends and off the chord by bend x length', () => {
    const s = { x: -30, y: 120 };
    const t = { x: 90, y: 70 };
    const c = linkCurveControl(s, t)!;
    const len = dist(s, t);
    expect(dist(c, s)).toBeCloseTo(dist(c, t));
    // Distance from a point to the line through s and t (cross product), independent of how the control was built.
    const cross = Math.abs((t.x - s.x) * (s.y - c.y) - (s.x - c.x) * (t.y - s.y)) / len;
    expect(cross).toBeCloseTo(LINK_BEND * len);
    // Further from the centre than the chord's midpoint.
    expect(Math.hypot(c.x, c.y)).toBeGreaterThan(Math.hypot((s.x + t.x) / 2, (s.y + t.y) / 2));
  });

  it('draws a straight line for a zero-length chord or no bend', () => {
    expect(linkCurveControl({ x: 1, y: 1 }, { x: 1, y: 1 })).toBeNull();
    expect(linkCurveControl({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 0 }, 0)).toBeNull();
  });
});

describe('quadPoint', () => {
  it('starts at s, ends at t and passes half way to the control at u = 0.5', () => {
    const s = { x: 0, y: 0 };
    const c = { x: 50, y: 100 };
    const t = { x: 100, y: 0 };
    expect(quadPoint(s, c, t, 0)).toEqual(s);
    expect(quadPoint(s, c, t, 1)).toEqual(t);
    expect(quadPoint(s, c, t, 0.5)).toEqual({ x: 50, y: 50 });
  });
});

describe('trimmedEnds', () => {
  it('trims a straight link to both node boundaries', () => {
    const e = trimmedEnds({ x: 0, y: 0 }, { x: 100, y: 0 }, null, 10, 20)!;
    expect(e.start).toEqual({ x: 10, y: 0 });
    expect(e.end).toEqual({ x: 80, y: 0 });
  });

  it('trims a curved link along its tangents, on each circle', () => {
    const s = { x: 0, y: 0 };
    const t = { x: 100, y: 0 };
    const c = { x: 50, y: 50 };
    const e = trimmedEnds(s, t, c, 10, 10)!;
    expect(dist(e.start, s)).toBeCloseTo(10);
    expect(dist(e.end, t)).toBeCloseTo(10);
    expect(e.start.y).toBeGreaterThan(0);
    expect(e.end.y).toBeGreaterThan(0);
  });

  it('draws nothing for overlapping nodes', () => {
    expect(trimmedEnds({ x: 5, y: 5 }, { x: 5, y: 5 }, null, 4, 4)).toBeNull();
  });
});

describe('spotlightAlpha', () => {
  it('full opacity for a focused link, graph-edge-dim of the band for the rest, band opacity with no focus', () => {
    expect(spotlightAlpha(0.55, { focus: true, anyFocus: true })).toBe(1);
    expect(spotlightAlpha(0.8, { focus: false, anyFocus: true })).toBeCloseTo(0.8 * EDGE_DIM);
    expect(spotlightAlpha(0.8, { focus: false, anyFocus: true, dim: 0.5 })).toBeCloseTo(0.4);
    expect(spotlightAlpha(0.35, { focus: false, anyFocus: false })).toBe(0.35);
  });
});

describe('focusNeighbours and focusKey', () => {
  const links = [
    { source: 'a', target: 'b' },
    { source: 'c', target: 'a' },
    { source: 'b', target: 'd' },
    { source: 'e', target: 'f' },
  ];

  it('lists the tracks one link from a focused track, not the focused ones', () => {
    expect([...focusNeighbours(new Set(['a']), links)].sort()).toEqual(['b', 'c']);
    expect([...focusNeighbours(new Set(['a', 'b']), links)].sort()).toEqual(['c', 'd']);
    expect(focusNeighbours(new Set(), links).size).toBe(0);
  });

  it('keys a focus set the same whatever the order, ignoring empty ids', () => {
    expect(focusKey(['b', null, 'a', 'b', undefined])).toBe('a|b');
    expect(focusKey([])).toBe('');
  });
});

describe('nowTagCentreY', () => {
  it('sits the tag 8 px above a bare node', () => {
    expect(nowTagCentreY(10)).toBe(-(10 + NOW_TAG.gap + NOW_TAG.height / 2));
  });

  it('clears the now-playing ring (3 px at r + 4)', () => {
    const y = nowTagCentreY(10, 4, 3);
    const tagBottom = y + NOW_TAG.height / 2;
    const ringTop = -(10 + 4 + 1.5);
    expect(tagBottom).toBeLessThan(ringTop);
  });
});

describe('debounce and due', () => {
  const fakeTimers = () => {
    const queue = new Map<number, () => void>();
    let next = 1;
    return {
      timers: {
        set: (cb: () => void) => { const id = next++; queue.set(id, cb); return id; },
        clear: (h: unknown) => { queue.delete(h as number); },
      },
      fire: () => { const cbs = [...queue.values()]; queue.clear(); cbs.forEach((cb) => cb()); },
      size: () => queue.size,
    };
  };

  it('runs once, with the last arguments, after a burst', () => {
    const t = fakeTimers();
    const calls: number[] = [];
    const d = debounce((n: number) => calls.push(n), 120, t.timers);
    d(1); d(2); d(3);
    expect(t.size()).toBe(1);
    expect(calls).toEqual([]);
    t.fire();
    expect(calls).toEqual([3]);
  });

  it('cancel drops the pending call; flush runs it now', () => {
    const t = fakeTimers();
    const calls: number[] = [];
    const d = debounce((n: number) => calls.push(n), 120, t.timers);
    d(1); d.cancel(); t.fire();
    expect(calls).toEqual([]);
    d(2); d.flush();
    expect(calls).toEqual([2]);
    expect(t.size()).toBe(0);
  });

  it('due publishes the first time and then once per interval', () => {
    expect(due(null, 5, 1000)).toBe(true);
    expect(due(0, 999, 1000)).toBe(false);
    expect(due(0, 1000, 1000)).toBe(true);
  });
});
