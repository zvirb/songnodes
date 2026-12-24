import React, { useEffect, useState } from 'react';
import { SN, SnIcon } from '../lib/songnodes';
import { ZOOM_LIMITS } from '../lib/graphLayout';
import {
  GRAPH_COLOUR_MODES,
  GRAPH_LIBRARY_SCOPES,
  GRAPH_VIEWS,
  readGraphColourMode,
  readGraphLibraryScope,
  storeGraphColourMode,
  storeGraphLibraryScope,
  type GraphColourMode,
  type GraphLibraryScope,
  type GraphView,
} from '../lib/graphView';
import { GraphStrengthLegend } from './GraphStrengthLegend';

export const ZOOM_STEP = 1.25;

export function zoomStep(k: number, direction: 1 | -1, limits: { min: number; max: number } = ZOOM_LIMITS): number {
  const next = direction > 0 ? k * ZOOM_STEP : k / ZOOM_STEP;
  return Math.min(limits.max, Math.max(limits.min, next));
}

export const zoomLabel = (k: number) => SN.format.percent(k);

const atLimit = (k: number, limit: number) => Math.abs(k - limit) < limit * 1e-3;

export interface GraphControlsDockProps {
  zoom: number;
  minZoom?: number;
  paused: boolean;
  nodes: number;
  links: number;
  ofNodes?: number;
  weakerLinks?: number;
  onExpandWeakerLinks?: () => void;
  view?: GraphView;
  onViewChange?: (view: GraphView) => void;
  libraryScope?: GraphLibraryScope;
  onLibraryScopeChange?: (scope: GraphLibraryScope) => void;
  announcement: string;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onReset: () => void;
  onTogglePause: () => void;
  edgeCuts?: readonly number[] | null;
  colourMode?: GraphColourMode;
  onColourModeChange?: (mode: GraphColourMode) => void;
  hasPath?: boolean;
}

const stop = (e: React.SyntheticEvent) => e.stopPropagation();

const DockButton: React.FC<{ label: string; icon: string; onClick: () => void; disabled?: boolean }> = ({
  label,
  icon,
  onClick,
  disabled,
}) => (
  <button type="button" className="sn-btn sn-btn--icon" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
    <SnIcon name={icon} />
  </button>
);

const HOOD_TIP = (max: number) =>
  SN.infoTip({
    id: 'graph-hood-tip',
    about: 'Why only some tracks show',
    text: `The ${SN.format.count(max)} tracks with the strongest links to the anchor. Switch the view to Whole library to see every track.`,
  });

export const GENRE_SLOTS = ['House', 'Techno', 'UK garage', 'Electro', 'Breaks', 'Drum and bass', 'Ambient', 'Other'] as const;

const ENERGY_LEVELS = Array.from({ length: 10 }, (_, i) => i + 1);

export const CAMELOT_CODES = ['A', 'B'].flatMap((letter) => Array.from({ length: 12 }, (_, i) => `${i + 1}${letter}`));

const tone = (token: string): React.CSSProperties & { '--c': string } => ({ '--c': `var(--${token})` });

export interface GraphColourLegendProps {
  mode: GraphColourMode;
  hasPath?: boolean;
}

export const GraphColourLegend: React.FC<GraphColourLegendProps> = ({ mode, hasPath }) => (
  <>
    {mode === 'none' && <li className="sn-graph-controls__legend-note">All tracks alike; only states carry colour.</li>}
    {mode === 'energy' && (
      <>
        <li data-legend="energy">
          <span className="sn-graph-controls__ramp" aria-hidden="true">
            {ENERGY_LEVELS.map((n) => (
              <i key={n} data-energy={n} style={tone(`energy-${n}`)} />
            ))}
          </span>
          <span className="sn-sr">Energy 1 to 10</span>
        </li>
        <li className="sn-graph-controls__legend-note">Low 1–4 · Building 5–7 · High 8–10</li>
      </>
    )}
    {mode === 'key' &&
      CAMELOT_CODES.map((code) => (
        <li key={code} data-key={code}>
          <span className="sn-graph-controls__dot" aria-hidden="true" style={tone(`key-${code.toLowerCase()}`)} />
          {code}
        </li>
      ))}
    {mode === 'genre' &&
      GENRE_SLOTS.map((genre, i) => (
        <li key={genre} data-genre={genre}>
          <span className="sn-graph-controls__dot" aria-hidden="true" style={tone(`chart-${i + 1}`)} />
          {genre}
        </li>
      ))}
    <li data-state="selected">
      <span className="sn-graph-controls__ring" aria-hidden="true" style={tone('brand')} />
      Selected
    </li>
    <li data-state="now">
      <span className="sn-graph-controls__ring" aria-hidden="true" style={tone('now')} />
      Now playing
    </li>
    {hasPath && (
      <li data-state="path">
        <span className="sn-graph-controls__ring" aria-hidden="true" style={tone('mod-paths')} />
        Path
      </li>
    )}
  </>
);

