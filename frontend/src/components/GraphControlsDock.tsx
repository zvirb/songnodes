/**
 * The graph controls dock (design-system/components/GraphControls): zoom in and out in ×1.25 steps between 25% and
 * 400%, fit the graph to the screen, reset the view, pause or resume the layout, the node and link count, and a
 * live line that announces each change. The canvas owner does the camera moves; this component only draws the
 * controls and reports clicks. The top-right panel holds the View choice, the Colour by choice (Neutral, Energy, Key,
 * Genre; remembered per device) and the legend for the active mode, the state rings and the strength sample.
 */
import React, { useEffect, useState } from 'react';
import { SN, SnIcon } from '../lib/songnodes';
import { ZOOM_LIMITS } from '../lib/graphLayout';
import {
  GRAPH_COLOUR_MODES, GRAPH_VIEWS, readGraphColourMode, storeGraphColourMode, type GraphColourMode, type GraphView,
} from '../lib/graphView';
import { GraphStrengthLegend } from './GraphStrengthLegend';

/** GraphControls, Spec: one zoom step. */
export const ZOOM_STEP = 1.25;

/** The zoom after one step in (+1) or out (−1), kept inside 25–400% (or the Whole library view's fitted limit). */
export function zoomStep(k: number, direction: 1 | -1, limits: { min: number; max: number } = ZOOM_LIMITS): number {
  const next = direction > 0 ? k * ZOOM_STEP : k / ZOOM_STEP;
  return Math.min(limits.max, Math.max(limits.min, next));
}

/** Zoom as people read it ("125%"). */
export const zoomLabel = (k: number) => SN.format.percent(k);

/** Small tolerance so a zoom of 3.9999 still counts as the 400% limit (relative, so a 2% fitted limit works too). */
const atLimit = (k: number, limit: number) => Math.abs(k - limit) < limit * 1e-3;

export interface GraphControlsDockProps {
  zoom: number;
  /** Zoom-out limit: 25%, or the fitted zoom in the Whole library view (GraphControls, View). */
  minZoom?: number;
  paused: boolean;
  /** Tracks and links drawn in the current view. */
  nodes: number;
  links: number;
  /** Tracks in the library, when the neighbourhood cap cut some off ("200 of 1,284 nodes"). */
  ofNodes?: number;
  view?: GraphView;
  onViewChange?: (view: GraphView) => void;
  /** The live line ("Zoom 125%", "Layout paused"). */
  announcement: string;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onReset: () => void;
  onTogglePause: () => void;
  /** Strength cut points the graph used (0–1 shares of the strongest link); the legend prints them when given. */
  edgeCuts?: readonly number[] | null;
  /** Colour by mode. Left out, the dock keeps its own choice, read from and remembered on this device. */
  colourMode?: GraphColourMode;
  onColourModeChange?: (mode: GraphColourMode) => void;
  /** A path is drawn, so the legend shows the Path ring too. */
  hasPath?: boolean;
}

const stop = (e: React.SyntheticEvent) => e.stopPropagation();

const DockButton: React.FC<{ label: string; icon: string; onClick: () => void; disabled?: boolean }> = ({ label, icon, onClick, disabled }) => (
  <button type="button" className="sn-btn sn-btn--icon" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
    <SnIcon name={icon} />
  </button>
);

/** InfoTip on a cut neighbourhood (GraphControls → View). */
const HOOD_TIP = (max: number) => SN.infoTip({
  id: 'graph-hood-tip', about: 'Why only some tracks show',
  text: `The ${SN.format.count(max)} tracks with the strongest links to the anchor. Switch the view to Whole library to see every track.`,
});

/** GraphControls, Colour by → Genre: the fixed genre slots, painted chart-1 to chart-8 in this order. */
export const GENRE_SLOTS = ['House', 'Techno', 'UK garage', 'Electro', 'Breaks', 'Drum and bass', 'Ambient', 'Other'] as const;

const ENERGY_LEVELS = Array.from({ length: 10 }, (_, i) => i + 1);

/** The 24 Camelot codes, minor (A) then major (B), each painted with its key-* token. */
export const CAMELOT_CODES = ['A', 'B'].flatMap((letter) => Array.from({ length: 12 }, (_, i) => `${i + 1}${letter}`));

/** Sets the swatch colour (`--c`) the legend classes paint with, from a design-system token. */
const tone = (token: string): React.CSSProperties & { '--c': string } => ({ '--c': `var(--${token})` });

export interface GraphColourLegendProps {
  mode: GraphColourMode;
  hasPath?: boolean;
}

/**
 * The legend items for one Colour by mode, then the state rings (Selected, Now playing, and Path when a path is
 * drawn), in every mode. Renders list items for a `.sn-graph-controls__legend` list.
 */
