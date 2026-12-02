import React, { useEffect } from 'react';
import { SN, SnIcon } from '../lib/songnodes';
import { ZOOM_LIMITS } from '../lib/graphLayout';
import { GRAPH_VIEWS, type GraphView } from '../lib/graphView';

export const ZOOM_STEP = 1.25;

export function zoomStep(k: number, direction: 1 | -1, limits: { min: number; max: number } = ZOOM_LIMITS): number {
  const next = direction > 0 ? k * ZOOM_STEP : k / ZOOM_STEP;
  return Math.min(limits.max, Math.max(limits.min, next));
}

export const zoomLabel = (k: number) => SN.format.percent(k);

// See ADR-090: relative tolerance handles float precision at zoom bounds
const atLimit = (k: number, limit: number) => Math.abs(k - limit) < limit * 1e-3;

export interface GraphControlsDockProps {
  zoom: number;
  minZoom?: number;
  paused: boolean;
  nodes: number;
  links: number;
  ofNodes?: number;
  view?: GraphView;
  onViewChange?: (view: GraphView) => void;
  announcement: string;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onReset: () => void;
  onTogglePause: () => void;
}

const stop = (e: React.SyntheticEvent) => e.stopPropagation();

const DockButton: React.FC<{ label: string; icon: string; onClick: () => void; disabled?: boolean }> = ({ label, icon, onClick, disabled }) => (
  <button type="button" className="sn-btn sn-btn--icon" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
    <SnIcon name={icon} />
  </button>
);

const HOOD_TIP = (max: number) => SN.infoTip({
  id: 'graph-hood-tip', about: 'Why only some tracks show',
  text: `The ${SN.format.count(max)} tracks with the strongest links to the anchor. Switch the view to Whole library to see every track.`,
});

export const GraphControlsDock: React.FC<GraphControlsDockProps> = ({
  zoom, minZoom = ZOOM_LIMITS.min, paused, nodes, links, ofNodes, view, onViewChange, announcement,
  onZoomIn, onZoomOut, onFit, onReset, onTogglePause,
}) => {
  const capped = ofNodes != null && ofNodes > nodes;
  useEffect(() => { if (capped) SN.infoTips(); }, [capped]);
  return (
  <>
    {/* See ADR-090: z-sticky keeps count above appended PIXI canvas */}
    <div className="sn-graph-controls__count" style={{ zIndex: 'var(--z-sticky)' }}>
      {capped ? `${SN.format.count(nodes)} of ${SN.format.count(ofNodes)}` : SN.format.count(nodes)} nodes · {SN.format.count(links)} links
      {capped && <span dangerouslySetInnerHTML={{ __html: HOOD_TIP(nodes) }} />}
    </div>
    {view && onViewChange && (
      // See ADR-090: top-right panel holds View until Colour-by control is added
      <div className="sn-graph-controls__colour" onPointerDown={stop} onWheel={stop} onClick={stop}>
        <span className="sn-graph-controls__colour-label" id="graph-view-label">View</span>
        <div className="sn-seg" role="group" aria-labelledby="graph-view-label">
          {GRAPH_VIEWS.map((v) => (
            <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => onViewChange(v.id)}>{v.label}</button>
          ))}
        </div>
      </div>
    )}
    {paused && (
      <div
        className="sn-graph-controls__status"
        style={{ position: 'absolute', top: 'var(--space-3)', left: '50%', transform: 'translateX(-50%)', zIndex: 'var(--z-sticky)' }}
      >
        <span className="sn-pill" data-status="idle">Layout paused</span>
      </div>
    )}
    {/* See ADR-090: stop pointer/wheel/dblclick so dock never zooms canvas */}
    <div
      className="sn-graph-controls__dock"
      role="group"
      aria-label="Graph controls"
      onPointerDown={stop}
      onMouseDown={stop}
      onWheel={stop}
      onDoubleClick={stop}
      onClick={stop}
    >
      <div className="sn-graph-controls__group">
        <DockButton label="Zoom in" icon="zoom-in" onClick={onZoomIn} disabled={atLimit(zoom, ZOOM_LIMITS.max) || zoom > ZOOM_LIMITS.max} />
        <div className="sn-graph-controls__zoom" aria-hidden="true">{zoomLabel(zoom)}</div>
        <DockButton label="Zoom out" icon="zoom-out" onClick={onZoomOut} disabled={atLimit(zoom, minZoom) || zoom < minZoom} />
        <DockButton label="Fit graph to screen" icon="maximize-2" onClick={onFit} disabled={nodes === 0} />
        <DockButton label="Reset view" icon="rotate-ccw" onClick={onReset} />
      </div>
      <div className="sn-graph-controls__group">
        <DockButton label={paused ? 'Resume layout' : 'Pause layout'} icon={paused ? 'play' : 'pause'} onClick={onTogglePause} />
      </div>
    </div>
    <p className="sn-sr" aria-live="polite">{announcement}</p>
  </>
  );
};

export default GraphControlsDock;
