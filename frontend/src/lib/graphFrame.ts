/**
 * Renderer-independent frame maths for the graph canvas (GX4 part 1, WQ00204): link curves, focus spotlighting,
 * label neighbours, the "Now" tag offset and the timing helpers that keep D3 zoom out of React's render cycle.
 * Pure: no PIXI, React or DOM, so a later renderer (GX9) can reuse it unchanged.
 */

export interface Point { x: number; y: number }

/** Bend of a non-radial link: the control point sits this share of the chord length off the chord's midpoint. */
export const LINK_BEND = 0.18;

/** graph-edge-dim (GraphStyles, Links): every other link while a track is hovered or selected. Spec value. */
export const EDGE_DIM = 0.25;

/** The store's copy of zoom and pan trails the camera by this much; the canvas itself moves every frame. */
export const VIEWPORT_STORE_DEBOUNCE_MS = 120;

/** The FPS readout in the store is refreshed at most this often, so frame metrics never re-render the page each frame. */
export const METRICS_PUBLISH_MS = 1000;

/** "Now" tag (GraphStyles, Node states): 30 x 14, its bottom edge 8 px above the node. */
export const NOW_TAG = { width: 30, height: 14, radius: 3, gap: 8 } as const;

/** A link that touches the anchor runs along a spoke of the rings and stays straight; every other link curves. */
export function isRadialLink(sourceId: string, targetId: string, anchorId: string | null | undefined): boolean {
  return !!anchorId && (sourceId === anchorId || targetId === anchorId);
}

/**
 * Control point of a quadratic Bezier for a non-radial link, bent away from the centre (the anchor sits at the
 * origin) so curves bow outward round the rings instead of cutting across them. Null: draw a straight line
 * (zero-length chord or no bend).
 */
export function linkCurveControl(s: Point, t: Point, centre: Point = { x: 0, y: 0 }, bend: number = LINK_BEND): Point | null {
  const dx = t.x - s.x;
  const dy = t.y - s.y;
  const len = Math.hypot(dx, dy);
  if (!(len > 1e-6) || !(bend > 0)) return null;
  const mx = (s.x + t.x) / 2;
  const my = (s.y + t.y) / 2;
  const nx = -dy / len;
  const ny = dx / len;
  const side = (mx - centre.x) * nx + (my - centre.y) * ny >= 0 ? 1 : -1;
  return { x: mx + nx * side * bend * len, y: my + ny * side * bend * len };
}

/** Point at u (0..1) on the quadratic Bezier s -> c -> t. */
export function quadPoint(s: Point, c: Point, t: Point, u: number): Point {
  const a = (1 - u) * (1 - u);
  const b = 2 * (1 - u) * u;
  const d = u * u;
  return { x: a * s.x + b * c.x + d * t.x, y: a * s.y + b * c.y + d * t.y };
}

/**
 * Link ends trimmed to the two node boundaries. A curve leaves each node along its tangent (towards the control
 * point), so the line starts on the circle's edge, not inside it. Null when the nodes overlap.
 */
export function trimmedEnds(s: Point, t: Point, c: Point | null, sourceRadius: number, targetRadius: number): { start: Point; end: Point } | null {
  const unit = (from: Point, to: Point): Point | null => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    return len > 1e-6 ? { x: dx / len, y: dy / len } : null;
  };
  const chord = unit(s, t);
  if (!chord || Math.hypot(t.x - s.x, t.y - s.y) < 0.01) return null;
  const out = (c && unit(s, c)) || chord;
  const back = (c && unit(c, t)) || chord;
  return {
    start: { x: s.x + out.x * sourceRadius, y: s.y + out.y * sourceRadius },
    end: { x: t.x - back.x * targetRadius, y: t.y - back.y * targetRadius },
  };
}

/**
 * Opacity of a link under focus spotlighting (GraphStyles, Links): a link of the hovered or selected track draws at
 * full opacity; while any track is in focus every other link drops to `dim` of its band opacity; with no focus the
 * band opacity stands.
 */
export function spotlightAlpha(bandAlpha: number, opts: { focus: boolean; anyFocus: boolean; dim?: number }): number {
  if (opts.focus) return 1;
  return opts.anyFocus ? bandAlpha * (opts.dim ?? EDGE_DIM) : bandAlpha;
}

/** Tracks one link from any focused track (the focused tracks themselves are not included). */
export function focusNeighbours(focus: ReadonlySet<string>, links: Iterable<{ source: string; target: string }>): Set<string> {
  const out = new Set<string>();
  if (focus.size === 0) return out;
  for (const l of links) {
    if (focus.has(l.source) && !focus.has(l.target)) out.add(l.target);
    if (focus.has(l.target) && !focus.has(l.source)) out.add(l.source);
  }
  return out;
}

/** Stable key of a focus set, so per-frame work is redone only when the focus really changes. */
export function focusKey(ids: Iterable<string | null | undefined>): string {
  return [...new Set([...ids].filter((id): id is string => !!id))].sort().join('|');
}

/** Centre of the "Now" tag above a node: clear of the node, its state ring and the 8 px gap (GraphStyles). */
export function nowTagCentreY(radius: number, ringGap = 0, ringWidth = 0): number {
  const ringOuter = ringGap > 0 ? ringGap + ringWidth / 2 : 0;
  return -(radius + Math.max(NOW_TAG.gap, ringOuter + 2) + NOW_TAG.height / 2);
}

