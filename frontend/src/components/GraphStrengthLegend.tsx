import React from 'react';
import { SN } from '../lib/songnodes';
import type { GraphEdgeBand } from '../styles/design-system/index';

export interface StrengthBand { band: GraphEdgeBand; label: string }

export const STRENGTH_BANDS: readonly StrengthBand[] = [
  { band: 1, label: 'Weak' },
  { band: 2, label: 'Fair' },
  { band: 3, label: 'Strong' },
  { band: 4, label: 'Very strong' },
];

// See ADR-094: band cut points come from the graph, never hard-coded
export function strengthCutsNote(cuts?: readonly number[] | null): string | null {
  if (!cuts || cuts.length !== 3) return null;
  const ok = cuts.every((c, i) => Number.isFinite(c) && c > 0 && c < 1 && (i === 0 || c > cuts[i - 1]));
  if (!ok) return null;
  const [c1, c2, c3] = cuts.map((c) => SN.format.percent(c));
  return `How strength is banded: Weak below ${c1} of the strongest link, Fair from ${c1}, Strong from ${c2}, Very strong from ${c3}.`;
}

export interface GraphStrengthLegendProps {
  cuts?: readonly number[] | null;
}

const Sample: React.FC<{ band: GraphEdgeBand }> = ({ band }) => (
  <svg className="sn-graph-styles" width="28" height="12" viewBox="0 0 28 12" overflow="visible" aria-hidden="true" focusable="false">
    <line className={`sn-graph-styles__edge sn-graph-styles__edge--b${band}`} x1="3" y1="6" x2="25" y2="6" />
  </svg>
);

export const GraphStrengthLegend: React.FC<GraphStrengthLegendProps> = ({ cuts }) => {
  const note = strengthCutsNote(cuts);
  return (
    <>
      {STRENGTH_BANDS.map(({ band, label }) => (
        <li key={band} data-band={band}><Sample band={band} />{label}</li>
      ))}
      <li className="sn-graph-controls__legend-note">Thicker link, stronger.</li>
      {note && <li className="sn-graph-controls__legend-note">{note}</li>}
    </>
  );
};

export default GraphStrengthLegend;
