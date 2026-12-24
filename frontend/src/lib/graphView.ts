// See ADR-065: DATA-178 neighbourhood cap and whole-library zoom floor rules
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
    return;
  }
}

export type GraphLibraryScope = 'clusters' | 'all';

export const GRAPH_LIBRARY_SCOPES: Array<{ id: GraphLibraryScope; label: string }> = [
  { id: 'clusters', label: 'Connected clusters' },
  { id: 'all', label: 'All tracks' },
];

const LIBRARY_SCOPE_STORE_KEY = 'sn-graph-library-scope';

export function readGraphLibraryScope(): GraphLibraryScope {
  try {
    return localStorage.getItem(LIBRARY_SCOPE_STORE_KEY) === 'all' ? 'all' : 'clusters';
  } catch {
    return 'clusters';
  }
}

export function storeGraphLibraryScope(scope: GraphLibraryScope): void {
  try {
    localStorage.setItem(LIBRARY_SCOPE_STORE_KEY, scope);
  } catch {
    return;
  }
}

const DEFAULT_HOOD_STEPS = 3;
const DEFAULT_HOOD_FIRST = 35;
const DEFAULT_HOOD_MAX = 200;
const DEFAULT_CLUSTER_MIN = 3;
const DEFAULT_LABEL_TIER_LOW = 0.6;
const DEFAULT_LABEL_TIER_HIGH = 1.4;
const DEFAULT_LABEL_HUBS = 60;
const DEFAULT_LABEL_ZOOM = 1.5;

