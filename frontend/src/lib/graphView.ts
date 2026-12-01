/**
 * The graph View choice (design-system/components/GraphControls, "View", DR-057): the anchor's neighbourhood
 * (default) or the whole library. Neighbourhood draws the anchor and the tracks within graph-hood-steps links, at
 * most graph-hood-max, strongest link first (SN.neighbourhood). Whole library draws every track, and its Fit may
 * go below the 25% zoom floor.
 */
import { SN } from './songnodes';
import { ZOOM_LIMITS } from './graphLayout';
import type { GraphColourMode } from '../styles/design-system/index';

export type { GraphColourMode };

export type GraphView = 'neighbourhood' | 'library';

export const GRAPH_VIEWS: Array<{ id: GraphView; label: string }> = [
  { id: 'neighbourhood', label: 'Neighbourhood' },
  { id: 'library', label: 'Whole library' },
];

/** The choice is remembered per device (GraphControls). Storage can be missing or blocked; the default then holds. */
const STORE_KEY = 'sn-graph-view';

export function readGraphView(): GraphView {
  try {
    return localStorage.getItem(STORE_KEY) === 'library' ? 'library' : 'neighbourhood';
  } catch {
    return 'neighbourhood';
  }
}

export function storeGraphView(view: GraphView): void {
  try {
    localStorage.setItem(STORE_KEY, view);
  } catch {
    // Not remembered on this device; the view still changes.
  }
}

const tokenNumber = (name: string): number | undefined => {
  if (typeof document === 'undefined') return undefined;
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--${name}`));
  return Number.isFinite(value) ? value : undefined;
};

/** graph-hood-steps and graph-hood-max; a token that cannot be read leaves SN.neighbourhood's own default (3, 200). */
export function hoodSize(read: (name: string) => number | undefined = tokenNumber) {
  return { steps: read('graph-hood-steps'), max: read('graph-hood-max') };
}

export interface ViewTracks {
  /** Tracks to seat and draw; null = every track. */
  ids: Set<string> | null;
  /** The anchor the view was cut around (neighbourhood only). */
  anchor: string | null;
  /** The neighbourhood cap cut tracks off. */
  capped: boolean;
}

/** Which tracks the view draws, around `anchor` (null: SN.neighbourhood takes the most-linked track, as the ring layout does). */
export function viewTracks(
  view: GraphView,
  ids: string[],
  links: Array<{ source: string; target: string; weight: number }>,
  anchor: string | null,
  size = hoodSize(),
): ViewTracks {
  if (view === 'library') return { ids: null, anchor, capped: false };
  const hood = SN.neighbourhood(ids.map((id) => ({ id })), links, { anchor: anchor ?? undefined, steps: size.steps, max: size.max });
  return { ids: new Set(hood.ids.map(String)), anchor: hood.anchor == null ? null : String(hood.anchor), capped: hood.capped };
}

/**
 * The zoom range for a view. Neighbourhood keeps 25–400%. Whole library lets Fit go below 25%, and the fitted zoom
 * then becomes the zoom-out limit (GraphControls, Spec).
 */
export function zoomRange(view: GraphView, fitZoom: number | null): { min: number; max: number } {
  if (view === 'library' && fitZoom != null && fitZoom < ZOOM_LIMITS.min) return { min: fitZoom, max: ZOOM_LIMITS.max };
  return { min: ZOOM_LIMITS.min, max: ZOOM_LIMITS.max };
}

/** The lowest zoom Fit may use in a view (Whole library: well below 25%, so any library fits). */
export const fitFloor = (view: GraphView) => (view === 'library' ? 0.001 : ZOOM_LIMITS.min);

/** Below 25% a node is drawn at least 1.5px in radius on screen, so the shape of the library still reads. */
export const MIN_SCREEN_RADIUS = 1.5;

export function drawnRadius(radius: number, zoom: number): number {
  return zoom < ZOOM_LIMITS.min && zoom > 0 ? Math.max(radius, MIN_SCREEN_RADIUS / zoom) : radius;
}

/** Below 25% labels show only for hovered, selected and now playing tracks. */
export const labelsForAll = (zoom: number) => zoom >= ZOOM_LIMITS.min;

/**
 * Progressive label level of detail (GraphStyles, Labels). Focused tracks (hovered, selected, now playing) are
 * always labelled. Between 25% and graph-label-zoom the focused tracks' one-link neighbours are labelled too, and
 * from RING1_LABEL_ZOOM so is ring 1 (the anchor's own ring). Every track is labelled only from graph-label-zoom
 * (1.5): below it labels never show for every node. Below the 25% zoom floor only focused tracks keep labels, as
 * labelsForAll says.
 */
export const RING1_LABEL_ZOOM = 0.85;

/** graph-label-zoom; a token that cannot be read leaves the design system's value, 1.5. */
export const labelZoom = (read: (name: string) => number | undefined = tokenNumber): number => read('graph-label-zoom') ?? 1.5;

export interface NodeLabelContext {
  /** Current zoom (1 = 100%). */
  zoom: number;
  /** Hovered, selected or now playing. */
  focused: boolean;
  /** One link from a focused track. */
  neighbour?: boolean;
  /** Ring from the ring layout (0 = the anchor); null or undefined when not seated on a ring. */
  ring?: number | null;
}

export function shouldRenderNodeLabel(node: NodeLabelContext, allFrom: number = labelZoom()): boolean {
  if (node.focused) return true;
  if (!(node.zoom >= ZOOM_LIMITS.min)) return false;
  if (node.zoom >= allFrom) return true;
  if (node.neighbour) return true;
  return node.ring === 1 && node.zoom >= RING1_LABEL_ZOOM;
}

/** Node colour mode (GraphStyles colourMode). Default none; remembered per device like the View choice. */
export const GRAPH_COLOUR_MODES: Array<{ id: GraphColourMode; label: string }> = [
  { id: 'none', label: 'Neutral' },
  { id: 'energy', label: 'Energy' },
  { id: 'key', label: 'Key' },
  { id: 'genre', label: 'Genre' },
];

const COLOUR_STORE_KEY = 'sn-graph-colour-mode';

const isColourMode = (value: unknown): value is GraphColourMode => GRAPH_COLOUR_MODES.some((mode) => mode.id === value);

export function readGraphColourMode(): GraphColourMode {
  try {
    const value = localStorage.getItem(COLOUR_STORE_KEY);
    return isColourMode(value) ? value : 'none';
  } catch {
    return 'none';
  }
}

export function storeGraphColourMode(mode: GraphColourMode): void {
  try {
    localStorage.setItem(COLOUR_STORE_KEY, mode);
  } catch {
    // Not remembered on this device; the colour mode still changes.
  }
}
