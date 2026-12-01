/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import {
  computeEdgeVisibility, cssEase, edgeBandOf, edgeBandStyles, filterConnectedCore, fitTransform, interpolateSeats,
  interpolateSeatsPolar, nodeRadius, packComponentIslands, pickAnchor, POLAR_GLIDE_EASE, POLAR_GLIDE_MS, polarGlideMs,
  ringSpacing, SEAT_MORPH_MS, seatAnchorTransition, seatMorphMs, seatTracks, ZOOM_LIMITS, type SeatLink, type SeatTrack,
} from './graphLayout';
import { SN } from './songnodes';

// Spec values from design-system/tokens.json (graph group) and components/GraphStyles/README.md.
const SPEC = { first: 58, step: 40, aspect: 1.7, seatGap: 30 };

const chain = (n: number) => {
  const tracks: SeatTrack[] = Array.from({ length: n }, (_, i) => ({ id: `t${i}`, labelWidth: 120 }));
  const links: SeatLink[] = tracks.slice(1).map((t, i) => ({ source: tracks[i].id, target: t.id, weight: 1 }));
  return { tracks, links };
};

const nearest = (seats: Record<string, { x: number; y: number }>) => {
  const pts = Object.values(seats);
  return pts.map((p, i) => Math.min(...pts.filter((_, j) => j !== i).map((q) => Math.hypot(p.x - q.x, p.y - q.y))));
};

describe('ringSpacing', () => {
  it('reads the four graph tokens', () => {
    const values: Record<string, number> = { 'graph-ring-first': 58, 'graph-ring-step': 40, 'graph-ring-aspect': 1.7, 'graph-seat-gap': 30 };
    expect(ringSpacing((name) => values[name])).toEqual(SPEC);
  });

  it('leaves a missing token undefined so the bundle default (the same spec value) applies', () => {
    expect(ringSpacing(() => undefined)).toEqual({ first: undefined, step: undefined, aspect: undefined, seatGap: undefined });
  });
});

describe('nodeRadius', () => {
  it('follows clamp(4, 4 + 20 × √(links ÷ most links), 24)', () => {
    expect(nodeRadius(0, 10)).toBe(4);
    expect(nodeRadius(10, 10)).toBe(24);
    expect(nodeRadius(1, 4)).toBeCloseTo(14);
    expect(nodeRadius(3, 0)).toBe(4);
  });
});

describe('seatTracks', () => {
  it('puts the anchor at the centre and its links on the first ring', () => {
    const { tracks, links } = chain(3);
    tracks.forEach((t) => { delete t.labelWidth; });
    const { seats, anchor } = seatTracks(tracks, links, 't1', SPEC);
    expect(anchor).toBe('t1');
    expect(seats.t1).toEqual({ x: 0, y: 0, ring: 0 });
    for (const id of ['t0', 't2']) {
      const { x, y, ring } = seats[id];
      expect(ring).toBe(1);
      // On the ring-1 ellipse: vertical radius 58, horizontal 58 × 1.7.
      expect((x / (SPEC.first * SPEC.aspect)) ** 2 + (y / SPEC.first) ** 2).toBeCloseTo(1, 2);
    }
  });

  it('keeps 300 tracks within the ring spacing, not hundreds of px apart', () => {
    const { tracks, links } = chain(300);
    const { seats } = seatTracks(tracks, links, null, SPEC);
    expect(Object.keys(seats)).toHaveLength(300);
    const nn = nearest(seats).sort((a, b) => a - b);
    const median = nn[Math.floor(nn.length / 2)];
    // Each seat keeps clear its node and its 120px label at zoom 1.5, so neighbours sit about one seat box apart.
    // (The old force layout put the same tracks 150–900px apart by link distance.)
    expect(median).toBeLessThan(100);
    expect(Math.max(...nn)).toBeLessThan(150);
  });

  it('picks the track with the most links when nothing is playing', () => {
    const tracks: SeatTrack[] = ['a', 'b', 'c', 'hub'].map((id) => ({ id }));
    const links: SeatLink[] = ['a', 'b', 'c'].map((id) => ({ source: 'hub', target: id, weight: 1 }));
    expect(seatTracks(tracks, links, null, SPEC).anchor).toBe('hub');
  });

  it('keeps existing seats while the anchor stays the same', () => {
    const { tracks, links } = chain(20);
    const first = seatTracks(tracks, links, 't0', SPEC).seats;
    const more = [...tracks.map((t) => ({ ...t, seat: first[t.id] })), { id: 'new' }];
    const again = seatTracks(more, [...links, { source: 't5', target: 'new', weight: 1 }], 't0', SPEC).seats;
    tracks.forEach((t) => expect(again[t.id]).toEqual(first[t.id]));
    expect(again.new).toBeDefined();
  });

  it('sizes nodes by their share of links', () => {
    const tracks: SeatTrack[] = ['a', 'b', 'hub'].map((id) => ({ id }));
    const links: SeatLink[] = [{ source: 'hub', target: 'a', weight: 1 }, { source: 'hub', target: 'b', weight: 1 }];
    const { radius } = seatTracks(tracks, links, null, SPEC);
    expect(radius.hub).toBe(24);
    expect(radius.a).toBeCloseTo(4 + 20 * Math.SQRT1_2);
  });
});