export const GraphColourLegend: React.FC<GraphColourLegendProps> = ({ mode, hasPath }) => (
  <>
    {mode === 'none' && <li className="sn-graph-controls__legend-note">All tracks alike; only states carry colour.</li>}
    {mode === 'energy' && (
      <>
        <li data-legend="energy">
          <span className="sn-graph-controls__ramp" aria-hidden="true">
            {ENERGY_LEVELS.map((n) => <i key={n} data-energy={n} style={tone(`energy-${n}`)} />)}
          </span>
          <span className="sn-sr">Energy 1 to 10</span>
        </li>
        <li className="sn-graph-controls__legend-note">Low 1–4 · Building 5–7 · High 8–10</li>
      </>
    )}
    {mode === 'key' && CAMELOT_CODES.map((code) => (
      <li key={code} data-key={code}>
        <span className="sn-graph-controls__dot" aria-hidden="true" style={tone(`key-${code.toLowerCase()}`)} />{code}
      </li>
    ))}
    {mode === 'genre' && GENRE_SLOTS.map((genre, i) => (
      <li key={genre} data-genre={genre}>
        <span className="sn-graph-controls__dot" aria-hidden="true" style={tone(`chart-${i + 1}`)} />{genre}
      </li>
    ))}
    <li data-state="selected"><span className="sn-graph-controls__ring" aria-hidden="true" style={tone('brand')} />Selected</li>
    <li data-state="now"><span className="sn-graph-controls__ring" aria-hidden="true" style={tone('now')} />Now playing</li>
    {hasPath && <li data-state="path"><span className="sn-graph-controls__ring" aria-hidden="true" style={tone('mod-paths')} />Path</li>}
  </>
);

export const GraphControlsDock: React.FC<GraphControlsDockProps> = ({
  zoom, minZoom = ZOOM_LIMITS.min, paused, nodes, links, ofNodes, view, onViewChange, announcement,
  onZoomIn, onZoomOut, onFit, onReset, onTogglePause, edgeCuts, colourMode, onColourModeChange, hasPath,
}) => {
  const capped = ofNodes != null && ofNodes > nodes;
  useEffect(() => { if (capped) SN.infoTips(); }, [capped]);
  const [ownMode, setOwnMode] = useState<GraphColourMode>(() => colourMode ?? readGraphColourMode());
  const mode = colourMode ?? ownMode;
  // "Colour by energy" holds the live line until the canvas owner announces something new.
  const [colourNote, setColourNote] = useState<{ text: string; over: string } | null>(null);
  const liveLine = colourNote && colourNote.over === announcement ? colourNote.text : announcement;
  const changeColour = (next: GraphColourMode, label: string) => {
    if (colourMode === undefined) setOwnMode(next);
    storeGraphColourMode(next);
    onColourModeChange?.(next);
    setColourNote({ text: `Colour by ${label.toLowerCase()}`, over: announcement });
  };
  return (
  <>
    {/* Above the PIXI canvas, which is added after these in the container. */}
    <div className="sn-graph-controls__count" style={{ zIndex: 'var(--z-sticky)' }}>
      {capped ? `${SN.format.count(nodes)} of ${SN.format.count(ofNodes)}` : SN.format.count(nodes)} nodes · {SN.format.count(links)} links
      {capped && <span dangerouslySetInnerHTML={{ __html: HOOD_TIP(nodes) }} />}
    </div>
    {/* The top-right panel (GraphControls anatomy): View, Colour by, then the legend for the active mode. */}
    <div className="sn-graph-controls__colour" onPointerDown={stop} onWheel={stop} onClick={stop}>
      {view && onViewChange && (
        <>
          <span className="sn-graph-controls__colour-label" id="graph-view-label">View</span>
          <div className="sn-seg" role="group" aria-labelledby="graph-view-label">
            {GRAPH_VIEWS.map((v) => (
              <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => onViewChange(v.id)}>{v.label}</button>
            ))}
          </div>
        </>
      )}
      <span className="sn-graph-controls__colour-label" id="graph-colour-label">Colour by</span>
      <div className="sn-seg" role="group" aria-labelledby="graph-colour-label">
        {GRAPH_COLOUR_MODES.map((m) => (
          <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => changeColour(m.id, m.label)}>{m.label}</button>
        ))}
      </div>
      {/* Mode items, the state rings, then the strength sample (GraphControls, Colour by; GraphStyles, Links). */}
      <ul className="sn-graph-controls__legend" aria-label="Legend" data-mode={mode}>
        <GraphColourLegend mode={mode} hasPath={hasPath} />
        <GraphStrengthLegend cuts={edgeCuts} />
      </ul>
    </div>
    {paused && (
      <div
        className="sn-graph-controls__status"
        style={{ position: 'absolute', top: 'var(--space-3)', left: '50%', transform: 'translateX(-50%)', zIndex: 'var(--z-sticky)' }}
      >
        <span className="sn-pill" data-status="idle">Layout paused</span>
      </div>
    )}
    {/* Pointer, wheel and double-click on the dock must not reach the canvas zoom behind it. */}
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
    <p className="sn-sr" aria-live="polite">{liveLine}</p>
  </>
  );
};

export default GraphControlsDock;
