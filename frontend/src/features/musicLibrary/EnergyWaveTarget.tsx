/**
 * Energy-wave target fit under the set's EnergyWave (WQ00163): a set-level fit score against the
 * chosen shape and deviation badges counting slots on target, one, two and three or more off.
 * Built from EnergyWave's summary row and CompatPill; band words from the recommendation-score
 * bands in the current design system.
 */
import React from 'react';
import { CompatPill } from '../../lib/songnodes';
import { deltaText, fitBand, stepLevel, waveFit, type FitSlot, type FitStep } from './energyWave';

const STEP_WORDS: Record<FitStep, string> = { 0: 'on target', 1: 'one off', 2: 'two off', 3: 'three or more off' };

export const EnergyWaveTarget: React.FC<{ slots: FitSlot[]; shapeName: string }> = ({ slots, shapeName }) => {
  if (!slots.length) return null;
  const fit = waveFit(slots);
  if (fit.score == null) {
    return (
      <div className="sn-energy-wave__summary" aria-label={`Fit to ${shapeName}`}>
        <span className="sn-none">Fit to {shapeName} not scored: no slot has an energy yet.</span>
      </div>
    );
  }
  const band = fitBand(fit.score);
  const steps = ([0, 1, 2, 3] as FitStep[]).filter((s) => fit.counts[s] > 0);
  return (
    <div className="sn-energy-wave__summary" aria-label={`Fit to ${shapeName}`}>
      <CompatPill level={band.level} label={`Fit to ${shapeName}: ${band.label}, ${fit.score} of 100`} />
      {steps.map((s) => (
        <CompatPill key={s} level={stepLevel(s)} label={`${fit.counts[s]} ${fit.counts[s] === 1 ? 'slot' : 'slots'} ${STEP_WORDS[s]}`} />
      ))}
      {fit.worst.map((f) => (
        <CompatPill key={`w${f.slot}`} level={stepLevel(f.step)} label={`Slot ${f.slot}: ${deltaText(f.delta)}`} />
      ))}
      {fit.unknown ? <span className="sn-tag">{fit.unknown} {fit.unknown === 1 ? 'slot' : 'slots'} without energy, not scored</span> : null}
    </div>
  );
};