export interface Debounced<A extends unknown[]> {
  (...args: A): void;
  /** Drop a pending call. */
  cancel(): void;
  /** Run a pending call now. */
  flush(): void;
}

/** Trailing debounce: one call `ms` after the last one, with its arguments. Timers are injectable for tests. */
export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  ms: number,
  timers: { set: (cb: () => void, ms: number) => unknown; clear: (handle: unknown) => void } = {
    set: (cb, wait) => setTimeout(cb, wait),
    clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  },
): Debounced<A> {
  let handle: unknown = null;
  let pending: A | null = null;
  const run = () => {
    handle = null;
    const args = pending;
    pending = null;
    if (args) fn(...args);
  };
  const d = ((...args: A) => {
    pending = args;
    if (handle !== null) timers.clear(handle);
    handle = timers.set(run, ms);
  }) as Debounced<A>;
  d.cancel = () => {
    if (handle !== null) timers.clear(handle);
    handle = null;
    pending = null;
  };
  d.flush = () => {
    if (handle !== null) timers.clear(handle);
    run();
  };
  return d;
}

/** True when at least `everyMs` has passed since `lastAt` (or nothing was published yet). */
export function due(lastAt: number | null, now: number, everyMs: number): boolean {
  return lastAt === null || now - lastAt >= everyMs;
}

/** One Neighbourhood ring guide: an ellipse round the anchor's seat (GraphStyles DATA-169, DATA-338). */
export interface RingGuide { ring: number; rx: number; ry: number }

/** Ring guide dash in screen px: `sn-graph-styles__ring-guide` strokes `line` at 1 px, dashed 2 4 (DATA-347). */
export const RING_GUIDE_DASH = { on: 2, off: 4, width: 1 } as const;

/** Most dashes drawn on one ring; past it the pattern stretches so a deep zoom stays cheap. */
export const RING_GUIDE_MAX_DASHES = 1500;

/**
 * The ring guides for the seats in view: one per link step that holds a track, centred on the anchor's seat (ring 0).
 * Ring n has vertical radius first + (n - 1) * step and horizontal radius × aspect, the radii SN.ringLayout seats on.
 * Whole library draws none (DATA-169).
 */
export function ringGuides(
  seats: Iterable<{ x: number; y: number; ring: number } | null | undefined>,
  view: 'neighbourhood' | 'library',
  spacing: { first?: number; step?: number; aspect?: number } = {},
): { centre: Point; rings: RingGuide[] } {
  const centre = { x: 0, y: 0 };
  if (view !== 'neighbourhood') return { centre, rings: [] };
  const first = spacing.first ?? 58, step = spacing.step ?? 40, aspect = spacing.aspect ?? 1.7;
  const occupied = new Set<number>();
  for (const s of seats) {
    if (!s || !Number.isFinite(s.ring)) continue;
    if (s.ring === 0) { centre.x = s.x; centre.y = s.y; } else if (s.ring > 0) occupied.add(Math.round(s.ring));
  }
  const rings: RingGuide[] = [];
  const outer = Math.max(0, ...occupied);
  for (let ring = 1; ring <= outer; ring++) {
    if (!occupied.has(ring)) continue;
    const ry = first + (ring - 1) * step;
    rings.push({ ring, rx: ry * aspect, ry });
  }
  return { centre, rings };
}

/**
 * Dashes along an ellipse, starting at 12 o'clock and running clockwise: each dash `on` long with `off` between, both in
 * the ellipse's own units (world units = screen px / zoom). Returns [start, end] point pairs for straight strokes.
 */
export function ellipseDashes(
  centre: Point, rx: number, ry: number, on: number, off: number, maxDashes: number = RING_GUIDE_MAX_DASHES,
): Array<[Point, Point]> {
  if (!(rx > 0) || !(ry > 0) || !(on > 0) || !(off >= 0)) return [];
  // Perimeter by Ramanujan's second approximation; the walk below measures it again from the samples.
  const h = ((rx - ry) / (rx + ry)) ** 2;
  const perimeter = Math.PI * (rx + ry) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
  let period = on + off;
  if (perimeter / period > maxDashes) { const s = perimeter / (period * maxDashes); on *= s; off *= s; period = on + off; }
  const samples = Math.min(20000, Math.max(96, Math.ceil(perimeter / (Math.min(on, Math.max(off, on)) / 2))));
  const at = (t: number): Point => ({ x: centre.x + rx * Math.cos(t), y: centre.y + ry * Math.sin(t) });
  const out: Array<[Point, Point]> = [];
  // phase: distance walked into the current dash period, reset exactly at each boundary so long rings cannot drift.
  let prev = at(-Math.PI / 2), phase = 0, dashStart: Point | null = prev;
  for (let i = 1; i <= samples; i++) {
    const next = at(-Math.PI / 2 + (2 * Math.PI * i) / samples);
    let from = prev, segLen = Math.hypot(next.x - prev.x, next.y - prev.y);
    while (segLen > 0) {
      const inDash = phase < on, left = inDash ? on - phase : period - phase;
      if (segLen < left) { phase += segLen; break; }
      const u = left / segLen, point = { x: from.x + (next.x - from.x) * u, y: from.y + (next.y - from.y) * u };
      if (inDash) { if (dashStart) out.push([dashStart, point]); dashStart = null; phase = on; }
      else { dashStart = point; phase = 0; }
      segLen -= left; from = point;
    }
    prev = next;
  }
  if (dashStart && phase > 0 && phase < on) out.push([dashStart, prev]);
  return out;
}
