import React, { useRef, useEffect, useCallback, useState, useMemo } from 'react';
import * as PIXI from 'pixi.js';
import {
  forceSimulation,
  SimulationNodeDatum,
  SimulationLinkDatum,
  Simulation,
} from 'd3-force';
import { zoom, zoomIdentity, zoomTransform, ZoomBehavior, ZoomTransform } from 'd3-zoom';
import { select } from 'd3-selection';
import 'd3-transition'; // Adds .transition() method to selections
import useStore from '../store/useStore';
import { GraphNode, GraphEdge, DEFAULT_CONFIG, Bounds, Track } from '../types';
import { ContextMenu, useContextMenu } from './ContextMenu';
import { graphColours, onThemeChange, tokenHex } from '../lib/graphColours';
import { Waypoints } from 'lucide-react';
import { EmptyPanel } from './ds';
import { seatTracks, ringSpacing, fitTransform, cssEase, pickAnchor, edgeBandOf, edgeBandStyles, computeEdgeVisibility, POLAR_GLIDE_EASE, ZOOM_LIMITS, type FitTransform } from '../lib/graphLayout';
import { travelMs, travelCamera, seatsNow, previousAnchorAfter } from '../lib/graphTravel';
import { GraphControlsDock, zoomStep, zoomLabel } from './GraphControlsDock';
import {
  GraphBreadcrumbTrail, buildHistoryPolylineSegments, computeEdgeChevron, formatTrailStepLabel, jumpToGraphTrail, polarTravelFrame,
  pushGraphTrail, readReducedMotion, resolvePolarDurationMs, startPolarTravel, startTraversalPulse, traversalPulseFrame,
  type GraphTrailStep, type PolarTravel, type TraversalPulse,
} from './GraphBreadcrumbTrail';
import { SN, type CompatLevel } from '../lib/songnodes';
import {
  readGraphView, storeGraphView, readGraphColourMode, readGraphLibraryScope, storeGraphLibraryScope,
  viewTracks, zoomRange, fitFloor, drawnRadius, shouldRenderNodeLabel, labelTiers, cullCollidingLabels, clusterMin,
  type GraphView, type GraphColourMode, type GraphLibraryScope, type LabelCandidate, type ScreenBox,
} from '../lib/graphView';
import type { GraphSeat } from '../styles/design-system/index';
import { debugLog } from '../lib/debugLog';
import { displayEnergy, trackFromNode } from '../utils/trackMetadata';
import {
  debounce, due, focusKey, focusNeighbours, isRadialLink, linkCurveControl, nowTagCentreY, quadPoint, spotlightAlpha, trimmedEnds,
  ellipseDashes, ringGuides, EDGE_DIM, METRICS_PUBLISH_MS, NOW_TAG, RING_GUIDE_DASH, VIEWPORT_STORE_DEBOUNCE_MS,
} from '../lib/graphFrame';
// import { GraphMiniMap } from './GraphMiniMap'; // DISABLED: Minimap commented out

// Performance constants - updated for 2025 best practices
const PERFORMANCE_THRESHOLDS = {
  NODE_COUNT_HIGH: 5000,  // FIX: Increased from 2000 to match new 4x larger spacing
  NODE_COUNT_MEDIUM: 2500,  // FIX: Increased from 1000 to keep labels visible longer
  EDGE_COUNT_HIGH: 12000,  // FIX: Increased proportionally
  EDGE_COUNT_MEDIUM: 7000,  // FIX: Increased proportionally
  // Removed CULL_DISTANCE - using proper viewport bounds instead
  LOD_DISTANCE_1: 400, // Screen-space distance for detail levels
  LOD_DISTANCE_2: 800, // Screen-space distance for detail levels
  MIN_NODE_SIZE: 2,
  MAX_NODE_SIZE: 32,
  MIN_EDGE_WIDTH: 1,
  MAX_EDGE_WIDTH: 8,
  VIEWPORT_BUFFER: 400, // Pixels buffer for smooth culling transitions (doubled in LOD calculations)
} as const;

// Debug flag - set to true to enable LOD debugging
const DEBUG_LOD = false;

// Colours come from design-system tokens via graphColours() and are rebuilt on
// every theme change (design-system/components/GraphStyles). Never hard-code one.
export type CamelotCompatToken = 'compat-perfect' | 'compat-compatible' | 'compat-possible' | 'compat-clash' | 'fg-3';
export interface ScreenEdgeStyleInput {
  view: GraphView; band: 1 | 2 | 3 | 4; bandWidth: number; bandAlpha: number; zoom: number;
  edgeType?: string; isPath?: boolean; focused?: boolean; anyFocus?: boolean; dim?: number; lodLevel?: number;
  libWidthMin?: number; libWidthMax?: number; libAlphaMin?: number; libAlphaMax?: number;
}
export interface ScreenEdgeStyle {
  screenWidth: number; worldWidth: number; alpha: number; cap: 'round' | 'butt';
  dashScreen: [number, number] | null; doubleGapScreen: number | null; zOrder: number;
}
export interface RadialPillPlacement { centerX: number; centerY: number; boxX: number; boxY: number; angle: number; ux: number; uy: number }
export interface CamelotRimResolution { code: string | null; badgeText: string; level: CompatLevel; token: CamelotCompatToken; showRim: boolean }

export function dampenedNodeWorldRadius(baseRadius: number, zoom: number): number {
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  if (safeZoom < ZOOM_LIMITS.min) return drawnRadius(baseRadius, safeZoom);
  return safeZoom > 1 ? baseRadius / Math.sqrt(safeZoom) : baseRadius;
}

export function resolveScreenEdgeStyle(input: ScreenEdgeStyleInput): ScreenEdgeStyle {
  const safeZoom = Number.isFinite(input.zoom) && input.zoom > 0 ? input.zoom : 1;
  const bandStep = (input.band - 1) / 3;
  const isPath = Boolean(input.isPath);
  const focused = Boolean(input.focused);
  const zOrder = (isPath ? 2000 : focused ? 1000 : 0) + input.band * 10;
  if (input.view === 'library') {
    const baseW = (input.libWidthMin ?? 0.75) + bandStep * ((input.libWidthMax ?? 1.25) - (input.libWidthMin ?? 0.75));
    const screenWidth = isPath ? Math.max(3, input.bandWidth) : focused ? Math.max(1.5, baseW * 1.5) : baseW;
    const baseAlpha = (input.libAlphaMin ?? 0.1) + bandStep * ((input.libAlphaMax ?? 0.2) - (input.libAlphaMin ?? 0.1));
    const alpha = isPath || focused ? 1 : input.anyFocus ? baseAlpha * (input.dim ?? EDGE_DIM) : baseAlpha;
    return { screenWidth, worldWidth: screenWidth / safeZoom, alpha, cap: 'round', dashScreen: null, doubleGapScreen: null, zOrder };
  }
  const screenWidth = isPath ? Math.max(3, input.bandWidth) : input.bandWidth;
  const alpha = isPath ? 1 : spotlightAlpha(input.bandAlpha * ((input.lodLevel ?? 0) > 1 ? 0.5 : 1), { focus: focused, anyFocus: Boolean(input.anyFocus), dim: input.dim });
  if (isPath) return { screenWidth, worldWidth: screenWidth / safeZoom, alpha, cap: 'round', dashScreen: null, doubleGapScreen: null, zOrder };
  if (input.edgeType === 'similarity') return { screenWidth, worldWidth: screenWidth / safeZoom, alpha, cap: 'butt', dashScreen: [6, 4], doubleGapScreen: null, zOrder };
  if (input.edgeType === 'key_compatibility') return { screenWidth, worldWidth: screenWidth / safeZoom, alpha, cap: 'round', dashScreen: [0.1, screenWidth + 3], doubleGapScreen: null, zOrder };
  if (input.edgeType === 'collaboration') return { screenWidth, worldWidth: screenWidth / safeZoom, alpha, cap: 'round', dashScreen: null, doubleGapScreen: 4, zOrder };
  const solid = input.edgeType === 'adjacency' || input.edgeType === 'mix' || input.edgeType === 'genre';
  return { screenWidth, worldWidth: screenWidth / safeZoom, alpha, cap: 'round', dashScreen: solid ? null : [6, 4], doubleGapScreen: null, zOrder };
}

export function sampleEdgeDashSegments(
  start: { x: number; y: number }, end: { x: number; y: number }, control: { x: number; y: number } | null, dashWorld: number, gapWorld: number,
): Array<[{ x: number; y: number }, { x: number; y: number }]> {
  const cycle = dashWorld + gapWorld;
  if (!(dashWorld > 0) || !(gapWorld > 0) || !(cycle > 1e-6)) return [[start, end]];
  const steps = control ? 24 : 1;
  const pts = [start];
  for (let i = 1; i <= steps; i += 1) {
    const u = i / steps;
    pts.push(control ? quadPoint(start, control, end, u) : { x: start.x + (end.x - start.x) * u, y: start.y + (end.y - start.y) * u });
  }
  const out: Array<[{ x: number; y: number }, { x: number; y: number }]> = [];
  let walked = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i], p1 = pts[i + 1], segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    if (!(segLen > 1e-5)) continue;
    let guard = 0;
    for (let cur = 0; cur < segLen - 1e-5 && guard < 512; guard += 1) {
      const phase = (walked + cur) % cycle;
      if (phase < dashWorld - 1e-5) {
        const take = Math.max(1e-4, Math.min(segLen - cur, dashWorld - phase)), u0 = cur / segLen, u1 = Math.min(1, (cur + take) / segLen);
        out.push([{ x: p0.x + (p1.x - p0.x) * u0, y: p0.y + (p1.y - p0.y) * u0 }, { x: p0.x + (p1.x - p0.x) * u1, y: p0.y + (p1.y - p0.y) * u1 }]);
        cur += take;
      } else cur += Math.max(1e-4, Math.min(segLen - cur, cycle - phase));
    }
    walked += segLen;
  }
  return out;
}

export function resolveRadialPillPlacement(
  nodePos: { x: number; y: number }, anchorPos: { x: number; y: number } | null, pillSize: { width: number; height: number }, clearancePx: number,
): RadialPillPlacement {
  const dx = anchorPos ? nodePos.x - anchorPos.x : 0, dy = anchorPos ? nodePos.y - anchorPos.y : 1;
  const dist = Math.hypot(dx, dy), ux = dist > 1e-3 ? dx / dist : 0, uy = dist > 1e-3 ? dy / dist : 1;
  const hw = Math.max(0, pillSize.width / 2), hh = Math.max(0, pillSize.height / 2), clear = Math.max(0, clearancePx);
  const cx0 = ux * (clear + hw), cy0 = uy * (clear + hh);
  const boxDist = (cx: number, cy: number) => Math.hypot(Math.max(cx - hw, Math.min(0, cx + hw)), Math.max(cy - hh, Math.min(0, cy + hh)));
  let push = 0;
  if (boxDist(cx0, cy0) < clear - 1e-3) {
    let lo = 0, hi = Math.min(hw, hh) + clear;
    for (let i = 0; i < 12; i += 1) {
      const mid = (lo + hi) / 2;
      if (boxDist(cx0 + ux * mid, cy0 + uy * mid) < clear) lo = mid; else hi = mid;
    }
    push = hi;
  }
  const centerX = cx0 + ux * push, centerY = cy0 + uy * push;
  return { centerX, centerY, boxX: centerX - hw, boxY: centerY - hh, angle: Math.atan2(uy, ux), ux, uy };
}

export function truncatePillText(text: string, maxWidthPx = 140, approxCharPx = 6.6, maxChars = 40): string {
  const limit = Math.min(maxChars, Math.max(6, Math.floor(maxWidthPx / Math.max(1, approxCharPx))));
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
}

const COMPAT_TOKENS: Record<CompatLevel, CamelotCompatToken> = {
  perfect: 'compat-perfect', compatible: 'compat-compatible', possible: 'compat-possible', clash: 'compat-clash', unknown: 'fg-3',
};

export function resolveCamelotRim(
  nodeRawKey: string | null | undefined, anchorRawKey: string | null | undefined, viewMode: GraphView, isAnchor: boolean,
): CamelotRimResolution {
  const code = nodeRawKey ? SN.camelot(nodeRawKey) : null, badgeText = code ?? '–';
  if (viewMode !== 'neighbourhood') return { code, badgeText, level: 'unknown', token: 'fg-3', showRim: false };
  const anchorCode = anchorRawKey ? SN.camelot(anchorRawKey) : null;
  const level: CompatLevel = isAnchor ? (code ? 'perfect' : 'unknown') : code && anchorCode ? SN.compat(anchorCode, code).level : 'unknown';
  return { code, badgeText, level, token: COMPAT_TOKENS[level], showRim: !isAnchor };
}

interface ColorSchemes {
  node: { default: number; selected: number; hovered: number; nowPlaying: number; path: number; prevAnchor: number; outline: number };
  edge: { default: number; selected: number; path: number };
  genre: Record<string, number>;
  label: { fill: number; secondary: number; muted: number; halo: number; error: number };
  pill: { bg: number; chipBg: number; border: number };
  compat: Record<CamelotCompatToken, number>;
  canvas: number; edgeAlpha: number; faded: number;
}

/** A state ring drawn around a node (GraphStyles). */
interface NodeRing { color: number; width: number; gap: number }

/** PIXI identity tint (renders the texture's own colours); not a colour choice. */
const NO_TINT = 0xffffff;

const GENRE_ORDER = ['house', 'techno', 'uk garage', 'electro', 'breaks', 'drum and bass', 'ambient'];

function buildColorSchemes(): ColorSchemes {
  const c = graphColours();
  const canvas = tokenHex('sunk');
  const genre: Record<string, number> = { default: c.chart[7] };
  GENRE_ORDER.forEach((g, i) => { genre[g] = c.chart[i]; });
  return {
    node: { default: c.node.default, selected: c.node.selected, hovered: c.node.hovered, nowPlaying: c.node.now, path: c.node.path, prevAnchor: tokenHex('line-strong'), outline: canvas },
    edge: { default: c.edge.default, selected: c.edge.selected, path: c.edge.path },
    genre,
    label: { fill: c.label.fill, secondary: tokenHex('fg-2'), muted: tokenHex('fg-3'), halo: canvas, error: tokenHex('status-bad') },
    pill: { bg: tokenHex('surface-1'), chipBg: tokenHex('surface-2'), border: tokenHex('line-strong') },
    compat: { 'compat-perfect': tokenHex('compat-perfect'), 'compat-compatible': tokenHex('compat-compatible'), 'compat-possible': tokenHex('compat-possible'), 'compat-clash': tokenHex('compat-clash'), 'fg-3': tokenHex('fg-3') },
    canvas, edgeAlpha: c.edgeAlpha, faded: c.faded,
  };
}

let COLOR_SCHEMES: ColorSchemes = buildColorSchemes();

