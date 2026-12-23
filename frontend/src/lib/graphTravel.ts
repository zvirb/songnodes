/**
 * Renderer-independent travel between tracks (GX4 part 2, WQ00205): the one seat morph a re-seat makes and the one
 * camera move that goes with it. GraphStyles, Refresh: "Changing the anchor re-seats everything, moving over
 * duration-slow (320ms); with reduced motion they jump". 08-motion: graph camera moves use duration-slow and
 * ease-standard and cut under reduced motion. Pure: no PIXI, React or DOM, so a later renderer (GX9) can reuse it.
 */
import type { GraphSeat } from '../styles/design-system/index';
import { interpolateSeats, type FitTransform } from './graphLayout';
import type { GraphView } from './graphView';

/** A re-seat in flight: every seated track glides in a straight line from `from` to `to`. */
export interface SeatTravel {
  from: Record<string, GraphSeat>;
  to: Record<string, GraphSeat>;
  startedAt: number;
  durationMs: number;
}

/** How long a camera move or re-seat takes: the motion token, or 0 (a cut) under reduced motion or a bad value. */
export function travelMs(tokenMs: number, reducedMotion: boolean): number {
  return reducedMotion || !Number.isFinite(tokenMs) || tokenMs <= 0 ? 0 : tokenMs;
}

/** Moved further than this (world px) counts as a move; anything closer is already in place. */
const STILL = 0.5;

/**
 * Starts a re-seat, or returns null when there is nothing to animate (a cut: reduced motion, no duration, or no
 * track that had a seat moves). Tracks with no old seat appear at their new seat.
 */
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

/** Linear progress 0 to 1 of a travel at `now` (before its start reads 0, after its end 1). */
export function travelProgress(travel: SeatTravel, now: number): number {
  const t = (now - travel.startedAt) / travel.durationMs;
  return !Number.isFinite(t) ? 1 : Math.min(1, Math.max(0, t));
}

/**
 * Seats at `now`, eased by `ease` (cssEase of ease-standard), and whether the travel has ended. On the last frame the
 * seats are exactly `to`, so the morph always lands where the layout put each track.
 */
export function travelFrame(
  travel: SeatTravel, now: number, ease: (t: number) => number,
): { seats: Record<string, GraphSeat>; done: boolean } {
  const t = travelProgress(travel, now);
  if (t >= 1) return { seats: interpolateSeats(travel.from, travel.to, 1), done: true };
  const e = ease(t);
  return { seats: interpolateSeats(travel.from, travel.to, Number.isFinite(e) ? e : t), done: false };
}

/** Where every seated track is now, as seats (a travel interrupted part way starts the next from here). */
export function seatsNow(nodes: Iterable<{ id: string; x?: number; y?: number; seat?: GraphSeat }>): Record<string, GraphSeat> {
  const out: Record<string, GraphSeat> = {};
  for (const n of nodes) {
    if (!n.seat || typeof n.x !== 'number' || typeof n.y !== 'number' || !Number.isFinite(n.x) || !Number.isFinite(n.y)) continue;
    out[n.id] = { x: n.x, y: n.y, ring: n.seat.ring };
  }
  return out;
}

/**
 * The one camera move after travelling to a new anchor. Whole library: fit everything, as before. Neighbourhood:
 * the new anchor sits at the centre (0, 0); keep the zoom the user is reading at when it is closer than the fit,
 * centred on the anchor, so moving between connected tracks never throws the labels out of reach; zoom in to the
 * fit when the fit is closer. Null when there is no fit (nothing seated or no canvas).
 */
export function travelCamera(
  view: GraphView, fit: FitTransform | null, currentK: number, range: { min: number; max: number },
): FitTransform | null {
  if (!fit) return null;
  if (view === 'library') return fit;
  const k = Number.isFinite(currentK) ? currentK : fit.k;
  if (k <= fit.k) return fit;
  return { x: 0, y: 0, k: Math.min(range.max, Math.max(range.min, k)) };
}

/**
 * Who carries the Previous anchor ring after a re-seat (GraphStyles DATA-170): the former anchor once the anchor
 * changes, kept until the anchor changes again; a re-seat that keeps the anchor (or the first anchor) changes nothing.
 */
export function previousAnchorAfter(prev: string | null, oldAnchor: string | null, anchor: string | null): string | null {
  return anchor !== oldAnchor && oldAnchor !== null ? oldAnchor : prev;
}
