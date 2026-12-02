// See ADR-065: DR-057 neighbourhood cap and whole-library zoom floor rules
import { SN } from './songnodes';
import { ZOOM_LIMITS } from './graphLayout';
import type { GraphColourMode } from '../styles/design-system/index';

export type { GraphColourMode };

export type GraphView = 'neighbourhood' | 'library';

export const GRAPH_VIEWS: Array<{ id: GraphView; label: string }> = [
  { id: 'neighbourhood', label: 'Neighbourhood' },
  { id: 'library', label: 'Whole library' },
];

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
  }
}

const tokenNumber = (name: string): number | undefined => {
  if (typeof document === 'undefined') return undefined;
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--${name}`));
  return Number.isFinite(value) ? value : undefined;
};

export function hoodSize(read: (name: string) => number | undefined = tokenNumber) {
  return { steps: read('graph-hood-steps'), max: read('graph-hood-max') };
}

export interface ViewTracks {
  ids: Set<string> | null;
  anchor: string | null;
  capped: boolean;
}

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

export function zoomRange(view: GraphView, fitZoom: number | null): { min: number; max: number } {
  if (view === 'library' && fitZoom != null && fitZoom < ZOOM_LIMITS.min) return { min: fitZoom, max: ZOOM_LIMITS.max };
  return { min: ZOOM_LIMITS.min, max: ZOOM_LIMITS.max };
}

export const fitFloor = (view: GraphView) => (view === 'library' ? 0.001 : ZOOM_LIMITS.min);

// See ADR-065: enforce 1.5px minimum screen node radius below 25% zoom
export const MIN_SCREEN_RADIUS = 1.5;

export function drawnRadius(radius: number, zoom: number): number {
  return zoom < ZOOM_LIMITS.min && zoom > 0 ? Math.max(radius, MIN_SCREEN_RADIUS / zoom) : radius;
}

export const labelsForAll = (zoom: number) => zoom >= ZOOM_LIMITS.min;

// See ADR-065: progressive label LOD thresholds across zoom ranges
export const RING1_LABEL_ZOOM = 0.85;

export const labelZoom = (read: (name: string) => number | undefined = tokenNumber): number => read('graph-label-zoom') ?? 1.5;

export interface NodeLabelContext {
  zoom: number;
  focused: boolean;
  neighbour?: boolean;
  ring?: number | null;
}

export function shouldRenderNodeLabel(node: NodeLabelContext, allFrom: number = labelZoom()): boolean {
  if (node.focused) return true;
  if (!(node.zoom >= ZOOM_LIMITS.min)) return false;
  if (node.zoom >= allFrom) return true;
  if (node.neighbour) return true;
  return node.ring === 1 && node.zoom >= RING1_LABEL_ZOOM;
}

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
  }
}
