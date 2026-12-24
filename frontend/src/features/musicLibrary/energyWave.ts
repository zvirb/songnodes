/**
 * Energy-wave target fit (WQ00163): how close each slot's energy sits to the chosen shape's
 * target wave, and one set-level fit score.
 *
 * Defaults, fitted to rules already in the set builder rather than tuned by hand:
 * - "one off" is the spares window (setBuilder.ts spares: same energy ±1);
 * - "two off" matches energyStep's +2 "too steep" edge in the design system wave rules;
 * - three or more points off scores zero.
 * Score bands are the design system's recommendation-score edges (80/60/40, 11-data-display).
 * Slots with no track or no energy are counted as unknown and left out of the score, never
 * guessed; with no known slot the score is null.
 */
import type { CompatLevel } from '../../lib/songnodes';

export interface FitSlot { e: number | null; tgt: number }

/** How far a slot is from its target: 0 on target, 1 one off, 2 two off, 3 three or more off. */
export type FitStep = 0 | 1 | 2 | 3;

export interface SlotFit { slot: number; delta: number; step: FitStep }

export interface WaveFit {
  /** 0–100, or null when no slot has a known energy. */
  score: number | null;
  scored: number;
  unknown: number;
  counts: Record<FitStep, number>;
  /** Up to three slots furthest from target (two or more points off), furthest first. */
  worst: SlotFit[];
  /** False when the two score methods disagree (they never should). */
  methodsAgree: boolean;
}

const STEP_LEVEL: Record<FitStep, CompatLevel> = { 0: 'perfect', 1: 'compatible', 2: 'possible', 3: 'clash' };

export const fitStep = (delta: number): FitStep => {
  const d = Math.abs(delta);
  return d === 0 ? 0 : d <= 1 ? 1 : d <= 2 ? 2 : 3;
};

export const stepLevel = (s: FitStep): CompatLevel => STEP_LEVEL[s];

/** Method A: mean closeness, closeness = max(0, 1 − |delta| / 3). */
const scoreByCloseness = (deltas: number[]): number =>
  (100 * deltas.reduce((sum, d) => sum + Math.max(0, 1 - Math.abs(d) / 3), 0)) / deltas.length;

/** Method B: points 3/2/1/0 by step, over the most points the known slots could earn. */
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
  // Energies are whole numbers, so both methods give the same value; a gap means a fractional energy.
  const methodsAgree = Math.abs(a - b) < 0.5;
  const worst = fits.filter((f) => f.step >= 2).sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta) || x.slot - y.slot).slice(0, 3);
  return { score: Math.round(Math.min(a, b)), scored: fits.length, unknown, counts, worst, methodsAgree };
}

/** Design-system recommendation-score bands: band word first, number in detail. */
export function fitBand(score: number): { level: CompatLevel; label: string } {
  if (score >= 80) return { level: 'perfect', label: 'Excellent match' };
  if (score >= 60) return { level: 'compatible', label: 'Good match' };
  if (score >= 40) return { level: 'possible', label: 'Workable with care' };
  return { level: 'clash', label: 'Hard mix' };
}

export const deltaText = (delta: number): string =>
  delta === 0 ? 'on target' : `${Math.abs(delta)} ${delta < 0 ? 'under' : 'over'}`;
