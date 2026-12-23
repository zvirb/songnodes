import type { LibraryTrack } from '../musicLibrary/data';

/**
 * Key-clash checker for the set builder running order (WQ00169).
 *
 * A pair of neighbouring tracks clashes when the design system's verdict for the key move
 * (SongNodes.compat) or the BPM step (SongNodes.bpmStep) is "clash"; an unknown key or BPM is
 * never a clash (it is shown as "key ?" / "BPM ?" in the transition note). The verdict functions
 * are passed in, so the page and the tests use the same design-system helpers.
 * Swaps for a clashing slot are library tracks that sit with both neighbours with no clash and a
 * known key and BPM, within one energy point of the slot (the same window the Spares use, so the
 * energy wave keeps its shape), best fit first, at most three (DATA-138: up to three __spare).
 */

export interface StepVerdict { level: string; label: string }
export interface ClashCheckers {
  compat: (a: string, b: string) => StepVerdict;
  bpmStep: (a: number, b: number) => StepVerdict;
}

type Tr = Pick<LibraryTrack, 'id' | 'k' | 'bpm' | 'e'>;

export interface PairClash { key: boolean; bpm: boolean; labels: string[] }

const RANK: Record<string, number> = { perfect: 0, compatible: 1, possible: 2, clash: 3 };

/** The clash between two neighbouring tracks, or null when the pair does not clash or a track is missing. */
export function pairClash(a: Tr | null | undefined, b: Tr | null | undefined, ck: ClashCheckers): PairClash | null {
  if (!a || !b) return null;
  const k = ck.compat(a.k ?? '', b.k ?? ''), m = ck.bpmStep(a.bpm ?? 0, b.bpm ?? 0);
  const key = k.level === 'clash', bpm = m.level === 'clash';
  if (!key && !bpm) return null;
  return { key, bpm, labels: [...(key ? [k.label] : []), ...(bpm ? [m.label] : [])] };
}

export interface SlotClash { prev: PairClash | null; next: PairClash | null }

/** Clashes of slot i with the slot before and the slot after it; null when slot i clashes with neither. */
export function slotClash(row: (Tr | null)[], i: number, ck: ClashCheckers): SlotClash | null {
  const prev = i > 0 ? pairClash(row[i - 1], row[i], ck) : null;
  const next = i < row.length - 1 ? pairClash(row[i], row[i + 1], ck) : null;
  return prev || next ? { prev, next } : null;
}

/** Indexes i (1-based pair end) of every clashing neighbour pair (row[i-1], row[i]). */
export function clashingPairs(row: (Tr | null)[], ck: ClashCheckers): number[] {
  const out: number[] = [];
  for (let i = 1; i < row.length; i++) if (pairClash(row[i - 1], row[i], ck)) out.push(i);
  return out;
}

/** How well t sits between its neighbours: lower is better; null when it clashes or a key or BPM is unknown. */
export function fitCost(t: Tr, prev: Tr | null | undefined, next: Tr | null | undefined, ck: ClashCheckers): number | null {
  let cost = 0;
  for (const [a, b] of [[prev, t], [t, next]] as const) {
    if (!a || !b) continue;
    const k = ck.compat(a.k ?? '', b.k ?? ''), m = ck.bpmStep(a.bpm ?? 0, b.bpm ?? 0);
    if (!(k.level in RANK) || !(m.level in RANK) || k.level === 'clash' || m.level === 'clash') return null;
    cost += RANK[k.level] + RANK[m.level];
  }
  return cost;
}

/**
 * Up to three library tracks that replace slot i and clash with neither neighbour.
 * pool: tracks the set may draw from; used: ids already in the set; target: the energy to stay within one point of.
 */
export function clashSwaps<T extends Tr>(pool: T[], row: (Tr | null)[], i: number, used: Set<string>, target: number, ck: ClashCheckers): T[] {
  const prev = i > 0 ? row[i - 1] : null, next = i < row.length - 1 ? row[i + 1] : null;
  const scored: [T, number][] = [];
  for (const t of pool) {
    if (used.has(t.id) || t.e == null || Math.abs(t.e - target) > 1) continue;
    const c = fitCost(t, prev, next, ck);
    if (c != null) scored.push([t, c + Math.abs(t.e - target)]);
  }
  return scored
    .sort((a, b) => a[1] - b[1] || (a[0].id < b[0].id ? -1 : a[0].id > b[0].id ? 1 : 0))
    .slice(0, 3)
    .map((x) => x[0]);
}
