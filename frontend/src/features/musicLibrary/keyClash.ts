// See ADR-093: what counts as a clash
import type { LibraryTrack } from './data';


export interface StepVerdict { level: string; label: string }
export interface ClashCheckers {
  compat: (a: string, b: string) => StepVerdict;
  bpmStep: (a: number, b: number) => StepVerdict;
}

type Tr = Pick<LibraryTrack, 'id' | 'k' | 'bpm' | 'e'>;

export interface PairClash { key: boolean; bpm: boolean; labels: string[] }

const RANK: Record<string, number> = { perfect: 0, compatible: 1, possible: 2, clash: 3 };

export function pairClash(a: Tr | null | undefined, b: Tr | null | undefined, ck: ClashCheckers): PairClash | null {
  if (!a || !b) return null;
  const k = ck.compat(a.k ?? '', b.k ?? ''), m = ck.bpmStep(a.bpm ?? 0, b.bpm ?? 0);
  const key = k.level === 'clash', bpm = m.level === 'clash';
  if (!key && !bpm) return null;
  return { key, bpm, labels: [...(key ? [k.label] : []), ...(bpm ? [m.label] : [])] };
}

export interface SlotClash { prev: PairClash | null; next: PairClash | null }

export function slotClash(row: (Tr | null)[], i: number, ck: ClashCheckers): SlotClash | null {
  const prev = i > 0 ? pairClash(row[i - 1], row[i], ck) : null;
  const next = i < row.length - 1 ? pairClash(row[i], row[i + 1], ck) : null;
  return prev || next ? { prev, next } : null;
}

export function clashingPairs(row: (Tr | null)[], ck: ClashCheckers): number[] {
  const out: number[] = [];
  for (let i = 1; i < row.length; i++) if (pairClash(row[i - 1], row[i], ck)) out.push(i);
  return out;
}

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