describe('fitTransform', () => {
  const viewport = { width: 1000, height: 800 };

  it('centres and scales the bounds into the padded canvas', () => {
    const t = fitTransform([{ x: -100, y: -50 }, { x: 300, y: 150 }], viewport, 50)!;
    expect(t.k).toBeCloseTo(Math.min(900 / 400, 700 / 200));
    // Offsets are from the canvas centre: the bounds centre (100, 50) lands on it.
    expect(t.x).toBeCloseTo(-100 * t.k);
    expect(t.y).toBeCloseTo(-50 * t.k);
  });

  it('includes node radii in the bounds', () => {
    const t = fitTransform([{ x: 0, y: 0, r: 100 }], viewport, 0)!;
    expect(t.k).toBeCloseTo(4);
    expect(fitTransform([{ x: 0, y: 0, r: 200 }], viewport, 0)!.k).toBeCloseTo(2);
  });

  it('stays within the GraphControls zoom range', () => {
    expect(fitTransform([{ x: 0, y: 0 }], viewport, 0)!.k).toBe(ZOOM_LIMITS.max);
    expect(fitTransform([{ x: -1e5, y: 0 }, { x: 1e5, y: 0 }], viewport, 0)!.k).toBe(ZOOM_LIMITS.min);
  });

  it('returns null with nothing to fit', () => {
    expect(fitTransform([], viewport, 0)).toBeNull();
    expect(fitTransform([{ x: 0, y: 0 }], { width: 0, height: 0 }, 0)).toBeNull();
  });
});

describe('cssEase', () => {
  it('follows a cubic-bezier token and pins the ends', () => {
    const ease = cssEase('cubic-bezier(0.2, 0, 0, 1)');
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBeGreaterThan(0.5); // ease-standard decelerates
    expect(cssEase('cubic-bezier(0, 0, 1, 1)')(0.3)).toBeCloseTo(0.3, 3);
  });

  it('falls back to linear for anything else', () => {
    expect(cssEase('')(0.4)).toBe(0.4);
  });
});

describe('pickAnchor', () => {
  const ids = new Set(['a', 'b', 'c']);
  it('takes now playing first, then the first selected track, then the anchor already in use', () => {
    expect(pickAnchor(ids, 'a', ['b'], 'c')).toBe('a');
    expect(pickAnchor(ids, null, ['b', 'c'], 'a')).toBe('b');
    expect(pickAnchor(ids, null, [], 'c')).toBe('c');
  });

  it('skips ids that are not in the graph, and gives null when nothing applies (most-linked track)', () => {
    expect(pickAnchor(ids, 'gone', ['gone too', 'c'], null)).toBe('c');
    expect(pickAnchor(ids, null, [], 'gone')).toBeNull();
  });
});