export const GraphControlsDock: React.FC<GraphControlsDockProps> = ({
  zoom,
  minZoom = ZOOM_LIMITS.min,
  paused,
  nodes,
  links,
  ofNodes,
  weakerLinks,
  onExpandWeakerLinks,
  view,
  onViewChange,
  libraryScope,
  onLibraryScopeChange,
  announcement,
  onZoomIn,
  onZoomOut,
  onFit,
  onReset,
  onTogglePause,
  edgeCuts,
  colourMode,
  onColourModeChange,
  hasPath,
}) => {
  const capped = ofNodes != null && ofNodes > nodes;
  useEffect(() => {
    if (capped) SN.infoTips();
  }, [capped]);
  const [ownMode, setOwnMode] = useState<GraphColourMode>(() => colourMode ?? readGraphColourMode());
  const mode = colourMode ?? ownMode;
  const [ownScope, setOwnScope] = useState<GraphLibraryScope>(() => libraryScope ?? readGraphLibraryScope());
  const scope = libraryScope ?? ownScope;
  const [dockNote, setDockNote] = useState<{ text: string; over: string } | null>(null);
  const liveLine = dockNote && dockNote.over === announcement ? dockNote.text : announcement;

  const changeColour = (next: GraphColourMode, label: string) => {
    if (colourMode === undefined) setOwnMode(next);
    storeGraphColourMode(next);
    onColourModeChange?.(next);
    setDockNote({ text: `Colour by ${label.toLowerCase()}`, over: announcement });
  };

  const changeLibraryScope = (next: GraphLibraryScope, label: string) => {
    if (libraryScope === undefined) setOwnScope(next);
    storeGraphLibraryScope(next);
    onLibraryScopeChange?.(next);
    setDockNote({ text: `Whole library: ${label.toLowerCase()}`, over: announcement });
  };

  const expandWeaker = () => {
    if (weakerLinks == null || weakerLinks <= 0) return;
    onExpandWeakerLinks?.();
    setDockNote({ text: `Added ${SN.format.count(weakerLinks)} weaker links`, over: announcement });
  };

  const showWeakerToggle = (!view || view === 'neighbourhood') && weakerLinks != null && weakerLinks > 0;

  return (
    <>
      <div className="sn-graph-controls__count" style={{ zIndex: 'var(--z-sticky)' }}>
        {capped ? `${SN.format.count(nodes)} of ${SN.format.count(ofNodes)}` : SN.format.count(nodes)} nodes · {SN.format.count(links)} links
        {capped && <span dangerouslySetInnerHTML={{ __html: HOOD_TIP(nodes) }} />}
      </div>
      {showWeakerToggle && (
        <button
          type="button"
          className="sn-btn sn-btn--quiet sn-btn--sm"
          style={{
            position: 'absolute',
            left: 'var(--space-3)',
            top: 'calc(var(--space-3) + var(--space-8))',
            zIndex: 'var(--z-sticky)',
          }}
          onPointerDown={stop}
          onWheel={stop}
          onClick={(e) => {
            stop(e);
            expandWeaker();
          }}
        >
          +{SN.format.count(weakerLinks)} weaker links
        </button>
      )}
      <div className="sn-graph-controls__colour" onPointerDown={stop} onWheel={stop} onClick={stop}>
        {view && onViewChange && (
          <>
            <span className="sn-graph-controls__colour-label" id="graph-view-label">
              View
            </span>
            <div className="sn-seg" role="group" aria-labelledby="graph-view-label">
              {GRAPH_VIEWS.map((v) => (
                <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => onViewChange(v.id)}>
                  {v.label}
                </button>
              ))}
            </div>
          </>
        )}
        {view === 'library' && (
          <fieldset className="sn-seg" aria-label="Library tracks" style={{ border: 0, margin: 0, minWidth: 0 }}>
            {GRAPH_LIBRARY_SCOPES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={scope === s.id}
                onClick={() => changeLibraryScope(s.id, s.label)}
              >
                {s.label}
              </button>
            ))}
          </fieldset>
        )}
        <span className="sn-graph-controls__colour-label" id="graph-colour-label">
          Colour by
        </span>
        <div className="sn-seg" role="group" aria-labelledby="graph-colour-label">
          {GRAPH_COLOUR_MODES.map((m) => (
            <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => changeColour(m.id, m.label)}>
              {m.label}
            </button>
          ))}
        </div>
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
          <span className="sn-pill" data-status="idle">
            Layout paused
          </span>
        </div>
      )}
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
          <div className="sn-graph-controls__zoom" aria-hidden="true">
            {zoomLabel(zoom)}
          </div>
          <DockButton label="Zoom out" icon="zoom-out" onClick={onZoomOut} disabled={atLimit(zoom, minZoom) || zoom < minZoom} />
          <DockButton label="Fit graph to screen" icon="maximize-2" onClick={onFit} disabled={nodes === 0} />
          <DockButton label="Reset view" icon="rotate-ccw" onClick={onReset} />
        </div>
        <div className="sn-graph-controls__group">
          <DockButton label={paused ? 'Resume layout' : 'Pause layout'} icon={paused ? 'play' : 'pause'} onClick={onTogglePause} />
        </div>
      </div>
      <p className="sn-sr" aria-live="polite">
        {liveLine}
      </p>
    </>
  );
};

export default GraphControlsDock;
