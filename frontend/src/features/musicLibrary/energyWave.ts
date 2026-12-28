import type { CompatLevel } from '../../lib/songnodes';

export interface FitSlot { e: number | null; tgt: number }

export type FitStep = 0 | 1 | 2 | 3;

export interface SlotFit { slot: number; delta: number; step: FitStep }

export interface WaveFit {
  score: number | null;
  scored: number;
  unknown: number;
  counts: Record<FitStep, number>;
  worst: SlotFit[];
  methodsAgree: boolean;
}

const STEP_LEVEL: Record<FitStep, CompatLevel> = { 0: 'perfect', 1: 'compatible', 2: 'possible', 3: 'clash' };

export const fitStep = (delta: number): FitStep => {
  const d = Math.abs(delta);
  return d === 0 ? 0 : d <= 1 ? 1 : d <= 2 ? 2 : 3;
};

export const stepLevel = (s: FitStep): CompatLevel => STEP_LEVEL[s];

// See ADR-094: fit steps follow the set builder and score bands
const scoreByCloseness = (deltas: number[]): number =>
  (100 * deltas.reduce((sum, d) => sum + Math.max(0, 1 - Math.abs(d) / 3), 0)) / deltas.length;

const scoreByPoints = (deltas: number[]): number =>
  (100 * deltas.reduce((sum, d) => sum + (3 - fitStep(d)), 0)) / (3 * deltas.length);

export function waveFit(slots: FitSlot[]): WaveFit {
  const counts: Record<FitStep, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  const fits: SlotFit[] = [];
  let unknown = 0;
  slots.forEach((s, i) => {
    if (s.e == null || !Number.isFinite(s.e)) { unknown += 1; return; }
    const delta = s.e - s.tgt;
    const step = fitStep(delta);
    counts[step] += 1;
    fits.push({ slot: i + 1, delta, step });
  });
  if (!fits.length) return { score: null, scored: 0, unknown, counts, worst: [], methodsAgree: true };
  const deltas = fits.map((f) => f.delta);
  const a = scoreByCloseness(deltas), b = scoreByPoints(deltas);
  // See ADR-094: two methods must agree; a gap means fractional energy
  const methodsAgree = Math.abs(a - b) < 0.5;
  const worst = fits.filter((f) => f.step >= 2).sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta) || x.slot - y.slot).slice(0, 3);
  return { score: Math.round(Math.min(a, b)), scored: fits.length, unknown, counts, worst, methodsAgree };
}

export function fitBand(score: number): { level: CompatLevel; label: string } {
  if (score >= 80) return { level: 'perfect', label: 'Excellent match' };
  if (score >= 60) return { level: 'compatible', label: 'Good match' };
  if (score >= 40) return { level: 'possible', label: 'Workable with care' };
  return { level: 'clash', label: 'Hard mix' };
}

export const deltaText = (delta: number): string =>
  delta === 0 ? 'on target' : `${Math.abs(delta)} ${delta < 0 ? 'under' : 'over'}`;