describe('seatTracks with an anchor', () => {
  it('seats around the given anchor instead of the most-linked track', () => {
    const { tracks, links } = chain(6);
    const { anchor, seats } = seatTracks(tracks, links, null, SPEC, 't5');
    expect(anchor).toBe('t5');
    expect(seats.t5).toMatchObject({ x: 0, y: 0, ring: 0 });
  });
});

describe('edge bands', () => {
  it('reads the band tokens and falls back to the spec values', () => {
    const values: Record<string, number> = { 'graph-edge-w-1': 1, 'graph-edge-op-4': 1 };
    expect(edgeBandStyles((name) => values[name])).toEqual([
      { width: 1, alpha: 0.35 }, { width: 2, alpha: 0.55 }, { width: 3.5, alpha: 0.8 }, { width: 6, alpha: 1 },
    ]);
  });

  it('scales occurrence counts by the strongest link and keeps 0–1 strengths as they are', () => {
    // Live weights 1–3: 1/3 Fair, 2/3 Strong, 3/3 Very strong with the default cuts 0.25 / 0.50 / 0.75.
    expect([1, 2, 3].map((w) => edgeBandOf(w, 3))).toEqual([2, 3, 4]);
    expect([0.1, 0.3, 0.6, 0.9].map((w) => edgeBandOf(w, 0.9))).toEqual([1, 2, 3, 4]);
    expect(edgeBandOf(0, 0)).toBe(1);
  });
});

describe('seating the live graph shape (report 2 Nov 2026)', () => {
  // 463 linked tracks in 23 components (largest 76, 44, 28), 454 links with weights 1–3, all API positions (0, 0).
  const sizes = [76, 44, 28, ...Array.from({ length: 20 }, (_, i) => 15 + (i % 3))];
  sizes[sizes.length - 1] += 463 - sizes.reduce((a, b) => a + b, 0);
  const tracks: SeatTrack[] = [];
  const links: SeatLink[] = [];
  let n = 0;
  sizes.forEach((size, c) => {
    const first = n;
    for (let i = 0; i < size; i++, n++) {
      tracks.push({ id: `c${c}t${i}`, labelWidth: 150 });
      if (i > 0) links.push({ source: `c${c}t${Math.floor((i - 1) / 2)}`, target: `c${c}t${i}`, weight: 1 + ((n - first) % 3) });
    }
  });

  it('gives every track a seat, none at (0, 0) except the anchor, a seat gap apart', () => {
    expect(tracks).toHaveLength(463);
    const { seats, anchor } = seatTracks(tracks, links, null, SPEC);
    expect(Object.keys(seats)).toHaveLength(463);
    const atOrigin = Object.entries(seats).filter(([, p]) => p.x === 0 && p.y === 0).map(([id]) => id);
    expect(atOrigin).toEqual([anchor]);
    const gaps = nearest(seats).sort((a, b) => a - b);
    const median = gaps[Math.floor(gaps.length / 2)];
    expect(median).toBeGreaterThanOrEqual(30);
    expect(median).toBeLessThanOrEqual(90);
  });
});

