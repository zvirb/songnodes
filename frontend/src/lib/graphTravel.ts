// See ADR-093: who carries the Previous anchor ring
import type { GraphSeat } from '../styles/design-system/index';
import { interpolateSeats, type FitTransform } from './graphLayout';
import type { GraphView } from './graphView';

export interface SeatTravel {
  from: Record<string, GraphSeat>;
  to: Record<string, GraphSeat>;
  startedAt: number;
  durationMs: number;
}

export function travelMs(tokenMs: number, reducedMotion: boolean): number {
  return reducedMotion || !Number.isFinite(tokenMs) || tokenMs <= 0 ? 0 : tokenMs;
}

const STILL = 0.5;

// See ADR-094: a re-seat is a cut when nothing can animate
export function startTravel(
  from: Record<string, GraphSeat>, to: Record<string, GraphSeat>, now: number, durationMs: number,
): SeatTravel | null {
  if (!(durationMs > 0)) return null;
  const moves = Object.entries(to).some(([id, end]) => {
    const start = from[id];
    return !!start && Math.hypot(end.x - start.x, end.y - start.y) > STILL;
  });
  return moves ? { from, to, startedAt: now, durationMs } : null;
}

export function travelProgress(travel: SeatTravel, now: number): number {
  const t = (now - travel.startedAt) / travel.durationMs;
  return !Number.isFinite(t) ? 1 : Math.min(1, Math.max(0, t));
}

export function travelFrame(
  travel: SeatTravel, now: number, ease: (t: number) => number,
): { seats: Record<string, GraphSeat>; done: boolean } {
  const t = travelProgress(travel, now);
  if (t >= 1) return { seats: interpolateSeats(travel.from, travel.to, 1), done: true };
  const e = ease(t);
  return { seats: interpolateSeats(travel.from, travel.to, Number.isFinite(e) ? e : t), done: false };
}

export function seatsNow(nodes: Iterable<{ id: string; x?: number; y?: number; seat?: GraphSeat }>): Record<string, GraphSeat> {
  const out: Record<string, GraphSeat> = {};
  for (const n of nodes) {
    if (!n.seat || typeof n.x !== 'number' || typeof n.y !== 'number' || !Number.isFinite(n.x) || !Number.isFinite(n.y)) continue;
    out[n.id] = { x: n.x, y: n.y, ring: n.seat.ring };
  }
  return out;
}

// See ADR-094: keep the reading zoom when it is closer than the fit
export function travelCamera(
  view: GraphView, fit: FitTransform | null, currentK: number, range: { min: number; max: number },
): FitTransform | null {
  if (!fit) return null;
  if (view === 'library') return fit;
  const k = Number.isFinite(currentK) ? currentK : fit.k;
  if (k <= fit.k) return fit;
  return { x: 0, y: 0, k: Math.min(range.max, Math.max(range.min, k)) };
}

export function previousAnchorAfter(prev: string | null, oldAnchor: string | null, anchor: string | null): string | null {
  return anchor !== oldAnchor && oldAnchor !== null ? oldAnchor : prev;
}