const tokenNumber = (name: string): number | undefined => {
  if (typeof document === 'undefined') return undefined;
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--${name}`));
  return Number.isFinite(value) ? value : undefined;
};

export const clusterMin = (read: (name: string) => number | undefined = tokenNumber): number =>
  read('graph-cluster-min') ?? DEFAULT_CLUSTER_MIN;

export interface HoodSize {
  steps?: number;
  first?: number;
  max?: number;
  expanded?: boolean;
}

export function hoodSize(read: (name: string) => number | undefined = tokenNumber): {
  steps: number;
  first: number;
  max: number;
} {
  return {
    steps: read('graph-hood-steps') ?? DEFAULT_HOOD_STEPS,
    first: read('graph-hood-first') ?? DEFAULT_HOOD_FIRST,
    max: read('graph-hood-max') ?? DEFAULT_HOOD_MAX,
  };
}

export function connectedClusterTracks(
  ids: readonly string[],
  links: ReadonlyArray<{ source: string; target: string; weight?: number }>,
  minSize: number = clusterMin(),
): Set<string> {
  if (minSize <= 1) return new Set(ids);
  const adj = new Map<string, string[]>();
  for (const id of ids) {
    if (!adj.has(id)) adj.set(id, []);
  }
  for (const link of links) {
    const srcList = adj.get(link.source);
    const dstList = adj.get(link.target);
    if (link.source !== link.target && srcList && dstList) {
      srcList.push(link.target);
      dstList.push(link.source);
    }
  }
  const visited = new Set<string>();
  const kept = new Set<string>();
  for (const [start] of adj) {
    if (visited.has(start)) continue;
    const component = [start];
    visited.add(start);
    for (let i = 0; i < component.length; i += 1) {
      const neighbours = adj.get(component[i]) ?? [];
      for (const next of neighbours) {
        if (!visited.has(next)) {
          visited.add(next);
          component.push(next);
        }
      }
    }
    if (component.length >= minSize) {
      for (const id of component) kept.add(id);
    }
  }
  return kept;
}

function strongestDirectNeighbours(
  anchorId: string,
  validIds: ReadonlySet<string>,
  links: ReadonlyArray<{ source: string; target: string; weight: number }>,
  rankFallback: ReadonlyMap<string, number>,
): string[] {
  const bestWeight = new Map<string, number>();
  for (const link of links) {
    if (link.source === link.target) continue;
    const other = link.source === anchorId ? link.target : link.target === anchorId ? link.source : null;
    if (!other || !validIds.has(other)) continue;
    const w = Number.isFinite(link.weight) ? link.weight : 0;
    const prev = bestWeight.get(other);
    if (prev === undefined || w > prev) bestWeight.set(other, w);
  }
  const entries = Array.from(bestWeight.entries());
  entries.sort(
    (a, b) =>
      (b[1] - a[1]) ||
      ((rankFallback.get(a[0]) ?? Number.MAX_SAFE_INTEGER) - (rankFallback.get(b[0]) ?? Number.MAX_SAFE_INTEGER)) ||
      a[0].localeCompare(b[0]),
  );
  return entries.map(([id]) => id);
}

export interface ViewTracks {
  ids: Set<string> | null;
  anchor: string | null;
  capped: boolean;
  weakerCount: number;
}

export interface ViewTracksOptions {
  expanded?: boolean;
  libraryScope?: GraphLibraryScope;
  minClusterSize?: number;
}

export function viewTracks(
  view: GraphView,
  ids: string[],
  links: Array<{ source: string; target: string; weight: number }>,
  anchor: string | null,
  size: HoodSize = hoodSize(),
  options: ViewTracksOptions = {},
): ViewTracks {
  if (view === 'library') {
    const scope = options.libraryScope ?? readGraphLibraryScope();
    if (scope === 'all') return { ids: null, anchor, capped: false, weakerCount: 0 };
    const clusters = connectedClusterTracks(ids, links, options.minClusterSize ?? clusterMin());
    const nextAnchor = anchor != null && clusters.has(anchor) ? anchor : null;
    return { ids: clusters, anchor: nextAnchor, capped: false, weakerCount: 0 };
  }
  const steps = size.steps ?? DEFAULT_HOOD_STEPS;
  const maxTracks = Math.max(1, size.max ?? DEFAULT_HOOD_MAX);
  const hood = SN.neighbourhood(ids.map((id) => ({ id })), links, {
    anchor: anchor ?? undefined,
    steps,
    max: maxTracks,
  });
  const ordered = hood.ids.map(String);
  const resolvedAnchor = hood.anchor == null ? null : String(hood.anchor);
  if (!ordered.length || resolvedAnchor === null) {
    return { ids: new Set(), anchor: resolvedAnchor, capped: false, weakerCount: 0 };
  }
  const expanded = (options.expanded ?? false) || (size.expanded ?? false);
  if (size.first == null) {
    return { ids: new Set(ordered), anchor: resolvedAnchor, capped: hood.capped, weakerCount: 0 };
  }
  const firstCap = Math.max(0, size.first);
  const initialLimit = Math.min(maxTracks, 1 + firstCap);
  const rankMap = new Map<string, number>();
  ordered.forEach((id, index) => rankMap.set(id, index));
  const validIds = new Set(ids);
  const direct = steps >= 1 ? strongestDirectNeighbours(resolvedAnchor, validIds, links, rankMap) : [];

  const initialIds: string[] = [resolvedAnchor];
  const initialSet = new Set<string>(initialIds);
  for (const id of direct) {
    if (initialIds.length >= initialLimit) break;
    if (!initialSet.has(id)) {
      initialSet.add(id);
      initialIds.push(id);
    }
  }
  for (const id of ordered) {
    if (initialIds.length >= initialLimit) break;
    if (!initialSet.has(id)) {
      initialSet.add(id);
      initialIds.push(id);
    }
  }

  const fullIds: string[] = [...initialIds];
  const fullSet = new Set<string>(initialIds);
  for (const id of ordered) {
    if (fullIds.length >= maxTracks) break;
    if (!fullSet.has(id)) {
      fullSet.add(id);
      fullIds.push(id);
    }
  }
  for (const id of direct) {
    if (fullIds.length >= maxTracks) break;
    if (!fullSet.has(id)) {
      fullSet.add(id);
      fullIds.push(id);
    }
  }

  const weakerAvailable = Math.max(0, fullIds.length - initialIds.length);
  const moreBeyondMax = hood.capped || direct.length + 1 > maxTracks || ordered.some((id) => !fullSet.has(id));
  if (expanded) {
    return {
      ids: fullSet,
      anchor: resolvedAnchor,
      capped: moreBeyondMax,
      weakerCount: 0,
    };
  }
  return {
    ids: initialSet,
    anchor: resolvedAnchor,
    capped: moreBeyondMax || weakerAvailable > 0,
    weakerCount: weakerAvailable,
  };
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

// See ADR-065: progressive label LOD thresholds across zoom ranges
export type LabelZoomTier = 'low' | 'mid' | 'high';

export interface LabelTierConfig {
  low: number;
  high: number;
  hubs: number;
}

export function labelTiers(read: (name: string) => number | undefined = tokenNumber): LabelTierConfig {
  return {
    low: read('graph-label-tier-low') ?? DEFAULT_LABEL_TIER_LOW,
    high: read('graph-label-tier-high') ?? DEFAULT_LABEL_TIER_HIGH,
    hubs: read('graph-label-hubs') ?? DEFAULT_LABEL_HUBS,
  };
}

export function zoomLabelTier(
  zoom: number,
  tiers: Pick<LabelTierConfig, 'low' | 'high'> = labelTiers(),
): LabelZoomTier {
  if (zoom < tiers.low) return 'low';
  if (zoom > tiers.high) return 'high';
  return 'mid';
}

export const labelsForAll = (zoom: number, low: number = labelTiers().low): boolean => zoom >= low;

export const RING1_LABEL_ZOOM = 0.85;

export const labelZoom = (read: (name: string) => number | undefined = tokenNumber): number =>
  read('graph-label-zoom') ?? DEFAULT_LABEL_ZOOM;

export interface NodeLabelContext {
  zoom: number;
  focused: boolean;
  anchor?: boolean;
  neighbour?: boolean;
  ring?: number | null;
  hub?: boolean;
  dragging?: boolean;
  dragged?: boolean;
}

export function shouldRenderNodeLabel(
  node: NodeLabelContext,
  tiersOrHigh?: number | Partial<LabelTierConfig>,
): boolean {
  if (node.dragging) return node.dragged === true;
  if (node.focused || node.anchor || node.ring === 0 || node.dragged) return true;
  const defaults = labelTiers();
  const low = typeof tiersOrHigh === 'object' && tiersOrHigh.low != null ? tiersOrHigh.low : defaults.low;
  if (!(node.zoom >= low)) return false;
  if (typeof tiersOrHigh === 'number') {
    if (node.zoom >= tiersOrHigh) return true;
  } else {
    const high = tiersOrHigh?.high ?? defaults.high;
    if (node.zoom > high) return true;
  }
  if (node.hub !== undefined) return node.hub;
  return (node.neighbour ?? false) || node.ring === 1;
}

export interface ScreenBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LabelCandidate extends ScreenBox {
  id: string;
  degree?: number;
  priority?: number;
  pinned?: boolean;
  focused?: boolean;
  anchor?: boolean;
  dragged?: boolean;
  inViewport?: boolean;
}

export interface CullLabelsOptions {
  zoom?: number;
  dragging?: boolean;
  padding?: number;
  maxHubs?: number;
  tierLow?: number;
  tierHigh?: number;
  viewport?: ScreenBox;
  obstacles?: readonly ScreenBox[];
  collideAboveHigh?: boolean;
}

export function labelsOverlap(a: ScreenBox, b: ScreenBox, padding = 0): boolean {
  return (
    a.x < b.x + b.width + padding &&
    a.x + a.width + padding > b.x &&
    a.y < b.y + b.height + padding &&
    a.y + a.height + padding > b.y
  );
}

const GRID_CELL_PX = 64;
const MAX_GRID_SPAN = 32;

const hasValidBox = (box: ScreenBox): boolean =>
  Number.isFinite(box.x) &&
  Number.isFinite(box.y) &&
  Number.isFinite(box.width) &&
  Number.isFinite(box.height) &&
  box.width >= 0 &&
  box.height >= 0;

const isPinnedCandidate = (candidate: LabelCandidate): boolean =>
  (candidate.pinned ?? false) ||
  (candidate.focused ?? false) ||
  (candidate.anchor ?? false) ||
  (candidate.dragged ?? false);

export function cullCollidingLabels(
  candidates: readonly LabelCandidate[],
  options: CullLabelsOptions = {},
): Set<string> {
  if (options.dragging) {
    return new Set(candidates.filter((c) => c.dragged).map((c) => c.id));
  }

  const inView = (candidate: LabelCandidate): boolean => {
    if (candidate.inViewport === false) return false;
    if (options.viewport) return labelsOverlap(candidate, options.viewport, 0);
    return true;
  };

  if (options.zoom !== undefined) {
    const defaults = labelTiers();
    const low = options.tierLow ?? defaults.low;
    const high = options.tierHigh ?? defaults.high;
    if (options.zoom < low) {
      return new Set(candidates.filter(isPinnedCandidate).map((c) => c.id));
    }
    if (options.zoom > high && !options.collideAboveHigh) {
      return new Set(
        candidates
          .filter((c) => isPinnedCandidate(c) || (hasValidBox(c) && inView(c)))
          .map((c) => c.id),
      );
    }
  }

  const padding = options.padding ?? 0;
  const maxHubs = options.maxHubs ?? (options.zoom !== undefined ? labelTiers().hubs : Number.POSITIVE_INFINITY);
  const grid = new Map<string, ScreenBox[]>();
  const largeBoxes: ScreenBox[] = [];

  const insertBox = (box: ScreenBox) => {
    const x0 = Math.floor(box.x / GRID_CELL_PX);
    const x1 = Math.floor((box.x + box.width) / GRID_CELL_PX);
    const y0 = Math.floor(box.y / GRID_CELL_PX);
    const y1 = Math.floor((box.y + box.height) / GRID_CELL_PX);
    if (x1 - x0 > MAX_GRID_SPAN || y1 - y0 > MAX_GRID_SPAN) {
      largeBoxes.push(box);
      return;
    }
    for (let cx = x0; cx <= x1; cx += 1) {
      for (let cy = y0; cy <= y1; cy += 1) {
        const key = `${cx},${cy}`;
        const bucket = grid.get(key);
        if (bucket) bucket.push(box);
        else grid.set(key, [box]);
      }
    }
  };

  const collides = (box: ScreenBox): boolean => {
    for (const large of largeBoxes) {
      if (labelsOverlap(box, large, padding)) return true;
    }
    const x0 = Math.floor((box.x - padding) / GRID_CELL_PX);
    const x1 = Math.floor((box.x + box.width + padding) / GRID_CELL_PX);
    const y0 = Math.floor((box.y - padding) / GRID_CELL_PX);
    const y1 = Math.floor((box.y + box.height + padding) / GRID_CELL_PX);
    if (x1 - x0 > MAX_GRID_SPAN || y1 - y0 > MAX_GRID_SPAN) {
      for (const bucket of grid.values()) {
        for (const existing of bucket) {
          if (labelsOverlap(box, existing, padding)) return true;
        }
      }
      return false;
    }
    for (let cx = x0; cx <= x1; cx += 1) {
      for (let cy = y0; cy <= y1; cy += 1) {
        const bucket = grid.get(`${cx},${cy}`);
        if (!bucket) continue;
        for (const existing of bucket) {
          if (labelsOverlap(box, existing, padding)) return true;
        }
      }
    }
    return false;
  };

  if (options.obstacles) {
    for (const obstacle of options.obstacles) {
      if (hasValidBox(obstacle)) insertBox(obstacle);
    }
  }

  const visible = new Set<string>();
  const ambient: Array<{ candidate: LabelCandidate; index: number }> = [];

  candidates.forEach((candidate, index) => {
    if (isPinnedCandidate(candidate)) {
      visible.add(candidate.id);
      if (hasValidBox(candidate)) insertBox(candidate);
      return;
    }
    if (hasValidBox(candidate) && inView(candidate)) {
      ambient.push({ candidate, index });
    }
  });

  ambient.sort(
    (a, b) =>
      ((b.candidate.priority ?? 0) - (a.candidate.priority ?? 0)) ||
      ((b.candidate.degree ?? 0) - (a.candidate.degree ?? 0)) ||
      (a.index - b.index),
  );

  let acceptedAmbient = 0;
  for (const { candidate } of ambient) {
    if (acceptedAmbient >= maxHubs) break;
    if (!collides(candidate)) {
      visible.add(candidate.id);
      insertBox(candidate);
      acceptedAmbient += 1;
    }
  }

  return visible;
}

export const GRAPH_COLOUR_MODES: Array<{ id: GraphColourMode; label: string }> = [
  { id: 'none', label: 'Neutral' },
  { id: 'energy', label: 'Energy' },
  { id: 'key', label: 'Key' },
  { id: 'genre', label: 'Genre' },
];

const COLOUR_STORE_KEY = 'sn-graph-colour-mode';

const isColourMode = (value: unknown): value is GraphColourMode =>
  GRAPH_COLOUR_MODES.some((mode) => mode.id === value);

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
    return;
  }
}