const toCss = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** A numeric design token (e.g. graph-edge-dim) from the page's CSS; undefined when it cannot be read. */
const cssNumber = (name: string): number | undefined => {
  if (typeof document === 'undefined') return undefined;
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--${name}`));
  return Number.isFinite(value) ? value : undefined;
};

/** Label typography per GraphStyles: Inter 12px, 3px halo in the canvas colour. */
const LABEL_FONT = 'Inter, system-ui, sans-serif';
const DATA_FONT = 'JetBrains Mono, ui-monospace, Consolas, monospace';
const PILL_PAD_X = 7, PILL_PAD_Y = 4, PILL_LINE_GAP = 2, PILL_RADIUS = 6, PILL_COLLISION_PAD = 3;
const cssString = (name: string, fallback: string): string =>
  typeof document === 'undefined' ? fallback : (getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim() || fallback);
const tokenFontPx = (token: string, fallback: number): number => {
  if (typeof document === 'undefined') return fallback;
  const root = getComputedStyle(document.documentElement), raw = root.getPropertyValue(`--${token}`).trim();
  const num = parseFloat(raw), base = parseFloat(root.fontSize) || 16;
  return !Number.isFinite(num) ? fallback : raw.endsWith('rem') ? Math.round(num * base * 2) / 2 : num;
};
interface PillVisual {
  container: PIXI.Container; inner: PIXI.Container; bg: PIXI.Graphics;
  artist: PIXI.Text; title: PIXI.Text; keyBg: PIXI.Graphics; keyText: PIXI.Text;
  hasError: boolean; hoodWidth: number; libWidth: number; height: number;
  line1H: number; keyChipW: number; keyChipH: number; styleKey: string;
}

// Force simulation settings
interface ForceSettings {
  linkStrength: number;
  linkDistance: number;
}

// Animation control system
interface AnimationState {
  isActive: boolean;
  startTime: number;
  duration: number; // in milliseconds
  trigger: 'initial' | 'data_change' | 'manual_refresh';
}

// Enhanced node interface for PIXI and D3 integration
interface EnhancedGraphNode extends GraphNode, SimulationNodeDatum {
  pixiNode?: PIXI.Container;
  pixiCircle?: PIXI.Graphics | PIXI.Sprite; // Support both Graphics and Sprite
  pixiLabel?: PIXI.Text;
  lodLevel: number;
  lastUpdateFrame: number;
  isVisible: boolean;
  screenRadius: number;
  hitBoxRadius: number; // Extended hit box for zoom-aware clicking
  labelWidth?: number;
  seat?: GraphSeat;
  pixiPill?: PillVisual;
  degreeCount?: number;
}

// Enhanced edge interface for PIXI rendering
interface EnhancedGraphEdge extends Omit<GraphEdge, 'source' | 'target'>, SimulationLinkDatum<EnhancedGraphNode> {
  source: string | EnhancedGraphNode;
  target: string | EnhancedGraphNode;
  pixiEdge?: PIXI.Graphics;
  sourceNode?: EnhancedGraphNode;
  targetNode?: EnhancedGraphNode;
  lodLevel: number;
  lastUpdateFrame: number;
  isVisible: boolean;
  screenWidth: number;
  // GPU optimization: Track last rendered positions to avoid redundant redraws
  lastSourceX?: number;
  lastSourceY?: number;
  lastTargetX?: number;
  lastTargetY?: number;
  lastPathState?: boolean;
  lastCurved?: boolean; lastColor?: number; lastAlpha?: number; lastWorldWidth?: number; lastEdgeType?: string; lastViewMode?: GraphView;
}

// Viewport and camera management
interface Viewport {
  x: number;
  y: number;
  width: number;
  height: number;
  zoom: number;
  bounds: Bounds;
}

// Level of Detail system for performance optimization
class LODSystem {
  private nodeCount: number = 0;
  private edgeCount: number = 0;
  private viewport: Viewport;

  constructor(viewport: Viewport) {
    this.viewport = viewport;
  }

  updateCounts(nodeCount: number, edgeCount: number): void {
    this.nodeCount = nodeCount;
    this.edgeCount = edgeCount;
  }

  updateViewport(viewport: Viewport): void {
    this.viewport = viewport;
  }

  getNodeLOD(node: EnhancedGraphNode): number {
    // CRITICAL FIX: Proper coordinate transformation for PIXI centered stage
    // The PIXI stage is centered at (width/2, height/2) with scale applied
    // D3 zoom transform provides: k (zoom), x (pan x), y (pan y)
    // Screen position = (world position * zoom) + pan offset
    // Since PIXI stage origin is at center, we need to account for that

    const centerX = this.viewport.width / 2;
    const centerY = this.viewport.height / 2;

    // Transform world coordinates to screen space
    // The viewport.x and viewport.y are already D3's transform.x and transform.y
    const screenX = (node.x ?? 0) * this.viewport.zoom + this.viewport.x + centerX;
    const screenY = (node.y ?? 0) * this.viewport.zoom + this.viewport.y + centerY;

    // Optional debug logging
    //if (DEBUG_LOD && Math.random() < 0.001) { // Log ~0.1% of checks
    //  console.log('LOD Check:', {
    //    nodeId: node.id.substring(0, 20),
    //    world: { x: node.x, y: node.y },
    //    screen: { x: Math.round(screenX), y: Math.round(screenY) },
    //    viewport: { w: this.viewport.width, h: this.viewport.height, zoom: this.viewport.zoom.toFixed(2) }
    //  });
    //}

    // Define screen bounds with generous buffer for smooth transitions
    // Increased buffer to prevent premature culling at edges
    const buffer = PERFORMANCE_THRESHOLDS.VIEWPORT_BUFFER * 2; // Double buffer for safety
    const leftBound = -buffer;
    const rightBound = this.viewport.width + buffer;
    const topBound = -buffer;
    const bottomBound = this.viewport.height + buffer;

    // Check if node is completely outside screen bounds (true viewport culling)
    if (screenX < leftBound || screenX > rightBound ||
        screenY < topBound || screenY > bottomBound) {
      return 3; // Cull completely - outside viewport
    }

    // Calculate distance from viewport center for LOD decisions
    // screenX/screenY are already in screen space (0,0 = top-left corner)
    // Center is at (width/2, height/2)
    const distanceFromCenter = Math.sqrt(
      Math.pow(screenX - centerX, 2) + Math.pow(screenY - centerY, 2)
    );

    // FIX: More conservative LOD thresholds to prevent premature detail reduction
    // Use screen-space distance thresholds that scale with viewport size
    const screenDiagonal = Math.sqrt(this.viewport.width * this.viewport.width + this.viewport.height * this.viewport.height);
    const normalizedDistance = distanceFromCenter / screenDiagonal;

    // More generous thresholds - reduced detail only when really far from center
    // This prevents labels from disappearing when they're still clearly visible
    let threshold1 = 0.5; // ~50% of diagonal for reduced detail (was 0.4)
    let threshold2 = 0.9; // ~90% of diagonal for minimal detail (was 0.8)

    // Only reduce thresholds for VERY large graphs to maintain visual quality
    if (this.nodeCount > PERFORMANCE_THRESHOLDS.NODE_COUNT_HIGH * 2) { // 10000+ nodes
      threshold1 *= 0.85; // FIX: Less aggressive (was 0.7) with new spacing
      threshold2 *= 0.9;  // FIX: Less aggressive (was 0.8) with new spacing
    } else if (this.nodeCount > PERFORMANCE_THRESHOLDS.NODE_COUNT_HIGH) { // 5000-10000 nodes
      threshold1 *= 0.95; // FIX: Much less aggressive (was 0.85) to keep labels visible
      threshold2 *= 0.95; // FIX: Much less aggressive (was 0.9) to keep labels visible
    }
    // For < 1000 nodes, use full generous thresholds

    if (normalizedDistance > threshold2) {
      return 2; // Minimal detail - very far from center (no labels, but still visible)
    } else if (normalizedDistance > threshold1) {
      return 1; // Reduced detail - medium distance (labels may hide)
    } else {
      return 0; // Full detail - near center (all details visible)
    }
  }

  getEdgeLOD(edge: EnhancedGraphEdge): number {
    // IMPROVED: Edge LOD based on endpoint visibility
    // Handle case where source/target might still be IDs (before D3 processing)
    const source = typeof edge.source === 'object' ? edge.source : null;
    const target = typeof edge.target === 'object' ? edge.target : null;

    if (!source || !target) {
      return 0; // Default to full detail if nodes aren't resolved yet
    }

    const sourceLOD = this.getNodeLOD(source);
    const targetLOD = this.getNodeLOD(target);

    // FIX: Only cull edge if BOTH endpoints are culled (LOD 3)
    // This keeps edges visible when they connect to visible nodes at screen edges
    if (sourceLOD === 3 && targetLOD === 3) {
      return 3; // Both endpoints off-screen, safe to cull edge
    }

    // If at least one endpoint is visible (LOD < 3), show the edge
    // Use the MINIMUM LOD to keep edges more visible (was using MAX)
    // This ensures edges to nearby nodes are rendered with full detail
    return Math.min(sourceLOD, targetLOD);
  }

  shouldRenderNode(node: EnhancedGraphNode): boolean {
    return this.getNodeLOD(node) < 3;
  }

  shouldRenderEdge(edge: EnhancedGraphEdge): boolean {
    return this.getEdgeLOD(edge) < 3;
  }
}

// Spatial index for efficient collision detection and nearest neighbor queries
class SpatialIndex {
  private gridSize: number = 100;
  private grid: Map<string, EnhancedGraphNode[]> = new Map();

  clear(): void {
    this.grid.clear();
  }

  add(node: EnhancedGraphNode): void {
    if (typeof node.x !== 'number' || typeof node.y !== 'number') return;

    const cellX = Math.floor(node.x / this.gridSize);
    const cellY = Math.floor(node.y / this.gridSize);
    const key = `${cellX},${cellY}`;

    if (!this.grid.has(key)) {
      this.grid.set(key, []);
    }
    this.grid.get(key)!.push(node);
  }

  findNearby(x: number, y: number, radius: number): EnhancedGraphNode[] {
    const cellRadius = Math.ceil(radius / this.gridSize);
    const centerX = Math.floor(x / this.gridSize);
    const centerY = Math.floor(y / this.gridSize);
    const nearby: EnhancedGraphNode[] = [];

    for (let dx = -cellRadius; dx <= cellRadius; dx++) {
      for (let dy = -cellRadius; dy <= cellRadius; dy++) {
        const key = `${centerX + dx},${centerY + dy}`;
        const nodes = this.grid.get(key);
        if (nodes) {
          nearby.push(...nodes);
        }
      }
    }

    return nearby.filter(node => {
      if (typeof node.x !== 'number' || typeof node.y !== 'number') return false;
      const dx = node.x - x;
      const dy = node.y - y;
      return Math.sqrt(dx * dx + dy * dy) <= radius;
    });
  }

  findNearest(x: number, y: number, maxRadius: number = 20): EnhancedGraphNode | null {
    const cellX = Math.floor(x / this.gridSize);
    const cellY = Math.floor(y / this.gridSize);
    let nearest: EnhancedGraphNode | null = null;
    let minDistance = Infinity;

    // PERFORMANCE FIX: Adaptive search with configurable max radius
    // Continue expanding search until we find at least one candidate, then check one more ring
    let foundCandidate = false;

    for (let radius = 0; radius <= maxRadius; radius++) {
      const candidates: EnhancedGraphNode[] = [];

      for (let dx = -radius; dx <= radius; dx++) {
        for (let dy = -radius; dy <= radius; dy++) {
          // Only check the ring (perimeter) for radius > 0
          if (Math.abs(dx) !== radius && Math.abs(dy) !== radius && radius > 0) continue;

          const key = `${cellX + dx},${cellY + dy}`;
          const nodes = this.grid.get(key);
          if (nodes) {
            candidates.push(...nodes);
          }
        }
      }

      for (const node of candidates) {
        if (typeof node.x !== 'number' || typeof node.y !== 'number') continue;
        const dx = node.x - x;
        const dy = node.y - y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < minDistance) {
          minDistance = distance;
          nearest = node;
          foundCandidate = true;
        }
      }

      // If we found a candidate in this ring, check one more ring to ensure no closer node
      if (foundCandidate && radius > 0) {
        // Check one more ring for safety, then exit
        if (nearest && minDistance < this.gridSize * radius) break;
      }
    }

    return nearest;
  }

  rebuild(nodes: EnhancedGraphNode[]): void {
    this.clear();
    nodes.forEach(node => this.add(node));
  }
}

// Texture Atlas Generator for sprite-based rendering (2025 optimization)
class TextureAtlasGenerator {
  private textures: Map<string, PIXI.Texture> = new Map();
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 512;
    this.ctx = this.canvas.getContext('2d')!;
  }

  /**
   * Circular node texture per GraphStyles: neutral fill with a 1.5px outline in
   * the canvas colour, plus an optional state ring (selected brand 3px at r+4,
   * now playing amber 3px at r+4, path 3px at r+4, hover fg 2px at r+3).
   * No glow, gradient or shadow.
   */
  /** `color` null draws the node hollow (unknown value in the Energy or Key mode, GraphStyles → Colour modes). */
  generateNodeTexture(
    color: number | null, radius: number, ring: NodeRing | null = null, camelotRim: { color: number; width: number } | null = null, dpr = 1,
  ): PIXI.Texture {
    const qRadius = Math.max(1.5, Math.round(radius * 2) / 2), qDpr = Math.max(1, Math.round(dpr * 2) / 2);
    const key = `node_${color ?? 'hollow'}_${qRadius}_${qDpr}_${ring ? `${ring.color}_${ring.width}_${ring.gap}` : 'none'}_${camelotRim ? `${camelotRim.color}_${camelotRim.width}` : 'norim'}_${COLOR_SCHEMES.node.outline}`;
    const hit = this.textures.get(key);
    if (hit) return hit;

    const rimRadius = camelotRim ? qRadius + (ring ? ring.gap + ring.width / 2 + 2.5 : 3) : 0;
    const outerScreen = Math.max(qRadius + 2, ring ? qRadius + ring.gap + ring.width : 0, camelotRim ? rimRadius + camelotRim.width : 0);
    const size = Math.max(8, Math.ceil((outerScreen * 2 + 6) * qDpr)), center = size / 2;
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = size;
    tempCanvas.height = size;
    const tempCtx = tempCanvas.getContext('2d')!;

    if (camelotRim) {
      tempCtx.beginPath();
      tempCtx.arc(center, center, rimRadius * qDpr, 0, Math.PI * 2);
      tempCtx.strokeStyle = toCss(camelotRim.color);
      tempCtx.lineWidth = camelotRim.width * qDpr;
      tempCtx.stroke();
    }
    if (ring) {
      tempCtx.beginPath();
      tempCtx.arc(center, center, (qRadius + ring.gap) * qDpr, 0, Math.PI * 2);
      tempCtx.strokeStyle = toCss(ring.color);
      tempCtx.lineWidth = ring.width * qDpr;
      tempCtx.stroke();
    }
    tempCtx.beginPath();
    tempCtx.arc(center, center, qRadius * qDpr, 0, Math.PI * 2);
    tempCtx.fillStyle = toCss(color ?? COLOR_SCHEMES.canvas);
    tempCtx.fill();
    tempCtx.lineWidth = 1.5 * qDpr;
    tempCtx.strokeStyle = toCss(color === null ? COLOR_SCHEMES.node.default : COLOR_SCHEMES.node.outline);
    tempCtx.stroke();

    const texture = PIXI.Texture.from(tempCanvas);
    this.textures.set(key, texture);
    return texture;
  }

  /** Empty the cache and hand back the old textures so the caller can destroy them once no sprite uses them. */
  detach(): PIXI.Texture[] {
    const old = Array.from(this.textures.values());
    this.textures.clear();
    return old;
  }

  // Pre-generate common textures to avoid runtime overhead
  preGenerateTextures(colors: number[], radii: number[]): void {
    let count = 0;

    for (const color of colors) {
      for (const radius of radii) {
        this.generateNodeTexture(color, radius, null);
        count += 1;
      }
    }

    // DEBUG: Texture generation logging disabled (too noisy)
    // if (process.env.NODE_ENV === 'development') {
    //   console.log(`Generated ${count} textures`);
    // }
  }

  destroy(): void {
    this.textures.forEach(texture => texture.destroy(true));
    this.textures.clear();
  }
}

// REMOVED: TextLabelPool class - pooling was disabled for stability
// Labels are now created directly in createPixiNode without pooling overhead
// If pooling is needed in future, re-implement with proper lifecycle management

// Performance monitor for runtime optimization
class PerformanceMonitor {
  private frameTime: number = 0;
  private frameCount: number = 0;
  private lastUpdate: number = 0; // Initialize to 0, will be set on first update
  private targetFPS: number = DEFAULT_CONFIG.performance.targetFPS;

  update(): { frameRate: number; renderTime: number; shouldOptimize: boolean } {
    // Safe performance.now() with fallback
    const now = typeof performance !== 'undefined' && performance.now
      ? performance.now()
      : Date.now();

    // Initialize lastUpdate on first call if needed
    if (this.lastUpdate === 0) {
      this.lastUpdate = now;
    }

    this.frameTime = now - this.lastUpdate;
    this.lastUpdate = now;
    this.frameCount++;

    const frameRate = 1000 / this.frameTime;
    const shouldOptimize = frameRate < this.targetFPS * 0.8;

    return {
      frameRate,
      renderTime: this.frameTime,
      shouldOptimize,
    };
  }

  reset(): void {
    this.frameCount = 0;
    // Safe performance.now() with fallback
    this.lastUpdate = typeof performance !== 'undefined' && performance.now
      ? performance.now()
      : Date.now();
  }
}

interface GraphVisualizationProps {
  onTrackSelect?: (track: Track) => void;
  onTrackRightClick?: (track: Track, position: { x: number; y: number }) => void;
  /** Id of the track playing now; drawn with the amber `now` ring. */
  nowPlayingId?: string | null;
  trail?: readonly GraphTrailStep[];
  onAnchorTrailStep?: (step: GraphTrailStep) => void;
  onBreadcrumbSelect?: (step: GraphTrailStep, index: number) => void;
}

export const GraphVisualization: React.FC<GraphVisualizationProps> = ({
  onTrackSelect, onTrackRightClick, nowPlayingId = null, trail, onAnchorTrailStep, onBreadcrumbSelect,
}) => {
  debugLog('[GraphVisualization] Component function executing');

  // Store hooks - use specific selectors for better reactivity
  const graphData = useStore(state => state.graphData);
  const viewState = useStore(state => state.viewState);
  const pathfindingState = useStore(state => state.pathfindingState);
  const graph = useStore(state => state.graph);
  const pathfinding = useStore(state => state.pathfinding);
  const performanceStore = useStore(state => state.performance);
  const performanceMetrics = useStore(state => state.performanceMetrics);
  const view = useStore(state => state.view);
  const simulation = useStore(state => state.simulation);

  // Debug: Log graphData whenever it changes
  debugLog('[GraphVisualization] Store subscription received graphData:', {
    nodes: graphData?.nodes?.length || 0,
    edges: graphData?.edges?.length || 0,
    hasData: !!graphData,
    firstNode: graphData?.nodes?.[0]
  });

  // Refs for PIXI and D3
  const containerRef = useRef<HTMLDivElement>(null);
  const pixiAppRef = useRef<PIXI.Application | null>(null);
  const simulationRef = useRef<Simulation<EnhancedGraphNode, EnhancedGraphEdge> | null>(null);
  const zoomBehaviorRef = useRef<ZoomBehavior<HTMLDivElement, unknown> | null>(null);
  const currentTransformRef = useRef<ZoomTransform>(zoomIdentity);

  // Performance optimization refs
  const lodSystemRef = useRef<LODSystem | null>(null);
  const spatialIndexRef = useRef<SpatialIndex>(new SpatialIndex());
  const performanceMonitorRef = useRef<PerformanceMonitor>(new PerformanceMonitor());
  const textureAtlasRef = useRef<TextureAtlasGenerator | null>(null);
  // REMOVED: textLabelPoolRef - pooling was disabled, direct creation is cleaner

  // Animation control system with play/pause functionality
  const [isSimulationPaused, setIsSimulationPaused] = useState(false);
  const isSimulationPausedRef = useRef(false); // Add ref to avoid closure issues
  // GraphControls "Pause layout": holds every seat; new tracks wait (unseated, not drawn) until Resume.
  const [layoutPaused, setLayoutPaused] = useState(false);
  const layoutPausedRef = useRef(false);
  const [announcement, setAnnouncement] = useState('');
  // GraphControls → View (DATA-178): the anchor's neighbourhood (default) or the whole library, remembered per device.
  const [graphView, setGraphView] = useState<GraphView>(readGraphView);
  // Colour by (GraphControls): held here so the canvas and the dock legend follow the same mode; the dock remembers it per device.
  const [colourMode, setColourMode] = useState<GraphColourMode>(readGraphColourMode);
  // Read through a ref: the PIXI ticker can still hold an older renderFrame closure, which must paint the current mode too.
  const colourModeRef = useRef<GraphColourMode>(colourMode);
  colourModeRef.current = colourMode;
  const viewRef = useRef<GraphView>(graphView);
  const [libraryScope, setLibraryScope] = useState<GraphLibraryScope>(readGraphLibraryScope);
  const libraryScopeRef = useRef<GraphLibraryScope>(libraryScope);
  libraryScopeRef.current = libraryScope;
  const hoodExpandedRef = useRef(false), isCanvasDraggingRef = useRef(false), draggedNodeIdRef = useRef<string | null>(null);
  const prevAnchorRef = useRef<string | null>(null), themeGenRef = useRef(0);
  const islandCentreRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const [weakerLinksCount, setWeakerLinksCount] = useState(0);
  const [edgeCuts, setEdgeCuts] = useState<readonly number[] | null>(null);
  const [viewCounts, setViewCounts] = useState({ nodes: 0, links: 0, capped: false });
  const [minZoom, setMinZoom] = useState<number>(ZOOM_LIMITS.min);
  const [ownTrail, setOwnTrail] = useState<GraphTrailStep[]>([]);
  const activeTrail = trail ?? ownTrail, trailRef = useRef<readonly GraphTrailStep[]>(activeTrail);
  const trailIdsSet = useMemo(() => new Set(activeTrail.map((s) => s.id)), [activeTrail]);
  const onTrackSelectRef = useRef(onTrackSelect), onAnchorTrailStepRef = useRef(onAnchorTrailStep);
  useEffect(() => { onTrackSelectRef.current = onTrackSelect; onAnchorTrailStepRef.current = onAnchorTrailStep; }, [onTrackSelect, onAnchorTrailStep]);
  // Neighbourhood ring guides (GraphStyles DATA-169): one Graphics under every link, redrawn only when its key changes.
  const ringGuideGfxRef = useRef<PIXI.Graphics | null>(null), ringGuideKeyRef = useRef('');
  const historyGraphicsRef = useRef<PIXI.Graphics | null>(null), pulseGraphicsRef = useRef<PIXI.Graphics | null>(null);
  const pulseRef = useRef<{ pulse: TraversalPulse; edge: EnhancedGraphEdge } | null>(null);
  const animationStateRef = useRef<AnimationState>({
    isActive: true, // Start active by default
    startTime: 0,
    duration: Infinity, // Continuous until paused
    trigger: 'initial'
  });
  const animationTimerRef = useRef<NodeJS.Timeout | null>(null);
  const uiTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastDataHashRef = useRef<string>('');
  const graphDataRef = useRef(graphData); // Stable ref to break dependency cycles

  // Render state
  const [isInitialized, setIsInitialized] = useState(false);
  const [showDebugInfo, setShowDebugInfo] = useState(false);
  const [animationTimer, setAnimationTimer] = useState<number>(0);
  const [mainGraphWidth, setMainGraphWidth] = useState(0); // State for main graph width
  const [mainGraphHeight, setMainGraphHeight] = useState(0); // State for main graph height

  // Force layout settings for standard visualization
  const [forceSettings, setForceSettings] = useState<ForceSettings>({
    linkStrength: 1.0,   // D3 auto-calculates, this is ignored
    linkDistance: 120,   // Maximum distance for weight=1
  });

  // Sprite-based rendering mode (2025 optimization - enabled by default for better performance)
  const [useSpriteMode, setUseSpriteMode] = useState(true);

  // Context menu for layout mode and options
  const { contextMenu, openContextMenu, closeContextMenu } = useContextMenu();
  const frameRef = useRef<number>(0);
  // Store copy of zoom and pan, debounced (GX4); the last value is written on unmount so nothing is lost.
  const storeViewport = useMemo(() => debounce((k: number, pan: { x: number; y: number }) => {
    useStore.getState().view.updateViewport(k, pan);
  }, VIEWPORT_STORE_DEBOUNCE_MS), []);
  useEffect(() => () => storeViewport.flush(), [storeViewport]);
  const metricsPublishedAtRef = useRef<number | null>(null);
  // Focus context per frame (GX4): focused tracks, their one-link neighbours and each link's visibility.
  const frameFocusRef = useRef<{ key: string; focus: Set<string>; neighbours: Set<string>; edges: WeakMap<object, { show: boolean; focus: boolean }> }>({
    key: '\u0000', focus: new Set(), neighbours: new Set(), edges: new WeakMap(),
  });
  const edgeDimRef = useRef<number | null>(null);
  const labelZoomRef = useRef<number | null>(null);
  const nowTagRef = useRef<{ container: PIXI.Container; bg: PIXI.Graphics; text: PIXI.Text; schemes: ColorSchemes | null } | null>(null);
  // One ticker callback for the component's life (GX4): it calls the newest renderFrame through a ref, so a new
  // renderFrame never adds a second ticker listener (ticker.remove(newCallback) used to leave the old one running).
  const renderFrameRef = useRef<() => void>(() => {});
  const tickerCallback = useCallback(() => renderFrameRef.current(), []);
  const lastRenderFrame = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(0); // For render throttling

  // Memory monitoring (2025 best practice)
  const memoryStatsRef = useRef({
    lastCheck: Date.now(),
    initialMemory: 0,
    lastMemory: 0,
    webglMemory: {
      buffers: 0,
      textures: 0,
      programs: 0
    }
  });

  // Performance monitoring timer
  const performanceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // PIXI containers
  const edgesContainerRef = useRef<PIXI.Container | null>(null);
  const nodesContainerRef = useRef<PIXI.Container | null>(null);
  const labelsContainerRef = useRef<PIXI.Container | null>(null);
  const interactionContainerRef = useRef<PIXI.Container | null>(null);

  // Debug: Monitor rendering triggers
  useEffect(() => {
    debugLog('[GraphVisualization] Rendering status:', {
      isInitialized,
      hasPixiApp: !!pixiAppRef.current,
      hasContainer: !!containerRef.current,
      nodeCount: graphData.nodes.length,
      edgeCount: graphData.edges.length,
      canRender: isInitialized && graphData.nodes.length > 0
    });
  }, [isInitialized, graphData.nodes.length, graphData.edges.length]);

  // Enhanced data with PIXI objects
  const enhancedNodesRef = useRef<Map<string, EnhancedGraphNode>>(new Map());
  const enhancedEdgesRef = useRef<Map<string, EnhancedGraphEdge>>(new Map());

  // Navigation state - track current focused node index for Tab cycling
  const focusedNodeIndexRef = useRef<number>(0);

  // Current viewport state
  const viewportRef = useRef<Viewport>({
    x: 0,
    y: 0,
    width: 800,
    height: 600,
    zoom: 1,
    bounds: { x: -1000, y: -1000, width: 2000, height: 2000 },
  });

  // Helper function to get genre color (must be defined BEFORE getNodeColor)
  const getGenreColor = useCallback((genre?: string): number => {
    if (!genre) return COLOR_SCHEMES.genre.default;
    const lowerGenre = genre.toLowerCase();
    return (COLOR_SCHEMES.genre as any)[lowerGenre] || COLOR_SCHEMES.genre.default;
  }, []);

  // Node fill by the Colour by mode (GraphControls / GraphStyles → Colour modes). null = hollow: an unknown
  // energy or key is drawn hollow, never given an invented value. Neutral: fg-2 for every node.
  const extractNodeRawKey = useCallback((node: EnhancedGraphNode): string | null => {
    const meta = node.metadata as Record<string, unknown> | undefined;
    const raw = node.camelotKey || node.camelot_key || node.key || node.musical_key
      || node.track?.camelotKey || node.track?.camelot_key || node.track?.key || node.track?.musical_key
      || (typeof meta?.camelot_key === 'string' ? meta.camelot_key : null) || (typeof meta?.key === 'string' ? meta.key : null);
    return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
  }, []);

  const getNodeColor = useCallback((node: EnhancedGraphNode): number | null => {
    const c = graphColours();
    const activeColourMode = colourModeRef.current;

    if (activeColourMode === 'key') {
      const key = extractNodeRawKey(node);
      const code = key ? SN.camelot(key) : null;
      return code ? c.key(code) : null;
    }
    if (activeColourMode === 'energy') {
      const raw = node.energy ?? node.metadata?.energy ?? node.track?.energy;
      const scale = (node as { energy_scale?: string }).energy_scale ?? node.track?.energy_scale ?? node.metadata?.energy_scale;
      const energy = displayEnergy(raw, scale).value;
      return energy === null ? null : c.energy(energy);
    }
    if (activeColourMode === 'genre') {
      const genre = node.genre || node.metadata?.genre || node.metadata?.category || node.track?.genre;
      return getGenreColor(genre);
    }
    return COLOR_SCHEMES.node.default;
  }, [extractNodeRawKey, getGenreColor]);

  // State ring, highest priority first: now playing, selected, path, hovered
  const getNodeRing = useCallback((node: EnhancedGraphNode): NodeRing | null => {
    const { currentPath, startTrackId, endTrackId } = pathfindingState;
    if (nowPlayingId && node.id === nowPlayingId) return { color: COLOR_SCHEMES.node.nowPlaying, width: 3, gap: 4 };
    if (viewState.selectedNodes.has(node.id)) return { color: COLOR_SCHEMES.node.selected, width: 3, gap: 4 };
    const onPath = node.id === startTrackId || node.id === endTrackId
      || (currentPath?.waypointsIncluded || []).includes(node.id)
      || (currentPath?.path || []).some(p => p.track.id === node.id);
    if (onPath) return { color: COLOR_SCHEMES.node.path, width: 3, gap: node.id === endTrackId ? 8 : 4 };
    if (viewRef.current === 'neighbourhood' && prevAnchorRef.current === node.id && anchorRef.current !== node.id) return { color: COLOR_SCHEMES.node.prevAnchor, width: 2, gap: 4 };
    if (trailIdsSet.has(node.id) && node.id !== anchorRef.current && node.id !== prevAnchorRef.current) return { color: COLOR_SCHEMES.node.path, width: 3, gap: 4 };
    if (viewState.hoveredNode === node.id) return { color: COLOR_SCHEMES.node.hovered, width: 2, gap: 3 };
    return null;
  }, [viewState.selectedNodes, viewState.hoveredNode, pathfindingState, nowPlayingId, trailIdsSet]);

  const getEdgeColor = useCallback((edge: EnhancedGraphEdge): number => {
    // Check if edge is part of the pathfinding result
    if (pathfindingState.currentPath?.path.some((p, i) => {
      const next = pathfindingState.currentPath!.path[i + 1];
      const sourceId = typeof edge.source === 'object' ? edge.source.id : edge.source;
      const targetId = typeof edge.target === 'object' ? edge.target.id : edge.target;
      return next && (
        (p.track.id === sourceId && next.track.id === targetId) ||
        (p.track.id === targetId && next.track.id === sourceId)
      );
    })) {
      return COLOR_SCHEMES.edge.path;
    }

    // Check if either source or target node is selected
    const isSourceSelected = viewState.selectedNodes.has(
      typeof edge.source === 'object' ? edge.source.id : edge.source
    );
    const isTargetSelected = viewState.selectedNodes.has(
      typeof edge.target === 'object' ? edge.target.id : edge.target
    );

    if (isSourceSelected || isTargetSelected) {
      return COLOR_SCHEMES.edge.selected; // Highlight if connected to a selected node
    }

    // Links stay neutral; the dash pattern, not colour, carries type
    return COLOR_SCHEMES.edge.default;
  }, [pathfindingState, viewState.selectedNodes]); // Added viewState.selectedNodes to dependencies

  // Initialize PIXI application
  const initializePixi = useCallback(async () => {
    if (!containerRef.current || pixiAppRef.current) return;

    const container = containerRef.current;
    const rect = container.getBoundingClientRect();

    // DEBUG: Container debug logging disabled (too noisy)
    // console.log('Container debug info:', {
    //   container,
    //   containerChildren: container.children.length,
    //   containerStyle: {
    //     width: container.style.width,
    //     height: container.style.height,
    //     display: container.style.display,
    //     position: container.style.position,
    //   },
    //   containerClasses: container.className,
    //   containerId: container.id,
    //   parentElement: container.parentElement,
    //   boundingRect: rect,
    //   offsetDimensions: {
    //     width: container.offsetWidth,
    //     height: container.offsetHeight
    //   },
    //   clientDimensions: {
    //     width: container.clientWidth,
    //     height: container.clientHeight
    //   }
    // });

    // Check if container has zero dimensions
    if (rect.width === 0 || rect.height === 0) {
      console.warn('Container has zero dimensions, delaying PIXI initialization');
      setTimeout(() => initializePixi(), 100);
      return;
    }

    try {
      // DEBUG: PIXI initialization logging disabled (too noisy)
      // console.log('Initializing PIXI.js application...', {
      //   containerWidth: rect.width,
      //   containerHeight: rect.height,
      //   devicePixelRatio: window.devicePixelRatio
      // });

      // Create PIXI application with WebGL
      const app = new PIXI.Application();

      // Initialize PIXI application with enhanced settings
      await app.init({
        width: Math.max(rect.width || 800, 100),  // Ensure minimum width
        height: Math.max(rect.height || 600, 100), // Ensure minimum height
        backgroundColor: COLOR_SCHEMES.canvas,
        antialias: true,
        autoDensity: true,
        resolution: window.devicePixelRatio || 1,
        powerPreference: 'high-performance',
        eventMode: 'static',  // Enable events globally
        eventFeatures: {
          move: true,
          globalMove: false,
          click: true,
          wheel: false,  // CRITICAL FIX: Disable PIXI wheel events, let D3 handle zoom
        },
        preserveDrawingBuffer: true, // Enable for debugging
        hello: true, // Show PIXI greeting in console
      });

      // Verify canvas was created
      if (!app.canvas) {
        throw new Error('PIXI.js failed to create canvas element');
      }

      // Style canvas element for proper integration
      const canvas = app.canvas as HTMLCanvasElement;
      canvas.style.position = 'absolute';
      canvas.style.top = '0';
      canvas.style.left = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      // CRITICAL FIX: Ensure canvas doesn't interfere with D3 zoom events
      canvas.style.pointerEvents = 'auto';
      canvas.style.userSelect = 'none';

      // Initialize WebGL memory monitoring (2025 best practice)
      const gl = (app.renderer as any).gl;
      if (gl) {
        // DEBUG: WebGL context logging disabled (too noisy)
        // console.log('WebGL context initialized', {
        //   vendor: gl.getParameter(gl.VENDOR),
        //   renderer: gl.getParameter(gl.RENDERER),
        //   version: gl.getParameter(gl.VERSION),
        //   maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        //   maxViewportDims: gl.getParameter(gl.MAX_VIEWPORT_DIMS)
        // });

        // Monitor initial WebGL memory state
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        if (ext) {
          // DEBUG: GPU info logging disabled (too noisy)
          // console.log('GPU info:', {
          //   vendor: gl.getParameter(ext.UNMASKED_VENDOR_WEBGL),
          //   renderer: gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
          // });
        }
      }
      canvas.style.zIndex = 'var(--z-sticky)';
      canvas.setAttribute('data-testid', 'pixi-canvas');
      canvas.setAttribute('data-pixi-version', PIXI.VERSION);
      canvas.id = 'songnodes-pixi-canvas';
      canvas.className = 'pixi-graph-canvas';

      // Add canvas to container
      container.appendChild(canvas);
      pixiAppRef.current = app;

      // Make PIXI app globally accessible for debugging
      (window as any).pixiApp = app;
      (window as any).__PIXI_APP__ = app;
      (window as any).PIXI = PIXI;
      (window as any).pixiCanvas = canvas;
      (canvas as any).__pixi_app__ = app;
      (window as any).enhancedNodesRef = enhancedNodesRef;
      (window as any).enhancedEdgesRef = enhancedEdgesRef;
      (window as any).lodSystemRef = lodSystemRef;
      (window as any).viewportRef = viewportRef;

      // DEBUG: Canvas DOM state logging disabled (too noisy)
      // console.log('Canvas DOM state after append:', {
      //   canvasParent: canvas.parentElement,
      //   canvasInDocument: document.contains(canvas),
      //   canvasStyle: {
      //     position: canvas.style.position,
      //     top: canvas.style.top,
      //     left: canvas.style.left,
      //     width: canvas.style.width,
      //     height: canvas.style.height,
      //     display: canvas.style.display,
      //     visibility: canvas.style.visibility,
      //     opacity: canvas.style.opacity,
      //     zIndex: canvas.style.zIndex
      //   },
      //   canvasComputedStyle: {
      //     display: window.getComputedStyle(canvas).display,
      //     visibility: window.getComputedStyle(canvas).visibility,
      //     opacity: window.getComputedStyle(canvas).opacity
      //   },
      //   containerRect: container.getBoundingClientRect(),
      //   canvasRect: canvas.getBoundingClientRect()
      // });

      // DEBUG: PIXI initialization success logging disabled (too noisy)
      // console.log('PIXI.js application initialized successfully', {
      //   canvasElement: canvas,
      //   canvasWidth: canvas.width,
      //   canvasHeight: canvas.height,
      //   canvasStyleWidth: canvas.style.width,
      //   canvasStyleHeight: canvas.style.height,
      //   rendererType: app.renderer.type,
      //   pixiVersion: PIXI.VERSION,
      //   container: container,
      //   containerChildren: container.children.length
      // });

    // Create container hierarchy for proper layering
    const edgesContainer = new PIXI.Container();
    edgesContainer.label = 'edges';
    edgesContainer.sortableChildren = true;
    const nodesContainer = new PIXI.Container();
    nodesContainer.label = 'nodes';
    const labelsContainer = new PIXI.Container();
    labelsContainer.label = 'labels';
    labelsContainer.sortableChildren = true;
    const interactionContainer = new PIXI.Container();
    interactionContainer.label = 'interaction';

    // Center the stage so world coordinate (0,0) appears at canvas center
    app.stage.position.set(rect.width / 2, rect.height / 2);
    // DEBUG: Stage centering logging disabled (too noisy)
    // console.log(`Centered stage at (${rect.width / 2}, ${rect.height / 2})`);

    // Add containers in rendering order (bottom to top)
    app.stage.addChild(edgesContainer);
    app.stage.addChild(nodesContainer);
    app.stage.addChild(labelsContainer);
    app.stage.addChild(interactionContainer);

    // Store container references
    edgesContainerRef.current = edgesContainer;
    nodesContainerRef.current = nodesContainer;
    labelsContainerRef.current = labelsContainer;
    interactionContainerRef.current = interactionContainer;

    // Remove test visuals - no longer needed
    // const testVisual = new PIXI.Graphics();
    // app.stage.addChild(testVisual);

    // Also add a background to verify the canvas is visible
    // Offset background to compensate for stage centering transform
    const background = new PIXI.Graphics();
    background.rect(-rect.width / 2, -rect.height / 2, rect.width, rect.height);
    background.fill(COLOR_SCHEMES.canvas); // Canvas ground: design-system `sunk`
    background.label = 'canvas-background';
    app.stage.addChildAt(background, 0); // Add as first child (bottom layer)
    // Ring guides sit on the canvas ground, under links and nodes, and take no pointer events (DATA-169, DATA-347).
    const ringGuideGfx = new PIXI.Graphics();
    ringGuideGfx.label = 'sn-graph-styles__ring-guide';
    ringGuideGfx.eventMode = 'none';
    app.stage.addChildAt(ringGuideGfx, 1);
    ringGuideGfxRef.current = ringGuideGfx;
    ringGuideKeyRef.current = '';
    // DEBUG: Background visual logging disabled (too noisy)
    // console.log('Added background visual to PIXI stage (offset for centered stage)');

    // Update viewport dimensions
    viewportRef.current.width = rect.width;
    viewportRef.current.height = rect.height;

    // Set initial main graph dimensions for mini-map
    setMainGraphWidth(rect.width);
    setMainGraphHeight(rect.height);

    // Initialize LOD system
    lodSystemRef.current = new LODSystem(viewportRef.current);

    // Initialize texture atlas for sprite-based rendering (2025 optimization)
    textureAtlasRef.current = new TextureAtlasGenerator();

    // Pre-generate common node textures for instant sprite creation
    const commonColors = [COLOR_SCHEMES.node.default];
    const commonRadii = [DEFAULT_CONFIG.graph.defaultRadius, 8, 12, 16];
    textureAtlasRef.current.preGenerateTextures(commonColors, commonRadii);

    // REMOVED: TextLabelPool initialization - pooling disabled
    // Labels are created directly in createPixiNode for simplicity and stability

    // Start render loop
    app.ticker.add(tickerCallback);
    // DEBUG: PIXI ticker start logging disabled (too noisy)
    // console.log('Started PIXI render loop with ticker');

    // Force an initial render to show test visuals
    app.render();
    debugLog('[GraphVisualization] Forced initial PIXI render');

    setIsInitialized(true);
    debugLog('[GraphVisualization] PIXI initialization complete, isInitialized set to TRUE');

    } catch (error) {
      console.error('Failed to initialize PIXI.js application:', error);

      // Create fallback canvas for debugging
      const fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.id = 'songnodes-fallback-canvas';
      fallbackCanvas.className = 'fallback-graph-canvas';
      fallbackCanvas.style.position = 'absolute';
      fallbackCanvas.style.top = '0';
      fallbackCanvas.style.left = '0';
      fallbackCanvas.style.width = '100%';
      fallbackCanvas.style.height = '100%';
      fallbackCanvas.style.backgroundColor = 'var(--sunk)';
      fallbackCanvas.width = Math.max(rect.width || 800, 100);
      fallbackCanvas.height = Math.max(rect.height || 600, 100);

      // Add error message to canvas
      const ctx = fallbackCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = toCss(COLOR_SCHEMES.label.fill);
        ctx.font = `600 15px ${LABEL_FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('The graph couldn’t start', fallbackCanvas.width / 2, fallbackCanvas.height / 2 - 20);
        ctx.fillStyle = toCss(COLOR_SCHEMES.label.secondary);
        ctx.font = `400 13px ${LABEL_FONT}`;
        ctx.fillText('This browser could not start WebGL. Try another browser.', fallbackCanvas.width / 2, fallbackCanvas.height / 2 + 10);
      }

      container.appendChild(fallbackCanvas);

      // Store error state globally for debugging
      (window as any).pixiInitError = error;
      (window as any).fallbackCanvas = fallbackCanvas;

      // Set initialized to true to prevent infinite retry
      setIsInitialized(true);
    }
  }, [setMainGraphWidth, setMainGraphHeight]);

  // Handle D3 simulation tick with throttling
  const lastSimulationTickRef = useRef<number>(0);
  const handleSimulationTick = useCallback(() => {
    // CRITICAL FIX: Early exit if nodes map doesn't exist or is cleared
    if (!enhancedNodesRef.current || enhancedNodesRef.current.size === 0) {
      return;
    }

    // CRITICAL FIX: Check ref instead of state to avoid closure issues
    if (isSimulationPausedRef.current) {
      // Simulation is paused, don't update positions (but keep rendering current positions)
      return;
    }

    if (!animationStateRef.current.isActive) {
      // Animation not active, don't update positions
      return;
    }

    // PERFORMANCE OPTIMIZATION: Aggressive throttling for large graphs
    // 10fps for 1000+ nodes, 15fps for 500+ nodes, 20fps for 200+ nodes
    const currentTime = performance.now();
    const nodeCount = enhancedNodesRef.current.size;
    let minTickInterval = 50; // 20fps default

    if (nodeCount > 1000) {
      minTickInterval = 100; // 10fps for very large graphs
    } else if (nodeCount > 500) {
      minTickInterval = 66; // 15fps for large graphs
    }

    if (nodeCount > 200 && currentTime - lastSimulationTickRef.current < minTickInterval) {
      return; // Skip this tick
    }
    lastSimulationTickRef.current = currentTime;

    const nodes = enhancedNodesRef.current;

    // Update node positions from simulation
    // GX4: the seats are pinned, so a tick normally moves nothing. Only positions that changed go to the store;
    // an unchanged tick writes nothing and so re-renders nothing.
    const positions: Array<{ id: string; x: number; y: number }> = [];
    const stored = new Map(useStore.getState().graphData.nodes.map((n) => [n.id, n]));

    nodes.forEach((node, id) => {
      if (typeof node.x === 'number' && typeof node.y === 'number') {
        const last = stored.get(id);
        if (!last || typeof last.x !== 'number' || typeof last.y !== 'number'
          || Math.abs(last.x - node.x) > 0.01 || Math.abs(last.y - node.y) > 0.01) {
          positions.push({ id, x: node.x, y: node.y });
        }
      }
    });

    if (positions.length > 0) {
      graph.updateNodePositions(positions);
    }

    // Rebuild spatial index
    if (positions.length > 0) spatialIndexRef.current.rebuild(Array.from(nodes.values()));
    // No alpha write per tick (GX4): nothing reads it, and the end handler still marks the layout settled.

    // Mark for re-render
    frameRef.current++;
  }, [graph]);

  // Handle simulation end
  const handleSimulationEnd = useCallback(() => {
    debugLog('Force simulation settled - layout is now stable');

    // Mark simulation as paused/settled
    isSimulationPausedRef.current = true;
    setIsSimulationPaused(true);

    // Ensure animation state reflects settled state
    animationStateRef.current.isActive = false;

    // Update store to indicate simulation has settled (for minimap optimization)
    simulation.setSimulationSettled(true);
  }, [simulation]);

  // Layout: tracks are seated on rings around one anchor (design-system GraphStyles, "Layout: rings around one
  // track", DATA-171, DATA-172), not pulled apart by forces. The d3 simulation only carries the seats to the renderer: every
  // node is pinned (fx/fy) to its seat and there are no forces.
  const initializeSimulation = useCallback(() => {
    const sim = forceSimulation<EnhancedGraphNode, EnhancedGraphEdge>();
    sim.on('tick', handleSimulationTick);
    sim.on('end', handleSimulationEnd);

    simulationRef.current = sim;
    return sim;
  }, [handleSimulationTick, handleSimulationEnd]);

  const nowPlayingRef = useRef<string | null>(nowPlayingId);
  /** The anchor the tracks are seated around now (GraphStyles, Layout). */
  const anchorRef = useRef<string | null>(null);
  /** The re-seat in flight (GX4 part 2): one straight-line morph over duration-slow, drawn by the frame loop. */
  const travelRef = useRef<PolarTravel | null>(null);
  const travelRafRef = useRef<number | null>(null);
  /** A clicked track the camera centres on once the re-seat its selection may cause has run: one camera move a click. */
  const focusAfterSeatRef = useRef<string | null>(null);

  const buildNodeTrailStep = useCallback((node: EnhancedGraphNode): GraphTrailStep => ({
    id: node.id, title: node.title || node.track?.name || node.metadata?.title || node.metadata?.label || node.label || '',
    artist: node.artist || node.track?.artist || node.metadata?.artist || '', camelotKey: extractNodeRawKey(node),
  }), [extractNodeRawKey]);

  const runTravel = useCallback(() => {
    if (travelRafRef.current != null) return;
    const step = () => {
      const now = performance.now(), travel = travelRef.current;
      if (travel) {
        const { seats, done } = polarTravelFrame(travel, now);
        enhancedNodesRef.current.forEach((n) => {
          const s = seats[n.id];
          if (s && n.seat) { n.x = n.fx = s.x; n.y = n.fy = s.y; }
        });
        if (done) {
          travelRef.current = null;
          spatialIndexRef.current.rebuild(Array.from(enhancedNodesRef.current.values()).filter((n) => n.seat));
        }
      }
      if (pulseRef.current && now >= pulseRef.current.pulse.startsAt + pulseRef.current.pulse.durationMs) pulseRef.current = null;
      frameRef.current++;
      if (!travelRef.current && !pulseRef.current) { travelRafRef.current = null; return; }
      travelRafRef.current = requestAnimationFrame(step);
    };
    travelRafRef.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => () => {
    if (travelRafRef.current != null) cancelAnimationFrame(travelRafRef.current);
    travelRafRef.current = null;
    travelRef.current = null;
    pulseRef.current = null;
  }, []);
  /** The strongest link weight in the graph, which scales link weights to the 0–1 strength SN.edgeBand takes. */
  const mostWeightRef = useRef(0);
  /** Band widths and opacities from the graph-edge tokens, read once. */
  const edgeBandsRef = useRef<ReturnType<typeof edgeBandStyles> | null>(null);

  /**
   * Seat every track (graphLayout.seatTracks) around the anchor: now playing, else the selected track, else the
   * whole-library anchor already in use. Tracks keep their seats while the anchor stays; new tracks take free seats.
   * Returns true when the anchor changed (everything was re-seated).
   */
  const applySeats = useCallback((nowPlaying: string | null): boolean => {
    const nodes = Array.from(enhancedNodesRef.current.values());
    if (!nodes.length) return false;
    const oldAnchor = anchorRef.current, from = seatsNow(nodes);
    const endId = (end: string | EnhancedGraphNode) => (typeof end === 'object' ? end.id : end);
    const links = Array.from(enhancedEdgesRef.current.values())
      .map(e => ({ source: endId(e.source), target: endId(e.target), weight: e.weight ?? 0 }));
    mostWeightRef.current = Math.max(0, ...links.map(l => l.weight));
    const wanted = pickAnchor(
      new Set(enhancedNodesRef.current.keys()), nowPlaying, useStore.getState().viewState.selectedNodes, anchorRef.current,
    );
    if (viewRef.current === 'neighbourhood' && wanted !== null && wanted !== anchorRef.current) hoodExpandedRef.current = false;
    const cut = viewTracks(viewRef.current, nodes.map(n => n.id), links, wanted, undefined, { expanded: hoodExpandedRef.current, libraryScope: libraryScopeRef.current });
    const inView = (id: string) => !cut.ids || cut.ids.has(id);
    const shown = nodes.filter(n => inView(n.id));
    const shownLinks = links.filter(l => inView(l.source) && inView(l.target));
    const degreeByNode = new Map<string, number>();
    shownLinks.forEach((l) => {
      if (l.source !== l.target) {
        degreeByNode.set(l.source, (degreeByNode.get(l.source) ?? 0) + 1);
        degreeByNode.set(l.target, (degreeByNode.get(l.target) ?? 0) + 1);
      }
    });
    nodes.forEach((n) => { n.degreeCount = degreeByNode.get(n.id) ?? 0; });
    const seatOpts = viewRef.current === 'library'
      ? { packIslands: true, minComponentSize: libraryScopeRef.current === 'clusters' ? clusterMin() : 1 }
      : oldAnchor && from[oldAnchor] ? { transition: { fromAnchor: oldAnchor, fromSeats: from } } : undefined;
    const seating = seatTracks(
      shown.map(n => ({ id: n.id, labelWidth: n.labelWidth, seat: n.seat, key: extractNodeRawKey(n) })), shownLinks, nowPlaying, undefined, cut.anchor ?? wanted, seatOpts,
    );
    const { seats, radius, anchor } = seating;
    const islandMap = new Map<string, { x: number; y: number }>();
    seating.islands?.forEach((isl) => isl.trackIds.forEach((tid) => islandMap.set(tid, { x: isl.x, y: isl.y })));
    islandCentreRef.current = islandMap;
    const changed = anchor !== oldAnchor;
    prevAnchorRef.current = previousAnchorAfter(prevAnchorRef.current, oldAnchor, anchor);
    anchorRef.current = anchor;
    const anchorNode = anchor ? enhancedNodesRef.current.get(anchor) : undefined;
    if (anchorNode && (changed || trailRef.current.length === 0)) {
      const anchorStep = buildNodeTrailStep(anchorNode);
      setOwnTrail((prev) => pushGraphTrail(prev, anchorStep));
      onAnchorTrailStepRef.current?.(anchorStep);
      if (changed && oldAnchor !== null) setAnnouncement(`Focused ${formatTrailStepLabel(anchorStep)}`);
    }
    setWeakerLinksCount(cut.weakerCount);
    setViewCounts({ nodes: shown.length, links: shownLinks.length, capped: cut.capped });
    const reduced = readReducedMotion(), nowMs = performance.now(), glideMs = resolvePolarDurationMs(reduced, cssNumber);
    const travel = changed || travelRef.current ? startPolarTravel(from, seats, nowMs, glideMs, { fromAnchor: oldAnchor, toAnchor: anchor }) : null;
    if (changed) {
      const traversed = oldAnchor && anchor
        ? Array.from(enhancedEdgesRef.current.values()).find((e) => {
            const sId = endId(e.source), tId = endId(e.target);
            return (sId === oldAnchor && tId === anchor) || (sId === anchor && tId === oldAnchor);
          }) ?? null
        : null;
      const pulse = startTraversalPulse({
        fromId: oldAnchor, toId: anchor, hasLink: Boolean(traversed && oldAnchor && anchor && seats[oldAnchor] && seats[anchor]),
        now: nowMs, afterMs: travel ? travel.durationMs : 0, durationMs: glideMs || undefined, reducedMotion: reduced,
      });
      pulseRef.current = pulse && traversed ? { pulse, edge: traversed } : null;
    }
    nodes.forEach(n => {
      const seat = seats[n.id];
      if (!seat) { n.seat = undefined; return; }
      n.seat = seat;
      const start = travel ? from[n.id] : undefined;
      n.x = n.fx = start ? start.x : seat.x;
      n.y = n.fy = start ? start.y : seat.y;
      n.vx = n.vy = 0;
      n.screenRadius = radius[n.id];
    });
    travelRef.current = travel;
    if (travel || pulseRef.current) runTravel();
    spatialIndexRef.current.rebuild(nodes.filter(n => n.seat));
    frameRef.current++;
    return changed;
  }, [buildNodeTrailStep, extractNodeRawKey, runTravel]);

  // Initialize D3 zoom behavior
  // NOTE: We define the zoom handler inline to avoid React hook ordering issues
  const initializeZoom = useCallback(() => {
    if (!containerRef.current) return;
    if (zoomBehaviorRef.current) return; // Already initialized


    const zoomHandler = zoom<HTMLDivElement, unknown>()
      .scaleExtent([ZOOM_LIMITS.min, ZOOM_LIMITS.max]) // GraphControls: 25–400%
      .filter((event: any) => {
        // CRITICAL FIX: Properly separate D3 zoom from PIXI node interactions

        // Block D3 zoom if event originated from a PIXI interactive element
        // PIXI events set a custom flag or we can check the target
        if (event.target?.tagName === 'CANVAS') {
          // Event is on the canvas - check if it's over a PIXI interactive element
          // PIXI events will have stopPropagation() called, so they won't reach here
          // But we need to check if we're clicking on the canvas itself (background)
        }

        // Allow wheel zoom (unless Ctrl is pressed for browser zoom)
        if (event.type === 'wheel') {
          return !event.ctrlKey;
        }

        // For pointer events (drag/pan), ONLY allow left-click on the background
        // PIXI node events call stopPropagation(), so they won't trigger D3 zoom
        if (event.type === 'mousedown' || event.type === 'pointerdown') {
          // Only allow left-click (button 0) for panning
          // Right-click (button 2) is reserved for context menus on nodes
          return event.button === 0;
        }

        // Allow other zoom-related events (like touchstart, touchmove)
        return true;
      })
      .wheelDelta((event: any) => {
        // Standard wheel delta handling for proper zoom speed
        return -event.deltaY * (event.deltaMode === 1 ? 0.05 : event.deltaMode ? 1 : 0.002);
      })
      .on('start', (event: { sourceEvent?: { type?: string } }) => {
        if (event.sourceEvent && event.sourceEvent.type !== 'wheel') { isCanvasDraggingRef.current = true; frameRef.current++; }
      })
      .on('end', () => {
        if (isCanvasDraggingRef.current) { isCanvasDraggingRef.current = false; frameRef.current++; }
      })
      .on('zoom', function(event: any) {
        // ZOOM-TO-CURSOR FIX: Calculate correct transform for wheel events
        // This ensures zooming happens at the cursor position, not at the canvas origin
        // DEBUG: Zoom event logging disabled (too noisy)
        // console.log('ZOOM EVENT FIRED:', {
        //   hasSourceEvent: !!event.sourceEvent,
        //   eventType: event.sourceEvent?.type,
        //   transformK: event.transform.k
        // });

        if (event.sourceEvent && event.sourceEvent.type === 'wheel') {
          const container = containerRef.current;
          if (!container) return;

          // Get mouse position relative to container
          const rect = container.getBoundingClientRect();
          const mouseX = event.sourceEvent.clientX - rect.left;
          const mouseY = event.sourceEvent.clientY - rect.top;

          // Get current transform (before this zoom)
          const currentTransform = currentTransformRef.current || zoomIdentity;

          // Center offset (our coordinate system has origin at center)
          const centerX = viewportRef.current.width / 2;
          const centerY = viewportRef.current.height / 2;

          // Calculate world coordinates of the point under the mouse BEFORE zoom
          // Formula: world = (screen - center - transform.offset) / transform.scale
          const worldX = (mouseX - centerX - currentTransform.x) / currentTransform.k;
          const worldY = (mouseY - centerY - currentTransform.y) / currentTransform.k;

          // Get the new scale from the event
          const newScale = event.transform.k;

          // Calculate new transform offset to keep the world point under the mouse
          // Formula: screen = world * newScale + newOffset + center
          // Solving for newOffset: newOffset = screen - world * newScale - center
          const newX = mouseX - centerX - worldX * newScale;
          const newY = mouseY - centerY - worldY * newScale;

          // Update the transform with corrected translation
          event.transform.x = newX;
          event.transform.y = newY;

          // Verify the calculation by transforming world back to screen
          const verifyX = worldX * newScale + newX + centerX;
          const verifyY = worldY * newScale + newY + centerY;

          // DEBUG: Zoom-to-cursor calculation logging disabled (too noisy)
          // console.log('Zoom-to-cursor DEBUG:', {
          //   viewport: { width: viewportRef.current.width, height: viewportRef.current.height, centerX, centerY },
          //   mouseScreen: { x: mouseX.toFixed(2), y: mouseY.toFixed(2) },
          //   mouseClient: { x: event.sourceEvent.clientX, y: event.sourceEvent.clientY },
          //   rectOffset: { left: rect.left.toFixed(2), top: rect.top.toFixed(2) },
          //   worldCoords: { x: worldX.toFixed(2), y: worldY.toFixed(2) },
          //   oldTransform: { x: currentTransform.x.toFixed(2), y: currentTransform.y.toFixed(2), k: currentTransform.k.toFixed(3) },
          //   newTransform: { x: newX.toFixed(2), y: newY.toFixed(2), k: newScale.toFixed(3) },
          //   verification: {
          //     screenX: verifyX.toFixed(2),
          //     screenY: verifyY.toFixed(2),
          //     errorX: Math.abs(verifyX - mouseX).toFixed(2),
          //     errorY: Math.abs(verifyY - mouseY).toFixed(2),
          //     shouldBeZero: Math.abs(verifyX - mouseX) < 0.1 && Math.abs(verifyY - mouseY) < 0.1 ? 'CORRECT' : 'ERROR'
          //   }
          // });
        }

        // Continue with regular zoom handling
        const transform: ZoomTransform = event.transform;
        currentTransformRef.current = transform;

        // Update viewport with consistent coordinate system
        viewportRef.current.x = transform.x;
        viewportRef.current.y = transform.y;
        viewportRef.current.zoom = transform.k;

        // GX4: the canvas moves every frame from refs; the store's zoom and pan (dock readout, saved view) trail the
        // gesture by VIEWPORT_STORE_DEBOUNCE_MS, so zooming no longer re-renders this component on every event.
        storeViewport(transform.k, { x: transform.x, y: transform.y });
        frameRef.current++;

        // Update LOD system
        if (lodSystemRef.current) {
          lodSystemRef.current.updateViewport(viewportRef.current);
        }

        // Apply unified transform to PIXI stage - single source of truth
        // Stage is centered at (width/2, height/2), so we add the transform offset to that
        if (pixiAppRef.current?.stage) {
          const centerX = viewportRef.current.width / 2;
          const centerY = viewportRef.current.height / 2;
          pixiAppRef.current.stage.x = centerX + transform.x;
          pixiAppRef.current.stage.y = centerY + transform.y;
          pixiAppRef.current.stage.scale.set(transform.k, transform.k);

          // DEBUG: Zoom handler logging disabled (too noisy)
          // const firstNode = Array.from(enhancedNodesRef.current.values())[0];
          // console.log('Zoom handler applied:', {
          //   transform: { x: transform.x, y: transform.y, k: transform.k },
          //   viewport: { width: viewportRef.current.width, height: viewportRef.current.height },
          //   stagePosition: { x: pixiAppRef.current.stage.x, y: pixiAppRef.current.stage.y },
          //   nodeCount: enhancedNodesRef.current.size,
          //   firstNodePosition: firstNode ? {
          //     x: firstNode.x,
          //     y: firstNode.y
          //   } : 'no nodes'
          // });
        }

        // NOTE: Hit radius is set ONCE during node creation and NEVER updated
        // Updating hit radius during zoom causes the "snap to node center" bug
        // PIXI automatically handles scaling of hit areas based on stage transform
      });

    const selection = select(containerRef.current);
    selection.call(zoomHandler);

    // Set initial transform
    // Note: Stage is already centered at (width/2, height/2) in initializePixi,
    // so we only apply any saved pan/zoom state, not the centering offset
    const initialTransform = zoomIdentity
      .translate(viewState.pan.x || 0, viewState.pan.y || 0)
      .scale(viewState.zoom || 1);

    selection.call(zoomHandler.transform, initialTransform);

    // Make sure the container can receive events
    if (containerRef.current) {
      containerRef.current.style.touchAction = 'none'; // Prevents browser zoom on touch devices
      // CRITICAL FIX: Ensure container is properly set up for event handling
      containerRef.current.style.position = 'relative';
      containerRef.current.style.overflow = 'hidden';
      containerRef.current.style.userSelect = 'none';
    }

    zoomBehaviorRef.current = zoomHandler;
  }, []);

  // Handle zoom events

  // Throttled frame updates (2025 best practice - prevent excessive re-renders)
  // Define BEFORE animation functions to avoid temporal dead zone
  const throttledFrameUpdate = useRef<NodeJS.Timeout | null>(null);

  const scheduleFrameUpdate = useCallback(() => {
    if (throttledFrameUpdate.current) return; // Already scheduled

    throttledFrameUpdate.current = setTimeout(() => {
      frameRef.current++;
      throttledFrameUpdate.current = null;
    }, 16); // ~60fps max
  }, []);

  // Animation control functions
  // Define stopAnimation BEFORE startAnimation to avoid hooks dependency issues
  // Pause/unpause simulation
  const toggleSimulation = useCallback(() => {
    setIsSimulationPaused(prev => {
      const newPaused = !prev;

      // CRITICAL: Update ref immediately to avoid closure issues
      isSimulationPausedRef.current = newPaused;

      if (newPaused) {
        // Pause: stop D3 simulation but keep rendering
        animationStateRef.current.isActive = false;

        // Stop D3 simulation completely
        if (simulationRef.current) {
          // CRITICAL FIX: Freeze all node velocities to prevent drift
          // Even if D3 auto-reheats, nodes won't move with zero velocity
          enhancedNodesRef.current.forEach(node => {
            node.vx = 0;
            node.vy = 0;
          });

          // CRITICAL FIX: Set alpha to 0 and alphaTarget to 0 to prevent auto-restart
          simulationRef.current.alpha(0);
          simulationRef.current.alphaTarget(0);
          simulationRef.current.stop();
        }

        // CORRECTED: Keep PIXI ticker running to show frozen nodes
      } else {
        // Resume: restart D3 simulation
        animationStateRef.current.isActive = true;

        // Reset simulation settled state when restarting
        simulation.setSimulationSettled(false);

        // Restart D3 simulation
        if (simulationRef.current) {
          simulationRef.current.alpha(0.8).restart(); // Resume with high energy
        }

        // Ensure PIXI ticker is running (should already be)
        if (pixiAppRef.current?.ticker && !pixiAppRef.current.ticker.started) {
          pixiAppRef.current.ticker.start();
        }
      }

      return newPaused;
    });
  }, [simulation]);

  const stopAnimation = useCallback(() => {

    animationStateRef.current.isActive = false;
    setIsSimulationPaused(true);
    setAnimationTimer(0);

    if (animationTimerRef.current) {
      clearTimeout(animationTimerRef.current);
      animationTimerRef.current = null;
    }

    if (uiTimerRef.current) {
      clearInterval(uiTimerRef.current);
      uiTimerRef.current = null;
    }

    // Stop the simulation immediately and forcefully
    if (simulationRef.current) {
      // Set alpha to 0 to immediately stop all forces
      simulationRef.current.alpha(0);
      simulationRef.current.stop();
    }
  }, []);

  const startAnimation = useCallback((trigger: AnimationState['trigger']) => {

    const state: AnimationState = {
      isActive: true,
      startTime: Date.now(),
      duration: Infinity, // Continuous until manually paused
      trigger
    };

    animationStateRef.current = state;
    setIsSimulationPaused(false);
    isSimulationPausedRef.current = false; // CRITICAL: Update ref too

    // Clear any existing timer
    if (animationTimerRef.current) {
      clearTimeout(animationTimerRef.current);
    }

    // NO automatic stopping - simulation runs until manually paused

    // Restart PIXI ticker if it was stopped
    if (pixiAppRef.current?.ticker && !pixiAppRef.current.ticker.started) {
      pixiAppRef.current.ticker.start();
    }

    // Reset simulation settled state when restarting
    simulation.setSimulationSettled(false);

    // Start the D3 simulation with maximum energy for fastest movement
    if (simulationRef.current) {
      simulationRef.current.alpha(1.0).restart(); // Maximum alpha for fastest initial movement
    }

    // Update rendering immediately
    scheduleFrameUpdate();
  }, [scheduleFrameUpdate, simulation]);

  // Manual refresh for debugging/testing - defined after startAnimation to avoid circular dependency
  const manualRefresh = useCallback(() => {
    startAnimation('manual_refresh');
  }, [startAnimation]);

  // Expose simulation controls globally for debugging/testing
  useEffect(() => {
    (window as any).toggleSimulation = toggleSimulation;
    (window as any).manualRefresh = manualRefresh;
    return () => {
      delete (window as any).toggleSimulation;
      delete (window as any).manualRefresh;
    };
  }, [toggleSimulation, manualRefresh]);


  // Create enhanced node from graph node
  const createEnhancedNode = useCallback((node: GraphNode): EnhancedGraphNode => {
    const baseRadius = node.radius || viewState.nodeSize || DEFAULT_CONFIG.graph.defaultRadius;
    // Calculate zoom-aware hit box radius (minimum 20px at current zoom level)
    const currentZoom = viewState.zoom || 1;
    const minHitBoxSizeScreen = 20; // minimum 20px hit area in screen coordinates
    const minHitBoxWorldSize = minHitBoxSizeScreen / currentZoom; // Convert to world coordinates
    const hitBoxRadius = Math.max(baseRadius + 10, minHitBoxWorldSize);

    const enhanced: EnhancedGraphNode = {
      ...node,
      x: node.x || 0,
      y: node.y || 0,
      vx: node.vx || 0,
      vy: node.vy || 0,
      fx: node.fx,
      fy: node.fy,
      lodLevel: 0,
      lastUpdateFrame: 0,
      isVisible: true,
      screenRadius: baseRadius,
      hitBoxRadius: hitBoxRadius,
    };

    return enhanced;
  }, [viewState.nodeSize, viewState.zoom]);

  // Create enhanced edge from graph edge
  const createEnhancedEdge = useCallback((edge: GraphEdge, nodes: Map<string, EnhancedGraphNode>): EnhancedGraphEdge | null => {
    const sourceNode = nodes.get(edge.source);
    const targetNode = nodes.get(edge.target);

    // Skip edges where source or target nodes don't exist
    if (!sourceNode || !targetNode) {
      console.warn(`Skipping edge ${edge.id}: missing nodes (source: ${edge.source}, target: ${edge.target})`);
      return null;
    }

    const enhanced: EnhancedGraphEdge = {
      id: edge.id,
      weight: edge.weight,
      type: edge.type,
      strength: edge.strength,
      color: edge.color,
      opacity: edge.opacity,
      distance: edge.distance,
      source: sourceNode,
      target: targetNode,
      sourceNode,
      targetNode,
      lodLevel: 0,
      lastUpdateFrame: 0,
      isVisible: true,
      screenWidth: Math.max(PERFORMANCE_THRESHOLDS.MIN_EDGE_WIDTH, edge.weight * PERFORMANCE_THRESHOLDS.MAX_EDGE_WIDTH),
    };

    return enhanced;
  }, []);

  // Create PIXI node graphics
  const createPixiNode = useCallback((node: EnhancedGraphNode): PIXI.Container => {
    const container = new PIXI.Container();
    container.eventMode = 'static';
    container.cursor = 'pointer';

    // Define small, constant hit area for the container
    // CRITICAL: Keep hit radius small to prevent zoom targeting wrong location
    const visualRadius = node.screenRadius || DEFAULT_CONFIG.graph.defaultRadius;
    const hitRadius = visualRadius + 4; // Small constant for easier clicking
    node.hitBoxRadius = hitRadius; // Store for future updates
    container.hitArea = new PIXI.Circle(0, 0, hitRadius);

    // Visual debugging for hit areas (optional, can be enabled for testing)
    if ((window as any).DEBUG_HIT_AREAS) {
      const hitAreaDebug = new PIXI.Graphics();
      hitAreaDebug.circle(0, 0, hitRadius);
      hitAreaDebug.setStrokeStyle({ width: 1, color: COLOR_SCHEMES.label.error, alpha: 0.3 });
      hitAreaDebug.stroke();
      container.addChild(hitAreaDebug);
    }

    // Debug: Log container setup (DISABLED for performance)
    // console.log(`[Node Setup] Creating node ${node.id} - eventMode: ${container.eventMode}, cursor: ${container.cursor}, visual radius: ${visualRadius}, hit radius: ${hitRadius}`);

    // Main circle - use sprite or graphics based on mode (2025 optimization)
    let circle: PIXI.Graphics | PIXI.Sprite;

    if (useSpriteMode && textureAtlasRef.current) {
      // SPRITE MODE: Use pre-generated texture for better batching
      const color = getNodeColor(node);
      const texture = textureAtlasRef.current.generateNodeTexture(color, visualRadius, getNodeRing(node));
      circle = new PIXI.Sprite(texture);
      circle.anchor.set(0.5);
      circle.eventMode = 'none';
      // console.log(`[Sprite Mode] Created sprite node ${node.id}`); // DISABLED: Excessive logging
    } else {
      // GRAPHICS MODE: Traditional dynamic drawing
      circle = new PIXI.Graphics();
      circle.eventMode = 'none';  // Important: let events pass through to container
    }

    container.addChild(circle);

    // Create combined label - direct creation (no pooling)
    let combinedLabel!: PIXI.Text;

    // Create multi-line, multi-color label with container
    const artistText = node.artist || node.track?.artist || node.metadata?.artist || '–'; // missing value: en dash (design-system/01-writing.md)
    const fullTitleText = node.title || node.track?.name || node.metadata?.title || node.metadata?.label || node.label || '–'; // missing value: en dash

    // Extract remix info from title (common patterns)
    // Matches: (Extended Mix), [Radio Edit], - Laidback Luke Remix, etc.
    const remixMatch = fullTitleText.match(/[\(\[](.+?(?:mix|remix|edit|version|dub|vip|rework|bootleg|flip)[^\)\]]*?)[\)\]]|[\-–]\s*(.+?(?:mix|remix|edit|version|dub|vip|rework|bootleg|flip).*)$/i);
    let remixText = remixMatch ? (remixMatch[1] || remixMatch[2] || '').trim() : '';

    // Also check track metadata for explicit remix field
    if (!remixText && node.track?.metadata?.remix) {
      remixText = node.track.metadata.remix;
    }

    // Clean title: remove remix info from title display
    let titleText = fullTitleText;
    if (remixText) {
      // Remove the remix part from title for cleaner display
      titleText = fullTitleText.replace(/[\(\[](.+?(?:mix|remix|edit|version|dub|vip|rework|bootleg|flip)[^\)\]]*?)[\)\]]|[\-–]\s*(.+?(?:mix|remix|edit|version|dub|vip|rework|bootleg|flip).*)$/i, '').trim();
    }

    // Year is already extracted by data loader to node.year
    let yearText: string | number = node.year || node.track?.year || '';

    // Handle full dates - extract just the year
    if (yearText) {
      const yearStr = yearText.toString();
      if (yearStr.length > 4) {
        const yearMatch = yearStr.match(/(\d{4})/);
        yearText = yearMatch ? yearMatch[1] : yearStr;
      }
    }

    const hasError = artistText.includes('ERROR') || titleText.includes('ERROR');

    // DEBUG: Log node data occasionally to see what's available
    if (Math.random() < 0.01) { // Log 1% of nodes
      debugLog('Node label data:', {
        id: node.id.substring(0, 20),
        artist: artistText,
        title: titleText,
        remix: remixText,
        year: yearText,
        fullTitle: fullTitleText,
        hasTrack: !!node.track,
      });

      // Log full node structure to understand data shape
      debugLog('Full node object:', {
        id: node.id,
        type: node.type,
        label: node.label,
        artist: node.artist,
        title: node.title,
        year: node.year,
        metadata: node.metadata,
        track: node.track ? {
          name: node.track.name,
          artist: node.track.artist,
          year: node.track.year,
          metadata: node.track.metadata,
          allFields: Object.keys(node.track),
        } : null,
        allNodeFields: Object.keys(node),
      });
    }

    const pillMaxW = cssNumber('gx-pill-max-w') ?? 140;
    const bodyFamily = cssString('font-body', LABEL_FONT), dataFamily = cssString('font-data', DATA_FONT);
    const artistFontPx = tokenFontPx('fs-caption', 12), titleFontPx = tokenFontPx('fs-data-s', 11), keyFontPx = Math.max(10, titleFontPx - 1);
    const fitTextToPx = (txt: PIXI.Text, raw: string, maxPx: number) => {
      const candidate = truncatePillText(raw, maxPx, 6.2, 40);
      txt.text = candidate;
      let chars = candidate.replace(/…$/, '').length;
      while (txt.width > maxPx && chars > 4) {
        chars -= 2;
        txt.text = `${raw.slice(0, chars).trimEnd()}…`;
      }
    };

    const rawKey = extractNodeRawKey(node), initialCode = rawKey ? SN.camelot(rawKey) : null, badgeStr = initialCode ?? '–';
    const pillRoot = new PIXI.Container(), pillInner = new PIXI.Container(), pillBg = new PIXI.Graphics(), keyBg = new PIXI.Graphics();
    pillRoot.eventMode = 'none';
    pillRoot.visible = false;
    pillInner.eventMode = 'none';
    const keyText = new PIXI.Text({
      text: badgeStr, style: { fontFamily: dataFamily, fontSize: keyFontPx, fontWeight: '600', fill: initialCode ? COLOR_SCHEMES.label.fill : COLOR_SCHEMES.label.muted },
    });
    keyText.anchor.set(0.5, 0.5);
    const keyChipW = Math.max(22, Math.ceil(keyText.width) + 8), keyChipH = Math.max(15, Math.ceil(keyText.height) + 2);

    const artistLabel = new PIXI.Text({
      text: '', style: { fontFamily: bodyFamily, fontSize: artistFontPx, fontWeight: '600', fill: hasError ? COLOR_SCHEMES.label.error : COLOR_SCHEMES.label.fill },
    });
    artistLabel.label = 'label-artist';
    fitTextToPx(artistLabel, artistText, Math.max(82, pillMaxW - keyChipW - 6));

    const titleLine = [titleText, remixText ? `(${remixText})` : '', yearText ? `· ${yearText}` : ''].filter(Boolean).join(' ');
    const titleLabel = new PIXI.Text({
      text: '', style: { fontFamily: bodyFamily, fontSize: titleFontPx, fontWeight: '400', fill: hasError ? COLOR_SCHEMES.label.error : COLOR_SCHEMES.label.secondary },
    });
    titleLabel.label = 'label-title';
    fitTextToPx(titleLabel, titleLine, pillMaxW);

    const line1H = Math.max(Math.ceil(artistLabel.height), keyChipH), line2H = Math.ceil(titleLabel.height);
    const hoodWidth = Math.min(pillMaxW + 6, Math.max(Math.ceil(artistLabel.width) + 6 + keyChipW, Math.ceil(titleLabel.width))) + PILL_PAD_X * 2;
    const libWidth = Math.min(pillMaxW, Math.max(Math.ceil(artistLabel.width), Math.ceil(titleLabel.width))) + PILL_PAD_X * 2;
    const pillHeight = PILL_PAD_Y * 2 + line1H + PILL_LINE_GAP + line2H;
    artistLabel.position.set(PILL_PAD_X, PILL_PAD_Y + (line1H - artistLabel.height) / 2);
    titleLabel.position.set(PILL_PAD_X, PILL_PAD_Y + line1H + PILL_LINE_GAP);
    pillInner.addChild(pillBg, artistLabel, titleLabel, keyBg, keyText);
    pillRoot.addChild(pillInner);
    labelsContainerRef.current?.addChild(pillRoot);

    node.labelWidth = hoodWidth;
    combinedLabel = new PIXI.Text({ text: `${artistText} - ${titleText}`, style: { fontFamily: bodyFamily, fontSize: artistFontPx, fill: COLOR_SCHEMES.label.fill } });
    combinedLabel.visible = false;

    node.pixiNode = container;
    node.pixiCircle = circle;
    node.pixiLabel = combinedLabel;
    node.pixiPill = {
      container: pillRoot, inner: pillInner, bg: pillBg, artist: artistLabel, title: titleLabel,
      keyBg, keyText, hasError, hoodWidth, libWidth, height: pillHeight, line1H, keyChipW, keyChipH, styleKey: '',
    };

    // Enhanced interaction handlers with 2025 best practices
    const nodeId = node.id;

    // Store interaction state
    // CRITICAL FIX: Removed local isSelected - always query global store instead
    let isDragging = false;
    let dragStartPosition = { x: 0, y: 0 };
    let lastClickTime = 0;
    let isPointerDown = false;

    // CRITICAL FIX: Use pointerdown/pointerup for reliable click detection
    // This ensures clicks work even during animations
    container.on('pointerdown', (event) => {
      // console.log(`[Event Triggered] pointerdown → node ${nodeId}`); // DISABLED: Excessive logging
      isPointerDown = true;
      const now = Date.now();

      // Store drag start position for drag detection
      dragStartPosition = { x: event.globalX, y: event.globalY };
      isDragging = false;

      // Visual feedback - immediate response
      if (circle) {
        const originalTint = circle.tint;
        circle.tint = NO_TINT;
        setTimeout(() => {
          if (circle) circle.tint = originalTint;
        }, 100);
      }

      event.stopPropagation();
    });

    container.on('pointerup', (event) => {
      // console.log(`[Event Triggered] pointerup → node ${nodeId}`); // DISABLED: Excessive logging

      if (!isPointerDown) return;
      isPointerDown = false;

      // Calculate drag distance to differentiate click from drag
      const dragDistance = Math.sqrt(
        Math.pow(event.globalX - dragStartPosition.x, 2) +
        Math.pow(event.globalY - dragStartPosition.y, 2)
      );

      // Only process as click if minimal movement (< 5 pixels)
      if (dragDistance < 5) {
        processNodeClick(event, nodeId, node);
      }
      // Drag ignored - no need to log this common event

      if (draggedNodeIdRef.current === nodeId) { draggedNodeIdRef.current = null; frameRef.current++; }
      isDragging = false;
      event.stopPropagation();
    });

    container.on('pointerupoutside', () => {
      isPointerDown = false;
      if (draggedNodeIdRef.current === nodeId) { draggedNodeIdRef.current = null; frameRef.current++; }
      isDragging = false;
    });

    container.on('pointermove', (event) => {
      if (!isPointerDown) return;

      const dragDistance = Math.sqrt(
        Math.pow(event.globalX - dragStartPosition.x, 2) +
        Math.pow(event.globalY - dragStartPosition.y, 2)
      );

      if (dragDistance > 3 && !isDragging) {
        isDragging = true;
        draggedNodeIdRef.current = nodeId;
        frameRef.current++;
      }

      // CRITICAL FIX: Prevent D3 zoom pan from activating when dragging a node
      event.stopPropagation();
    });

    // Enhanced hover handling with visual feedback
    container.on('pointerenter', (event) => {
      // console.log(`[Event Triggered] pointerenter → node ${nodeId}`); // DISABLED: Excessive logging

      if (graph?.setHoveredNode && !isDragging) {
        graph.setHoveredNode(nodeId);

        // CRITICAL FIX: Query current selection state from global store
        const isCurrentlySelected = useStore.getState().viewState.selectedNodes.has(nodeId);

        // Visual feedback for hover (only if not selected)
        // The hover ring is drawn by updateNodeVisuals from the store state
        if (circle && !isCurrentlySelected) {
          circle.tint = NO_TINT;
        }
      }

      // Prevent event from bubbling to D3 zoom handler
      event.stopPropagation();
    });

    container.on('pointerleave', (event) => {
      // console.log(`[Event Triggered] pointerleave → node ${nodeId}`); // DISABLED: Excessive logging

      if (graph?.setHoveredNode) {
        graph.setHoveredNode(null);

        // CRITICAL FIX: Query current selection state from global store
        const isCurrentlySelected = useStore.getState().viewState.selectedNodes.has(nodeId);

        // Reset visual state based on current selection
        if (circle) {
          circle.tint = NO_TINT; // rings come from updateNodeVisuals
        }
      }

      // Prevent event from bubbling to D3 zoom handler
      event.stopPropagation();
    });

    // Enhanced right-click context menu
    container.on('rightclick', (event) => {
      // console.log(`[Event Triggered] rightclick → node ${nodeId}`); // DISABLED: Excessive logging
      event.preventDefault();
      event.stopPropagation();

      // Call the parent handler if provided
      if (onTrackRightClick && node.track) {
        // Convert PIXI global coordinates to DOM coordinates
        // PIXI's event.global is relative to the canvas
        const canvas = event.target.parent?.parent as any;
        const canvasRect = canvas?.view?.getBoundingClientRect?.();

        if (canvasRect) {
          const domX = canvasRect.left + event.globalX;
          const domY = canvasRect.top + event.globalY;
          onTrackRightClick(node.track, { x: domX, y: domY });
        } else {
          // Fallback to global coordinates if canvas rect not available
          onTrackRightClick(node.track, { x: event.globalX, y: event.globalY });
        }
      }

      // Show context menu with node information
      handleNodeRightClick(nodeId, event);
    });

    // Main click processing function
    const processNodeClick = (event: any, nodeId: string, node: EnhancedGraphNode) => {
      const now = Date.now();

      // Debounce rapid clicks
      if (now - lastClickTime < 150) {
        return;
      }
      lastClickTime = now;

      const isCtrlClick = event.ctrlKey || event.metaKey;
      const isShiftClick = event.shiftKey;

      // Handle different interaction modes
      switch (viewState.selectedTool) {
        case 'select':
          // CRITICAL FIX: Read current selection state directly from global store
          const isCurrentlySelected = useStore.getState().viewState.selectedNodes.has(nodeId);

          if (isCtrlClick) {
            // Multi-select: toggle this node based on its actual current state
            graph.toggleNodeSelection(nodeId);
          } else if (isShiftClick) {
            // Range select: select all nodes in bounding box between last selected and this one
            const selectedNodes = useStore.getState().viewState.selectedNodes;
            const lastSelectedId = Array.from(selectedNodes).pop();

            if (lastSelectedId && lastSelectedId !== nodeId) {
              const lastNode = enhancedNodesRef.current.get(lastSelectedId);
              const currentNode = enhancedNodesRef.current.get(nodeId);

              if (lastNode && currentNode && lastNode.x !== undefined && lastNode.y !== undefined &&
                  currentNode.x !== undefined && currentNode.y !== undefined) {
                // Calculate bounding box
                const minX = Math.min(lastNode.x, currentNode.x);
                const maxX = Math.max(lastNode.x, currentNode.x);
                const minY = Math.min(lastNode.y, currentNode.y);
                const maxY = Math.max(lastNode.y, currentNode.y);

                // Select all nodes within bounding box
                enhancedNodesRef.current.forEach((n) => {
                  if (n.x !== undefined && n.y !== undefined &&
                      n.x >= minX && n.x <= maxX &&
                      n.y >= minY && n.y <= maxY) {
                    graph.selectNode(n.id); // Force select
                  }
                });

                debugLog(`Range selected ${useStore.getState().viewState.selectedNodes.size} nodes`);
              } else {
                // Fallback: just select both nodes
                graph.selectNode(nodeId);
              }
            } else {
              // No last selected node, just select this one
              graph.selectNode(nodeId);
            }
          } else {
            // Single select: clear others ONLY if this node isn't the only one selected
            if (!isCurrentlySelected || useStore.getState().viewState.selectedNodes.size > 1) {
              graph.clearSelection?.();
              graph.toggleNodeSelection(nodeId);
            }
          }

          // CRITICAL FIX: Update visual state based on fresh store query
          const newSelectionState = useStore.getState().viewState.selectedNodes.has(nodeId);
          if (circle) {
            circle.tint = NO_TINT; // the selected ring comes from updateNodeVisuals
          }

          focusAfterSeatRef.current = nodeId;
          if (onTrackSelectRef.current) onTrackSelectRef.current(node.track ?? trackFromNode(node));
          break;

        case 'path':
          if (!pathfindingState.startTrackId) {
            pathfinding.setStartTrack(nodeId);
          } else if (!pathfindingState.endTrackId && nodeId !== pathfindingState.startTrackId) {
            pathfinding.setEndTrack(nodeId);
          } else {
            pathfinding.addWaypoint(nodeId);
          }
          break;

        case 'setlist':
          // Add track to setlist when clicking node in setlist mode
          if (node?.track) {
            useStore.getState().setlist.addTrackToSetlist(node.track);
            debugLog('Added to setlist:', node.track.name);
          }
          break;

        default:
      }
    };

    // Enhanced debugging - log all attached event listeners (DISABLED for performance)
    // console.log(`[Events Attached] Node ${node.id}:`, {
    //   pointerdown: container.listenerCount('pointerdown'),
    //   pointerup: container.listenerCount('pointerup'),
    //   pointermove: container.listenerCount('pointermove'),
    //   pointerenter: container.listenerCount('pointerenter'),
    //   pointerleave: container.listenerCount('pointerleave'),
    //   rightclick: container.listenerCount('rightclick'),
    //   eventMode: container.eventMode,
    //   cursor: container.cursor,
    //   hitArea: container.hitArea ? `Circle(r=${(container.hitArea as PIXI.Circle).radius})` : 'none'
    // });

    return container;
  }, [extractNodeRawKey, graph, pathfinding, viewState, pathfindingState, useSpriteMode, getNodeColor, getNodeRing]);

  // Create PIXI edge graphics
  const createPixiEdge = useCallback((edge: EnhancedGraphEdge): PIXI.Graphics => {
    const graphics = new PIXI.Graphics();
    edge.pixiEdge = graphics;
    return graphics;
  }, []);

  const updateNodeVisuals = useCallback((node: EnhancedGraphNode, lodLevel: number, anchorRawKey: string | null) => {
    if (!node.pixiNode || !node.pixiCircle || !node.pixiLabel) return;

    const zoomK = Math.max(1e-4, currentTransformRef.current?.k ?? 1);
    const worldRadius = dampenedNodeWorldRadius(node.screenRadius || DEFAULT_CONFIG.graph.defaultRadius, zoomK);
    const targetScreenRadius = Math.max(1.5, worldRadius * zoomK), dpr = Math.min(2, window.devicePixelRatio || 1);
    const color = getNodeColor(node), alpha = lodLevel > 1 ? 0.5 : node.opacity || 1;
    node.pixiNode.position.set(node.x || 0, node.y || 0);

    const ring = getNodeRing(node);
    const rimInfo = resolveCamelotRim(extractNodeRawKey(node), anchorRawKey, viewRef.current, node.id === anchorRef.current);
    const camelotRim = rimInfo.showRim ? { color: COLOR_SCHEMES.compat[rimInfo.token], width: cssNumber('gx-camelot-rim-w') ?? 2 } : null;

    if (node.pixiCircle instanceof PIXI.Sprite) {
      if (textureAtlasRef.current) {
        const texture = textureAtlasRef.current.generateNodeTexture(color, targetScreenRadius, ring, camelotRim, dpr);
        if (node.pixiCircle.texture !== texture) node.pixiCircle.texture = texture;
      }
      node.pixiCircle.scale.set(1 / (zoomK * dpr));
      node.pixiCircle.tint = NO_TINT;
      node.pixiCircle.alpha = alpha;
    } else {
      const g = node.pixiCircle;
      g.clear();
      if (camelotRim) {
        g.circle(0, 0, worldRadius + (ring ? ring.gap + ring.width / 2 + 2.5 : 3) / zoomK);
        g.setStrokeStyle({ width: camelotRim.width / zoomK, color: camelotRim.color, alpha });
        g.stroke();
      }
      if (ring) {
        g.circle(0, 0, worldRadius + ring.gap / zoomK);
        g.setStrokeStyle({ width: ring.width / zoomK, color: ring.color, alpha });
        g.stroke();
      }
      g.circle(0, 0, worldRadius);
      g.fill({ color: color ?? COLOR_SCHEMES.canvas, alpha });
      g.setStrokeStyle({ width: 1.5 / zoomK, color: color === null ? COLOR_SCHEMES.node.default : COLOR_SCHEMES.node.outline, alpha });
      g.stroke();
    }
    node.pixiLabel.visible = false;
  }, [extractNodeRawKey, getNodeColor, getNodeRing]);

  // Update edge visual appearance
  const updateEdgeVisuals = useCallback((edge: EnhancedGraphEdge, lodLevel: number) => {
    if (!edge.pixiEdge || !edge.sourceNode || !edge.targetNode) {
      return;
    }
    if (typeof edge.sourceNode.x !== 'number' || typeof edge.sourceNode.y !== 'number' ||
        typeof edge.targetNode.x !== 'number' || typeof edge.targetNode.y !== 'number') {
      return;
    }

    // Check if this edge is part of the calculated path
    const sourceId = typeof edge.source === 'object' ? edge.source.id : edge.source;
    const targetId = typeof edge.target === 'object' ? edge.target.id : edge.target;

    const isPathEdge = pathfindingState.currentPath?.path.some((p, i) => {
      const next = pathfindingState.currentPath!.path[i + 1];
      return next && (
        (p.track.id === sourceId && next.track.id === targetId) ||
        (p.track.id === targetId && next.track.id === sourceId)
      );
    });

    const zoomK = Math.max(1e-4, currentTransformRef.current?.k ?? 1), activeView = viewRef.current;
    const bands = edgeBandsRef.current ??= edgeBandStyles();
    const bandIndex = edgeBandOf(edge.weight ?? 0, mostWeightRef.current), band = bands[bandIndex - 1];
    const ctx = frameFocusRef.current, vis = ctx.edges.get(edge);
    if (vis && !vis.show && !isPathEdge) {
      edge.pixiEdge.visible = false;
      edge.isVisible = false;
      return;
    }
    const focused = Boolean(vis?.focus);
    const color = isPathEdge ? COLOR_SCHEMES.edge.path : focused ? COLOR_SCHEMES.edge.selected : getEdgeColor(edge);
    const dim = edgeDimRef.current ??= (cssNumber('graph-edge-dim') ?? EDGE_DIM);
    const style = resolveScreenEdgeStyle({
      view: activeView, band: bandIndex, bandWidth: band.width, bandAlpha: band.alpha, zoom: zoomK,
      edgeType: edge.type, isPath: Boolean(isPathEdge), focused, anyFocus: ctx.focus.size > 0, dim, lodLevel,
      libWidthMin: cssNumber('gx-lib-edge-w-min') ?? 0.75, libWidthMax: cssNumber('gx-lib-edge-w-max') ?? 1.25,
      libAlphaMin: cssNumber('gx-lib-edge-op-min') ?? 0.1, libAlphaMax: cssNumber('gx-lib-edge-op-max') ?? 0.2,
    });
    edge.pixiEdge.zIndex = style.zOrder + Math.min(9, ((edge.weight ?? 0) / Math.max(1, mostWeightRef.current)) * 9);

    const rimPadWorld = activeView === 'neighbourhood' ? 4 / zoomK : 1.5 / zoomK;
    const sourceBase = edge.sourceNode.screenRadius || viewState.nodeSize || DEFAULT_CONFIG.graph.defaultRadius;
    const targetBase = edge.targetNode.screenRadius || viewState.nodeSize || DEFAULT_CONFIG.graph.defaultRadius;
    const sourceRadius = dampenedNodeWorldRadius(sourceBase, zoomK) + (edge.sourceNode.id === anchorRef.current ? 1.5 / zoomK : rimPadWorld);
    const targetRadius = dampenedNodeWorldRadius(targetBase, zoomK) + (edge.targetNode.id === anchorRef.current ? 1.5 / zoomK : rimPadWorld);

    const s = { x: edge.sourceNode.x, y: edge.sourceNode.y }, t = { x: edge.targetNode.x, y: edge.targetNode.y };
    const radial = activeView === 'neighbourhood' && isRadialLink(sourceId, targetId, anchorRef.current);
    const control = radial ? null : linkCurveControl(s, t, activeView === 'library' ? (islandCentreRef.current.get(sourceId) ?? { x: 0, y: 0 }) : { x: 0, y: 0 });
    const ends = trimmedEnds(s, t, control, sourceRadius, targetRadius);
    if (!ends) { edge.pixiEdge.clear(); return; }

    const startX = ends.start.x, startY = ends.start.y, endX = ends.end.x, endY = ends.end.y;
    const positionsChanged =
      edge.lastSourceX === undefined || edge.lastSourceY === undefined || edge.lastTargetX === undefined || edge.lastTargetY === undefined ||
      Math.abs(startX - edge.lastSourceX) > 0.08 || Math.abs(startY - edge.lastSourceY) > 0.08 ||
      Math.abs(endX - edge.lastTargetX) > 0.08 || Math.abs(endY - edge.lastTargetY) > 0.08 ||
      edge.lastCurved !== Boolean(control) || edge.lastPathState !== isPathEdge || edge.lastColor !== color ||
      edge.lastAlpha !== style.alpha || edge.lastEdgeType !== edge.type || edge.lastViewMode !== activeView ||
      edge.lastWorldWidth === undefined || Math.abs(style.worldWidth - edge.lastWorldWidth) > Math.max(1e-4, style.worldWidth * 0.015);

    if (positionsChanged) {
      const g = edge.pixiEdge;
      g.clear();
      if (style.doubleGapScreen !== null) {
        const chordDx = endX - startX, chordDy = endY - startY, chordLen = Math.hypot(chordDx, chordDy) || 1;
        const off = (style.doubleGapScreen / 2) / zoomK, nx = (-chordDy / chordLen) * off, ny = (chordDx / chordLen) * off;
        g.setStrokeStyle({ width: Math.max(1, style.screenWidth / 2) / zoomK, color, alpha: style.alpha, cap: style.cap, join: 'round' });
        for (const sign of [-1, 1]) {
          g.moveTo(startX + nx * sign, startY + ny * sign);
          if (control) g.quadraticCurveTo(control.x + nx * sign, control.y + ny * sign, endX + nx * sign, endY + ny * sign);
          else g.lineTo(endX + nx * sign, endY + ny * sign);
        }
        g.stroke();
      } else if (style.dashScreen !== null) {
        const segs = sampleEdgeDashSegments(ends.start, ends.end, control, style.dashScreen[0] / zoomK, style.dashScreen[1] / zoomK);
        g.setStrokeStyle({ width: style.worldWidth, color, alpha: style.alpha, cap: style.cap, join: 'round' });
        for (const [p0, p1] of segs) { g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); }
        g.stroke();
      } else {
        g.setStrokeStyle({ width: style.worldWidth, color, alpha: style.alpha, cap: style.cap, join: 'round' });
        g.moveTo(startX, startY);
        if (control) g.quadraticCurveTo(control.x, control.y, endX, endY);
        else g.lineTo(endX, endY);
        g.stroke();
      }
      edge.lastSourceX = startX; edge.lastSourceY = startY; edge.lastTargetX = endX; edge.lastTargetY = endY;
      edge.lastCurved = Boolean(control); edge.lastPathState = isPathEdge; edge.lastColor = color;
      edge.lastAlpha = style.alpha; edge.lastWorldWidth = style.worldWidth; edge.lastEdgeType = edge.type; edge.lastViewMode = activeView;
    }

    // DEBUG: Edge rendering logging disabled (too noisy)
    // if (Math.random() < 0.001) { // Log ~0.1% of edges to avoid spam
    //   console.log('Edge rendered:', {
    //     id: edge.id,
    //     width: screenWidth,
    //     color: color.toString(16),
    //     alpha: alpha,
    //     from: { x: edge.sourceNode.x, y: edge.sourceNode.y },
    //     to: { x: edge.targetNode.x, y: edge.targetNode.y },
    //     visible: edge.pixiEdge.visible
    //   });
    // }

    edge.lodLevel = lodLevel;
    edge.lastUpdateFrame = frameRef.current;
  }, [getEdgeColor, viewState, pathfindingState]);

  // "Now" tag above the now-playing track (GraphStyles, Node states): 30 x 14, `now` fill, `on-brand` 700 text,
  // drawn in the labels layer above every node. No pulse (MOT-010).
  // Neighbourhood ring guides (GraphStyles DATA-169, DATA-338, DATA-347): one faint dashed ellipse per link step that
  // holds a seated track, round the anchor's seat, stroked `line` 1 px dashed 2 4 on screen; none in Whole library.
  const updateRingGuides = useCallback(() => {
    const g = ringGuideGfxRef.current;
    if (!g || g.destroyed) return;
    const seats: Array<{ x: number; y: number; ring: number }> = [];
    enhancedNodesRef.current.forEach((n) => { if (n.seat && (n.isVisible || n.seat.ring === 0)) seats.push(n.seat); });
    const { centre, rings } = ringGuides(seats, viewRef.current, ringSpacing());
    const zoomK = Math.max(1e-4, currentTransformRef.current?.k ?? 1);
    const key = `${themeGenRef.current}|${zoomK.toFixed(4)}|${centre.x},${centre.y}|${rings.map((r) => r.ring).join(',')}`;
    if (key === ringGuideKeyRef.current) return;
    ringGuideKeyRef.current = key;
    g.clear();
    if (!rings.length) return;
    const on = RING_GUIDE_DASH.on / zoomK, off = RING_GUIDE_DASH.off / zoomK;
    rings.forEach((r) => ellipseDashes(centre, r.rx, r.ry, on, off).forEach(([a, b]) => { g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); }));
    g.stroke({ color: tokenHex('line'), width: RING_GUIDE_DASH.width / zoomK, cap: 'butt' });
  }, []);

  const updateTraversalOverlays = useCallback(() => {
    const layer = edgesContainerRef.current;
    if (!layer) return;
    const ensureGfx = (ref: React.MutableRefObject<PIXI.Graphics | null>, label: string, zIndex: number) => {
      let g = ref.current;
      if (!g || g.destroyed || g.parent !== layer) { g = new PIXI.Graphics(); g.label = label; g.eventMode = 'none'; layer.addChild(g); ref.current = g; }
      g.zIndex = zIndex;
      return g;
    };
    const zoomK = Math.max(1e-4, currentTransformRef.current?.k ?? 1), activeView = viewRef.current, rimPad = activeView === 'neighbourhood' ? 4 / zoomK : 1.5 / zoomK;
    const resolveEnds = (a: EnhancedGraphNode, b: EnhancedGraphNode, direct: boolean) => {
      if (typeof a.x !== 'number' || typeof a.y !== 'number' || typeof b.x !== 'number' || typeof b.y !== 'number') return null;
      const rA = dampenedNodeWorldRadius(a.screenRadius || viewState.nodeSize || DEFAULT_CONFIG.graph.defaultRadius, zoomK) + (a.id === anchorRef.current ? 1.5 / zoomK : rimPad);
      const rB = dampenedNodeWorldRadius(b.screenRadius || viewState.nodeSize || DEFAULT_CONFIG.graph.defaultRadius, zoomK) + (b.id === anchorRef.current ? 1.5 / zoomK : rimPad);
      const s = { x: a.x, y: a.y }, t = { x: b.x, y: b.y }, radial = !direct || (activeView === 'neighbourhood' && isRadialLink(a.id, b.id, anchorRef.current));
      const control = radial ? null : linkCurveControl(s, t, activeView === 'library' ? (islandCentreRef.current.get(a.id) ?? { x: 0, y: 0 }) : { x: 0, y: 0 });
      const ends = trimmedEnds(s, t, control, rA, rB);
      return ends ? { start: ends.start, end: ends.end, control } : null;
    };
    const hGfx = ensureGfx(historyGraphicsRef, 'history-polyline', 2400);
    hGfx.clear();
    const seatedIds = new Set<string>(), linkedPairs = new Set<string>();
    enhancedNodesRef.current.forEach((n) => { if (n.seat && n.isVisible) seatedIds.add(n.id); });
    enhancedEdgesRef.current.forEach((e) => {
      const sId = typeof e.source === 'object' ? e.source.id : e.source, tId = typeof e.target === 'object' ? e.target.id : e.target;
      linkedPairs.add(sId < tId ? `${sId}|${tId}` : `${tId}|${sId}`);
    });
    const historySegs = viewState.showEdges ? buildHistoryPolylineSegments(trailRef.current, seatedIds, (a, b) => linkedPairs.has(a < b ? `${a}|${b}` : `${b}|${a}`)) : [];
    hGfx.visible = historySegs.length > 0;
    for (const seg of historySegs) {
      const nA = enhancedNodesRef.current.get(seg.fromId), nB = enhancedNodesRef.current.get(seg.toId);
      const geom = nA && nB ? resolveEnds(nA, nB, seg.directLink) : null;
      if (!geom) continue;
      const color = COLOR_SCHEMES.edge.path, worldW = seg.screenWidth / zoomK;
      if (seg.directLink) {
        hGfx.setStrokeStyle({ width: worldW, color, alpha: seg.alpha, cap: 'round', join: 'round' });
        hGfx.moveTo(geom.start.x, geom.start.y);
        if (geom.control) hGfx.quadraticCurveTo(geom.control.x, geom.control.y, geom.end.x, geom.end.y); else hGfx.lineTo(geom.end.x, geom.end.y);
        hGfx.stroke();
      } else {
        hGfx.setStrokeStyle({ width: worldW, color, alpha: seg.alpha * 0.85, cap: 'round', join: 'round' });
        for (const [p0, p1] of sampleEdgeDashSegments(geom.start, geom.end, geom.control, 6 / zoomK, 4 / zoomK)) { hGfx.moveTo(p0.x, p0.y); hGfx.lineTo(p1.x, p1.y); }
        hGfx.stroke();
      }
      const chev = computeEdgeChevron(geom.start, geom.end, geom.control, 0.56, 7 / zoomK);
      if (chev) {
        hGfx.setStrokeStyle({ width: Math.max(2, seg.screenWidth * 0.75) / zoomK, color, alpha: seg.alpha, cap: 'round', join: 'round' });
        hGfx.moveTo(chev[0].x, chev[0].y); hGfx.lineTo(chev[1].x, chev[1].y); hGfx.lineTo(chev[2].x, chev[2].y); hGfx.stroke();
      }
    }
    const pGfx = ensureGfx(pulseGraphicsRef, 'traversal-pulse', 2600);
    pGfx.clear();
    const activePulse = pulseRef.current;
    if (!activePulse || !viewState.showEdges) { pGfx.visible = false; return; }
    const pFrom = enhancedNodesRef.current.get(activePulse.pulse.fromId), pTo = enhancedNodesRef.current.get(activePulse.pulse.toId);
    const pGeom = pFrom && pTo ? resolveEnds(pFrom, pTo, true) : null;
    if (!pGeom) { pGfx.visible = false; return; }
    const pFrame = traversalPulseFrame(activePulse.pulse, performance.now(), pGeom.start, pGeom.end, pGeom.control, 9 / zoomK);
    if (pFrame.state === 'done') { pulseRef.current = null; pGfx.visible = false; return; }
    if (pFrame.state !== 'active') { pGfx.visible = false; return; }
    pGfx.visible = true;
    const pulseColor = activePulse.edge.lastColor ?? getEdgeColor(activePulse.edge), pulseW = Math.max(3, (activePulse.edge.lastWorldWidth ?? (2.5 / zoomK)) * zoomK + 1);
    for (const seg of pFrame.tailSegments) {
      pGfx.setStrokeStyle({ width: pulseW / zoomK, color: pulseColor, alpha: seg.alpha, cap: 'round', join: 'round' });
      pGfx.moveTo(seg.from.x, seg.from.y); pGfx.lineTo(seg.to.x, seg.to.y); pGfx.stroke();
    }
    if (pFrame.chevron) {
      pGfx.setStrokeStyle({ width: (pulseW + 0.5) / zoomK, color: pulseColor, alpha: 1, cap: 'round', join: 'round' });
      pGfx.moveTo(pFrame.chevron[0].x, pFrame.chevron[0].y); pGfx.lineTo(pFrame.chevron[1].x, pFrame.chevron[1].y); pGfx.lineTo(pFrame.chevron[2].x, pFrame.chevron[2].y); pGfx.stroke();
    }
  }, [getEdgeColor, viewState.nodeSize, viewState.showEdges]);

  const updateNowTag = useCallback(() => {
    const layer = labelsContainerRef.current;
    if (!layer) return;
    const id = nowPlayingRef.current;
    const node = id ? enhancedNodesRef.current.get(id) : undefined;
    let tag = nowTagRef.current;
    if (!node || !node.isVisible || typeof node.x !== 'number' || typeof node.y !== 'number') {
      if (tag) tag.container.visible = false;
      return;
    }
    if (!tag || tag.container.destroyed || tag.container.parent !== layer) {
      const container = new PIXI.Container();
      container.label = 'now-tag';
      container.eventMode = 'none';
      const bg = new PIXI.Graphics();
      const text = new PIXI.Text({ text: 'Now', style: { fontFamily: LABEL_FONT, fontSize: 11, fontWeight: '700', fill: tokenHex('on-brand') } });
      text.anchor.set(0.5, 0.5);
      container.addChild(bg, text);
      layer.addChild(container);
      tag = nowTagRef.current = { container, bg, text, schemes: null };
    }
    if (tag.schemes !== COLOR_SCHEMES) {
      // First draw or a theme change: repaint from the current tokens.
      tag.bg.clear();
      tag.bg.roundRect(-NOW_TAG.width / 2, -NOW_TAG.height / 2, NOW_TAG.width, NOW_TAG.height, NOW_TAG.radius);
      tag.bg.fill({ color: COLOR_SCHEMES.node.nowPlaying });
      tag.text.style.fill = tokenHex('on-brand');
      tag.schemes = COLOR_SCHEMES;
    }
    const zoomK = Math.max(1e-4, currentTransformRef.current?.k ?? 1);
    const screenRadius = Math.max(1.5, dampenedNodeWorldRadius(node.screenRadius || DEFAULT_CONFIG.graph.defaultRadius, zoomK) * zoomK);
    const ring = getNodeRing(node);
    tag.container.visible = true;
    tag.container.zIndex = 3000;
    tag.container.scale.set(1 / zoomK);
    tag.container.position.set(node.x, node.y + nowTagCentreY(screenRadius, ring?.gap ?? 0, ring?.width ?? 0) / zoomK);
  }, [getNodeRing]);

  const updateScreenLabels = useCallback((visibleNodes: EnhancedGraphNode[], anchorRawKey: string | null) => {
    if (!viewState.showLabels) {
      visibleNodes.forEach((n) => { if (n.pixiPill) n.pixiPill.container.visible = false; });
      return;
    }
    const transform = currentTransformRef.current, zoomK = Math.max(1e-4, transform?.k ?? 1), invZoom = 1 / zoomK;
    const panX = transform?.x ?? 0, panY = transform?.y ?? 0, vpWidth = viewportRef.current.width, vpHeight = viewportRef.current.height;
    const centerX = vpWidth / 2, centerY = vpHeight / 2, activeView = viewRef.current, isHood = activeView === 'neighbourhood';
    const anchorId = anchorRef.current, anchorNode = anchorId ? enhancedNodesRef.current.get(anchorId) : undefined;
    const toScreen = (wx: number, wy: number) => ({ x: wx * zoomK + panX + centerX, y: wy * zoomK + panY + centerY });
    const anchorScreen = toScreen(anchorNode?.x ?? 0, anchorNode?.y ?? 0);
    const tiers = labelTiers(), isDragging = isCanvasDraggingRef.current || draggedNodeIdRef.current !== null;
    const frameCtx = frameFocusRef.current, pillAlpha = cssNumber('gx-pill-alpha') ?? 0.88, keyAlpha = cssNumber('gx-pill-key-alpha') ?? 0.94, themeGen = themeGenRef.current;
    const hubIds = new Set([...visibleNodes].sort((a, b) => ((b.degreeCount ?? 0) - (a.degreeCount ?? 0)) || a.id.localeCompare(b.id)).slice(0, tiers.hubs).map((n) => n.id));

    const obstacles: ScreenBox[] = [], candidates: LabelCandidate[] = [];
    const metaById = new Map<string, {
      node: EnhancedGraphNode; pillPlace: RadialPillPlacement; rim: CamelotRimResolution;
      clearance: number; refScreen: { x: number; y: number } | null; sx: number; sy: number;
      isNow: boolean; isHoveredOrSelected: boolean; isPinned: boolean;
    }>();

    for (const node of visibleNodes) {
      const pill = node.pixiPill;
      if (!pill || typeof node.x !== 'number' || typeof node.y !== 'number') continue;
      const sx = node.x * zoomK + panX + centerX, sy = node.y * zoomK + panY + centerY;
      const rScreen = Math.max(1.5, dampenedNodeWorldRadius(node.screenRadius || DEFAULT_CONFIG.graph.defaultRadius, zoomK) * zoomK);
      const obsHalf = Math.max(2, rScreen - 2);
      obstacles.push({ x: sx - obsHalf, y: sy - obsHalf, width: obsHalf * 2, height: obsHalf * 2 });
      const isAnchor = node.id === anchorId, isNow = node.id === nowPlayingRef.current;
      const isHoveredOrSelected = viewState.selectedNodes.has(node.id) || viewState.hoveredNode === node.id;
      const isFocused = frameCtx.focus.has(node.id) || isNow || isHoveredOrSelected;
      const ring = getNodeRing(node), rim = resolveCamelotRim(extractNodeRawKey(node), anchorRawKey, activeView, isAnchor);
      if (isNow) {
        const tagCy = sy + nowTagCentreY(rScreen, ring?.gap ?? 0, ring?.width ?? 0);
        obstacles.push({ x: sx - NOW_TAG.width / 2, y: tagCy - NOW_TAG.height / 2, width: NOW_TAG.width, height: NOW_TAG.height });
      }
      const ringExtra = ring ? ring.gap + ring.width : 0;
      const clearance = rScreen + (rim.showRim ? (ring ? ringExtra + 4 : 5) : ringExtra) + 5;
      const pillW = isHood ? pill.hoodWidth : pill.libWidth;
      const isl = !isHood ? islandCentreRef.current.get(node.id) : undefined;
      const rawRef = isHood ? (isAnchor ? null : anchorScreen) : (isl ? toScreen(isl.x, isl.y) : anchorScreen);
      const refScreen = isNow && rawRef && sy - rawRef.y < -4 ? { x: sx, y: sy - 10 } : rawRef;
      const pillPlace = resolveRadialPillPlacement({ x: sx, y: sy }, refScreen, { width: pillW, height: pill.height }, clearance);
      const dragged = draggedNodeIdRef.current === node.id, isPinned = isFocused || isAnchor || dragged;
      metaById.set(node.id, { node, pillPlace, rim, clearance, refScreen, sx, sy, isNow, isHoveredOrSelected, isPinned });

      if (isPinned || ring !== null || shouldRenderNodeLabel({ zoom: zoomK, focused: isFocused, anchor: isAnchor, neighbour: frameCtx.neighbours.has(node.id), ring: node.seat?.ring ?? null, hub: hubIds.has(node.id), dragging: isDragging, dragged }, tiers)) {
        candidates.push({
          id: node.id, x: sx + pillPlace.boxX, y: sy + pillPlace.boxY, width: pillW, height: pill.height,
          degree: node.degreeCount ?? 0, priority: isHoveredOrSelected ? 30 : isPinned ? 20 : node.seat?.ring === 1 ? 10 : 0,
          pinned: isPinned, focused: isFocused, anchor: isAnchor, dragged,
        });
      }
    }

    const viewportBox: ScreenBox = { x: 0, y: 0, width: vpWidth, height: vpHeight };
    const accepted = cullCollidingLabels(candidates, {
      zoom: zoomK, dragging: isDragging, padding: PILL_COLLISION_PAD, tierLow: tiers.low, tierHigh: tiers.high,
      maxHubs: zoomK > tiers.high ? Number.POSITIVE_INFINITY : tiers.hubs, viewport: viewportBox, obstacles, collideAboveHigh: true,
    });
    const occupied = [...obstacles, ...candidates.filter((c) => accepted.has(c.id))];
    const chipCandidates: LabelCandidate[] = [], chipPlaces = new Map<string, RadialPillPlacement>();

    const stylePill = (pill: PillVisual, mode: 'full' | 'key', rim: CamelotRimResolution, isNow: boolean, isHoveredOrSelected: boolean) => {
      const borderRole = isNow ? 'now' : isHoveredOrSelected ? 'focus' : 'idle';
      const nextKey = `${mode}|${activeView}|${rim.token}|${rim.badgeText}|${borderRole}|${themeGen}`;
      if (pill.styleKey === nextKey) return;
      pill.styleKey = nextKey;
      if (pill.keyText.text !== rim.badgeText) pill.keyText.text = rim.badgeText;
      pill.keyText.style.fill = rim.code ? COLOR_SCHEMES.label.fill : COLOR_SCHEMES.label.muted;
      if (mode === 'key') {
        pill.artist.visible = false; pill.title.visible = false; pill.keyBg.visible = false; pill.keyText.visible = true;
        pill.bg.clear();
        pill.bg.roundRect(0, 0, pill.keyChipW, pill.keyChipH, 4);
        pill.bg.fill({ color: COLOR_SCHEMES.pill.bg, alpha: keyAlpha });
        pill.bg.setStrokeStyle({ width: 1.25, color: COLOR_SCHEMES.compat[rim.token], alpha: 0.95 });
        pill.bg.stroke();
        pill.keyText.position.set(pill.keyChipW / 2, pill.keyChipH / 2);
        return;
      }
      const pillW = isHood ? pill.hoodWidth : pill.libWidth;
      const borderColor = isNow ? COLOR_SCHEMES.node.nowPlaying : isHoveredOrSelected ? COLOR_SCHEMES.node.selected : COLOR_SCHEMES.pill.border;
      pill.artist.visible = true; pill.title.visible = true;
      pill.artist.style.fill = pill.hasError ? COLOR_SCHEMES.label.error : COLOR_SCHEMES.label.fill;
      pill.title.style.fill = pill.hasError ? COLOR_SCHEMES.label.error : COLOR_SCHEMES.label.secondary;
      pill.bg.clear();
      pill.bg.roundRect(0, 0, pillW, pill.height, PILL_RADIUS);
      pill.bg.fill({ color: COLOR_SCHEMES.pill.bg, alpha: pillAlpha });
      pill.bg.setStrokeStyle({ width: isNow || isHoveredOrSelected ? 1.5 : 1, color: borderColor, alpha: 0.95 });
      pill.bg.stroke();
      pill.keyBg.visible = isHood; pill.keyText.visible = isHood;
      if (isHood) {
        const kx = pillW - PILL_PAD_X - pill.keyChipW, ky = PILL_PAD_Y + (pill.line1H - pill.keyChipH) / 2;
        pill.keyBg.clear();
        pill.keyBg.roundRect(kx, ky, pill.keyChipW, pill.keyChipH, 4);
        pill.keyBg.fill({ color: COLOR_SCHEMES.pill.chipBg, alpha: keyAlpha });
        pill.keyBg.setStrokeStyle({ width: 1.25, color: COLOR_SCHEMES.compat[rim.token], alpha: 0.95 });
        pill.keyBg.stroke();
        pill.keyText.position.set(kx + pill.keyChipW / 2, ky + pill.keyChipH / 2);
      }
    };

    for (const [id, info] of metaById) {
      const pill = info.node.pixiPill!;
      if (accepted.has(id)) {
        stylePill(pill, 'full', info.rim, info.isNow, info.isHoveredOrSelected);
        pill.container.visible = true;
        pill.container.position.set(info.node.x ?? 0, info.node.y ?? 0);
        pill.container.scale.set(invZoom);
        pill.inner.position.set(info.pillPlace.boxX, info.pillPlace.boxY);
        pill.container.zIndex = info.isHoveredOrSelected ? 2200 : info.isPinned ? 1500 : 100 + (info.node.degreeCount ?? 0);
      } else if (isHood && !isDragging) {
        const cp = resolveRadialPillPlacement({ x: info.sx, y: info.sy }, info.refScreen, { width: pill.keyChipW, height: pill.keyChipH }, Math.max(4, info.clearance - 2));
        chipPlaces.set(id, cp);
        chipCandidates.push({ id, x: info.sx + cp.boxX, y: info.sy + cp.boxY, width: pill.keyChipW, height: pill.keyChipH, degree: info.node.degreeCount ?? 0 });
      } else {
        pill.container.visible = false;
      }
    }

    if (chipCandidates.length > 0) {
      const acceptedChips = cullCollidingLabels(chipCandidates, { dragging: isDragging, padding: 2, viewport: viewportBox, obstacles: occupied });
      for (const cc of chipCandidates) {
        const info = metaById.get(cc.id), cp = chipPlaces.get(cc.id);
        if (!info || !cp) continue;
        const pill = info.node.pixiPill!;
        if (acceptedChips.has(cc.id)) {
          stylePill(pill, 'key', info.rim, info.isNow, info.isHoveredOrSelected);
          pill.container.visible = true;
          pill.container.position.set(info.node.x ?? 0, info.node.y ?? 0);
          pill.container.scale.set(invZoom);
          pill.inner.position.set(cp.boxX, cp.boxY);
          pill.container.zIndex = 50 + (info.node.degreeCount ?? 0);
        } else {
          pill.container.visible = false;
        }
      }
    }
  }, [extractNodeRawKey, getNodeRing, viewState.selectedNodes, viewState.hoveredNode, viewState.showLabels]);

  // Focus context for this frame (GX4): spotlight focus = hovered and selected tracks; label focus adds now playing.
  // Link visibility (Weak links only where they help) and focus come from computeEdgeVisibility, recomputed only when
  // the focus, now playing or the link set changes.
  const updateFrameFocus = useCallback(() => {
    const vs = useStore.getState().viewState;
    const spotlight = new Set<string>(vs.selectedNodes);
    if (vs.hoveredNode) spotlight.add(vs.hoveredNode);
    const now = nowPlayingRef.current;
    const activeAnchor = anchorRef.current ?? now;
    const key = `${focusKey(spotlight)}|${activeAnchor ?? ''}|${enhancedEdgesRef.current.size}|${mostWeightRef.current}`;
    const ctx = frameFocusRef.current;
    if (ctx.key === key) return;

    const idOf = (end: unknown) => (typeof end === 'object' && end !== null ? (end as { id: string }).id : String(end));
    const edges = Array.from(enhancedEdgesRef.current.values());
    const links = edges.map((edge) => ({ source: idOf(edge.source), target: idOf(edge.target), weight: edge.weight ?? 0, edge }));
    const vis = computeEdgeVisibility(links, { anchor: activeAnchor, focus: spotlight });
    setEdgeCuts((prev) => (prev && prev[0] === vis.cuts[0] && prev[1] === vis.cuts[1] && prev[2] === vis.cuts[2] ? prev : vis.cuts));
    const byEdge = new WeakMap<object, { show: boolean; focus: boolean }>();
    vis.edges.forEach((row) => byEdge.set(row.link.edge, { show: row.show, focus: row.focus }));

    const labelFocus = new Set(spotlight);
    if (activeAnchor) labelFocus.add(activeAnchor);
    frameFocusRef.current = { key, focus: spotlight, neighbours: focusNeighbours(labelFocus, links), edges: byEdge };
  }, []);

  // Main render frame function with throttling
  const renderFrame = useCallback(() => {
    if (!lodSystemRef.current || !pixiAppRef.current) return;

    // GX4: no frame cap; a frame redraws only when frameRef moved (zoom, data, focus, theme), so idle frames cost
    // nothing. Pausing freezes movement, never hides the graph.
    const currentTime = performance.now();
    lastFrameTimeRef.current = currentTime;

    const currentFrame = frameRef.current;
    const { frameRate, renderTime } = performanceMonitorRef.current.update();

    // The FPS readout in the store is refreshed once a second, never per frame (a store write re-renders the page).
    if (due(metricsPublishedAtRef.current, currentTime, METRICS_PUBLISH_MS)) {
      metricsPublishedAtRef.current = currentTime;
      let visibleNodes = 0;
      enhancedNodesRef.current.forEach((n) => { if (n.isVisible) visibleNodes++; });
      let visibleEdges = 0;
      enhancedEdgesRef.current.forEach((e) => { if (e.isVisible) visibleEdges++; });
      useStore.getState().performance.updatePerformanceMetrics({
        frameRate,
        renderTime,
        visibleNodes,
        visibleEdges,
        nodeCount: enhancedNodesRef.current.size,
        edgeCount: enhancedEdgesRef.current.size,
      });
    }

    // Skip frame if no updates needed
    if (currentFrame === lastRenderFrame.current) return;
    lastRenderFrame.current = currentFrame;

    updateFrameFocus();

    const lodSystem = lodSystemRef.current;
    lodSystem.updateCounts(enhancedNodesRef.current.size, enhancedEdgesRef.current.size);

    // Render edges first (bottom layer)
    updateRingGuides();
    if (viewState.showEdges && edgesContainerRef.current) {
      let visibleEdgeCount = 0;

      // PERFORMANCE FIX: Iterate only over visible edges determined by the LOD system.
      // This avoids processing thousands of off-screen edges every frame.
      const visibleEdgesArray = Array.from(enhancedEdgesRef.current.values()).filter(edge => {
        const lodLevel = lodSystem.getEdgeLOD(edge);
        const shouldRender = lodLevel < 3 && !!edge.sourceNode?.seat && !!edge.targetNode?.seat;
        if (edge.pixiEdge) edge.pixiEdge.visible = shouldRender;
        edge.isVisible = shouldRender;
        return shouldRender;
      });

      // CRITICAL PERFORMANCE: Only process edges with PIXI representation
      for (const edge of visibleEdgesArray) {
        const lodLevel = lodSystem.getEdgeLOD(edge);
        updateEdgeVisuals(edge, lodLevel);
      }
      updateTraversalOverlays();

      // DEBUG: Edge render debug logging disabled (too noisy)
      // if (currentFrame % 60 === 0) {
      //   console.log(`Edge render debug: ${visibleEdgeCount}/${enhancedEdgesRef.current.size} edges visible, showEdges=${viewState.showEdges}`);
      // }
    } // else if (currentFrame % 60 === 0) {
      // console.log(`Edges not rendering: showEdges=${viewState.showEdges}, container=${!!edgesContainerRef.current}`);
    // }

    // Render nodes (middle layer)
    if (nodesContainerRef.current) {
      // DEBUG: Render check logging disabled (too noisy)
      // if (currentFrame % 120 === 0) {
      //   console.log(`Render check: ${enhancedNodesRef.current.size} enhanced nodes, ${nodesContainerRef.current.children.length} PIXI nodes`);

      //   // Sample LOD levels
      //   const lodSamples: Array<{id: string, x: number, y: number, lod: number, shouldRender: boolean}> = [];
      //   let sampleCount = 0;
      //   enhancedNodesRef.current.forEach(node => {
      //     if (sampleCount < 5) {
      //       const lod = lodSystem.getNodeLOD(node);
      //       lodSamples.push({
      //         id: node.id.substring(0, 20),
      //         x: Math.round(node.x || 0),
      //         y: Math.round(node.y || 0),
      //         lod,
      //         shouldRender: lod < 3
      //       });
      //       sampleCount++;
      //     }
      //   });
      //   console.log('LOD samples:', lodSamples);
      // }

      let visibleNodeCount = 0;

      // PERFORMANCE FIX: Iterate only over visible nodes determined by the LOD system.
      // This is the most significant performance optimization.
      const anchorNode = anchorRef.current ? enhancedNodesRef.current.get(anchorRef.current) : undefined;
      const anchorRawKey = anchorNode ? extractNodeRawKey(anchorNode) : null;
      const visibleNodesArray = Array.from(enhancedNodesRef.current.values()).filter(node => {
        const shouldRender = lodSystem.getNodeLOD(node) < 3 && Boolean(node.seat);
        if (node.pixiNode) node.pixiNode.visible = shouldRender;
        if (!shouldRender && node.pixiPill) node.pixiPill.container.visible = false;
        node.isVisible = shouldRender;
        return shouldRender;
      });

      for (const node of visibleNodesArray) {
        updateNodeVisuals(node, lodSystem.getNodeLOD(node), anchorRawKey);
      }
      updateNowTag();
      updateScreenLabels(visibleNodesArray, anchorRawKey);
    } else {
      updateNowTag();
    }

  }, [extractNodeRawKey, viewState, updateNodeVisuals, updateEdgeVisuals, updateRingGuides, updateTraversalOverlays, updateFrameFocus, updateNowTag, updateScreenLabels]);

  // Helper function to navigate to a specific node with smooth animation
  const navigateToNode = useCallback((nodeId: string, options?: { highlight?: boolean; openModal?: boolean }) => {
    const node = enhancedNodesRef.current.get(nodeId);

    if (!node || !zoomBehaviorRef.current || !containerRef.current) {
      console.warn(`Cannot navigate to node ${nodeId}: node or zoom behavior not found`);
      return;
    }

    const div = select(containerRef.current);
    const k = currentTransformRef.current.k;

    // Centre the track where it is going (its seat), so a re-seat in flight does not leave the camera behind.
    const newX = -((node.seat?.x ?? node.x) * k);
    const newY = -((node.seat?.y ?? node.y) * k);

    const root = getComputedStyle(document.documentElement);
    const reduced = readReducedMotion();
    div.transition()
      .duration(travelMs(parseFloat(root.getPropertyValue('--duration-slow')), reduced))
      .ease(cssEase(root.getPropertyValue('--ease-standard')))
      .call(
        zoomBehaviorRef.current.transform,
        zoomIdentity.translate(newX, newY).scale(k)
      );

    // Add visual highlight if requested
    if (options?.highlight && node.pixiNode) {
      const circle = node.pixiNode.children.find(child => child instanceof PIXI.Graphics) as PIXI.Graphics | undefined;
      if (circle) {
        const originalTint = circle.tint;
        circle.tint = NO_TINT; // the selected ring marks the target; no colour flash
        setTimeout(() => {
          circle.tint = originalTint;
        }, 1000);
      }
    }

    // Open track modal if requested
    if (options?.openModal && node.track && onTrackSelect) {
      onTrackSelect(node.track);
    }
  }, [onTrackSelect]);

  // Fit every track in the canvas (GraphControls "Fit"). The camera moves over duration-slow with ease-standard
  // (08-motion, "graph camera moves") and jumps under reduced motion. Edge padding is the space-8 token.
  // Fits the seats (where tracks are going, not where a re-seat in flight has them now) and sets the zoom range.
  const seatFit = useCallback((): { fit: FitTransform; range: { min: number; max: number } } | null => {
    if (!zoomBehaviorRef.current || !containerRef.current) return null;
    const points = Array.from(enhancedNodesRef.current.values())
      .flatMap(n => (n.seat ? [{ x: n.seat.x, y: n.seat.y, r: n.screenRadius }] : []));
    const root = getComputedStyle(document.documentElement);
    const fit = fitTransform(points, viewportRef.current, parseFloat(root.getPropertyValue('--space-8')) || 0,
      { min: fitFloor(viewRef.current), max: ZOOM_LIMITS.max });
    if (!fit) return null;
    // Whole library: a fit below 25% becomes the zoom-out limit; Neighbourhood keeps 25–400%.
    const range = zoomRange(viewRef.current, fit.k);
    zoomBehaviorRef.current.scaleExtent([range.min, range.max]);
    setMinZoom(range.min);
    return { fit, range };
  }, []);

  const cameraTo = useCallback((to: FitTransform, polar = false) => {
    if (!zoomBehaviorRef.current || !containerRef.current) return;
    const root = getComputedStyle(document.documentElement), reduced = readReducedMotion();
    const duration = polar ? resolvePolarDurationMs(reduced, cssNumber) : travelMs(parseFloat(root.getPropertyValue('--duration-slow')), reduced);
    select(containerRef.current).transition()
      .duration(duration)
      .ease(cssEase(polar ? POLAR_GLIDE_EASE : root.getPropertyValue('--ease-standard')))
      .call(zoomBehaviorRef.current.transform, zoomIdentity.translate(to.x, to.y).scale(to.k));
  }, []);

  const fitToContent = useCallback(() => {
    const seated = seatFit();
    if (seated) cameraTo(seated.fit);
  }, [seatFit, cameraTo]);

  // GX4 part 2: the one camera move after travelling to a new anchor (graphTravel.travelCamera). Whole library fits;
  // Neighbourhood keeps the zoom being read, centred on the new anchor, and only zooms in when the fit is closer.
  const travelCameraMove = useCallback(() => {
    const seated = seatFit();
    const to = seated && travelCamera(viewRef.current, seated.fit, currentTransformRef.current.k, seated.range);
    if (to) cameraTo(to, viewRef.current === 'neighbourhood');
  }, [seatFit, cameraTo]);

  // GraphControls: zoom steps (×1.25, 25–400%) about the canvas centre, reset to 100% on the anchor, fit, pause.
  // Each change is announced in the dock's live line.
  const moveCamera = useCallback((to: ZoomTransform) => {
    if (!zoomBehaviorRef.current || !containerRef.current) return;
    const root = getComputedStyle(document.documentElement);
    const reduced = readReducedMotion();
    select(containerRef.current).transition()
      .duration(reduced ? 0 : parseFloat(root.getPropertyValue('--duration-slow')) || 0)
      .ease(cssEase(root.getPropertyValue('--ease-standard')))
      .call(zoomBehaviorRef.current.transform, to);
  }, []);

  const zoomBy = useCallback((direction: 1 | -1) => {
    // The stage is already centred, so scaling the offset keeps the canvas centre still.
    const t = currentTransformRef.current || zoomIdentity;
    const [min, max] = zoomBehaviorRef.current?.scaleExtent() ?? [ZOOM_LIMITS.min, ZOOM_LIMITS.max];
    const k = zoomStep(t.k, direction, { min, max });
    moveCamera(zoomIdentity.translate(t.x * (k / t.k), t.y * (k / t.k)).scale(k));
    setAnnouncement(`Zoom ${zoomLabel(k)}`);
  }, [moveCamera]);

  const changeView = useCallback((next: GraphView) => {
    if (next === viewRef.current) return;
    viewRef.current = next;
    hoodExpandedRef.current = false;
    setGraphView(next);
    storeGraphView(next);
    applySeats(nowPlayingRef.current);
    fitToContent();
    const shown = Array.from(enhancedNodesRef.current.values()).filter(n => n.seat).length;
    setAnnouncement(`View: ${next === 'library' ? 'whole library' : 'neighbourhood'}, ${SN.format.count(shown)} nodes`);
  }, [applySeats, fitToContent]);

  const changeLibraryScope = useCallback((next: GraphLibraryScope) => {
    if (next === libraryScopeRef.current) return;
    libraryScopeRef.current = next;
    setLibraryScope(next);
    storeGraphLibraryScope(next);
    applySeats(nowPlayingRef.current);
    fitToContent();
  }, [applySeats, fitToContent]);

  const expandWeakerLinks = useCallback(() => {
    if (hoodExpandedRef.current) return;
    hoodExpandedRef.current = true;
    applySeats(nowPlayingRef.current);
    fitToContent();
  }, [applySeats, fitToContent]);

  const resetView = useCallback(() => {
    moveCamera(zoomIdentity);
    setAnnouncement('View reset, zoom 100%');
  }, [moveCamera]);

  const fitView = useCallback(() => {
    fitToContent();
    setAnnouncement('Graph fitted to screen');
  }, [fitToContent]);

  const togglePause = useCallback(() => {
    const paused = !layoutPausedRef.current;
    layoutPausedRef.current = paused;
    setLayoutPaused(paused);
    // Tracks that arrived while paused take free seats now; an anchor picked while paused re-seats and fits.
    if (!paused && applySeats(nowPlayingRef.current)) fitToContent();
    frameRef.current++;
    setAnnouncement(paused ? 'Layout paused' : 'Layout resumed');
  }, [applySeats, fitToContent]);

  // Helper function to center view on a specific node
  const centerOnNode = useCallback((nodeId: string, zoomLevel: number = 2.0) => {
    if (!zoomBehaviorRef.current || !containerRef.current) {
      console.warn('Cannot center on node: zoom behavior or container not found');
      return;
    }

    const node = enhancedNodesRef.current.get(nodeId);
    if (!node || typeof node.x !== 'number' || typeof node.y !== 'number') {
      console.warn('Cannot center on node: node not found or missing position', nodeId);
      return;
    }

    // Clamp zoom to reasonable bounds
    const clampedZoom = Math.max(
      DEFAULT_CONFIG.ui.minZoom,
      Math.min(zoomLevel, DEFAULT_CONFIG.ui.maxZoom)
    );

    // The stage is already centred (stage = centre + offset), so the offset is -node × zoom.
    const translateX = -node.x * clampedZoom;
    const translateY = -node.y * clampedZoom;

    // Apply transform with smooth animation
    const div = select(containerRef.current);
    (div as any).transition()
      .duration(750)
      .ease((t: number) => t * (2 - t)) // easeOutQuad
      .call(
        zoomBehaviorRef.current.transform,
        zoomIdentity.translate(translateX, translateY).scale(clampedZoom)
      );

    debugLog('Centered on node:', {
      nodeId,
      label: node.label,
      position: { x: node.x, y: node.y },
      zoom: clampedZoom,
      translate: { x: translateX, y: translateY }
    });
  }, []);

  // Listen for custom event to center on a node (from context menu)
  useEffect(() => {
    const handleCenterOnNode = (e: Event) => {
      const customEvent = e as CustomEvent<{ nodeId: string; zoomLevel?: number }>;
      const { nodeId, zoomLevel } = customEvent.detail;
      centerOnNode(nodeId, zoomLevel);
    };

    window.addEventListener('centerOnNode', handleCenterOnNode);

    return () => {
      window.removeEventListener('centerOnNode', handleCenterOnNode);
    };
  }, [centerOnNode]);

  // Handle node interactions
  const handleNodeClick = useCallback((nodeId: string) => {
    const tool = viewState.selectedTool;

    // Debug logging for click registration (only in debug mode)
    if (showDebugInfo) {
      console.group(`Node Click Detected`);
    }

    // Get node details for debugging
    const node = enhancedNodesRef.current.get(nodeId);
    if (node && showDebugInfo) {

      // Visual feedback: Flash the node to confirm click registration
      if (node.pixiCircle) {
        const originalTint = node.pixiCircle.tint;
        const originalAlpha = node.pixiCircle.alpha;
        const originalScale = node.pixiNode?.scale.x || 1;

        // Flash white and scale up briefly
        node.pixiCircle.tint = NO_TINT;
        node.pixiCircle.alpha = 1;
        if (node.pixiNode) {
          node.pixiNode.scale.set(originalScale * 1.2);
        }

        // Restore after 200ms
        setTimeout(() => {
          if (node.pixiCircle) {
            node.pixiCircle.tint = originalTint;
            node.pixiCircle.alpha = originalAlpha;
          }
          if (node.pixiNode) {
            node.pixiNode.scale.set(originalScale);
          }
        }, 200);
      }
    }

    switch (tool) {
      case 'select':
        // GX4 part 2: one camera move a click. Selecting may change the anchor; the anchor effect then re-seats (one
        // morph) and moves the camera once, or centres on this track when the anchor stays.
        focusAfterSeatRef.current = nodeId;
        graph.toggleNodeSelection(nodeId);
        if (node?.track && onTrackSelect) onTrackSelect(node.track);

        if (!node?.track && showDebugInfo) {
        }
        break;
      case 'path':
        if (!pathfindingState.startTrackId) {
          pathfinding.setStartTrack(nodeId);
        } else if (!pathfindingState.endTrackId && nodeId !== pathfindingState.startTrackId) {
          pathfinding.setEndTrack(nodeId);
        } else {
          pathfinding.addWaypoint(nodeId);
        }
        break;
      case 'setlist':
        if (node?.track) {
          useStore.getState().setlist.addTrackToSetlist(node.track);
          debugLog('Added to setlist:', node.track.name);
        }
        break;
      default:
    }
    if (showDebugInfo) console.groupEnd();
  }, [viewState, pathfindingState, graph, pathfinding, onTrackSelect, showDebugInfo]);

  const handleNodeHover = useCallback((nodeId: string, isHovering: boolean) => {
    // Debug hover events (less verbose since these fire frequently)
    if (showDebugInfo) {
      if (isHovering) {
      } else {
      }
    }
    graph.setHoveredNode(isHovering ? nodeId : null);
  }, [graph, showDebugInfo]);

  // Ref to track if a node was just right-clicked (prevents double context menu)
  const nodeRightClickedRef = useRef(false);

  const handleNodeRightClick = useCallback((nodeId: string, event: PIXI.FederatedPointerEvent) => {
    event.preventDefault();

    // Set flag to prevent canvas context menu from also opening
    nodeRightClickedRef.current = true;

    // Clear the flag after a short delay to allow future clicks
    setTimeout(() => {
      nodeRightClickedRef.current = false;
    }, 100);

    if (showDebugInfo) {
      console.group(`Node Right-Click Detected`);
      const node = enhancedNodesRef.current.get(nodeId);
      if (node) {
        debugLog('Node:', node);
      }
      console.groupEnd();
    }

    // Show context menu for node
    const node = enhancedNodesRef.current.get(nodeId);
    if (node) {
      // Create synthetic React MouseEvent from PIXI event
      const syntheticEvent = {
        clientX: event.clientX,
        clientY: event.clientY,
        preventDefault: () => event.preventDefault(),
        stopPropagation: () => event.stopPropagation(),
      } as React.MouseEvent;

      openContextMenu(syntheticEvent, 'node', node);
    }
  }, [showDebugInfo, openContextMenu]);

  // Handle window resize
  const handleResize = useCallback(() => {
    if (!pixiAppRef.current || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    pixiAppRef.current.renderer.resize(rect.width, rect.height);

    // Re-center the stage when canvas size changes
    pixiAppRef.current.stage.position.set(rect.width / 2, rect.height / 2);

    viewportRef.current.width = rect.width;
    viewportRef.current.height = rect.height;

    setMainGraphWidth(rect.width);
    setMainGraphHeight(rect.height);

    if (lodSystemRef.current) {
      lodSystemRef.current.updateViewport(viewportRef.current);
    }

  }, [setMainGraphWidth, setMainGraphHeight]);

  // Detect data changes to trigger animation
  const generateDataHash = useCallback((nodes: GraphNode[], edges: GraphEdge[]): string => {
    // FIX: Only hash structural data (IDs), NOT layout data (x, y)
    // Position changes during D3 simulation are expected and should NOT trigger re-initialization
    const nodeHash = nodes.map(n => n.id).sort().join('|');
    const edgeHash = edges.map(e => `${e.id}:${e.source}:${e.target}`).sort().join('|');
    return `${nodeHash}#${edgeHash}`;
  }, []);

  // Update graph data with intelligent diffing (2025 optimization)
  const updateGraphData = useCallback(() => {
    debugLog('[GraphVisualization] updateGraphData called');

    if (!simulationRef.current || !nodesContainerRef.current || !edgesContainerRef.current) {
      console.warn('[GraphVisualization] updateGraphData aborted - missing refs:', {
        hasSimulation: !!simulationRef.current,
        hasNodesContainer: !!nodesContainerRef.current,
        hasEdgesContainer: !!edgesContainerRef.current
      });
      return;
    }

    // CRITICAL FIX: Ensure enhancedNodesRef is initialized
    if (!enhancedNodesRef.current) {
      enhancedNodesRef.current = new Map();
    }
    if (!enhancedEdgesRef.current) {
      enhancedEdgesRef.current = new Map();
    }

    // CRITICAL FIX: Use ref to access current graphData without capturing in closure
    const currentGraphData = graphDataRef.current;

    debugLog('[GraphVisualization] updateGraphData processing:', {
      nodeCount: currentGraphData.nodes.length,
      edgeCount: currentGraphData.edges.length,
      existingNodesInMap: enhancedNodesRef.current.size,
      existingEdgesInMap: enhancedEdgesRef.current.size
    });

    // Check if this is new data (trigger animation)
    const newDataHash = generateDataHash(currentGraphData.nodes, currentGraphData.edges);
    const isNewData = newDataHash !== lastDataHashRef.current;
    const wasEmpty = lastDataHashRef.current === '';

    // CRITICAL FIX: Don't re-run if data hasn't actually changed
    if (!isNewData && !wasEmpty) {
      return; // Data unchanged - skip redundant update
    }

    lastDataHashRef.current = newDataHash;

    const simulation = simulationRef.current;

    // PERFORMANCE OPTIMIZATION: Intelligent diffing instead of full teardown
    // Calculate what changed to minimize PIXI object recreation
    const existingNodeIds = new Set(enhancedNodesRef.current.keys());
    const newNodeIds = new Set(currentGraphData.nodes.map(n => n.id));
    const existingEdgeIds = new Set(enhancedEdgesRef.current.keys());
    const newEdgeIds = new Set(currentGraphData.edges.map(e => e.id));

    // Identify changes
    const nodesToAdd = currentGraphData.nodes.filter(n => !existingNodeIds.has(n.id));
    const nodesToRemove = Array.from(existingNodeIds).filter(id => !newNodeIds.has(id));
    const nodesToUpdate = currentGraphData.nodes.filter(n => existingNodeIds.has(n.id));

    const edgesToAdd = currentGraphData.edges.filter(e => !existingEdgeIds.has(e.id));
    const edgesToRemove = Array.from(existingEdgeIds).filter(id => !newEdgeIds.has(id));

    // Track if we need full rebuild (for initial load or major changes)
    const needsFullRebuild = wasEmpty ||
                             nodesToRemove.length > existingNodeIds.size * 0.3 || // >30% nodes removed
                             nodesToAdd.length > newNodeIds.size * 0.3;            // >30% nodes added

    if (needsFullRebuild) {
      // Full rebuild path (original logic for major changes)
      if (nodesContainerRef.current) {
        nodesContainerRef.current.children.forEach(child => {
          child.removeAllListeners();
          if (child.destroy) {
            child.destroy({ children: true, texture: false });
          }
        });
        nodesContainerRef.current.removeChildren();
      }

      if (edgesContainerRef.current) {
        edgesContainerRef.current.children.forEach(child => {
          child.removeAllListeners();
          if (child.destroy) {
            child.destroy({ children: true, texture: false });
          }
        });
        edgesContainerRef.current.removeChildren();
      }
      if (labelsContainerRef.current) {
        labelsContainerRef.current.children.forEach(child => { child.removeAllListeners(); child.destroy?.({ children: true, texture: false }); });
        labelsContainerRef.current.removeChildren();
        nowTagRef.current = null;
      }

      enhancedNodesRef.current.clear();
      enhancedEdgesRef.current.clear();

      // Create all nodes fresh
      const nodeMap = new Map<string, EnhancedGraphNode>();
      debugLog('[GraphVisualization] Creating', currentGraphData.nodes.length, 'PIXI nodes (full rebuild)');
      currentGraphData.nodes.forEach(nodeData => {
        const node = createEnhancedNode(nodeData);
        const pixiContainer = createPixiNode(node);
        nodesContainerRef.current!.addChild(pixiContainer);
        nodeMap.set(node.id, node);
        enhancedNodesRef.current.set(node.id, node);
      });
      debugLog('[GraphVisualization] Created', enhancedNodesRef.current.size, 'nodes, container has', nodesContainerRef.current!.children.length, 'children');

      // Continue with edges in the existing code flow below
    } else {
      // INCREMENTAL UPDATE PATH: Only modify what changed

      // Remove deleted nodes
      nodesToRemove.forEach(nodeId => {
        const node = enhancedNodesRef.current.get(nodeId);
        if (node?.pixiPill) {
          labelsContainerRef.current?.removeChild(node.pixiPill.container);
          node.pixiPill.container.destroy({ children: true, texture: false });
        }
        if (node?.pixiNode) {
          node.pixiNode.removeAllListeners();
          node.pixiNode.destroy({ children: true, texture: false });
          nodesContainerRef.current!.removeChild(node.pixiNode);
        }
        enhancedNodesRef.current.delete(nodeId);
      });

      // Add new nodes
      nodesToAdd.forEach(nodeData => {
        const node = createEnhancedNode(nodeData);
        const pixiContainer = createPixiNode(node);
        nodesContainerRef.current!.addChild(pixiContainer);
        enhancedNodesRef.current.set(node.id, node);
      });

      // Update existing nodes (metadata changes, etc.)
      nodesToUpdate.forEach(nodeData => {
        const existingNode = enhancedNodesRef.current.get(nodeData.id);
        if (existingNode) {
          // Update node properties without recreating PIXI objects
          Object.assign(existingNode, nodeData);
          // Visual updates will happen in renderFrame
        }
      });

      // Remove deleted edges
      edgesToRemove.forEach(edgeId => {
        const edge = enhancedEdgesRef.current.get(edgeId);
        if (edge?.pixiEdge) {
          edge.pixiEdge.destroy();
          edgesContainerRef.current!.removeChild(edge.pixiEdge);
        }
        enhancedEdgesRef.current.delete(edgeId);
      });

      // Add new edges
      edgesToAdd.forEach(edgeData => {
        const edge = createEnhancedEdge(edgeData, enhancedNodesRef.current);
        if (edge) {
          const pixiGraphics = createPixiEdge(edge);
          edgesContainerRef.current!.addChild(pixiGraphics);
          enhancedEdgesRef.current.set(edge.id, edge);
        }
      });
    }

    // Create node map for the rest of the function
    const nodeMap = enhancedNodesRef.current;

    // Only process edges for full rebuild (incremental path already handled them)
    if (needsFullRebuild) {
      // Filter out invalid edges before processing
      // This is a good place to add robust error handling for API calls,
      // similar to what's needed in ArtistAttributionManager.tsx.
      // The pattern below shows how to handle non-JSON responses gracefully.
      /*
      fetch('/api/v1/artists/some-id', { method: 'DELETE' })
        .then(async response => {
          if (!response.ok) {
            // Handle HTTP errors like 500, 504, 404, etc.
            const errorText = await response.text(); // Read response as text to avoid JSON parse error
            try {
              // See if the error text is actually JSON with a 'detail' message
              const errorJson = JSON.parse(errorText);
              throw new Error(errorJson.detail || `Server responded with ${response.status}.`);
            } catch (e) {
              // If not JSON, use the raw text (which might be the PG error)
              throw new Error(errorText || `Server responded with ${response.status}.`);
            }
          }
          // If response is OK, but there's no content (common for DELETE)
          if (response.status === 204) {
            return { success: true };
          }
          return response.json(); // Otherwise, parse the JSON body
        })
        .then(data => {
          debugLog('Successfully deleted artist:', data);
        })
        .catch(error => {
          // This will catch network errors and the errors we threw above
          console.error('Error deleting artist:', error.message);
          // Here you would show a user-friendly error message in the UI
        });
      */

      const seenEdgeIds = new Set<string>();
      const nodeIds = new Set(currentGraphData.nodes.map(n => n.id));
      const validEdges = currentGraphData.edges.filter(edge => {
        const sourceExists = nodeIds.has(edge.source);
        const targetExists = nodeIds.has(edge.target);
        // Create a canonical, order-independent ID for deduplication
        const canonicalId = [edge.source, edge.target].sort().join('__');

        if (!sourceExists || !targetExists) {
          console.warn(`Filtering out edge ${edge.id} due to missing nodes. Source: ${edge.source} (exists: ${sourceExists}), Target: ${edge.target} (exists: ${targetExists})`);
          return false;
        }
        if (seenEdgeIds.has(canonicalId)) {
          console.warn(`Filtering out duplicate edge: ${edge.id} (canonical: ${canonicalId})`);
          return false;
        }
        seenEdgeIds.add(canonicalId);
        return true;
      });

      // Create enhanced edges
      validEdges.forEach(edgeData => {
        const edge = createEnhancedEdge(edgeData, nodeMap);
        if (!edge) {
          return; // This check is now redundant but safe to keep
        }

        const pixiGraphics = createPixiEdge(edge);

        edgesContainerRef.current!.addChild(pixiGraphics);
        enhancedEdgesRef.current.set(edge.id, edge);
      });
    }

    // Seat the tracks on rings (GraphStyles, DATA-171, DATA-172). Seats already taken are kept; new tracks take free seats.
    const nodes = Array.from(nodeMap.values());
    // While the layout is paused every seat holds and new tracks wait; a graph with no seats yet is always seated.
    if (!layoutPausedRef.current || !nodes.some(n => n.seat)) applySeats(nowPlayingRef.current);
    simulation.nodes(nodes);
    // A new graph opens fitted to the canvas so every track can be found (GraphControls, "Fit").
    if (needsFullRebuild) requestAnimationFrame(() => fitToContent());

    // START simulation for dynamic movement
    // CRITICAL FIX: Check the ref, not the state, to avoid closure issues
    if (!isSimulationPausedRef.current) {
      // Reset simulation settled state when restarting with new data
      useStore.getState().simulation.setSimulationSettled(false);

      simulation.alpha(1.0).restart(); // Start with maximum energy
      animationStateRef.current.isActive = true;
      debugLog('[GraphVisualization] Simulation restarted with alpha=1.0');
    } else {
      debugLog('[GraphVisualization] Simulation paused - not restarting');
    }

    debugLog('[GraphVisualization] updateGraphData complete:', {
      finalNodeCount: enhancedNodesRef.current.size,
      finalEdgeCount: enhancedEdgesRef.current.size,
      nodesContainerChildren: nodesContainerRef.current?.children.length || 0,
      edgesContainerChildren: edgesContainerRef.current?.children.length || 0,
      simulationNodeCount: nodes.length
    });

    // Rebuild spatial index
    spatialIndexRef.current.rebuild(Array.from(nodeMap.values()).filter(n => n.seat)); // unseated tracks are not drawn

    frameRef.current++;
  }, [createEnhancedNode, createPixiNode, createEnhancedEdge, createPixiEdge, generateDataHash, startAnimation, applySeats, fitToContent]);

  // A new anchor (now playing, else the selected track) re-seats every track around it in one morph, then the camera
  // makes one move (travelCameraMove). Anything else (a live update, adding to a selection) keeps every seat; a
  // clicked track whose selection kept the anchor is centred instead.
  useEffect(() => {
    nowPlayingRef.current = nowPlayingId;
    const focus = focusAfterSeatRef.current;
    focusAfterSeatRef.current = null;
    if (!isInitialized || enhancedNodesRef.current.size === 0 || layoutPausedRef.current) {
      if (focus) navigateToNode(focus, { highlight: true });
      return;
    }
    if (applySeats(nowPlayingId)) travelCameraMove();
    else if (focus) navigateToNode(focus, { highlight: true });
  }, [nowPlayingId, viewState.selectedNodes, isInitialized, applySeats, travelCameraMove, navigateToNode]);

  // CRITICAL FIX: Keep graphDataRef in sync with graphData state
  // This allows updateGraphData to access current data without being recreated on every state change
  useEffect(() => {
    graphDataRef.current = graphData;
  }, [graphData]);

  // CRITICAL FIX: Memoize data hash to detect content changes (not just length changes)
  // This ensures graph updates when data content changes, even if array lengths stay the same
  const currentDataHash = useMemo(() =>
    generateDataHash(graphData.nodes, graphData.edges),
    [graphData.nodes, graphData.edges, generateDataHash]
  );

  // Effects

  // Recolour the canvas when the theme changes (no reload): re-read tokens,
  // repaint the ground, swap node textures, restyle labels, redraw links.
  // A new Colour by mode repaints every drawn node on the next frame.
  useEffect(() => {
    frameRef.current++;
    pixiAppRef.current?.render();
  }, [colourMode]);

  useEffect(() => {
    return onThemeChange(() => {
      COLOR_SCHEMES = buildColorSchemes();
      themeGenRef.current += 1;
      const app = pixiAppRef.current;
      if (!app) return;
      app.renderer.background.color = COLOR_SCHEMES.canvas;
      const bg = app.stage.getChildByLabel('canvas-background') as PIXI.Graphics | null;
      if (bg) {
        const b = bg.getLocalBounds();
        bg.clear();
        bg.rect(b.x, b.y, b.width, b.height);
        bg.fill(COLOR_SCHEMES.canvas);
      }
      const atlas = textureAtlasRef.current, stale: PIXI.Texture[] = atlas ? atlas.detach() : [];
      const zoomK = Math.max(1e-4, currentTransformRef.current?.k ?? 1), dpr = Math.min(2, window.devicePixelRatio || 1);
      const anchorNode = anchorRef.current ? enhancedNodesRef.current.get(anchorRef.current) : undefined;
      const anchorRawKey = anchorNode ? extractNodeRawKey(anchorNode) : null, rimW = cssNumber('gx-camelot-rim-w') ?? 2;
      enhancedNodesRef.current.forEach((node) => {
        if (node.pixiCircle instanceof PIXI.Sprite && atlas) {
          const targetScreenR = Math.max(1.5, dampenedNodeWorldRadius(node.screenRadius || DEFAULT_CONFIG.graph.defaultRadius, zoomK) * zoomK);
          const rimInfo = resolveCamelotRim(extractNodeRawKey(node), anchorRawKey, viewRef.current, node.id === anchorRef.current);
          const camelotRim = rimInfo.showRim ? { color: COLOR_SCHEMES.compat[rimInfo.token], width: rimW } : null;
          node.pixiCircle.texture = atlas.generateNodeTexture(getNodeColor(node), targetScreenR, getNodeRing(node), camelotRim, dpr);
          node.pixiCircle.scale.set(1 / (zoomK * dpr));
        }
        if (node.pixiPill) node.pixiPill.styleKey = '';
      });
      enhancedEdgesRef.current.forEach((edge) => { edge.lastSourceX = undefined; edge.lastWorldWidth = undefined; });
      stale.forEach((t) => t.destroy(true));
      frameRef.current += 1;
      app.render();
    });
  }, [extractNodeRawKey, getNodeColor, getNodeRing]);

  // Initialize on mount - delayed to ensure container is properly mounted
  useEffect(() => {
    let cancelled = false;
    const initializeAfterMount = () => {
      // Labels are drawn by PIXI into textures, so Inter must be loaded first
      // (or the fallback face gets baked in). Never wait more than 1.5 s.
      const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
      const ready = fonts
        ? Promise.race([
            Promise.all([fonts.load(`600 12px ${LABEL_FONT}`), fonts.load(`400 12px ${LABEL_FONT}`)]),
            new Promise((resolve) => setTimeout(resolve, 1500)),
          ]).catch(() => undefined)
        : Promise.resolve();
      ready.then(() => {
        if (cancelled) return;
        COLOR_SCHEMES = buildColorSchemes();
        // NO automatic animation - use instant positioning when data loads
        initializePixi();
      });
    };

    // Use a small delay to ensure the DOM is fully rendered
    const timeoutId = setTimeout(initializeAfterMount, 0);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);

      // Comprehensive PIXI.js v8 cleanup (2025 best practices)
      if (pixiAppRef.current) {

        // Stop ticker safely (PIXI v8 compatibility)
        if (pixiAppRef.current.ticker) {
          try {
            pixiAppRef.current.ticker.stop();
            // Don't manually remove ticker listeners - let app.destroy() handle it
          } catch (error) {
            console.warn('Ticker stop warning:', error);
          }
        }

        // REMOVED: TextLabelPool cleanup - no longer used
        // Labels are destroyed as part of their parent containers

        // Clean up all containers and their children safely
        [nodesContainerRef, edgesContainerRef, labelsContainerRef, interactionContainerRef].forEach((containerRef, index) => {
          if (containerRef.current) {
            try {
              // Remove all event listeners from container children
              containerRef.current.children.forEach(child => {
                try {
                  child.removeAllListeners?.();
                  if (child.destroy) {
                    child.destroy({ children: true, texture: false });
                  }
                } catch (childError) {
                  console.warn(`Child cleanup warning in container ${index}:`, childError);
                }
              });
              containerRef.current.destroy({ children: true });
              containerRef.current = null;
            } catch (containerError) {
              console.warn(`Container ${index} cleanup warning:`, containerError);
              containerRef.current = null; // Clear reference even if cleanup failed
            }
          }
        });

        // Stop D3 simulation FIRST (before clearing data)
        if (simulationRef.current) {
          simulationRef.current.stop();
          simulationRef.current = null;
        }

        // Clear enhanced data maps (after simulation is stopped)
        enhancedNodesRef.current.clear();
        enhancedEdgesRef.current.clear();

        // Destroy PIXI app with comprehensive options (v8 memory leak fix)
        // The destroy method will handle ticker cleanup internally
        pixiAppRef.current.destroy(true, {
          children: true,
          texture: true
        });

        // Manual v8 renderGroup cleanup (known issue workaround)
        // Note: Do this BEFORE nulling pixiAppRef
        try {
          if (pixiAppRef.current?.stage?.renderGroup) {
            const renderGroup = pixiAppRef.current.stage.renderGroup as any;
            renderGroup.childrenRenderablesToUpdate = {};
            renderGroup.childrenToUpdate = {};
            renderGroup.instructionSet = null;
          }
        } catch (e) {
          console.warn('Could not clean renderGroup:', e);
        }

        pixiAppRef.current = null;
      }

      // Destroy texture atlas (2025 optimization cleanup)
      // Note: Label pool is destroyed earlier to prevent race conditions
      if (textureAtlasRef.current) {
        textureAtlasRef.current.destroy();
        textureAtlasRef.current = null;
      }

      // REMOVED: TextLabelPool late cleanup check - no longer used

      // Clean up performance timer
      if (performanceTimerRef.current) {
        clearInterval(performanceTimerRef.current);
        performanceTimerRef.current = null;
      }

      // Clean up animation timer
      if (animationTimerRef.current) {
        clearTimeout(animationTimerRef.current);
        animationTimerRef.current = null;
      }

      // Clean up UI timer
      if (uiTimerRef.current) {
        clearInterval(uiTimerRef.current);
        uiTimerRef.current = null;
      }

      // Clean up throttled frame timer
      if (throttledFrameUpdate.current) {
        clearTimeout(throttledFrameUpdate.current);
        throttledFrameUpdate.current = null;
      }
    };
  }, [initializePixi, startAnimation]);

  // Initialize simulation and zoom after PIXI is ready
  useEffect(() => {
    if (isInitialized) {
      initializeSimulation();
      initializeZoom();

      // Start memory monitoring (2025 best practice)
      if ('memory' in performance) {
        memoryStatsRef.current.initialMemory = (performance as any).memory.usedJSHeapSize;

        performanceTimerRef.current = setInterval(() => {
          if ('memory' in performance) {
            const memInfo = (performance as any).memory;
            const currentMemory = memInfo.usedJSHeapSize;
            const memoryDiff = currentMemory - memoryStatsRef.current.lastMemory;

            // Monitor WebGL resources if available
            if ((pixiAppRef.current?.renderer as any)?.gl) {
              const gl = (pixiAppRef.current.renderer as any).gl;
              const webglMemory = {
                buffers: gl.getParameter(gl.MAX_VERTEX_ATTRIBS),
                textures: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),
                programs: gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS)
              };
              memoryStatsRef.current.webglMemory = webglMemory;
            }

            // Log significant memory increases (> 20MB to reduce noise) - debug only
            if (memoryDiff > 20 * 1024 * 1024 && showDebugInfo) {
              console.warn(`Memory increase detected: +${(memoryDiff / 1024 / 1024).toFixed(2)}MB`, {
                current: `${(currentMemory / 1024 / 1024).toFixed(2)}MB`,
                limit: `${(memInfo.jsHeapSizeLimit / 1024 / 1024).toFixed(2)}MB`,
                webgl: memoryStatsRef.current.webglMemory
              });
            }

            memoryStatsRef.current.lastMemory = currentMemory;
          }
        }, 5000); // Check every 5 seconds
      }
    }
  }, [isInitialized, initializeSimulation, initializeZoom]);

  // Update graph data when it changes
  // CRITICAL FIX: Trigger on data hash instead of array lengths
  // This ensures updates when content changes, not just when array sizes change
  useEffect(() => {
    debugLog('[GraphVisualization] Data update check:', {
      isInitialized,
      nodeCount: graphData.nodes.length,
      edgeCount: graphData.edges.length,
      currentDataHash,
      lastDataHash: lastDataHashRef.current
    });

    if (isInitialized && graphData.nodes.length > 0) {
      debugLog('[GraphVisualization] Calling updateGraphData with', graphData.nodes.length, 'nodes and', graphData.edges.length, 'edges');
      updateGraphData();
    } else if (isInitialized && graphData.nodes.length === 0) {
      console.warn('[GraphVisualization] isInitialized=true but graphData.nodes.length=0 - data may not be loaded yet');
    } else if (!isInitialized) {
      debugLog('[GraphVisualization] Waiting for initialization (isInitialized=false)');
    }
  }, [isInitialized, currentDataHash, updateGraphData]);

  // Handle window resize
  useEffect(() => {
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [handleResize]);

  // Enhanced keyboard navigation and debugging (2025 best practices)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // A11Y-078: no graph shortcut while typing or inside a dialog.
      const focused = event.target instanceof Element ? event.target : null;
      if (focused?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), dialog, [role="dialog"], [role="alertdialog"]')) {
        return;
      }

      // Canvas shortcuts (GraphControls): + and − zoom, 0 fits, Space pauses. Not while a control or field has focus.
      const inControl = !!focused?.closest?.('input, textarea, select, button, a, [contenteditable="true"], [role="option"], [role="listbox"]');
      if (!inControl && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const action = { '+': () => zoomBy(1), '=': () => zoomBy(1), '-': () => zoomBy(-1), '_': () => zoomBy(-1), '0': fitView, ' ': togglePause }[event.key];
        if (action) {
          event.preventDefault();
          action();
          return;
        }
      }

      switch (event.key.toLowerCase()) {
        case 'd':
          // A11Y-258: the D debug toggle exists only in development builds; never with a modifier (A11Y-076).
          if (!import.meta.env.DEV || event.ctrlKey || event.metaKey || event.altKey) break;
          setShowDebugInfo(prev => {
            const newValue = !prev;
            if (newValue) {
              console.group('Debug Information');
              console.groupEnd();

              // Enable hit area debugging
              (window as any).DEBUG_HIT_AREAS = true;
            } else {
              (window as any).DEBUG_HIT_AREAS = false;
            }
            return newValue;
          });
          break;

        case 'h':
          // Show keyboard shortcuts help
          console.group('Keyboard Shortcuts');
          console.groupEnd();
          break;

        case 'escape':
          // Clear all selections
          graph.clearSelection?.();
          break;

        // A11Y-076: Ctrl/Cmd A and Tab are left to the browser (no select-all or Tab override here).

        case 'enter':
          // Enter - open track modal for focused node
          if (viewState.hoveredNode) {
            const node = enhancedNodesRef.current.get(viewState.hoveredNode);
            if (node?.track && onTrackSelect) {
              onTrackSelect(node.track);
            }
          }
          break;

        // Viewport navigation with arrow keys
        case 'arrowup':
        case 'arrowdown':
        case 'arrowleft':
        case 'arrowright':
          event.preventDefault();

          // Pan viewport using arrow keys
          if (zoomBehaviorRef.current && containerRef.current) {
            const panAmount = 50; // pixels to pan
            const currentTransform = zoomTransform(containerRef.current);

            let dx = 0, dy = 0;
            switch (event.key.toLowerCase()) {
              case 'arrowup':
                dy = panAmount;
                break;
              case 'arrowdown':
                dy = -panAmount;
                break;
              case 'arrowleft':
                dx = panAmount;
                break;
              case 'arrowright':
                dx = -panAmount;
                break;
            }

            const newTransform = currentTransform.translate(dx, dy);
            select(containerRef.current)
              .transition()
              .duration(200)
              .call(zoomBehaviorRef.current.transform, newTransform);
          }
          break;

        default:
          // Log unhandled keys for debugging
          if (showDebugInfo) {
          }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewState, showDebugInfo, graph, onTrackSelect, zoomBy, fitView, togglePause]);

  // Handle view state changes with throttling
  useEffect(() => {
    scheduleFrameUpdate();
  }, [viewState.showLabels, viewState.showEdges, viewState.nodeSize, viewState.edgeOpacity, scheduleFrameUpdate]);

  // The ticker keeps one stable callback; it always runs the newest renderFrame (GX4).
  useEffect(() => {
    renderFrameRef.current = renderFrame;
  }, [renderFrame]);

  // Handle selected nodes changes with throttling
  useEffect(() => {
    scheduleFrameUpdate();
  }, [viewState.selectedNodes, scheduleFrameUpdate]);

  // Reset focused node index when selection changes
  useEffect(() => {
    // Reset to 0 whenever the selection changes
    focusedNodeIndexRef.current = 0;
  }, [viewState.selectedNodes]);

  // Handle hovered node changes with throttling
  useEffect(() => {
    scheduleFrameUpdate();
  }, [viewState.hoveredNode, scheduleFrameUpdate]);

  // Handle pathfinding state changes with throttling
  useEffect(() => {
    trailRef.current = activeTrail;
    scheduleFrameUpdate();
  }, [activeTrail, scheduleFrameUpdate]);

  useEffect(() => {
    scheduleFrameUpdate();
  }, [pathfindingState.currentPath, pathfindingState.selectedWaypoints, scheduleFrameUpdate]);

  useEffect(() => {
    const navRequest = viewState.navigationRequest;
    if (!navRequest) return;
    if (navRequest.options?.selectNode !== false) {
      const sel = useStore.getState().viewState.selectedNodes;
      if (!sel.has(navRequest.nodeId) || sel.size !== 1) { graph.clearSelection?.(); graph.selectNode(navRequest.nodeId); }
    }
    if (navRequest.nodeId !== anchorRef.current) navigateToNode(navRequest.nodeId, navRequest.options);
  }, [viewState.navigationRequest, navigateToNode, graph]);

  const handleTrailCrumbSelect = useCallback((step: GraphTrailStep, index: number) => {
    setOwnTrail((prev) => jumpToGraphTrail(prev, index));
    focusAfterSeatRef.current = step.id;
    if (onBreadcrumbSelect) { onBreadcrumbSelect(step, index); return; }
    graph.clearSelection?.();
    graph.selectNode(step.id);
    const targetNode = enhancedNodesRef.current.get(step.id);
    if (targetNode && onTrackSelectRef.current) onTrackSelectRef.current(targetNode.track ?? trackFromNode(targetNode));
  }, [graph, onBreadcrumbSelect]);


  // Handle right-click on canvas to show context menu
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    // Check if a node was just right-clicked (prevents double context menu)
    if (nodeRightClickedRef.current) {
      e.preventDefault();
      return; // Node context menu already opened, skip empty space menu
    }

    // Only show context menu if clicking on empty space (not on a node)
    const target = e.target as HTMLElement;
    if (target.tagName === 'CANVAS' || target.classList.contains('graph-container')) {
      openContextMenu(e, 'empty', {
        forceSettings,
        setForceSettings,
        useSpriteMode,
        setUseSpriteMode,
        initializeSimulation,
        simulationRef,
        enhancedNodesRef,
        enhancedEdgesRef,
        zoomBehaviorRef,
        containerRef,
        fitToContent,  // Pass fitToContent function
        centerOnNode,  // Pass centerOnNode function
      });
    }
  }, [openContextMenu, forceSettings, setForceSettings, useSpriteMode, setUseSpriteMode, fitToContent, centerOnNode]);

  // Handle left-click on canvas to close context menu
  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    // Close context menu if clicking on empty space
    const target = e.target as HTMLElement;
    if (target.tagName === 'CANVAS' || target.classList.contains('graph-container')) {
      if (contextMenu) {
        closeContextMenu();
      }
    }
  }, [contextMenu, closeContextMenu]);

  return (
    <div
      ref={containerRef}
      className="graph-canvas graph-container graph-visualization graph-component"
      style={{ touchAction: 'none', position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: 'var(--sunk)' }}
      role="group"
      aria-label={`Track graph, ${graphData.nodes.length} tracks and ${graphData.edges.length} links`}
      onContextMenu={handleContextMenu}
      onClick={handleCanvasClick}
    >
      {!isInitialized && (
        <div className="graph-loading" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
          <span className="sn-loading-state__inline" role="status" aria-busy="true">
            <span className="sn-spinner" aria-hidden="true" />
            Starting the graph…
          </span>
        </div>
      )}

      {isInitialized && graphData.nodes.length === 0 && (
        <div className="graph-empty" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
          <EmptyPanel compact icon={Waypoints} title="No tracks in the graph">
            Tracks and the transitions between them appear here once the graph loads.
          </EmptyPanel>
        </div>
      )}

      {isInitialized && activeTrail.length > 0 && (
        <div style={{
          position: 'absolute', zIndex: 'var(--z-sticky)', display: 'flex', pointerEvents: 'none',
          top: mainGraphWidth > 0 && mainGraphWidth < 880 ? (weakerLinksCount > 0 ? 'calc(var(--space-3) + var(--space-16) + var(--space-3))' : 'calc(var(--space-3) + var(--space-10))') : (layoutPaused ? 'calc(var(--space-3) + var(--space-10))' : 'var(--space-3)'),
          left: mainGraphWidth > 0 && mainGraphWidth < 880 ? 'var(--space-3)' : '17.5rem',
          right: mainGraphWidth > 0 && mainGraphWidth <= 640 ? 'var(--space-3)' : '18.5rem',
          justifyContent: mainGraphWidth > 0 && mainGraphWidth < 880 ? 'flex-start' : 'center',
        }}>
          <GraphBreadcrumbTrail steps={activeTrail} onSelectStep={handleTrailCrumbSelect}
            style={{ pointerEvents: 'auto', maxWidth: '100%', boxShadow: 'var(--shadow-2)', borderColor: 'var(--line-strong)' }} />
        </div>
      )}

      {isInitialized && (
        <GraphControlsDock
          zoom={viewState.zoom || 1}
          minZoom={minZoom}
          paused={layoutPaused}
          nodes={viewCounts.nodes}
          links={viewCounts.links}
          ofNodes={viewCounts.capped ? graphData.nodes.length : undefined}
          weakerLinks={weakerLinksCount}
          onExpandWeakerLinks={expandWeakerLinks}
          view={graphView}
          onViewChange={changeView}
          libraryScope={libraryScope}
          onLibraryScopeChange={changeLibraryScope}
          announcement={announcement}
          onZoomIn={() => zoomBy(1)}
          onZoomOut={() => zoomBy(-1)}
          onFit={fitView}
          onReset={resetView}
          onTogglePause={togglePause}
          edgeCuts={edgeCuts}
          colourMode={colourMode}
          onColourModeChange={setColourMode}
          hasPath={Boolean(pathfindingState.currentPath) || activeTrail.length > 1}
        />
      )}

      {/* Debug overlay (press D) */}
      {showDebugInfo && (
        <div
          style={{
            position: 'absolute', top: 'var(--space-4)', left: 'var(--space-4)', zIndex: 'var(--z-sticky)',
            maxWidth: '28rem', padding: 'var(--space-4)', background: 'var(--surface-1)', color: 'var(--fg-2)',
            border: '1px solid var(--line-strong)', borderRadius: 'var(--radius-control)', boxShadow: 'var(--shadow-2)',
            font: '400 0.75rem/1.4 var(--font-data)',
          }}
        >
          <div style={{ marginBottom: 'var(--space-2)', color: 'var(--fg)', fontWeight: 600 }}>Debug mode</div>
          <div>Press D to toggle</div>
          <div style={{ marginTop: 'var(--space-2)' }}>
            <div>Nodes: {enhancedNodesRef.current.size}</div>
            <div>Selected: {viewState.selectedNodes.size} nodes</div>
            <div>Hovered: {viewState.hoveredNode || '–'}</div>
            <div>Tool: {viewState.selectedTool}</div>
            <div>Zoom: {viewState.zoom.toFixed(2)}×</div>
            <div>FPS: {performanceMetrics?.frameRate?.toFixed(0) || '–'}</div>
            {('memory' in window.performance) && (
              <div style={{ marginTop: 'var(--space-1)' }}>
                <div>Memory: {((window.performance as any).memory.usedJSHeapSize / 1024 / 1024).toFixed(1)} MB</div>
                <div>Limit: {((window.performance as any).memory.jsHeapSizeLimit / 1024 / 1024).toFixed(0)} MB</div>
              </div>
            )}
          </div>
          <div style={{ marginTop: 'var(--space-2)' }}>
            <div>Animation</div>
            <div>Active: {animationStateRef.current.isActive ? 'yes' : 'no'}</div>
            <div>Paused: {isSimulationPaused ? 'yes' : 'no'}</div>
            <div>Trigger: {animationStateRef.current.trigger}</div>
            <div>Alpha: {simulationRef.current?.alpha()?.toFixed(3) || '–'}</div>
            <div>Manual: window.manualRefresh()</div>
          </div>
        </div>
      )}

      {/* Context Menu for layout mode and graph options */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          targetType={contextMenu.targetType}
          targetData={{
            forceSettings,
            setForceSettings,
            useSpriteMode,
            setUseSpriteMode,
            initializeSimulation,
            simulationRef,
            enhancedNodesRef,
            enhancedEdgesRef
          }}
          onClose={closeContextMenu}
        />
      )}
    </div>
  );
};

export default GraphVisualization;
