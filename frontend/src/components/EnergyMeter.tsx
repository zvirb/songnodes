import React from 'react';
import { ArrowRight } from 'lucide-react';
import { EnergyBar, SN } from '../lib/songnodes';
import { CompatibilityBadge } from './ds';

// See ADR-090: 1-10 EnergyBar wrapper preserves legacy imports; missing is en dash

interface EnergyMeterProps {
  level: number | null | undefined;
  showLabel?: boolean;
  // See ADR-090: size prop retained for API compatibility; bar is always horizontal
  orientation?: 'horizontal' | 'vertical';
  size?: 'small' | 'medium' | 'large';
  animated?: boolean;
}

const TIER_WORD = { low: 'Low', building: 'Building', high: 'High' } as const;

export const EnergyMeter: React.FC<EnergyMeterProps> = ({ level, showLabel = false }) => {
  const valid = level != null && Number.isFinite(level) && level >= 1 && level <= 10 ? Math.round(level) : null;
  const tier = valid != null ? SN.tier(valid) : null;
  const labelText = valid != null ? `Energy level ${valid} of 10${tier ? `, ${TIER_WORD[tier]}` : ''}` : 'Energy level unknown';

  return (
    <span
      className="energy-meter"
      role="img"
      aria-label={labelText}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}
    >
      <EnergyBar value={valid} />
      {showLabel && tier ? <span style={{ fontSize: '0.75rem', color: 'var(--fg-2)' }}>{TIER_WORD[tier]}</span> : null}
    </span>
  );
};

interface EnergyFlowProps {
  currentEnergy: number;
  targetEnergy: number;
  showRecommendation?: boolean;
}

export const EnergyFlow: React.FC<EnergyFlowProps> = ({ currentEnergy, targetEnergy, showRecommendation = true }) => {
  const step = SN.energyStep(currentEnergy, targetEnergy);
  return (
    <div className="energy-flow" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        <div>
          <div className="label" style={{ color: 'var(--fg-3)' }}>Now</div>
          <EnergyMeter level={currentEnergy} />
        </div>
        <ArrowRight size={16} strokeWidth={2} aria-hidden="true" style={{ color: 'var(--fg-3)' }} />
        <div>
          <div className="label" style={{ color: 'var(--fg-3)' }}>Next</div>
          <EnergyMeter level={targetEnergy} />
        </div>
      </div>
      {showRecommendation ? <CompatibilityBadge level={step.level} label={step.label} /> : null}
    </div>
  );
};

export default EnergyMeter;
