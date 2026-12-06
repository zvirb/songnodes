// See ADR-065: ring layout delegates spacing and seating to design-system tokens and SN.ringLayout
import { SN } from './songnodes';
import type { GraphEdgeBand, GraphSeat } from '../styles/design-system/index';

const tokenNumber = (name: string): number | undefined => {
  if (typeof document === 'undefined') return undefined;
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--${name}`));
  return Number.isFinite(value) ? value : undefined;
};

export function ringSpacing(read: (name: string) => number | undefined = tokenNumber) {
  return {
    first: read('graph-ring-first'),
    step: read('graph-ring-step'),
    aspect: read('graph-ring-aspect'),
    seatGap: read('graph-seat-gap'),
  };
}

export const NODE_RADIUS = { min: 4, span: 20, max: 24 } as const;

export function nodeRadius(links: number, mostLinks: number): number {
  const share = mostLinks > 0 ? Math.sqrt(Math.max(0, links) / mostLinks) : 0;
  return Math.min(NODE_RADIUS.max, Math.max(NODE_RADIUS.min, NODE_RADIUS.min + NODE_RADIUS.span * share));
}

export interface SeatTrack {
  id: string;
  labelWidth?: number;
  seat?: GraphSeat;
  key?: string | null;
}

export interface SeatLink { source: string; target: string; weight: number }

export interface ComponentIsland {
  id: string;
  anchor: string | null;
  trackIds: string[];
  x: number;
  y: number;
  radius: number;
}

export interface Seating {
  seats: Record<string, GraphSeat>;
  radius: Record<string, number>;
  anchor: string | null;
  islands?: ComponentIsland[];
}

export interface SeatTransition {
  fromAnchor: string;
  fromSeats: Record<string, GraphSeat>;
}

export interface SeatTracksOptions {
  transition?: SeatTransition | null;
  packIslands?: boolean;
  minComponentSize?: number;
  islandGap?: number;
}

// See ADR-065: anchor priority preserves kept whole-library anchor across live updates
export function pickAnchor(
  ids: Set<string>, nowPlayingId: string | null, selectedIds: Iterable<string>, kept: string | null,
): string | null {
  if (nowPlayingId && ids.has(nowPlayingId)) return nowPlayingId;
  for (const id of selectedIds) if (ids.has(id)) return id;
  return kept && ids.has(kept) ? kept : null;
}

export function seatTracks(
  tracks: SeatTrack[], links: SeatLink[], nowPlayingId: string | null = null, spacing = ringSpacing(),
  anchorId: string | null = nowPlayingId, options?: SeatTracksOptions,
): Seating {
  if (options?.packIslands) {
    return packComponentIslands(tracks, links, {
      nowPlayingId,
      anchorId,
      spacing,
      minComponentSize: options.minComponentSize,
      islandGap: options.islandGap,
    });
  }
  const transition = options?.transition;
  if (
    transition &&
    anchorId &&
    transition.fromAnchor !== anchorId &&
    transition.fromSeats[transition.fromAnchor] &&
    transition.fromSeats[anchorId]
  ) {
    const dx = transition.fromSeats[anchorId].x - transition.fromSeats[transition.fromAnchor].x;
    const dy = transition.fromSeats[anchorId].y - transition.fromSeats[transition.fromAnchor].y;
    if (Math.hypot(dx, dy) > 1e-6) {
      return seatAnchorTransition(
        tracks,
        links,
        transition.fromAnchor,
        anchorId,
        transition.fromSeats,
        nowPlayingId,
        spacing,
      );
    }
  }
  const ids = new Set(tracks.map((t) => t.id));
  const used = links.filter((l) => ids.has(l.source) && ids.has(l.target) && l.source !== l.target);
  const degree: Record<string, number> = {};
  used.forEach((l) => {
    degree[l.source] = (degree[l.source] ?? 0) + 1;
    degree[l.target] = (degree[l.target] ?? 0) + 1;
  });
  const most = Math.max(0, ...Object.values(degree));
  const radius: Record<string, number> = {};
  const prev: Record<string, GraphSeat> = {};
  const nodes = tracks.map((t) => {
    radius[t.id] = nodeRadius(degree[t.id] ?? 0, most);
    if (t.seat) prev[t.id] = t.seat;
    return { id: t.id, box: SN.seatBox(radius[t.id], t.labelWidth, t.id === nowPlayingId) };
  });
  const anchor = anchorId && ids.has(anchorId) ? anchorId : undefined;
  const { pos, anchor: chosen } = SN.ringLayout(nodes, used, { ...spacing, anchor, prev });
  return { seats: pos, radius, anchor: chosen == null ? null : String(chosen) };
}

const GOLD_ANGLE = 2.399963;
const SECTOR_RAD = Math.PI / 6;
const COMPAT_RANK: Record<string, number> = { perfect: 4, compatible: 3, possible: 2, unknown: 1, clash: 0 };

const angDiff = (a: number, b: number): number => {
  const d = Math.abs(a - b) % (2 * Math.PI);
  return d > Math.PI ? 2 * Math.PI - d : d;
};

const wrapPi = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

const compatScore = (keyA?: string | null, keyB?: string | null): number => {
  if (!keyA || !keyB) return 1;
  return COMPAT_RANK[SN.compat(keyA, keyB).level] ?? 1;
};

// See ADR-065: anchor-preserving GX5 polar transition layout invariants
export function seatAnchorTransition(
  tracks: SeatTrack[],
  links: SeatLink[],
  fromAnchor: string,
  toAnchor: string,
  fromSeats: Record<string, GraphSeat>,
  nowPlayingId: string | null = toAnchor,
  spacing = ringSpacing(),
): Seating {
  const ids = new Set(tracks.map((t) => t.id));
  const seatA = fromSeats[fromAnchor];
  const seatB = fromSeats[toAnchor];
  if (!ids.has(fromAnchor) || !ids.has(toAnchor) || fromAnchor === toAnchor || !seatA || !seatB) {
    return seatTracks(tracks, links, nowPlayingId, spacing, toAnchor);
  }
  const vx = seatB.x - seatA.x;
  const vy = seatB.y - seatA.y;
  if (Math.hypot(vx, vy) <= 1e-6) {
    return seatTracks(tracks, links, nowPlayingId, spacing, toAnchor);
  }

  const FIRST = spacing.first ?? 58;
  const STEP = spacing.step ?? 40;
  const ASP = spacing.aspect ?? 1.7;
  const GAP = spacing.seatGap ?? 30;
  const CELL = 64;

  const used = links.filter((l) => ids.has(l.source) && ids.has(l.target) && l.source !== l.target);
  const adj: Record<string, Map<string, number>> = {};
  const rank: Record<string, number> = {};
  const trackById: Record<string, SeatTrack> = {};
  tracks.forEach((t, i) => {
    adj[t.id] = new Map();
    rank[t.id] = i;
    trackById[t.id] = t;
  });
  used.forEach((l) => {
    const w = Math.max(0, Number(l.weight) || 0);
    const prevAB = adj[l.source].get(l.target) ?? -1;
    if (w > prevAB) adj[l.source].set(l.target, w);
    const prevBA = adj[l.target].get(l.source) ?? -1;
    if (w > prevBA) adj[l.target].set(l.source, w);
  });

  const degree: Record<string, number> = {};
  tracks.forEach((t) => { degree[t.id] = adj[t.id].size; });
  const most = Math.max(0, ...Object.values(degree));
  const radius: Record<string, number> = {};
  const boxes: Record<string, [number, number, number, number]> = {};
  tracks.forEach((t) => {
    radius[t.id] = nodeRadius(degree[t.id], most);
    boxes[t.id] = SN.seatBox(radius[t.id], t.labelWidth, t.id === nowPlayingId);
  });

  const seats: Record<string, GraphSeat> = {};
  const grid: Record<string, Array<[number, number, number, number]>> = {};
  const boxOf = (id: string, x: number, y: number): [number, number, number, number] => {
    const b = boxes[id];
    return [x + b[0], y + b[1], x + b[2], y + b[3]];
  };
  const cells = (bx: [number, number, number, number], fn: (k: string) => void) => {
    for (let cx = Math.floor(bx[0] / CELL); cx <= Math.floor(bx[2] / CELL); cx++) {
      for (let cy = Math.floor(bx[1] / CELL); cy <= Math.floor(bx[3] / CELL); cy++) {
        fn(`${cx},${cy}`);
      }
    }
  };
  const free = (bx: [number, number, number, number]): boolean => {
    let ok = true;
    cells(bx, (k) => {
      const list = grid[k];
      if (!ok || !list) return;
      for (let i = 0; i < list.length; i++) {
        const o = list[i];
        if (bx[0] < o[2] && o[0] < bx[2] && bx[1] < o[3] && o[1] < bx[3]) {
          ok = false;
          return;
        }
      }
    });
    return ok;
  };

  let maxRing = 0;
  const best: Record<string, number> = {};
  const bestPar: Record<string, string> = {};
  const queue: Array<[number, number, number, string]> = [];
  const put = (id: string, x: number, y: number, ring: number) => {
    seats[id] = { x, y, ring };
    maxRing = Math.max(maxRing, ring);
    const bx = boxOf(id, x, y);
    cells(bx, (k) => { (grid[k] ??= []).push(bx); });
    for (const [j, w] of adj[id].entries()) {
      if (!seats[j] && (best[j] == null || w > best[j])) {
        best[j] = w;
        bestPar[j] = id;
        queue.push([w, degree[j], rank[j], j]);
      }
    }
  };

  const seatCount = (rg: number) => Math.max(8, Math.floor((2 * Math.PI * (FIRST + (rg - 1) * STEP)) / GAP));
  const seatAngle = (count: number, k: number) => (2 * Math.PI * k) / count - Math.PI / 2;
  const placeOnRings = (
    id: string,
    targetAngle: number,
    minRing: number,
    predicate?: (x: number, y: number, a: number) => boolean,
    maxAngularDist?: number,
  ): boolean => {
    for (let rg = Math.max(1, minRing); rg < minRing + 400; rg++) {
      const R = FIRST + (rg - 1) * STEP;
      const count = seatCount(rg);
      const guess = Math.round(((targetAngle + Math.PI / 2) * count) / (2 * Math.PI));
      let k0 = 0;
      let d0 = Infinity;
      for (let g = guess - 1; g <= guess + 1; g++) {
        const gi = ((g % count) + count) % count;
        const gd = angDiff(seatAngle(count, gi), targetAngle);
        if (gd < d0 || (gd === d0 && gi < k0)) {
          d0 = gd;
          k0 = gi;
        }
      }
      let lo = k0;
      let hi = (k0 + 1) % count;
      let dl = d0;
      let dh = angDiff(seatAngle(count, hi), targetAngle);
      for (let taken = 0; taken < count; taken++) {
        const useLo = taken + 1 === count ? true : dl !== dh ? dl < dh : lo < hi;
        const idx = useLo ? lo : hi;
        const dist = useLo ? dl : dh;
        if (maxAngularDist != null && dist > maxAngularDist + 1e-9) break;
        const a = seatAngle(count, idx);
        const x = +(R * ASP * Math.cos(a)).toFixed(1);
        const y = +(R * Math.sin(a)).toFixed(1);
        if ((!predicate || predicate(x, y, a)) && free(boxOf(id, x, y))) {
          put(id, x, y, rg);
          return true;
        }
        if (useLo) {
          lo = (lo - 1 + count) % count;
          dl = angDiff(seatAngle(count, lo), targetAngle);
        } else {
          hi = (hi + 1) % count;
          dh = angDiff(seatAngle(count, hi), targetAngle);
        }
      }
    }
    return false;
  };

  put(toAnchor, 0, 0, 0);
  const ellNorm = Math.hypot(vx / (FIRST * ASP), vy / FIRST);
  const pinX = +(-vx / ellNorm).toFixed(1);
  const pinY = +(-vy / ellNorm).toFixed(1);
  put(fromAnchor, pinX, pinY, 1);

  const thetaV = Math.atan2(vy, vx / ASP);
  const bKey = trackById[toAnchor].key;

  const mutual = tracks
    .map((t) => t.id)
    .filter((id) => id !== fromAnchor && id !== toAnchor && adj[fromAnchor].has(id) && adj[toAnchor].has(id))
    .sort((a, b) => (adj[toAnchor].get(b)! - adj[toAnchor].get(a)!) || (degree[b] - degree[a]) || (rank[a] - rank[b]));

  const forwardOffsets: number[] = [];
  for (const id of mutual) {
    const pM = fromSeats[id];
    const side = pM ? vx * (pM.y - seatA.y) - vy * (pM.x - seatA.x) : 0;
    const rawAngle = pM && Math.hypot(pM.x - seatB.x, pM.y - seatB.y) > 1e-6
      ? Math.atan2(pM.y - seatB.y, (pM.x - seatB.x) / ASP)
      : thetaV + (side >= 0 ? Math.PI / 3 : -Math.PI / 3);
    const keepSide = Math.abs(side) > 1e-6
      ? (x: number, y: number) => (vx * y - vy * x) * side > 1e-6
      : undefined;
    if (!placeOnRings(id, rawAngle, 1, keepSide)) {
      placeOnRings(id, rawAngle, 1);
    }
    const placed = seats[id];
    if (placed && placed.ring === 1 && placed.x * vx + placed.y * vy > 1e-6) {
      const off = wrapPi(Math.atan2(placed.y, placed.x / ASP) - thetaV);
      if (Math.abs(off) < Math.PI / 2) forwardOffsets.push(off);
    }
  }

  const revealed = tracks
    .map((t) => t.id)
    .filter((id) => id !== fromAnchor && id !== toAnchor && adj[toAnchor].has(id) && !seats[id])
    .sort((a, b) =>
      (adj[toAnchor].get(b)! - adj[toAnchor].get(a)!) ||
      (compatScore(bKey, trackById[b].key) - compatScore(bKey, trackById[a].key)) ||
      (degree[b] - degree[a]) ||
      (rank[a] - rank[b]),
    );

  forwardOffsets.sort((a, b) => a - b);
  const forwardLimit = Math.PI / 2 - 0.05;
  for (const id of revealed) {
    let targetOffset = 0;
    if (forwardOffsets.length > 0) {
      const bounds = [-forwardLimit, ...forwardOffsets, forwardLimit];
      let bestMid = 0;
      let bestSpan = -1;
      for (let i = 0; i < bounds.length - 1; i++) {
        const span = bounds[i + 1] - bounds[i];
        if (span > bestSpan) {
          bestSpan = span;
          bestMid = (bounds[i] + bounds[i + 1]) / 2;
        }
      }
      targetOffset = bestMid;
    }
    const targetAngle = thetaV + targetOffset;
    if (!placeOnRings(id, targetAngle, 1, (x, y) => x * vx + y * vy > 1e-6)) {
      placeOnRings(id, targetAngle, 1);
    }
    const placed = seats[id];
    if (placed) {
      const off = wrapPi(Math.atan2(placed.y, placed.x / ASP) - thetaV);
      forwardOffsets.push(Math.max(-forwardLimit, Math.min(forwardLimit, off)));
      forwardOffsets.sort((a, b) => a - b);
    }
  }

  const byLinks = tracks.map((t) => t.id).sort((a, b) => (degree[b] - degree[a]) || (rank[a] - rank[b]));
  let lp = 0;
  let outer = 0;
  let seq = 0;
  while (Object.keys(seats).length < tracks.length) {
    queue.sort((a, b) => (a[0] !== b[0] ? b[0] - a[0] : a[1] !== b[1] ? b[1] - a[1] : a[2] - b[2]));
    let id: string | null = null;
    while (queue.length) {
      const top = queue.shift()!;
      if (!seats[top[3]] && top[0] === best[top[3]]) {
        id = top[3];
        break;
      }
    }
    const par = id == null ? null : bestPar[id];
    if (id == null) {
      while (seats[byLinks[lp]]) lp++;
      id = byLinks[lp];
    }
    if (par == null && !outer) outer = maxRing + 1;
    const minRing = par == null ? outer : par === toAnchor ? 1 : seats[par].ring;
    const bound = par != null && par !== toAnchor;
    const target = par == null || par === toAnchor
      ? -Math.PI / 2 + (seq++) * GOLD_ANGLE
      : Math.atan2(seats[par].y, seats[par].x / ASP);
    if (!placeOnRings(id, target, minRing, undefined, bound ? SECTOR_RAD : undefined)) {
      const fallbackRing = maxRing + 1;
      put(id, 0, +(FIRST + (fallbackRing - 1) * STEP).toFixed(1), fallbackRing);
    }
    if (par == null) outer = Math.max(outer, seats[id].ring);
  }

  return { seats, radius, anchor: toAnchor };
}

export const EDGE_BANDS = { width: [1, 2, 3.5, 6], alpha: [0.35, 0.55, 0.8, 1] } as const;

export interface EdgeBandStyle { width: number; alpha: number }

export function edgeBandStyles(read: (name: string) => number | undefined = tokenNumber): EdgeBandStyle[] {
  return [1, 2, 3, 4].map((band, i) => ({
    width: read(`graph-edge-w-${band}`) ?? EDGE_BANDS.width[i],
    alpha: read(`graph-edge-op-${band}`) ?? EDGE_BANDS.alpha[i],
  }));
}

// See ADR-065: scale occurrence-count weights by strongest link before SN.edgeBand
export function edgeBandOf(weight: number, mostWeight: number): 1 | 2 | 3 | 4 {
  const w = Math.max(0, Number(weight) || 0);
  return SN.edgeBand(mostWeight > 1 ? w / mostWeight : w);
}

export interface EdgeVisibilityOptions {
  anchor?: string | null;
  focus?: Iterable<string>;
  cuts?: [number, number, number];
  minStrength?: GraphEdgeBand;
}

export interface VisibleEdge<L> { link: L; band: GraphEdgeBand; show: boolean; focus: boolean }

export interface EdgeVisibilityResult<L> {
  edges: Array<VisibleEdge<L>>;
  cuts: [number, number, number];
  method: 'quartiles' | 'default' | 'given';
  agree: boolean | null;
}

export function computeEdgeVisibility<L extends SeatLink>(links: L[], opts: EdgeVisibilityOptions = {}): EdgeVisibilityResult<L> {
  const weightOf = (l: SeatLink) => (Number.isFinite(l.weight) ? Math.max(0, l.weight) : 0);
  const most = links.reduce((m, l) => Math.max(m, weightOf(l)), 0);
  const scaled = links.map((link) => ({
    source: link.source, target: link.target, weight: most > 1 ? weightOf(link) / most : weightOf(link), link,
  }));
  const fit = opts.cuts ? null : SN.fitEdgeCuts(scaled.map((l) => l.weight));
  const cuts = opts.cuts ?? fit?.cuts ?? SN.EDGE_CUTS_DEFAULT;
  const min = opts.minStrength ?? 1;
  const rows = SN.edgeVisibility(scaled, { cuts, anchor: opts.anchor ?? undefined, focus: [...(opts.focus ?? [])] });
  return {
    edges: rows.map((r) => ({ link: r.link.link, band: r.band, show: r.show && r.band >= min, focus: r.focus })),
    cuts,
    method: fit ? fit.method : 'given',
    agree: fit ? fit.agree : null,
  };
}

export const SEAT_MORPH_MS = 320;
export const POLAR_GLIDE_MS = 200;
export const POLAR_GLIDE_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

export function seatMorphMs(read: (name: string) => number | undefined = tokenNumber): number {
  const value = read('duration-slow');
  return value != null && value >= 0 ? value : SEAT_MORPH_MS;
}

export function polarGlideMs(read: (name: string) => number | undefined = tokenNumber): number {
  const value = read('graph-polar-glide-ms');
  return value != null && value >= 0 ? value : POLAR_GLIDE_MS;
}

export function interpolateSeats(
  from: Record<string, GraphSeat>, to: Record<string, GraphSeat>, t: number,
): Record<string, GraphSeat> {
  const s = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 1;
  const out: Record<string, GraphSeat> = {};
  for (const [id, end] of Object.entries(to)) {
    const start = from[id];
    out[id] = !start || s === 1
      ? { ...end }
      : { x: start.x + (end.x - start.x) * s, y: start.y + (end.y - start.y) * s, ring: end.ring };
  }
  return out;
}

// See ADR-065: shortest-arc polar interpolation keeps orbiting tracks off interior chords
export function interpolateSeatsPolar(
  fromSeats: Record<string, GraphSeat>,
  toSeats: Record<string, GraphSeat>,
  t: number,
  ease: ((t: number) => number) | string = cssEase(POLAR_GLIDE_EASE),
): Record<string, GraphSeat> {
  const out: Record<string, GraphSeat> = {};
  if (!Number.isFinite(t)) {
    for (const [id, end] of Object.entries(toSeats)) out[id] = { ...end };
    return out;
  }
  const clamped = Math.min(1, Math.max(0, t));
  const easeFn = typeof ease === 'function' ? ease : cssEase(ease);
  const s = clamped <= 0 ? 0 : clamped >= 1 ? 1 : Math.min(1, Math.max(0, easeFn(clamped)));

  for (const [id, end] of Object.entries(toSeats)) {
    const start = fromSeats[id];
    if (!start || s === 1) {
      out[id] = { ...end };
      continue;
    }
    if (s === 0) {
      out[id] = { x: start.x, y: start.y, ring: end.ring };
      continue;
    }
    const r0 = Math.hypot(start.x, start.y);
    const r1 = Math.hypot(end.x, end.y);
    if (r0 < 1e-6 && r1 < 1e-6) {
      out[id] = { x: 0, y: 0, ring: end.ring };
    } else if (r0 < 1e-6) {
      out[id] = { x: end.x * s, y: end.y * s, ring: end.ring };
    } else if (r1 < 1e-6) {
      out[id] = { x: start.x * (1 - s), y: start.y * (1 - s), ring: end.ring };
    } else {
      const theta0 = Math.atan2(start.y, start.x);
      const theta1 = Math.atan2(end.y, end.x);
      const delta = Math.atan2(Math.sin(theta1 - theta0), Math.cos(theta1 - theta0));
      const r = r0 + (r1 - r0) * s;
      const theta = theta0 + delta * s;
      out[id] = { x: r * Math.cos(theta), y: r * Math.sin(theta), ring: end.ring };
    }
  }
  return out;
}

export interface ConnectedCoreResult<T extends { id: string }, L extends SeatLink> {
  tracks: T[];
  links: L[];
  components: string[][];
  excludedCount: number;
}

export function filterConnectedCore<T extends { id: string }, L extends SeatLink>(
  tracks: T[],
  links: L[],
  minComponentSize = 3,
): ConnectedCoreResult<T, L> {
  const minSize = Math.max(1, Math.floor(minComponentSize));
  const ids = new Set(tracks.map((t) => t.id));
  const indexOf: Record<string, number> = {};
  const adj: Record<string, string[]> = {};
  tracks.forEach((t, i) => {
    indexOf[t.id] = i;
    adj[t.id] = [];
  });
  const validLinks = links.filter((l) => ids.has(l.source) && ids.has(l.target) && l.source !== l.target);
  validLinks.forEach((l) => {
    adj[l.source].push(l.target);
    adj[l.target].push(l.source);
  });

  const visited = new Set<string>();
  const keptComponents: string[][] = [];
  for (const t of tracks) {
    if (visited.has(t.id)) continue;
    const comp: string[] = [];
    const queue = [t.id];
    visited.add(t.id);
    for (let head = 0; head < queue.length; head++) {
      const cur = queue[head];
      comp.push(cur);
      for (const nxt of adj[cur]) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
    if (comp.length >= minSize) {
      comp.sort((a, b) => indexOf[a] - indexOf[b]);
      keptComponents.push(comp);
    }
  }

  keptComponents.sort((a, b) => (b.length - a.length) || (indexOf[a[0]] - indexOf[b[0]]));
  const keptIds = new Set(keptComponents.flat());
  const keptTracks = tracks.filter((t) => keptIds.has(t.id));
  const keptLinks = validLinks.filter((l) => keptIds.has(l.source) && keptIds.has(l.target));
  return {
    tracks: keptTracks,
    links: keptLinks,
    components: keptComponents,
    excludedCount: tracks.length - keptTracks.length,
  };
}

export interface IslandPackOptions {
  nowPlayingId?: string | null;
  anchorId?: string | null;
  spacing?: ReturnType<typeof ringSpacing>;
  minComponentSize?: number;
  islandGap?: number;
}

export function packComponentIslands(
  tracks: SeatTrack[],
  links: SeatLink[],
  opts: IslandPackOptions = {},
): Seating {
  const spacing = opts.spacing ?? ringSpacing();
  const minSize = opts.minComponentSize ?? 1;
  const core = filterConnectedCore(tracks, links, minSize);
  if (!core.tracks.length) {
    return { seats: {}, radius: {}, anchor: null, islands: [] };
  }

  const gap = opts.islandGap ?? (spacing.seatGap ?? 30) * 2;
  const first = spacing.first ?? 58;
  const trackMap = new Map(core.tracks.map((t) => [t.id, t]));
  const globalDegree: Record<string, number> = {};
  core.links.forEach((l) => {
    globalDegree[l.source] = (globalDegree[l.source] ?? 0) + 1;
    globalDegree[l.target] = (globalDegree[l.target] ?? 0) + 1;
  });
  const mostLinks = Math.max(0, ...Object.values(globalDegree));

  const primaryTarget = opts.anchorId ?? opts.nowPlayingId ?? null;
  const compWeight = new Map<string[], number>();
  const compSet = core.components.map((ids) => new Set(ids));
  core.components.forEach((ids, idx) => {
    const set = compSet[idx];
    const totalW = core.links.reduce((sum, l) => (set.has(l.source) && set.has(l.target) ? sum + (Number(l.weight) || 0) : sum), 0);
    compWeight.set(ids, totalW);
  });

  const orderedIndices = core.components.map((_, i) => i).sort((ia, ib) => {
    const aHasTarget = primaryTarget != null && compSet[ia].has(primaryTarget) ? 1 : 0;
    const bHasTarget = primaryTarget != null && compSet[ib].has(primaryTarget) ? 1 : 0;
    if (aHasTarget !== bHasTarget) return bHasTarget - aHasTarget;
    const aComp = core.components[ia];
    const bComp = core.components[ib];
    return (bComp.length - aComp.length) ||
      ((compWeight.get(bComp) ?? 0) - (compWeight.get(aComp) ?? 0)) ||
      aComp[0].localeCompare(bComp[0]);
  });

  interface LocalIsland {
    compIds: string[];
    local: Seating;
    boundR: number;
  }

  const localIslands: LocalIsland[] = orderedIndices.map((idx) => {
    const compIds = core.components[idx];
    const set = compSet[idx];
    const compTracks = compIds.map((id) => ({ ...trackMap.get(id)!, seat: undefined }));
    const compLinks = core.links.filter((l) => set.has(l.source) && set.has(l.target));
    const localAnchor = primaryTarget && set.has(primaryTarget) ? primaryTarget : null;
    const localNow = opts.nowPlayingId && set.has(opts.nowPlayingId) ? opts.nowPlayingId : null;
    const local = seatTracks(compTracks, compLinks, localNow, spacing, localAnchor);
    let boundR = first;
    for (const id of compIds) {
      const s = local.seats[id];
      const rad = nodeRadius(globalDegree[id] ?? 0, mostLinks);
      local.radius[id] = rad;
      if (s) boundR = Math.max(boundR, Math.hypot(s.x, s.y) + rad + 8);
    }
    return { compIds, local, boundR };
  });

  const placed: Array<{ x: number; y: number; r: number }> = [];
  const halfGap = gap / 2;

  localIslands.forEach((island, idx) => {
    const rk = island.boundR + halfGap;
    if (idx === 0) {
      placed.push({ x: 0, y: 0, r: rk });
      return;
    }
    if (idx === 1) {
      placed.push({ x: +(placed[0].r + rk).toFixed(1), y: 0, r: rk });
      return;
    }

    const candidates: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < placed.length; i++) {
      const a = placed[i];
      const da = a.r + rk;
      for (let j = i + 1; j < placed.length; j++) {
        const b = placed[j];
        const db = b.r + rk;
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        if (d <= 1e-6 || d > da + db + 1e-6 || d < Math.abs(da - db) - 1e-6) continue;
        const ex = (b.x - a.x) / d;
        const ey = (b.y - a.y) / d;
        const xOff = (da * da - db * db + d * d) / (2 * d);
        const hSq = Math.max(0, da * da - xOff * xOff);
        const h = Math.sqrt(hSq);
        candidates.push(
          { x: a.x + xOff * ex - h * ey, y: a.y + xOff * ey + h * ex },
          { x: a.x + xOff * ex + h * ey, y: a.y + xOff * ey - h * ex },
        );
      }
      const rayAngle = idx * GOLD_ANGLE + i * 0.5;
      candidates.push({ x: a.x + da * Math.cos(rayAngle), y: a.y + da * Math.sin(rayAngle) });
    }

    let bestCand: { x: number; y: number; dist: number; angleDiff: number } | null = null;
    const prefAngle = idx * GOLD_ANGLE;
    for (const c of candidates) {
      const overlaps = placed.some((p) => Math.hypot(c.x - p.x, c.y - p.y) < p.r + rk - 1e-3);
      if (overlaps) continue;
      const dist = Math.hypot(c.x, c.y);
      const ad = angDiff(Math.atan2(c.y, c.x), prefAngle);
      if (!bestCand || dist < bestCand.dist - 1e-6 || (Math.abs(dist - bestCand.dist) <= 1e-6 && ad < bestCand.angleDiff)) {
        bestCand = { x: c.x, y: c.y, dist, angleDiff: ad };
      }
    }

    if (bestCand) {
      placed.push({ x: +bestCand.x.toFixed(1), y: +bestCand.y.toFixed(1), r: rk });
    } else {
      const maxD = placed.reduce((m, p) => Math.max(m, Math.hypot(p.x, p.y) + p.r), 0) + rk;
      placed.push({
        x: +(maxD * Math.cos(prefAngle)).toFixed(1),
        y: +(maxD * Math.sin(prefAngle)).toFixed(1),
        r: rk,
      });
    }
  });

  const seats: Record<string, GraphSeat> = {};
  const radius: Record<string, number> = {};
  const islands: ComponentIsland[] = [];
  localIslands.forEach((island, idx) => {
    const cx = placed[idx].x;
    const cy = placed[idx].y;
    for (const id of island.compIds) {
      const s = island.local.seats[id];
      if (s) {
        seats[id] = { x: +(s.x + cx).toFixed(1), y: +(s.y + cy).toFixed(1), ring: s.ring };
      }
      radius[id] = island.local.radius[id];
    }
    islands.push({
      id: island.compIds[0],
      anchor: island.local.anchor,
      trackIds: island.compIds,
      x: cx,
      y: cy,
      radius: +island.boundR.toFixed(1),
    });
  });

  return {
    seats,
    radius,
    anchor: localIslands[0]?.local.anchor ?? null,
    islands,
  };
}

export const ZOOM_LIMITS = { min: 0.25, max: 4 } as const;

export interface FitTransform { x: number; y: number; k: number }

// See ADR-065: fitTransform returns offsets from canvas centre for pre-centred PIXI stage
export function fitTransform(
  points: Array<{ x: number; y: number; r?: number }>,
  viewport: { width: number; height: number },
  pad: number,
  limits: { min: number; max: number } = ZOOM_LIMITS,
): FitTransform | null {
  if (!points.length || viewport.width <= 0 || viewport.height <= 0) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  points.forEach(({ x, y, r = 0 }) => {
    minX = Math.min(minX, x - r); maxX = Math.max(maxX, x + r);
    minY = Math.min(minY, y - r); maxY = Math.max(maxY, y + r);
  });
  const roomW = Math.max(1, viewport.width - 2 * pad);
  const roomH = Math.max(1, viewport.height - 2 * pad);
  const fit = Math.min(roomW / Math.max(1, maxX - minX), roomH / Math.max(1, maxY - minY));
  const k = Math.min(limits.max, Math.max(limits.min, fit));
  return { x: -((minX + maxX) / 2) * k, y: -((minY + maxY) / 2) * k, k };
}

const bezierAt = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;

export function cssEase(value: string): (t: number) => number {
  const m = /cubic-bezier\(([^)]+)\)/.exec(value);
  const p = m ? m[1].split(',').map(Number) : [];
  if (p.length !== 4 || p.some((n) => !Number.isFinite(n))) return (t) => t;
  const [x1, y1, x2, y2] = p;
  return (t) => {
    if (t <= 0 || t >= 1) return Math.min(1, Math.max(0, t));
    let lo = 0, hi = 1, s = t;
    for (let i = 0; i < 30; i++) {
      s = (lo + hi) / 2;
      if (bezierAt(x1, x2, s) < t) lo = s; else hi = s;
    }
    return bezierAt(y1, y2, s);
  };
}