const ringOf = (seats: Record<string, { ring: number }>, ids: string[]) => Math.max(...ids.map((id) => seats[id].ring));
// Angle as the layout measures it: on the ring ellipse, x is divided by the aspect.
const angle = (p: { x: number; y: number }) => Math.atan2(p.y, p.x / SPEC.aspect);
const angDiff = (a: number, b: number) => { const d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
const link = (source: string, target: string, weight: number): SeatLink => ({ source, target, weight });

describe('ring layout across components (GX1, reproduced on the synced design system)', () => {
  // The anchor's component: a binary tree of 31 tracks (parent of t<i> is t<floor((i - 1) / 2)>), so most tracks are
  // reached through another track, not the anchor. Then 20 other components of 3 tracks and 10 unlinked tracks.
  // The anchor's own links are its strongest (weight 4): the system seats strongest links first, so a weaker anchor
  // link may move out a ring when stronger links further out took the ring-1 seats (GraphStyles, Which ring).
  const tracks: SeatTrack[] = [];
  const links: SeatLink[] = [];
  const parent: Record<string, string> = {};
  for (let i = 0; i < 31; i++) {
    tracks.push({ id: `t${i}`, labelWidth: 120 });
    if (i > 0) {
      parent[`t${i}`] = `t${Math.floor((i - 1) / 2)}`;
      links.push({ source: parent[`t${i}`], target: `t${i}`, weight: i <= 2 ? 4 : 1 + (i % 3) });
    }
  }
  for (let c = 0; c < 20; c++) {
    ['a', 'b', 'c'].forEach((n) => tracks.push({ id: `c${c}${n}`, labelWidth: 120 }));
    links.push({ source: `c${c}a`, target: `c${c}b`, weight: 2 }, { source: `c${c}a`, target: `c${c}c`, weight: 1 });
  }
  for (let u = 0; u < 10; u++) tracks.push({ id: `u${u}`, labelWidth: 120 });

  it('does not add one ring per component: other components and unlinked tracks share the outer rings', () => {
    const { seats, anchor } = seatTracks(tracks, links, 't0', SPEC);
    expect(anchor).toBe('t0');
    expect(Object.keys(seats)).toHaveLength(tracks.length);
    const own = ringOf(seats, tracks.slice(0, 31).map((t) => t.id));
    const all = ringOf(seats, tracks.map((t) => t.id));
    // One ring per component would need at least own + 30 rings (20 components + 10 unlinked tracks).
    expect(all - own).toBeLessThan(30);
    expect(all - own).toBeLessThanOrEqual(4);
    // Every other track sits outside the anchor's component.
    tracks.slice(31).forEach((t) => expect(seats[t.id].ring).toBeGreaterThan(own));
  });

  it('seats a track reached through another track within 30 degrees of its parent, never on an inner ring', () => {
    const { seats } = seatTracks(tracks, links, 't0', SPEC);
    const sector = Math.PI / 6 + 1e-6;
    Object.entries(parent).filter(([, p]) => p !== 't0').forEach(([id, p]) => {
      expect(angDiff(angle(seats[id]), angle(seats[p]))).toBeLessThanOrEqual(sector);
      expect(seats[id].ring).toBeGreaterThanOrEqual(seats[p].ring);
    });
  });

  it('keeps the anchor at (0, 0), its own links on ring 1 and the same seats for the same input', () => {
    // Without labels, as in 'puts the anchor at the centre': a 120px label (80px at zoom 1.5) next to now playing's
    // own label and Now tag leaves no free ring-1 seat box (GraphStyles, Seat box), which is the system's rule.
    const first = seatTracks(tracks.map(({ id }) => ({ id })), links, 't0', SPEC);
    expect(first.seats.t0).toEqual({ x: 0, y: 0, ring: 0 });
    expect(first.seats.t1.ring).toBe(1);
    expect(first.seats.t2.ring).toBe(1);
    const again = seatTracks(tracks.map(({ id }) => ({ id })), links.map((l) => ({ ...l })), 't0', SPEC);
    expect(again.seats).toEqual(first.seats);
    const labelled = seatTracks(tracks, links, 't0', SPEC).seats;
    expect(seatTracks(tracks.map((t) => ({ ...t })), links.map((l) => ({ ...l })), 't0', SPEC).seats).toEqual(labelled);
  });
});

describe('computeEdgeVisibility', () => {
  it('bands occurrence counts like edgeBandOf (scaled by the strongest link) with the default cuts under 200 links', () => {
    const links = [link('a', 'b', 1), link('b', 'c', 2), link('c', 'd', 3), link('d', 'e', 4)];
    const result = computeEdgeVisibility(links);
    expect(result.method).toBe('default');
    expect(result.cuts).toEqual([0.25, 0.5, 0.75]);
    expect(result.agree).toBeNull();
    // Cross-check by the second method: the same band edgeBandOf gives each link.
    result.edges.forEach((e) => expect(e.band).toBe(edgeBandOf(e.link.weight, 4)));
    // Weakest first (draw order).
    expect(result.edges.map((e) => e.link.weight)).toEqual([1, 2, 3, 4]);
  });

  it('shows a Weak link only when it is one of either end\'s two strongest, touches the anchor or a focused track', () => {
    // hub has five links: three strong ones and two Weak ones; leaves w1 and w2 have only their Weak link.
    const links = [
      link('hub', 's1', 10), link('hub', 's2', 10), link('hub', 's3', 10),
      link('hub', 'w1', 1), link('hub', 'w2', 1), link('s1', 's2', 1), link('s2', 's3', 1), link('s1', 's3', 1),
      link('s1', 'x', 10), link('s2', 'x', 10), link('s3', 'x', 10),
    ];
    const shown = (opts = {}) => computeEdgeVisibility(links, opts).edges
      .filter((e) => e.band === 1 && e.show).map((e) => `${e.link.source}-${e.link.target}`).sort();
    // w1 and w2 keep their only link; the s-s Weak links are no end's top two.
    expect(shown()).toEqual(['hub-w1', 'hub-w2']);
    expect(shown({ anchor: 's1' })).toEqual(['hub-w1', 'hub-w2', 's1-s2', 's1-s3']);
    const focused = computeEdgeVisibility(links, { focus: ['s3'] }).edges.filter((e) => e.focus);
    expect(focused.map((e) => `${e.link.source}-${e.link.target}`).sort()).toEqual(['hub-s3', 's1-s3', 's2-s3', 's3-x']);
    expect(focused.every((e) => e.show)).toBe(true);
  });

  it('hides links below the minimum strength whatever else applies, and hides nothing by default', () => {
    const links = [link('a', 'b', 1), link('b', 'c', 2), link('c', 'd', 3), link('d', 'e', 4)];
    expect(computeEdgeVisibility(links).edges.every((e) => e.show)).toBe(true);
    const strong = computeEdgeVisibility(links, { minStrength: 3, anchor: 'a', focus: ['b'] });
    // Weights 1-4 scaled by 4 give bands 2, 3, 4, 4; the second method is edgeBandOf on the same links.
    const expected = links.map((l) => edgeBandOf(l.weight, 4)).filter((band) => band >= 3);
    expect(expected).toEqual([3, 4, 4]);
    expect(strong.edges.filter((e) => e.show).map((e) => e.band)).toEqual(expected);
  });

  it('fits the cuts by quartiles from 200 links, reports the natural-breaks cross-check, and takes given cuts as they are', () => {
    const links = Array.from({ length: 200 }, (_, i) => link(`n${i}`, `n${i + 1}`, (i % 100) / 100));
    const fitted = computeEdgeVisibility(links);
    expect(fitted.method).toBe('quartiles');
    // Second method: linear-interpolated quartiles of the same weights, worked out here and rounded to 0.01.
    const w = links.map((l) => l.weight).sort((a, b) => a - b);
    const q = (p: number) => { const i = (w.length - 1) * p, lo = Math.floor(i); return w[lo] + (w[Math.ceil(i)] - w[lo]) * (i - lo); };
    // The system rounds each cut to 0.01, so a cut may differ from the exact quartile by half of that.
    [0.25, 0.5, 0.75].forEach((p, i) => expect(Math.abs(fitted.cuts[i] - q(p))).toBeLessThanOrEqual(0.005 + 1e-9));
    expect(typeof fitted.agree).toBe('boolean');
    const given = computeEdgeVisibility(links, { cuts: [0.1, 0.2, 0.3] });
    expect(given).toMatchObject({ method: 'given', cuts: [0.1, 0.2, 0.3], agree: null });
    expect(given.edges.filter((e) => e.band === 4)).toHaveLength(140);
  });

  it('gives no edges for no links', () => {
    expect(computeEdgeVisibility([]).edges).toEqual([]);
  });
});

describe('interpolateSeats', () => {
  const from = { a: { x: 0, y: 0, ring: 0 }, b: { x: 100, y: -40, ring: 1 }, gone: { x: 5, y: 5, ring: 2 } };
  const to = { a: { x: 98.6, y: 0, ring: 1 }, b: { x: 0, y: 0, ring: 0 }, fresh: { x: -30, y: 60, ring: 2 } };

  it('starts at the old seats, ends at the new ones and keeps only tracks that have a new seat', () => {
    expect(interpolateSeats(from, to, 0)).toEqual({ a: { x: 0, y: 0, ring: 1 }, b: { x: 100, y: -40, ring: 0 }, fresh: to.fresh });
    expect(interpolateSeats(from, to, 1)).toEqual(to);
    expect(interpolateSeats(from, to, 1)).not.toBe(to);
  });

  it('moves each track the same share of its straight-line path as t', () => {
    const mid = interpolateSeats(from, to, 0.25);
    // Second method: the distance travelled is t × the whole distance, and the point lies on the line.
    (['a', 'b'] as const).forEach((id) => {
      const whole = Math.hypot(to[id].x - from[id].x, to[id].y - from[id].y);
      expect(Math.hypot(mid[id].x - from[id].x, mid[id].y - from[id].y)).toBeCloseTo(0.25 * whole, 6);
      expect(Math.hypot(to[id].x - mid[id].x, to[id].y - mid[id].y)).toBeCloseTo(0.75 * whole, 6);
    });
    expect(mid.fresh).toEqual(to.fresh);
  });

  it('clamps t to 0 to 1 and treats a non-number as the end (a jump, as with reduced motion)', () => {
    expect(interpolateSeats(from, to, -1)).toEqual(interpolateSeats(from, to, 0));
    expect(interpolateSeats(from, to, 2)).toEqual(to);
    expect(interpolateSeats(from, to, Number.NaN)).toEqual(to);
  });

  it('reads the re-seat time from duration-slow and falls back to the spec value', () => {
    expect(seatMorphMs((name) => (name === 'duration-slow' ? 320 : undefined))).toBe(320);
    expect(seatMorphMs(() => undefined)).toBe(SEAT_MORPH_MS);
    expect(SEAT_MORPH_MS).toBe(320);
  });
});

describe('GX5 seatAnchorTransition', () => {
  const tracks: SeatTrack[] = [
    { id: 'A', key: '8A' },
    { id: 'B', key: '8A' },
    { id: 'mTop', key: '8B' },
    { id: 'mBot', key: '7A' },
    { id: 'newSame', key: '8A' },
    { id: 'newCompat', key: '9A' },
    { id: 'newClash', key: '2B' },
    { id: 'far', key: '8A' },
  ];
  const links: SeatLink[] = [
    link('A', 'B', 5),
    link('A', 'mTop', 4),
    link('B', 'mTop', 4),
    link('A', 'mBot', 3),
    link('B', 'mBot', 3),
    link('B', 'newSame', 3),
    link('B', 'newCompat', 3),
    link('B', 'newClash', 3),
    link('newSame', 'far', 2),
  ];

  it('seats B at (0, 0), pins A on Ring 1 along exact -v, and keeps output deterministic', () => {
    const fromSeats = {
      A: { x: 0, y: 0, ring: 0 },
      B: { x: 80, y: 40, ring: 1 },
      mTop: { x: 40, y: 80, ring: 1 },
      mBot: { x: 40, y: -60, ring: 1 },
    };
    const res1 = seatAnchorTransition(tracks, links, 'A', 'B', fromSeats, 'B', SPEC);
    const res2 = seatTracks(tracks, links, 'B', SPEC, 'B', { transition: { fromAnchor: 'A', fromSeats } });

    expect(res1.anchor).toBe('B');
    expect(res1.seats).toEqual(res2.seats);
    expect(res1.seats.B).toEqual({ x: 0, y: 0, ring: 0 });
    expect(res1.seats.A.ring).toBe(1);

    // Exact Ring 1 ellipse membership and exact -v direction (-80, -40).
    const { x, y } = res1.seats.A;
    expect((x / (SPEC.first * SPEC.aspect)) ** 2 + (y / SPEC.first) ** 2).toBeCloseTo(1, 2);
    expect(angDiff(Math.atan2(y, x), Math.atan2(-40, -80))).toBeLessThan(0.02);
  });

  it('preserves mutual-neighbour angular half-plane relative to A <-> B across clicks', () => {
    const fromSeats = {
      A: { x: 0, y: 0, ring: 0 },
      B: { x: 98.6, y: 0, ring: 1 },
      mTop: { x: 50, y: 58, ring: 1 },
      mBot: { x: 50, y: -58, ring: 1 },
    };
    const vx = fromSeats.B.x - fromSeats.A.x;
    const vy = fromSeats.B.y - fromSeats.A.y;
    const { seats } = seatAnchorTransition(tracks, links, 'A', 'B', fromSeats, 'B', SPEC);

    expect(vx * seats.mTop.y - vy * seats.mTop.x).toBeGreaterThan(0);
    expect(vx * seats.mBot.y - vy * seats.mBot.x).toBeLessThan(0);
  });

  it('fans newly revealed neighbours of B into open gaps on +v ordered by link strength and Camelot compat', () => {
    const fromSeats = {
      A: { x: 0, y: 0, ring: 0 },
      B: { x: 98.6, y: 0, ring: 1 },
      mTop: { x: 50, y: 58, ring: 1 },
      mBot: { x: 50, y: -58, ring: 1 },
    };
    const vx = fromSeats.B.x - fromSeats.A.x;
    const vy = fromSeats.B.y - fromSeats.A.y;
    const { seats } = seatAnchorTransition(tracks, links, 'A', 'B', fromSeats, 'B', SPEC);

    for (const id of ['newSame', 'newCompat', 'newClash']) {
      expect(seats[id].x * vx + seats[id].y * vy).toBeGreaterThan(0);
    }
    // Check ordering by Camelot compatibility when weights tie: perfect (8A) gets first +v slot closest to thetaV.
    expect(SN.compat('8A', '8A').level).toBe('perfect');
    expect(SN.compat('8A', '9A').level).toBe('compatible');
    expect(SN.compat('8A', '2B').level).toBe('clash');
    const offSame = Math.abs(Math.atan2(seats.newSame.y, seats.newSame.x));
    const offClash = Math.abs(Math.atan2(seats.newClash.y, seats.newClash.x));
    expect(offSame).toBeLessThanOrEqual(offClash + 1e-6);
    expect(seats.far).toBeDefined();
  });
});

describe('GX5 interpolateSeatsPolar', () => {
  it('takes the shortest angular arc across the ±pi boundary and preserves orbital radius', () => {
    const r = 100;
    const a0 = (170 * Math.PI) / 180;
    const a1 = (-170 * Math.PI) / 180;
    const from = { orb: { x: r * Math.cos(a0), y: r * Math.sin(a0), ring: 1 } };
    const to = { orb: { x: r * Math.cos(a1), y: r * Math.sin(a1), ring: 1 } };

    const mid = interpolateSeatsPolar(from, to, 0.5, (t) => t);
    // Passes through 180° (x = -100, y ≈ 0), not across 0° or along a straight chord.
    expect(mid.orb.x).toBeCloseTo(-100, 4);
    expect(mid.orb.y).toBeCloseTo(0, 4);
    expect(Math.hypot(mid.orb.x, mid.orb.y)).toBeCloseTo(100, 4);

    // Straight-chord midpoint would cut inside the ring; polar glide stays on the orbit.
    const straight = interpolateSeats(from, to, 0.5);
    expect(Math.hypot(mid.orb.x, mid.orb.y)).toBeGreaterThan(Math.hypot(straight.orb.x, straight.orb.y));
  });

  it('glides radially to and from the origin and respects ease-out / NaN reduced-motion jumps', () => {
    const from = { a: { x: 0, y: 0, ring: 0 }, b: { x: 0, y: 80, ring: 1 } };
    const to = { a: { x: -100, y: 0, ring: 1 }, b: { x: 0, y: 0, ring: 0 }, c: { x: 50, y: 50, ring: 2 } };

    const mid = interpolateSeatsPolar(from, to, 0.5);
    // Default ease-out (cubic-bezier(0.22, 1, 0.36, 1)) is ahead of linear 0.5.
    expect(mid.a.y).toBeCloseTo(0, 6);
    expect(mid.a.x).toBeLessThan(-50);
    expect(mid.b.x).toBeCloseTo(0, 6);
    expect(mid.b.y).toBeLessThan(40);
    expect(mid.c).toEqual(to.c);

    expect(interpolateSeatsPolar(from, to, -1, (t) => t)).toEqual({
      a: { x: 0, y: 0, ring: 1 },
      b: { x: 0, y: 80, ring: 0 },
      c: to.c,
    });
    expect(interpolateSeatsPolar(from, to, 2)).toEqual(to);
    expect(interpolateSeatsPolar(from, to, Number.NaN)).toEqual(to);
    expect(POLAR_GLIDE_MS).toBe(200);
    expect(POLAR_GLIDE_EASE).toBe('cubic-bezier(0.22, 1, 0.36, 1)');
    expect(polarGlideMs(() => undefined)).toBe(200);
    expect(polarGlideMs((name) => (name === 'graph-polar-glide-ms' ? 220 : undefined))).toBe(220);
  });
});

describe('GX5 filterConnectedCore & packComponentIslands', () => {
  const buildComponents = () => {
    const tracks: SeatTrack[] = [];
    const links: SeatLink[] = [];
    // 12 components of size 4 (>= 3)
    for (let c = 0; c < 12; c++) {
      for (let i = 0; i < 4; i++) {
        tracks.push({ id: `c${c}_${i}`, labelWidth: 120 });
        if (i > 0) links.push(link(`c${c}_0`, `c${c}_${i}`, 2));
      }
    }
    // 3 pairs (size 2) and 5 singletons (size 1)
    for (let p = 0; p < 3; p++) {
      tracks.push({ id: `p${p}_0` }, { id: `p${p}_1` });
      links.push(link(`p${p}_0`, `p${p}_1`, 1));
    }
    for (let s = 0; s < 5; s++) {
      tracks.push({ id: `s${s}` });
    }
    return { tracks, links };
  };

  it('filters out singletons and pairs when minComponentSize = 3', () => {
    const { tracks, links } = buildComponents();
    const core = filterConnectedCore(tracks, links, 3);
    expect(core.components).toHaveLength(12);
    expect(core.tracks).toHaveLength(48);
    expect(core.excludedCount).toBe(11);
    expect(core.links).toHaveLength(36);
  });

  it('packs connected components into non-overlapping circular islands with active island at (0, 0)', () => {
    const { tracks, links } = buildComponents();
    const packed = seatTracks(tracks, links, null, SPEC, 'c5_0', { packIslands: true, minComponentSize: 3, islandGap: 60 });
    const direct = packComponentIslands(tracks, links, { spacing: SPEC, anchorId: 'c5_0', minComponentSize: 3, islandGap: 60 });
    expect(packed.seats).toEqual(direct.seats);
    expect(packed.islands).toHaveLength(12);
    expect(Object.keys(packed.seats)).toHaveLength(48);

    const islands = packed.islands!;
    expect(islands[0].trackIds).toContain('c5_0');
    expect(islands[0].x).toBe(0);
    expect(islands[0].y).toBe(0);

    // Every pair of circular islands stays cleanly separated by at least islandGap.
    for (let i = 0; i < islands.length; i++) {
      for (let j = i + 1; j < islands.length; j++) {
        const d = Math.hypot(islands[i].x - islands[j].x, islands[i].y - islands[j].y);
        expect(d).toBeGreaterThanOrEqual(islands[i].radius + islands[j].radius + 60 - 1e-2);
      }
      // Every track in an island sits within its bounding circle.
      for (const id of islands[i].trackIds) {
        const s = packed.seats[id];
        expect(Math.hypot(s.x - islands[i].x, s.y - islands[i].y)).toBeLessThanOrEqual(islands[i].radius);
      }
    }
  });
});
