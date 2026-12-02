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
import 'd3-transition';
import useStore from '../store/useStore';
import { GraphNode, GraphEdge, DEFAULT_CONFIG, Bounds, Track } from '../types';
import { ContextMenu, useContextMenu } from './ContextMenu';
import { graphColours, onThemeChange, tokenHex } from '../lib/graphColours';
import { Waypoints } from 'lucide-react';
import { EmptyPanel } from './ds';
import { seatTracks, fitTransform, cssEase, pickAnchor, edgeBandOf, edgeBandStyles, ZOOM_LIMITS } from '../lib/graphLayout';
import { GraphControlsDock, zoomStep, zoomLabel } from './GraphControlsDock';
import { SN } from '../lib/songnodes';
import { readGraphView, storeGraphView, viewTracks, zoomRange, fitFloor, drawnRadius, labelsForAll, type GraphView } from '../lib/graphView';
import type { GraphSeat } from '../styles/design-system/index';
import { debugLog } from '../lib/debugLog';

const PERFORMANCE_THRESHOLDS = {
  NODE_COUNT_HIGH: 5000,
  NODE_COUNT_MEDIUM: 2500,
  EDGE_COUNT_HIGH: 12000,
  EDGE_COUNT_MEDIUM: 7000,
  LOD_DISTANCE_1: 400,
  LOD_DISTANCE_2: 800,
  MIN_NODE_SIZE: 2,
  MAX_NODE_SIZE: 32,
  MIN_EDGE_WIDTH: 1,
  MAX_EDGE_WIDTH: 8,
  VIEWPORT_BUFFER: 400,
} as const;

const DEBUG_LOD = false;

// See ADR-089: colours read from design-system tokens and rebuilt on theme change
interface ColorSchemes {
  node: { default: number; selected: number; hovered: number; nowPlaying: number; path: number; outline: number };
  edge: { default: number; selected: number; path: number };
  genre: Record<string, number>;
  label: { fill: number; secondary: number; muted: number; halo: number; error: number };
  canvas: number;
  edgeAlpha: number;
  faded: number;
}

interface NodeRing { color: number; width: number; gap: number }

// See ADR-089: PIXI identity tint renders texture colours unchanged
const NO_TINT = 0xffffff;

const GENRE_ORDER = ['house', 'techno', 'uk garage', 'electro', 'breaks', 'drum and bass', 'ambient'];

function buildColorSchemes(): ColorSchemes {
  const c = graphColours();
  const canvas = tokenHex('sunk');
  const genre: Record<string, number> = { default: c.chart[7] };
  GENRE_ORDER.forEach((g, i) => { genre[g] = c.chart[i]; });
  return {
    node: { default: c.node.default, selected: c.node.selected, hovered: c.node.hovered, nowPlaying: c.node.now, path: c.node.path, outline: canvas },
    edge: { default: c.edge.default, selected: c.edge.selected, path: c.edge.path },
    genre,
    label: { fill: c.label.fill, secondary: tokenHex('fg-2'), muted: tokenHex('fg-3'), halo: canvas, error: tokenHex('status-bad') },
    canvas,
    edgeAlpha: c.edgeAlpha,
    faded: c.faded,
  };
}

let COLOR_SCHEMES: ColorSchemes = buildColorSchemes();

const toCss = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

const LABEL_FONT = 'Inter, system-ui, sans-serif';
const LABEL_MAX = 40;
const clip = (t: string) => (t.length > LABEL_MAX ? `${t.slice(0, LABEL_MAX - 1)}…` : t);

interface ForceSettings {
  linkStrength: number;
  linkDistance: number;
}

interface AnimationState {
  isActive: boolean;
  startTime: number;
  duration: number;
  trigger: 'initial' | 'data_change' | 'manual_refresh';
}

interface EnhancedGraphNode extends GraphNode, SimulationNodeDatum {
  pixiNode?: PIXI.Container;
  pixiCircle?: PIXI.Graphics | PIXI.Sprite;
  pixiLabel?: PIXI.Text;
  lodLevel: number;
  lastUpdateFrame: number;
  isVisible: boolean;
  screenRadius: number;
  hitBoxRadius: number;
  labelWidth?: number;
  seat?: GraphSeat;
}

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
  lastSourceX?: number;
  lastSourceY?: number;
  lastTargetX?: number;
  lastTargetY?: number;
  lastPathState?: boolean;
}

interface Viewport {
  x: number;
  y: number;
  width: number;
  height: number;
  zoom: number;
  bounds: Bounds;
}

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
    // See ADR-089: PIXI stage is centered at viewport midpoint

    const centerX = this.viewport.width / 2;
    const centerY = this.viewport.height / 2;

    const screenX = (node.x ?? 0) * this.viewport.zoom + this.viewport.x + centerX;
    const screenY = (node.y ?? 0) * this.viewport.zoom + this.viewport.y + centerY;


    const buffer = PERFORMANCE_THRESHOLDS.VIEWPORT_BUFFER * 2;
    const leftBound = -buffer;
    const rightBound = this.viewport.width + buffer;
    const topBound = -buffer;
    const bottomBound = this.viewport.height + buffer;

    if (screenX < leftBound || screenX > rightBound ||
        screenY < topBound || screenY > bottomBound) {
      return 3;
    }

    const distanceFromCenter = Math.sqrt(
      Math.pow(screenX - centerX, 2) + Math.pow(screenY - centerY, 2)
    );

    // See ADR-089: conservative viewport-scaled LOD thresholds keep labels visible
    const screenDiagonal = Math.sqrt(this.viewport.width * this.viewport.width + this.viewport.height * this.viewport.height);
    const normalizedDistance = distanceFromCenter / screenDiagonal;

    let threshold1 = 0.5;
    let threshold2 = 0.9;

    if (this.nodeCount > PERFORMANCE_THRESHOLDS.NODE_COUNT_HIGH * 2) {
      threshold1 *= 0.85;
      threshold2 *= 0.9;
    } else if (this.nodeCount > PERFORMANCE_THRESHOLDS.NODE_COUNT_HIGH) {
      threshold1 *= 0.95;
      threshold2 *= 0.95;
    }

    if (normalizedDistance > threshold2) {
      return 2;
    } else if (normalizedDistance > threshold1) {
      return 1;
    } else {
      return 0;
    }
  }

  getEdgeLOD(edge: EnhancedGraphEdge): number {
    const source = typeof edge.source === 'object' ? edge.source : null;
    const target = typeof edge.target === 'object' ? edge.target : null;

    if (!source || !target) {
      return 0;
    }

    const sourceLOD = this.getNodeLOD(source);
    const targetLOD = this.getNodeLOD(target);

    // See ADR-089: keep edge visible unless both endpoints culled; use min LOD
    if (sourceLOD === 3 && targetLOD === 3) {
      return 3;
    }

    return Math.min(sourceLOD, targetLOD);
  }

  shouldRenderNode(node: EnhancedGraphNode): boolean {
    return this.getNodeLOD(node) < 3;
  }

  shouldRenderEdge(edge: EnhancedGraphEdge): boolean {
    return this.getEdgeLOD(edge) < 3;
  }
}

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

    // See ADR-089: check one extra ring after first candidate for nearest node
    let foundCandidate = false;

    for (let radius = 0; radius <= maxRadius; radius++) {
      const candidates: EnhancedGraphNode[] = [];

      for (let dx = -radius; dx <= radius; dx++) {
        for (let dy = -radius; dy <= radius; dy++) {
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

      if (foundCandidate && radius > 0) {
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

  generateNodeTexture(color: number, radius: number, ring: NodeRing | null = null): PIXI.Texture {
    // See ADR-089: round radius to integer for texture atlas cache hits
    const roundedRadius = Math.round(radius);
    const key = `node_${color}_${roundedRadius}_${ring ? `${ring.color}_${ring.width}_${ring.gap}` : 'none'}_${COLOR_SCHEMES.node.outline}`;

    if (this.textures.has(key)) {
      return this.textures.get(key)!;
    }

    const outer = roundedRadius + (ring ? ring.gap + ring.width : 2);
    const size = Math.ceil(outer * 2 + 4);
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = size;
    tempCanvas.height = size;
    const tempCtx = tempCanvas.getContext('2d')!;

    const centerX = size / 2;
    const centerY = size / 2;

    if (ring) {
      tempCtx.beginPath();
      tempCtx.arc(centerX, centerY, roundedRadius + ring.gap, 0, Math.PI * 2);
      tempCtx.strokeStyle = toCss(ring.color);
      tempCtx.lineWidth = ring.width;
      tempCtx.stroke();
    }

    tempCtx.beginPath();
    tempCtx.arc(centerX, centerY, roundedRadius, 0, Math.PI * 2);
    tempCtx.fillStyle = toCss(color);
    tempCtx.fill();
    tempCtx.lineWidth = 1.5;
    tempCtx.strokeStyle = toCss(COLOR_SCHEMES.node.outline);
    tempCtx.stroke();

    const texture = PIXI.Texture.from(tempCanvas);
    this.textures.set(key, texture);

    return texture;
  }

  detach(): PIXI.Texture[] {
    const old = Array.from(this.textures.values());
    this.textures.clear();
    return old;
  }

  preGenerateTextures(colors: number[], radii: number[]): void {
    let count = 0;

    for (const color of colors) {
      for (const radius of radii) {
        this.generateNodeTexture(color, radius, null);
        count += 1;
      }
    }

  }

  destroy(): void {
    this.textures.forEach(texture => texture.destroy(true));
    this.textures.clear();
  }
}


class PerformanceMonitor {
  private frameTime: number = 0;
  private frameCount: number = 0;
  private lastUpdate: number = 0;
  private targetFPS: number = DEFAULT_CONFIG.performance.targetFPS;

  update(): { frameRate: number; renderTime: number; shouldOptimize: boolean } {
    const now = typeof performance !== 'undefined' && performance.now
      ? performance.now()
      : Date.now();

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
    this.lastUpdate = typeof performance !== 'undefined' && performance.now
      ? performance.now()
      : Date.now();
  }
}

interface GraphVisualizationProps {
  onTrackSelect?: (track: Track) => void;
  onTrackRightClick?: (track: Track, position: { x: number; y: number }) => void;
  nowPlayingId?: string | null;
}

export const GraphVisualization: React.FC<GraphVisualizationProps> = ({ onTrackSelect, onTrackRightClick, nowPlayingId = null }) => {
  debugLog('[GraphVisualization] Component function executing');

  const graphData = useStore(state => state.graphData);
  const viewState = useStore(state => state.viewState);
  const pathfindingState = useStore(state => state.pathfindingState);
  const graph = useStore(state => state.graph);
  const pathfinding = useStore(state => state.pathfinding);
  const performanceStore = useStore(state => state.performance);
  const performanceMetrics = useStore(state => state.performanceMetrics);
  const view = useStore(state => state.view);
  const simulation = useStore(state => state.simulation);

  debugLog('[GraphVisualization] Store subscription received graphData:', {
    nodes: graphData?.nodes?.length || 0,
    edges: graphData?.edges?.length || 0,
    hasData: !!graphData,
    firstNode: graphData?.nodes?.[0]
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const pixiAppRef = useRef<PIXI.Application | null>(null);
  const simulationRef = useRef<Simulation<EnhancedGraphNode, EnhancedGraphEdge> | null>(null);
  const zoomBehaviorRef = useRef<ZoomBehavior<HTMLDivElement, unknown> | null>(null);
  const currentTransformRef = useRef<ZoomTransform>(zoomIdentity);

  const lodSystemRef = useRef<LODSystem | null>(null);
  const spatialIndexRef = useRef<SpatialIndex>(new SpatialIndex());
  const performanceMonitorRef = useRef<PerformanceMonitor>(new PerformanceMonitor());
  const textureAtlasRef = useRef<TextureAtlasGenerator | null>(null);

  const [isSimulationPaused, setIsSimulationPaused] = useState(false);
  const isSimulationPausedRef = useRef(false); // See ADR-089: mirror animation state in ref to avoid stale closures
  // See ADR-089: paused layout holds seats; new tracks wait unseated until Resume
  const [layoutPaused, setLayoutPaused] = useState(false);
  const layoutPausedRef = useRef(false);
  const [announcement, setAnnouncement] = useState('');
  // See ADR-089: graph view mode remembered per device (DR-057)
  const [graphView, setGraphView] = useState<GraphView>(readGraphView);
  const viewRef = useRef<GraphView>(graphView);
  const [viewCounts, setViewCounts] = useState({ nodes: 0, links: 0, capped: false });
  const [minZoom, setMinZoom] = useState<number>(ZOOM_LIMITS.min);
  const animationStateRef = useRef<AnimationState>({
    isActive: true,
    startTime: 0,
    duration: Infinity,
    trigger: 'initial'
  });
  const animationTimerRef = useRef<NodeJS.Timeout | null>(null);
  const uiTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastDataHashRef = useRef<string>('');
  const graphDataRef = useRef(graphData); // See ADR-089: stable ref breaks hook dependency cycles

  const [isInitialized, setIsInitialized] = useState(false);
  const [showDebugInfo, setShowDebugInfo] = useState(false);
  const [animationTimer, setAnimationTimer] = useState<number>(0);
  const [mainGraphWidth, setMainGraphWidth] = useState(0);
  const [mainGraphHeight, setMainGraphHeight] = useState(0);

  const [forceSettings, setForceSettings] = useState<ForceSettings>({
    linkStrength: 1.0,
    linkDistance: 120,
  });

  const [useSpriteMode, setUseSpriteMode] = useState(true);

  const { contextMenu, openContextMenu, closeContextMenu } = useContextMenu();
  const frameRef = useRef<number>(0);
  const lastRenderFrame = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(0);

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

  const performanceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const edgesContainerRef = useRef<PIXI.Container | null>(null);
  const nodesContainerRef = useRef<PIXI.Container | null>(null);
  const labelsContainerRef = useRef<PIXI.Container | null>(null);
  const interactionContainerRef = useRef<PIXI.Container | null>(null);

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

  const enhancedNodesRef = useRef<Map<string, EnhancedGraphNode>>(new Map());
  const enhancedEdgesRef = useRef<Map<string, EnhancedGraphEdge>>(new Map());

  const focusedNodeIndexRef = useRef<number>(0);

  const viewportRef = useRef<Viewport>({
    x: 0,
    y: 0,
    width: 800,
    height: 600,
    zoom: 1,
    bounds: { x: -1000, y: -1000, width: 2000, height: 2000 },
  });

  const getGenreColor = useCallback((genre?: string): number => {
    if (!genre) return COLOR_SCHEMES.genre.default;
    const lowerGenre = genre.toLowerCase();
    return (COLOR_SCHEMES.genre as any)[lowerGenre] || COLOR_SCHEMES.genre.default;
  }, []);

  const getNodeColor = useCallback((node: EnhancedGraphNode): number => {
    const mode = viewState.colorBy;
    const c = graphColours();

    if (mode === 'key') {
      const key = node.key || node.camelotKey || node.camelot_key || node.metadata?.key || node.metadata?.camelot_key || node.track?.key || node.track?.camelotKey;
      if (key) return c.key(String(key));
    } else if (mode === 'energy') {
      const energy = node.energy ?? node.metadata?.energy ?? node.track?.energy;
      if (typeof energy === 'number' && !isNaN(energy)) return c.energy(energy);
    } else if (mode === 'genre') {
      const genre = node.genre || node.metadata?.genre || node.metadata?.category || node.track?.genre;
      if (genre) return getGenreColor(genre);
    }

    return COLOR_SCHEMES.node.default;
  }, [viewState.colorBy, getGenreColor]);

  const getNodeRing = useCallback((node: EnhancedGraphNode): NodeRing | null => {
    const { currentPath, startTrackId, endTrackId } = pathfindingState;
    if (nowPlayingId && node.id === nowPlayingId) return { color: COLOR_SCHEMES.node.nowPlaying, width: 3, gap: 4 };
    if (viewState.selectedNodes.has(node.id)) return { color: COLOR_SCHEMES.node.selected, width: 3, gap: 4 };
    const onPath = node.id === startTrackId || node.id === endTrackId
      || (currentPath?.waypointsIncluded || []).includes(node.id)
      || (currentPath?.path || []).some(p => p.track.id === node.id);
    if (onPath) return { color: COLOR_SCHEMES.node.path, width: 3, gap: node.id === endTrackId ? 8 : 4 };
    if (viewState.hoveredNode === node.id) return { color: COLOR_SCHEMES.node.hovered, width: 2, gap: 3 };
    return null;
  }, [viewState.selectedNodes, viewState.hoveredNode, pathfindingState, nowPlayingId]);

  const getEdgeColor = useCallback((edge: EnhancedGraphEdge): number => {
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

    const isSourceSelected = viewState.selectedNodes.has(
      typeof edge.source === 'object' ? edge.source.id : edge.source
    );
    const isTargetSelected = viewState.selectedNodes.has(
      typeof edge.target === 'object' ? edge.target.id : edge.target
    );

    if (isSourceSelected || isTargetSelected) {
      return COLOR_SCHEMES.edge.selected;
    }

    return COLOR_SCHEMES.edge.default;
  }, [pathfindingState, viewState.selectedNodes]);

  const initializePixi = useCallback(async () => {
    if (!containerRef.current || pixiAppRef.current) return;

    const container = containerRef.current;
    const rect = container.getBoundingClientRect();


    if (rect.width === 0 || rect.height === 0) {
      console.warn('Container has zero dimensions, delaying PIXI initialization');
      setTimeout(() => initializePixi(), 100);
      return;
    }

    try {

      const app = new PIXI.Application();

      await app.init({
        width: Math.max(rect.width || 800, 100),
        height: Math.max(rect.height || 600, 100),
        backgroundColor: COLOR_SCHEMES.canvas,
        antialias: true,
        autoDensity: true,
        resolution: window.devicePixelRatio || 1,
        powerPreference: 'high-performance',
        eventMode: 'static',
        eventFeatures: {
          move: true,
          globalMove: false,
          click: true,
          wheel: false, // See ADR-089: disable PIXI wheel events so D3 handles zoom
        },
        preserveDrawingBuffer: true,
        hello: true,
      });

      if (!app.canvas) {
        throw new Error('PIXI.js failed to create canvas element');
      }

      const canvas = app.canvas as HTMLCanvasElement;
      canvas.style.position = 'absolute';
      canvas.style.top = '0';
      canvas.style.left = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      // See ADR-089: canvas styling avoids interfering with D3 zoom
      canvas.style.pointerEvents = 'auto';
      canvas.style.userSelect = 'none';

      const gl = (app.renderer as any).gl;
      if (gl) {

        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        if (ext) {
        }
      }
      canvas.style.zIndex = 'var(--z-sticky)';
      canvas.setAttribute('data-testid', 'pixi-canvas');
      canvas.setAttribute('data-pixi-version', PIXI.VERSION);
      canvas.id = 'songnodes-pixi-canvas';
      canvas.className = 'pixi-graph-canvas';

      container.appendChild(canvas);
      pixiAppRef.current = app;

      (window as any).pixiApp = app;
      (window as any).__PIXI_APP__ = app;
      (window as any).PIXI = PIXI;
      (window as any).pixiCanvas = canvas;
      (canvas as any).__pixi_app__ = app;
      (window as any).enhancedNodesRef = enhancedNodesRef;
      (window as any).enhancedEdgesRef = enhancedEdgesRef;
      (window as any).lodSystemRef = lodSystemRef;
      (window as any).viewportRef = viewportRef;



    const edgesContainer = new PIXI.Container();
    edgesContainer.label = 'edges';
    const nodesContainer = new PIXI.Container();
    nodesContainer.label = 'nodes';
    const labelsContainer = new PIXI.Container();
    labelsContainer.label = 'labels';
    const interactionContainer = new PIXI.Container();
    interactionContainer.label = 'interaction';

    app.stage.position.set(rect.width / 2, rect.height / 2);

    app.stage.addChild(edgesContainer);
    app.stage.addChild(nodesContainer);
    app.stage.addChild(labelsContainer);
    app.stage.addChild(interactionContainer);

    edgesContainerRef.current = edgesContainer;
    nodesContainerRef.current = nodesContainer;
    labelsContainerRef.current = labelsContainer;
    interactionContainerRef.current = interactionContainer;


    // See ADR-089: offset background to compensate for centered stage
    const background = new PIXI.Graphics();
    background.rect(-rect.width / 2, -rect.height / 2, rect.width, rect.height);
    background.fill(COLOR_SCHEMES.canvas);
    background.label = 'canvas-background';
    app.stage.addChildAt(background, 0);

    viewportRef.current.width = rect.width;
    viewportRef.current.height = rect.height;

    setMainGraphWidth(rect.width);
    setMainGraphHeight(rect.height);

    lodSystemRef.current = new LODSystem(viewportRef.current);

    textureAtlasRef.current = new TextureAtlasGenerator();

    const commonColors = [COLOR_SCHEMES.node.default];
    const commonRadii = [DEFAULT_CONFIG.graph.defaultRadius, 8, 12, 16];
    textureAtlasRef.current.preGenerateTextures(commonColors, commonRadii);


    app.ticker.add(renderFrame);

    app.render();
    debugLog('[GraphVisualization] Forced initial PIXI render');

    setIsInitialized(true);
    debugLog('[GraphVisualization] PIXI initialization complete, isInitialized set to TRUE');

    } catch (error) {
      console.error('Failed to initialize PIXI.js application:', error);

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

      (window as any).pixiInitError = error;
      (window as any).fallbackCanvas = fallbackCanvas;

      // See ADR-089: mark initialized on error to prevent infinite retry
      setIsInitialized(true);
    }
  }, [setMainGraphWidth, setMainGraphHeight]);

  const lastSimulationTickRef = useRef<number>(0);
  const handleSimulationTick = useCallback(() => {
    // See ADR-089: guard tick callback when nodes map is cleared
    if (!enhancedNodesRef.current || enhancedNodesRef.current.size === 0) {
      return;
    }

    // See ADR-089: check paused ref to avoid stale closure in tick
    if (isSimulationPausedRef.current) {
      return;
    }

    if (!animationStateRef.current.isActive) {
      return;
    }

    // See ADR-089: node-count-tiered tick throttling for large graphs
    const currentTime = performance.now();
    const nodeCount = enhancedNodesRef.current.size;
    let minTickInterval = 50;

    if (nodeCount > 1000) {
      minTickInterval = 100;
    } else if (nodeCount > 500) {
      minTickInterval = 66;
    }

    if (nodeCount > 200 && currentTime - lastSimulationTickRef.current < minTickInterval) {
      return;
    }
    lastSimulationTickRef.current = currentTime;

    const nodes = enhancedNodesRef.current;

    const positions: Array<{ id: string; x: number; y: number }> = [];

    nodes.forEach((node, id) => {
      if (typeof node.x === 'number' && typeof node.y === 'number') {
        positions.push({ id, x: node.x, y: node.y });
      }
    });

    if (positions.length > 0) {
      graph.updateNodePositions(positions);
    }

    spatialIndexRef.current.rebuild(Array.from(nodes.values()));

    if (simulationRef.current) {
      const currentAlpha = simulationRef.current.alpha();
      simulation.updateSimulationAlpha(currentAlpha);
    }

    frameRef.current++;
  }, [graph, simulation]);

  const handleSimulationEnd = useCallback(() => {
    debugLog('Force simulation settled - layout is now stable');

    isSimulationPausedRef.current = true;
    setIsSimulationPaused(true);

    animationStateRef.current.isActive = false;

    simulation.setSimulationSettled(true);
  }, [simulation]);

  // See ADR-089: pinned ring-seat layout around anchor without forces (DR-034)
  const initializeSimulation = useCallback(() => {
    const sim = forceSimulation<EnhancedGraphNode, EnhancedGraphEdge>();
    sim.on('tick', handleSimulationTick);
    sim.on('end', handleSimulationEnd);

    simulationRef.current = sim;
    return sim;
  }, [handleSimulationTick, handleSimulationEnd]);

  const nowPlayingRef = useRef<string | null>(nowPlayingId);
  const anchorRef = useRef<string | null>(null);
  const mostWeightRef = useRef(0);
  const edgeBandsRef = useRef<ReturnType<typeof edgeBandStyles> | null>(null);

  const applySeats = useCallback((nowPlaying: string | null): boolean => {
    const nodes = Array.from(enhancedNodesRef.current.values());
    if (!nodes.length) return false;
    const endId = (end: string | EnhancedGraphNode) => (typeof end === 'object' ? end.id : end);
    const links = Array.from(enhancedEdgesRef.current.values())
      .map(e => ({ source: endId(e.source), target: endId(e.target), weight: e.weight ?? 0 }));
    mostWeightRef.current = Math.max(0, ...links.map(l => l.weight));
    const wanted = pickAnchor(
      new Set(enhancedNodesRef.current.keys()), nowPlaying, useStore.getState().viewState.selectedNodes, anchorRef.current,
    );
    // See ADR-089: only active view tracks are seated and drawn
    const cut = viewTracks(viewRef.current, nodes.map(n => n.id), links, wanted);
    const inView = (id: string) => !cut.ids || cut.ids.has(id);
    const shown = nodes.filter(n => inView(n.id));
    const shownLinks = links.filter(l => inView(l.source) && inView(l.target));
    const { seats, radius, anchor } = seatTracks(
      shown.map(n => ({ id: n.id, labelWidth: n.labelWidth, seat: n.seat })), shownLinks, nowPlaying, undefined, cut.anchor ?? wanted,
    );
    const changed = anchor !== anchorRef.current;
    anchorRef.current = anchor;
    setViewCounts({ nodes: shown.length, links: shownLinks.length, capped: cut.capped });
    nodes.forEach(n => {
      const seat = seats[n.id];
      if (!seat) { n.seat = undefined; return; }
      n.seat = seat;
      n.x = n.fx = seat.x;
      n.y = n.fy = seat.y;
      n.vx = n.vy = 0;
      n.screenRadius = radius[n.id];
    });
    spatialIndexRef.current.rebuild(nodes.filter(n => n.seat));
    frameRef.current++;
    return changed;
  }, []);

  // See ADR-089: inline zoom handler avoids React hook ordering issues
  const initializeZoom = useCallback(() => {
    if (!containerRef.current) return;
    if (zoomBehaviorRef.current) return;


    const zoomHandler = zoom<HTMLDivElement, unknown>()
      .scaleExtent([ZOOM_LIMITS.min, ZOOM_LIMITS.max])
      .filter((event: any) => {
        // See ADR-089: filter prevents D3 zoom from stealing PIXI node events

        if (event.target?.tagName === 'CANVAS') {
        }

        if (event.type === 'wheel') {
          return !event.ctrlKey;
        }

        if (event.type === 'mousedown' || event.type === 'pointerdown') {
          // See ADR-089: left-click pans; right-click reserved for context menus
          return event.button === 0;
        }

        return true;
      })
      .wheelDelta((event: any) => {
        return -event.deltaY * (event.deltaMode === 1 ? 0.05 : event.deltaMode ? 1 : 0.002);
      })
      .on('zoom', function(event: any) {
        // See ADR-089: adjust D3 wheel transform to zoom around cursor on centered stage

        if (event.sourceEvent && event.sourceEvent.type === 'wheel') {
          const container = containerRef.current;
          if (!container) return;

          const rect = container.getBoundingClientRect();
          const mouseX = event.sourceEvent.clientX - rect.left;
          const mouseY = event.sourceEvent.clientY - rect.top;

          const currentTransform = currentTransformRef.current || zoomIdentity;

          const centerX = viewportRef.current.width / 2;
          const centerY = viewportRef.current.height / 2;

          const worldX = (mouseX - centerX - currentTransform.x) / currentTransform.k;
          const worldY = (mouseY - centerY - currentTransform.y) / currentTransform.k;

          const newScale = event.transform.k;

          const newX = mouseX - centerX - worldX * newScale;
          const newY = mouseY - centerY - worldY * newScale;

          event.transform.x = newX;
          event.transform.y = newY;

          const verifyX = worldX * newScale + newX + centerX;
          const verifyY = worldY * newScale + newY + centerY;

        }

        const transform: ZoomTransform = event.transform;
        currentTransformRef.current = transform;

        viewportRef.current.x = transform.x;
        viewportRef.current.y = transform.y;
        viewportRef.current.zoom = transform.k;

        // See ADR-089: update store in rAF to prevent React render loops
        const updateStore = () => {
          const store = useStore.getState();
          store.view.updateViewport(transform.k, { x: transform.x, y: transform.y });
        };
        requestAnimationFrame(updateStore);

        if (lodSystemRef.current) {
          lodSystemRef.current.updateViewport(viewportRef.current);
        }

        if (pixiAppRef.current?.stage) {
          const centerX = viewportRef.current.width / 2;
          const centerY = viewportRef.current.height / 2;
          pixiAppRef.current.stage.x = centerX + transform.x;
          pixiAppRef.current.stage.y = centerY + transform.y;
          pixiAppRef.current.stage.scale.set(transform.k, transform.k);

        }

        // See ADR-089: keep hit radius static; resizing on zoom breaks click targeting
      });

    const selection = select(containerRef.current);
    selection.call(zoomHandler);

    // See ADR-089: apply only pan/zoom offset; stage is already centered
    const initialTransform = zoomIdentity
      .translate(viewState.pan.x || 0, viewState.pan.y || 0)
      .scale(viewState.zoom || 1);

    selection.call(zoomHandler.transform, initialTransform);

    if (containerRef.current) {
      containerRef.current.style.touchAction = 'none';
      containerRef.current.style.position = 'relative';
      containerRef.current.style.overflow = 'hidden';
      containerRef.current.style.userSelect = 'none';
    }

    zoomBehaviorRef.current = zoomHandler;
  }, []);


  // See ADR-089: define before animation callbacks to avoid TDZ
  const throttledFrameUpdate = useRef<NodeJS.Timeout | null>(null);

  const scheduleFrameUpdate = useCallback(() => {
    if (throttledFrameUpdate.current) return;

    throttledFrameUpdate.current = setTimeout(() => {
      frameRef.current++;
      throttledFrameUpdate.current = null;
    }, 16);
  }, []);

  // See ADR-089: define stopAnimation before startAnimation for hook order
  const toggleSimulation = useCallback(() => {
    setIsSimulationPaused(prev => {
      const newPaused = !prev;

      isSimulationPausedRef.current = newPaused;

      if (newPaused) {
        animationStateRef.current.isActive = false;

        if (simulationRef.current) {
          // See ADR-089: zero velocities and alpha on pause while keeping PIXI ticker running
          enhancedNodesRef.current.forEach(node => {
            node.vx = 0;
            node.vy = 0;
          });

          simulationRef.current.alpha(0);
          simulationRef.current.alphaTarget(0);
          simulationRef.current.stop();
        }

      } else {
        animationStateRef.current.isActive = true;

        simulation.setSimulationSettled(false);

        if (simulationRef.current) {
          simulationRef.current.alpha(0.8).restart();
        }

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

    if (simulationRef.current) {
      simulationRef.current.alpha(0);
      simulationRef.current.stop();
    }
  }, []);

  const startAnimation = useCallback((trigger: AnimationState['trigger']) => {

    const state: AnimationState = {
      isActive: true,
      startTime: Date.now(),
      duration: Infinity,
      trigger
    };

    animationStateRef.current = state;
    setIsSimulationPaused(false);
    isSimulationPausedRef.current = false;

    if (animationTimerRef.current) {
      clearTimeout(animationTimerRef.current);
    }


    if (pixiAppRef.current?.ticker && !pixiAppRef.current.ticker.started) {
      pixiAppRef.current.ticker.start();
    }

    simulation.setSimulationSettled(false);

    if (simulationRef.current) {
      simulationRef.current.alpha(1.0).restart();
    }

    scheduleFrameUpdate();
  }, [scheduleFrameUpdate, simulation]);

  const manualRefresh = useCallback(() => {
    startAnimation('manual_refresh');
  }, [startAnimation]);

  useEffect(() => {
    (window as any).toggleSimulation = toggleSimulation;
    (window as any).manualRefresh = manualRefresh;
    return () => {
      delete (window as any).toggleSimulation;
      delete (window as any).manualRefresh;
    };
  }, [toggleSimulation, manualRefresh]);


  const createEnhancedNode = useCallback((node: GraphNode): EnhancedGraphNode => {
    const baseRadius = node.radius || viewState.nodeSize || DEFAULT_CONFIG.graph.defaultRadius;
    const currentZoom = viewState.zoom || 1;
    const minHitBoxSizeScreen = 20;
    const minHitBoxWorldSize = minHitBoxSizeScreen / currentZoom;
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

  const createEnhancedEdge = useCallback((edge: GraphEdge, nodes: Map<string, EnhancedGraphNode>): EnhancedGraphEdge | null => {
    const sourceNode = nodes.get(edge.source);
    const targetNode = nodes.get(edge.target);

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

  const createPixiNode = useCallback((node: EnhancedGraphNode): PIXI.Container => {
    const container = new PIXI.Container();
    container.eventMode = 'static';
    container.cursor = 'pointer';

    // See ADR-089: keep hit radius static and small for accurate targeting
    const visualRadius = node.screenRadius || DEFAULT_CONFIG.graph.defaultRadius;
    const hitRadius = visualRadius + 4;
    node.hitBoxRadius = hitRadius;
    container.hitArea = new PIXI.Circle(0, 0, hitRadius);

    if ((window as any).DEBUG_HIT_AREAS) {
      const hitAreaDebug = new PIXI.Graphics();
      hitAreaDebug.circle(0, 0, hitRadius);
      hitAreaDebug.setStrokeStyle({ width: 1, color: COLOR_SCHEMES.label.error, alpha: 0.3 });
      hitAreaDebug.stroke();
      container.addChild(hitAreaDebug);
    }


    let circle: PIXI.Graphics | PIXI.Sprite;

    if (useSpriteMode && textureAtlasRef.current) {
      const color = getNodeColor(node);
      const texture = textureAtlasRef.current.generateNodeTexture(color, visualRadius, getNodeRing(node));
      circle = new PIXI.Sprite(texture);
      circle.anchor.set(0.5);
      circle.eventMode = 'none';
    } else {
      circle = new PIXI.Graphics();
      circle.eventMode = 'none'; // See ADR-089: child graphics pass events through to node container
    }

    container.addChild(circle);

    let combinedLabel!: PIXI.Text;

    const artistText = node.artist || node.track?.artist || node.metadata?.artist || '–';
    const fullTitleText = node.title || node.track?.name || node.metadata?.title || node.metadata?.label || node.label || '–';

    const remixMatch = fullTitleText.match(/[\(\[](.+?(?:mix|remix|edit|version|dub|vip|rework|bootleg|flip)[^\)\]]*?)[\)\]]|[\-–]\s*(.+?(?:mix|remix|edit|version|dub|vip|rework|bootleg|flip).*)$/i);
    let remixText = remixMatch ? (remixMatch[1] || remixMatch[2] || '').trim() : '';

    if (!remixText && node.track?.metadata?.remix) {
      remixText = node.track.metadata.remix;
    }

    let titleText = fullTitleText;
    if (remixText) {
      titleText = fullTitleText.replace(/[\(\[](.+?(?:mix|remix|edit|version|dub|vip|rework|bootleg|flip)[^\)\]]*?)[\)\]]|[\-–]\s*(.+?(?:mix|remix|edit|version|dub|vip|rework|bootleg|flip).*)$/i, '').trim();
    }

    let yearText: string | number = node.year || node.track?.year || '';

    if (yearText) {
      const yearStr = yearText.toString();
      if (yearStr.length > 4) {
        const yearMatch = yearStr.match(/(\d{4})/);
        yearText = yearMatch ? yearMatch[1] : yearStr;
      }
    }

    const hasError = artistText.includes('ERROR') || titleText.includes('ERROR');

    if (Math.random() < 0.01) {
      debugLog('Node label data:', {
        id: node.id.substring(0, 20),
        artist: artistText,
        title: titleText,
        remix: remixText,
        year: yearText,
        fullTitle: fullTitleText,
        hasTrack: !!node.track,
      });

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

    const labelContainer = new PIXI.Container();
    labelContainer.eventMode = 'none';
    labelContainer.visible = false;

    const halo = { color: COLOR_SCHEMES.label.halo, width: 3, join: 'round' as const };
    const baseStyle = {
      fontFamily: LABEL_FONT,
      fontSize: 12,
      fontWeight: '600' as const,
      stroke: halo,
    };

    const artistLabel = new PIXI.Text({
      text: clip(artistText),
      style: { ...baseStyle, fill: hasError ? COLOR_SCHEMES.label.error : COLOR_SCHEMES.label.fill },
    });
    artistLabel.label = 'label-artist';
    artistLabel.anchor.set(0, 0.5);
    artistLabel.position.set(0, -14);
    labelContainer.addChild(artistLabel);

    const titleLine = [titleText, remixText ? `(${remixText})` : '', yearText ? `· ${yearText}` : ''].filter(Boolean).join(' ');
    const titleLabel = new PIXI.Text({
      text: clip(titleLine),
      style: { ...baseStyle, fontWeight: '400', fill: hasError ? COLOR_SCHEMES.label.error : COLOR_SCHEMES.label.secondary },
    });
    titleLabel.label = 'label-title';
    titleLabel.anchor.set(0, 0.5);
    titleLabel.position.set(0, 1);
    labelContainer.addChild(titleLabel);
    node.labelWidth = Math.max(artistLabel.width, titleLabel.width);

    container.addChild(labelContainer);

    combinedLabel = new PIXI.Text({
      text: `${artistText} - ${titleText}`,
      style: { ...baseStyle, fill: COLOR_SCHEMES.label.fill },
    });
    combinedLabel.visible = false;

    node.pixiNode = container;
    node.pixiCircle = circle;
    node.pixiLabel = combinedLabel;
    (node as any).pixiLabelContainer = labelContainer;

    const nodeId = node.id;

    // See ADR-089: read selection from global store to avoid stale local state
    let isDragging = false;
    let dragStartPosition = { x: 0, y: 0 };
    let lastClickTime = 0;
    let isPointerDown = false;

    // See ADR-089: pointerdown/pointerup with drag threshold handles clicks during animation
    container.on('pointerdown', (event) => {
      isPointerDown = true;
      const now = Date.now();

      dragStartPosition = { x: event.globalX, y: event.globalY };
      isDragging = false;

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

      if (!isPointerDown) return;
      isPointerDown = false;

      const dragDistance = Math.sqrt(
        Math.pow(event.globalX - dragStartPosition.x, 2) +
        Math.pow(event.globalY - dragStartPosition.y, 2)
      );

      if (dragDistance < 5) {
        processNodeClick(event, nodeId, node);
      }

      isDragging = false;

      // See ADR-089: stop propagation so D3 zoom ignores node clicks
      event.stopPropagation();
    });

    container.on('pointermove', (event) => {
      if (!isPointerDown) return;

      const dragDistance = Math.sqrt(
        Math.pow(event.globalX - dragStartPosition.x, 2) +
        Math.pow(event.globalY - dragStartPosition.y, 2)
      );

      if (dragDistance > 3) {
        isDragging = true;
      }

      // See ADR-089: stop propagation so D3 pan ignores node drags
      event.stopPropagation();
    });

    container.on('pointerenter', (event) => {

      if (graph?.setHoveredNode && !isDragging) {
        graph.setHoveredNode(nodeId);

        const isCurrentlySelected = useStore.getState().viewState.selectedNodes.has(nodeId);

        if (circle && !isCurrentlySelected) {
          circle.tint = NO_TINT;
        }
      }

      event.stopPropagation();
    });

    container.on('pointerleave', (event) => {

      if (graph?.setHoveredNode) {
        graph.setHoveredNode(null);

        const isCurrentlySelected = useStore.getState().viewState.selectedNodes.has(nodeId);

        if (circle) {
          circle.tint = NO_TINT;
        }
      }

      event.stopPropagation();
    });

    container.on('rightclick', (event) => {
      event.preventDefault();
      event.stopPropagation();

      if (onTrackRightClick && node.track) {
        const canvas = event.target.parent?.parent as any;
        const canvasRect = canvas?.view?.getBoundingClientRect?.();

        if (canvasRect) {
          const domX = canvasRect.left + event.globalX;
          const domY = canvasRect.top + event.globalY;
          onTrackRightClick(node.track, { x: domX, y: domY });
        } else {
          onTrackRightClick(node.track, { x: event.globalX, y: event.globalY });
        }
      }

      handleNodeRightClick(nodeId, event);
    });

    const processNodeClick = (event: any, nodeId: string, node: EnhancedGraphNode) => {
      const now = Date.now();

      if (now - lastClickTime < 150) {
        return;
      }
      lastClickTime = now;

      const isCtrlClick = event.ctrlKey || event.metaKey;
      const isShiftClick = event.shiftKey;

      switch (viewState.selectedTool) {
        case 'select':
          const isCurrentlySelected = useStore.getState().viewState.selectedNodes.has(nodeId);

          if (isCtrlClick) {
            graph.toggleNodeSelection(nodeId);
          } else if (isShiftClick) {
            const selectedNodes = useStore.getState().viewState.selectedNodes;
            const lastSelectedId = Array.from(selectedNodes).pop();

            if (lastSelectedId && lastSelectedId !== nodeId) {
              const lastNode = enhancedNodesRef.current.get(lastSelectedId);
              const currentNode = enhancedNodesRef.current.get(nodeId);

              if (lastNode && currentNode && lastNode.x !== undefined && lastNode.y !== undefined &&
                  currentNode.x !== undefined && currentNode.y !== undefined) {
                const minX = Math.min(lastNode.x, currentNode.x);
                const maxX = Math.max(lastNode.x, currentNode.x);
                const minY = Math.min(lastNode.y, currentNode.y);
                const maxY = Math.max(lastNode.y, currentNode.y);

                enhancedNodesRef.current.forEach((n) => {
                  if (n.x !== undefined && n.y !== undefined &&
                      n.x >= minX && n.x <= maxX &&
                      n.y >= minY && n.y <= maxY) {
                    graph.selectNode(n.id);
                  }
                });

                debugLog(`Range selected ${useStore.getState().viewState.selectedNodes.size} nodes`);
              } else {
                graph.selectNode(nodeId);
              }
            } else {
              graph.selectNode(nodeId);
            }
          } else {
            if (!isCurrentlySelected || useStore.getState().viewState.selectedNodes.size > 1) {
              graph.clearSelection?.();
              graph.toggleNodeSelection(nodeId);
            }
          }

          const newSelectionState = useStore.getState().viewState.selectedNodes.has(nodeId);
          if (circle) {
            circle.tint = NO_TINT;
          }

          if (node?.track && onTrackSelect) {
            onTrackSelect(node.track);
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
    };


    return container;
  }, [graph, pathfinding, viewState, pathfindingState, useSpriteMode, getNodeColor, getNodeRing]);

  const createPixiEdge = useCallback((edge: EnhancedGraphEdge): PIXI.Graphics => {
    const graphics = new PIXI.Graphics();
    edge.pixiEdge = graphics;
    return graphics;
  }, []);

  const updateNodeVisuals = useCallback((node: EnhancedGraphNode, lodLevel: number) => {
    if (!node.pixiNode || !node.pixiCircle || !node.pixiLabel) return;

    // See ADR-089: keep nodes at least 1.5px on screen below 25% zoom
    const zoomK = currentTransformRef.current?.k ?? 1;
    const screenRadius = drawnRadius(node.screenRadius || DEFAULT_CONFIG.graph.defaultRadius, zoomK);

    // See ADR-089: never resize hit area during render updates

    const color = getNodeColor(node);
    const alpha = lodLevel > 1 ? 0.5 : node.opacity || 1;

    node.pixiNode.position.set(node.x || 0, node.y || 0);

    const ring = getNodeRing(node);
    if (node.pixiCircle instanceof PIXI.Sprite) {
      if (textureAtlasRef.current) {
        const texture = textureAtlasRef.current.generateNodeTexture(color, screenRadius, ring);
        if (node.pixiCircle.texture !== texture) node.pixiCircle.texture = texture;
      }
      node.pixiCircle.tint = NO_TINT;
      node.pixiCircle.alpha = alpha;
    } else {
      const g = node.pixiCircle as PIXI.Graphics;
      g.clear();

      if (ring) {
        g.circle(0, 0, screenRadius + ring.gap);
        g.setStrokeStyle({ width: ring.width, color: ring.color, alpha: alpha });
        g.stroke();
      }

      g.circle(0, 0, screenRadius);
      g.fill({ color: color, alpha: alpha });
      g.setStrokeStyle({ width: 1.5, color: COLOR_SCHEMES.node.outline, alpha: alpha });
      g.stroke();
    }

    // See ADR-089: below 25% zoom show labels only for hovered/selected/playing tracks
    const shouldShowLabel = viewState.showLabels && lodLevel < 3 && (labelsForAll(zoomK) || !!ring);

    const labelContainer = (node as any).pixiLabelContainer as PIXI.Container | undefined;
    if (labelContainer) {
      labelContainer.visible = shouldShowLabel;

      if (shouldShowLabel) {
        labelContainer.position.set(screenRadius + 8, -screenRadius * 0.5);
      }
    }

    node.pixiLabel.visible = false;
  }, [getNodeColor, getNodeRing, viewState]);

  const updateEdgeVisuals = useCallback((edge: EnhancedGraphEdge, lodLevel: number) => {
    if (!edge.pixiEdge || !edge.sourceNode || !edge.targetNode) {
      return;
    }
    if (typeof edge.sourceNode.x !== 'number' || typeof edge.sourceNode.y !== 'number' ||
        typeof edge.targetNode.x !== 'number' || typeof edge.targetNode.y !== 'number') {
      return;
    }

    const sourceId = typeof edge.source === 'object' ? edge.source.id : edge.source;
    const targetId = typeof edge.target === 'object' ? edge.target.id : edge.target;

    const isPathEdge = pathfindingState.currentPath?.path.some((p, i) => {
      const next = pathfindingState.currentPath!.path[i + 1];
      return next && (
        (p.track.id === sourceId && next.track.id === targetId) ||
        (p.track.id === targetId && next.track.id === sourceId)
      );
    });

    // See ADR-089: four width/opacity link bands (DR-035); path links >=3px full opacity
    const bands = edgeBandsRef.current ??= edgeBandStyles();
    const band = bands[edgeBandOf(edge.weight ?? 0, mostWeightRef.current) - 1];
    const screenWidth = isPathEdge ? Math.max(3, band.width) : band.width;

    const color = getEdgeColor(edge);
    const isHighlighted = isPathEdge || color === COLOR_SCHEMES.edge.selected;
    const alpha = isHighlighted ? 1.0 : band.alpha * (lodLevel > 1 ? 0.5 : 1);

    const sourceRadius = (edge.sourceNode as any).screenRadius || viewState.nodeSize || DEFAULT_CONFIG.graph.defaultRadius;
    const targetRadius = (edge.targetNode as any).screenRadius || viewState.nodeSize || DEFAULT_CONFIG.graph.defaultRadius;

    const dx = edge.targetNode.x - edge.sourceNode.x;
    const dy = edge.targetNode.y - edge.sourceNode.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < 0.01) {
      edge.pixiEdge.clear();
      return;
    }

    const nx = dx / distance;
    const ny = dy / distance;

    const startX = edge.sourceNode.x + nx * sourceRadius;
    const startY = edge.sourceNode.y + ny * sourceRadius;
    const endX = edge.targetNode.x - nx * targetRadius;
    const endY = edge.targetNode.y - ny * targetRadius;

    // See ADR-089: skip edge redraw when endpoints and path state unchanged
    const positionThreshold = 0.1;
    const positionsChanged =
      edge.lastSourceX === undefined ||
      edge.lastSourceY === undefined ||
      edge.lastTargetX === undefined ||
      edge.lastTargetY === undefined ||
      Math.abs(startX - edge.lastSourceX) > positionThreshold ||
      Math.abs(startY - edge.lastSourceY) > positionThreshold ||
      Math.abs(endX - edge.lastTargetX) > positionThreshold ||
      Math.abs(endY - edge.lastTargetY) > positionThreshold ||
      edge.lastPathState !== isPathEdge ||
      (edge as { lastColor?: number }).lastColor !== color ||
      (edge as { lastAlpha?: number }).lastAlpha !== alpha;

    if (positionsChanged) {
      edge.pixiEdge.clear();
      edge.pixiEdge.setStrokeStyle({ width: screenWidth, color: color, alpha: alpha });
      edge.pixiEdge.moveTo(startX, startY);
      edge.pixiEdge.lineTo(endX, endY);
      edge.pixiEdge.stroke();

      edge.lastSourceX = startX;
      edge.lastSourceY = startY;
      edge.lastTargetX = endX;
      edge.lastTargetY = endY;
      edge.lastPathState = isPathEdge;
      (edge as { lastColor?: number }).lastColor = color;
      (edge as { lastAlpha?: number }).lastAlpha = alpha;
    }


    edge.lodLevel = lodLevel;
    edge.lastUpdateFrame = frameRef.current;
  }, [getEdgeColor, viewState, pathfindingState]);

  const renderFrame = useCallback(() => {
    if (!lodSystemRef.current || !pixiAppRef.current) return;

    // See ADR-089: throttle renderFrame to 30fps
    const currentTime = performance.now();
    const lastFrameTime = lastFrameTimeRef.current || 0;
    const frameInterval = 1000 / 30;

    if (currentTime - lastFrameTime < frameInterval && enhancedNodesRef.current.size > 100) {
      return;
    }
    lastFrameTimeRef.current = currentTime;

    // See ADR-089: keep rendering while paused so frozen nodes remain visible

    const currentFrame = frameRef.current;
    const { frameRate, renderTime, shouldOptimize } = performanceMonitorRef.current.update();

    const visibleNodes = Array.from(enhancedNodesRef.current.values()).filter(n => n.isVisible).length;
    const visibleEdges = Array.from(enhancedEdgesRef.current.values()).filter(e => e.isVisible).length;

    performanceStore.updatePerformanceMetrics({
      frameRate,
      renderTime,
      visibleNodes,
      visibleEdges,
      nodeCount: enhancedNodesRef.current.size,
      edgeCount: enhancedEdgesRef.current.size,
    });

    if (currentFrame === lastRenderFrame.current) return;
    lastRenderFrame.current = currentFrame;

    const lodSystem = lodSystemRef.current;
    lodSystem.updateCounts(enhancedNodesRef.current.size, enhancedEdgesRef.current.size);

    if (viewState.showEdges && edgesContainerRef.current) {
      let visibleEdgeCount = 0;

      // See ADR-089: iterate only LOD-visible edges
      const visibleEdgesArray = Array.from(enhancedEdgesRef.current.values()).filter(edge => {
        const lodLevel = lodSystem.getEdgeLOD(edge);
        const shouldRender = lodLevel < 3 && !!edge.sourceNode?.seat && !!edge.targetNode?.seat;
        if (edge.pixiEdge) edge.pixiEdge.visible = shouldRender;
        edge.isVisible = shouldRender;
        return shouldRender;
      });

      for (const edge of visibleEdgesArray) {
        const lodLevel = lodSystem.getEdgeLOD(edge);
        updateEdgeVisuals(edge, lodLevel);
      }

    }

    if (nodesContainerRef.current) {


      let visibleNodeCount = 0;

      // See ADR-089: iterate only LOD-visible nodes
      const visibleNodesArray = Array.from(enhancedNodesRef.current.values()).filter(node => {
        const lodLevel = lodSystem.getNodeLOD(node);
        const shouldRender = lodLevel < 3 && !!node.seat;
        if (node.pixiNode) node.pixiNode.visible = shouldRender;
        node.isVisible = shouldRender;
        return shouldRender;
      });

      for (const node of visibleNodesArray) {
        const lodLevel = lodSystem.getNodeLOD(node);
        updateNodeVisuals(node, lodLevel);
      }

    }

  }, [viewState, updateNodeVisuals, updateEdgeVisuals, performance]);

  const navigateToNode = useCallback((nodeId: string, options?: { highlight?: boolean; openModal?: boolean }) => {
    const node = enhancedNodesRef.current.get(nodeId);

    if (!node || !zoomBehaviorRef.current || !containerRef.current) {
      console.warn(`Cannot navigate to node ${nodeId}: node or zoom behavior not found`);
      return;
    }

    const div = select(containerRef.current);
    const viewport = viewportRef.current;
    const k = currentTransformRef.current.k;

    const newX = -(node.x * k);
    const newY = -(node.y * k);


    (div as any).transition()
      .duration(500)
      .ease((t: number) => t * (2 - t))
      .call(
        zoomBehaviorRef.current.transform,
        zoomIdentity.translate(newX, newY).scale(k)
      );

    if (options?.highlight && node.pixiNode) {
      const circle = node.pixiNode.children.find(child => child instanceof PIXI.Graphics) as PIXI.Graphics | undefined;
      if (circle) {
        const originalTint = circle.tint;
        circle.tint = NO_TINT;
        setTimeout(() => {
          circle.tint = originalTint;
        }, 1000);
      }
    }

    if (options?.openModal && node.track && onTrackSelect) {
      onTrackSelect(node.track);
    }
  }, [onTrackSelect]);

  // See ADR-089: fit camera respects reduced motion and sets whole-library min zoom
  const fitToContent = useCallback(() => {
    if (!zoomBehaviorRef.current || !containerRef.current) return;
    const points = Array.from(enhancedNodesRef.current.values())
      .filter(n => n.seat && typeof n.x === 'number' && typeof n.y === 'number')
      .map(n => ({ x: n.x, y: n.y, r: n.screenRadius }));
    const root = getComputedStyle(document.documentElement);
    const fit = fitTransform(points, viewportRef.current, parseFloat(root.getPropertyValue('--space-8')) || 0,
      { min: fitFloor(viewRef.current), max: ZOOM_LIMITS.max });
    if (!fit) return;
    const range = zoomRange(viewRef.current, fit.k);
    zoomBehaviorRef.current.scaleExtent([range.min, range.max]);
    setMinZoom(range.min);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const duration = reduced ? 0 : parseFloat(root.getPropertyValue('--duration-slow')) || 0;
    select(containerRef.current).transition()
      .duration(duration)
      .ease(cssEase(root.getPropertyValue('--ease-standard')))
      .call(zoomBehaviorRef.current.transform, zoomIdentity.translate(fit.x, fit.y).scale(fit.k));
  }, []);

  const moveCamera = useCallback((to: ZoomTransform) => {
    if (!zoomBehaviorRef.current || !containerRef.current) return;
    const root = getComputedStyle(document.documentElement);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    select(containerRef.current).transition()
      .duration(reduced ? 0 : parseFloat(root.getPropertyValue('--duration-slow')) || 0)
      .ease(cssEase(root.getPropertyValue('--ease-standard')))
      .call(zoomBehaviorRef.current.transform, to);
  }, []);

  const zoomBy = useCallback((direction: 1 | -1) => {
    // See ADR-089: scaling offset keeps centered stage fixed
    const t = currentTransformRef.current || zoomIdentity;
    const [min, max] = zoomBehaviorRef.current?.scaleExtent() ?? [ZOOM_LIMITS.min, ZOOM_LIMITS.max];
    const k = zoomStep(t.k, direction, { min, max });
    moveCamera(zoomIdentity.translate(t.x * (k / t.k), t.y * (k / t.k)).scale(k));
    setAnnouncement(`Zoom ${zoomLabel(k)}`);
  }, [moveCamera]);

  const changeView = useCallback((next: GraphView) => {
    if (next === viewRef.current) return;
    viewRef.current = next;
    setGraphView(next);
    storeGraphView(next);
    applySeats(nowPlayingRef.current);
    fitToContent();
    const shown = Array.from(enhancedNodesRef.current.values()).filter(n => n.seat).length;
    setAnnouncement(`View: ${next === 'library' ? 'whole library' : 'neighbourhood'}, ${SN.format.count(shown)} nodes`);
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
    if (!paused && applySeats(nowPlayingRef.current)) fitToContent();
    frameRef.current++;
    setAnnouncement(paused ? 'Layout paused' : 'Layout resumed');
  }, [applySeats, fitToContent]);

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

    const clampedZoom = Math.max(
      DEFAULT_CONFIG.ui.minZoom,
      Math.min(zoomLevel, DEFAULT_CONFIG.ui.maxZoom)
    );

    const translateX = -node.x * clampedZoom;
    const translateY = -node.y * clampedZoom;

    const div = select(containerRef.current);
    (div as any).transition()
      .duration(750)
      .ease((t: number) => t * (2 - t))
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

  const handleNodeClick = useCallback((nodeId: string) => {
    const tool = viewState.selectedTool;

    if (showDebugInfo) {
      console.group(`Node Click Detected`);
    }

    const node = enhancedNodesRef.current.get(nodeId);
    if (node && showDebugInfo) {

      if (node.pixiCircle) {
        const originalTint = node.pixiCircle.tint;
        const originalAlpha = node.pixiCircle.alpha;
        const originalScale = node.pixiNode?.scale.x || 1;

        node.pixiCircle.tint = NO_TINT;
        node.pixiCircle.alpha = 1;
        if (node.pixiNode) {
          node.pixiNode.scale.set(originalScale * 1.2);
        }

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
        graph.toggleNodeSelection(nodeId);

        navigateToNode(nodeId, { highlight: true, openModal: !!node?.track });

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
  }, [viewState, pathfindingState, graph, pathfinding, navigateToNode, showDebugInfo]);

  const handleNodeHover = useCallback((nodeId: string, isHovering: boolean) => {
    if (showDebugInfo) {
      if (isHovering) {
      } else {
      }
    }
    graph.setHoveredNode(isHovering ? nodeId : null);
  }, [graph, showDebugInfo]);

  // See ADR-089: suppress canvas context menu immediately after node right-click
  const nodeRightClickedRef = useRef(false);

  const handleNodeRightClick = useCallback((nodeId: string, event: PIXI.FederatedPointerEvent) => {
    event.preventDefault();

    nodeRightClickedRef.current = true;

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

    const node = enhancedNodesRef.current.get(nodeId);
    if (node) {
      const syntheticEvent = {
        clientX: event.clientX,
        clientY: event.clientY,
        preventDefault: () => event.preventDefault(),
        stopPropagation: () => event.stopPropagation(),
      } as React.MouseEvent;

      openContextMenu(syntheticEvent, 'node', node);
    }
  }, [showDebugInfo, openContextMenu]);

  const handleResize = useCallback(() => {
    if (!pixiAppRef.current || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    pixiAppRef.current.renderer.resize(rect.width, rect.height);

    pixiAppRef.current.stage.position.set(rect.width / 2, rect.height / 2);

    viewportRef.current.width = rect.width;
    viewportRef.current.height = rect.height;

    setMainGraphWidth(rect.width);
    setMainGraphHeight(rect.height);

    if (lodSystemRef.current) {
      lodSystemRef.current.updateViewport(viewportRef.current);
    }

  }, [setMainGraphWidth, setMainGraphHeight]);

  const generateDataHash = useCallback((nodes: GraphNode[], edges: GraphEdge[]): string => {
    // See ADR-089: hash structural IDs only so x/y updates do not re-init
    const nodeHash = nodes.map(n => n.id).sort().join('|');
    const edgeHash = edges.map(e => `${e.id}:${e.source}:${e.target}`).sort().join('|');
    return `${nodeHash}#${edgeHash}`;
  }, []);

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

    if (!enhancedNodesRef.current) {
      enhancedNodesRef.current = new Map();
    }
    if (!enhancedEdgesRef.current) {
      enhancedEdgesRef.current = new Map();
    }

    // See ADR-089: read graphData via ref to keep updateGraphData stable
    const currentGraphData = graphDataRef.current;

    debugLog('[GraphVisualization] updateGraphData processing:', {
      nodeCount: currentGraphData.nodes.length,
      edgeCount: currentGraphData.edges.length,
      existingNodesInMap: enhancedNodesRef.current.size,
      existingEdgesInMap: enhancedEdgesRef.current.size
    });

    const newDataHash = generateDataHash(currentGraphData.nodes, currentGraphData.edges);
    const isNewData = newDataHash !== lastDataHashRef.current;
    const wasEmpty = lastDataHashRef.current === '';

    if (!isNewData && !wasEmpty) {
      return;
    }

    lastDataHashRef.current = newDataHash;

    const simulation = simulationRef.current;

    // See ADR-089: incremental diff avoids full PIXI teardown below 30% churn
    const existingNodeIds = new Set(enhancedNodesRef.current.keys());
    const newNodeIds = new Set(currentGraphData.nodes.map(n => n.id));
    const existingEdgeIds = new Set(enhancedEdgesRef.current.keys());
    const newEdgeIds = new Set(currentGraphData.edges.map(e => e.id));

    const nodesToAdd = currentGraphData.nodes.filter(n => !existingNodeIds.has(n.id));
    const nodesToRemove = Array.from(existingNodeIds).filter(id => !newNodeIds.has(id));
    const nodesToUpdate = currentGraphData.nodes.filter(n => existingNodeIds.has(n.id));

    const edgesToAdd = currentGraphData.edges.filter(e => !existingEdgeIds.has(e.id));
    const edgesToRemove = Array.from(existingEdgeIds).filter(id => !newEdgeIds.has(id));

    const needsFullRebuild = wasEmpty ||
                             nodesToRemove.length > existingNodeIds.size * 0.3 ||
                             nodesToAdd.length > newNodeIds.size * 0.3;

    if (needsFullRebuild) {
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

      enhancedNodesRef.current.clear();
      enhancedEdgesRef.current.clear();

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

    } else {

      nodesToRemove.forEach(nodeId => {
        const node = enhancedNodesRef.current.get(nodeId);
        if (node?.pixiNode) {
          node.pixiNode.removeAllListeners();
          node.pixiNode.destroy({ children: true, texture: false });
          nodesContainerRef.current!.removeChild(node.pixiNode);
        }
        enhancedNodesRef.current.delete(nodeId);
      });

      nodesToAdd.forEach(nodeData => {
        const node = createEnhancedNode(nodeData);
        const pixiContainer = createPixiNode(node);
        nodesContainerRef.current!.addChild(pixiContainer);
        enhancedNodesRef.current.set(node.id, node);
      });

      nodesToUpdate.forEach(nodeData => {
        const existingNode = enhancedNodesRef.current.get(nodeData.id);
        if (existingNode) {
          Object.assign(existingNode, nodeData);
        }
      });

      edgesToRemove.forEach(edgeId => {
        const edge = enhancedEdgesRef.current.get(edgeId);
        if (edge?.pixiEdge) {
          edge.pixiEdge.destroy();
          edgesContainerRef.current!.removeChild(edge.pixiEdge);
        }
        enhancedEdgesRef.current.delete(edgeId);
      });

      edgesToAdd.forEach(edgeData => {
        const edge = createEnhancedEdge(edgeData, enhancedNodesRef.current);
        if (edge) {
          const pixiGraphics = createPixiEdge(edge);
          edgesContainerRef.current!.addChild(pixiGraphics);
          enhancedEdgesRef.current.set(edge.id, edge);
        }
      });
    }

    const nodeMap = enhancedNodesRef.current;

    if (needsFullRebuild) {

      const seenEdgeIds = new Set<string>();
      const nodeIds = new Set(currentGraphData.nodes.map(n => n.id));
      const validEdges = currentGraphData.edges.filter(edge => {
        const sourceExists = nodeIds.has(edge.source);
        const targetExists = nodeIds.has(edge.target);
        // See ADR-089: canonical order-independent edge ID for deduplication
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

      validEdges.forEach(edgeData => {
        const edge = createEnhancedEdge(edgeData, nodeMap);
        if (!edge) {
          return;
        }

        const pixiGraphics = createPixiEdge(edge);

        edgesContainerRef.current!.addChild(pixiGraphics);
        enhancedEdgesRef.current.set(edge.id, edge);
      });
    }

    const nodes = Array.from(nodeMap.values());
    if (!layoutPausedRef.current || !nodes.some(n => n.seat)) applySeats(nowPlayingRef.current);
    simulation.nodes(nodes);
    if (needsFullRebuild) requestAnimationFrame(() => fitToContent());

    if (!isSimulationPausedRef.current) {
      useStore.getState().simulation.setSimulationSettled(false);

      simulation.alpha(1.0).restart();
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

    spatialIndexRef.current.rebuild(Array.from(nodeMap.values()).filter(n => n.seat));

    frameRef.current++;
  }, [createEnhancedNode, createPixiNode, createEnhancedEdge, createPixiEdge, generateDataHash, startAnimation, applySeats, fitToContent]);

  // See ADR-089: re-seat and fit only when anchor changes
  useEffect(() => {
    nowPlayingRef.current = nowPlayingId;
    if (!isInitialized || enhancedNodesRef.current.size === 0 || layoutPausedRef.current) return;
    if (applySeats(nowPlayingId)) fitToContent();
  }, [nowPlayingId, viewState.selectedNodes, isInitialized, applySeats, fitToContent]);

  // See ADR-089: keep graphDataRef synced for stable updateGraphData
  useEffect(() => {
    graphDataRef.current = graphData;
  }, [graphData]);

  const currentDataHash = useMemo(() =>
    generateDataHash(graphData.nodes, graphData.edges),
    [graphData.nodes, graphData.edges, generateDataHash]
  );


  useEffect(() => {
    return onThemeChange(() => {
      COLOR_SCHEMES = buildColorSchemes();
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
      const atlas = textureAtlasRef.current;
      // See ADR-089: destroy old textures only after all sprites swap
      const stale: PIXI.Texture[] = atlas ? atlas.detach() : [];
      enhancedNodesRef.current.forEach((node) => {
        if (node.pixiCircle instanceof PIXI.Sprite && atlas) {
          node.pixiCircle.texture = atlas.generateNodeTexture(getNodeColor(node), node.screenRadius || DEFAULT_CONFIG.graph.defaultRadius, getNodeRing(node));
        }
        const labels = (node as { pixiLabelContainer?: PIXI.Container }).pixiLabelContainer;
        labels?.children.forEach((child) => {
          if (!(child instanceof PIXI.Text)) return;
          child.style.fill = child.label === 'label-title' ? COLOR_SCHEMES.label.secondary : COLOR_SCHEMES.label.fill;
          child.style.stroke = { color: COLOR_SCHEMES.label.halo, width: 3, join: 'round' };
        });
      });
      enhancedEdgesRef.current.forEach((edge) => { edge.lastSourceX = undefined; });
      stale.forEach((t) => t.destroy(true));
      app.render();
    });
  }, [getNodeColor, getNodeRing]);

  useEffect(() => {
    let cancelled = false;
    const initializeAfterMount = () => {
      // See ADR-089: wait up to 1.5s for Inter font before baking PIXI labels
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
        initializePixi();
      });
    };

    const timeoutId = setTimeout(initializeAfterMount, 0);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);

      if (pixiAppRef.current) {

        if (pixiAppRef.current.ticker) {
          try {
            pixiAppRef.current.ticker.stop();
            // See ADR-089: let app.destroy() handle ticker listeners (PIXI v8)
          } catch (error) {
            console.warn('Ticker stop warning:', error);
          }
        }


        [nodesContainerRef, edgesContainerRef, labelsContainerRef, interactionContainerRef].forEach((containerRef, index) => {
          if (containerRef.current) {
            try {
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
              containerRef.current = null;
            }
          }
        });

        // See ADR-089: stop D3 simulation before clearing node/edge maps
        if (simulationRef.current) {
          simulationRef.current.stop();
          simulationRef.current = null;
        }

        enhancedNodesRef.current.clear();
        enhancedEdgesRef.current.clear();

        pixiAppRef.current.destroy(true, {
          children: true,
          texture: true
        });

        // See ADR-089: manual PIXI v8 renderGroup cleanup before nulling app ref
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

      if (textureAtlasRef.current) {
        textureAtlasRef.current.destroy();
        textureAtlasRef.current = null;
      }


      if (performanceTimerRef.current) {
        clearInterval(performanceTimerRef.current);
        performanceTimerRef.current = null;
      }

      if (animationTimerRef.current) {
        clearTimeout(animationTimerRef.current);
        animationTimerRef.current = null;
      }

      if (uiTimerRef.current) {
        clearInterval(uiTimerRef.current);
        uiTimerRef.current = null;
      }

      if (throttledFrameUpdate.current) {
        clearTimeout(throttledFrameUpdate.current);
        throttledFrameUpdate.current = null;
      }
    };
  }, [initializePixi, startAnimation]);

  useEffect(() => {
    if (isInitialized) {
      initializeSimulation();
      initializeZoom();

      if ('memory' in performance) {
        memoryStatsRef.current.initialMemory = (performance as any).memory.usedJSHeapSize;

        performanceTimerRef.current = setInterval(() => {
          if ('memory' in performance) {
            const memInfo = (performance as any).memory;
            const currentMemory = memInfo.usedJSHeapSize;
            const memoryDiff = currentMemory - memoryStatsRef.current.lastMemory;

            if ((pixiAppRef.current?.renderer as any)?.gl) {
              const gl = (pixiAppRef.current.renderer as any).gl;
              const webglMemory = {
                buffers: gl.getParameter(gl.MAX_VERTEX_ATTRIBS),
                textures: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),
                programs: gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS)
              };
              memoryStatsRef.current.webglMemory = webglMemory;
            }

            if (memoryDiff > 20 * 1024 * 1024 && showDebugInfo) {
              console.warn(`Memory increase detected: +${(memoryDiff / 1024 / 1024).toFixed(2)}MB`, {
                current: `${(currentMemory / 1024 / 1024).toFixed(2)}MB`,
                limit: `${(memInfo.jsHeapSizeLimit / 1024 / 1024).toFixed(2)}MB`,
                webgl: memoryStatsRef.current.webglMemory
              });
            }

            memoryStatsRef.current.lastMemory = currentMemory;
          }
        }, 5000);
      }
    }
  }, [isInitialized, initializeSimulation, initializeZoom]);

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

  useEffect(() => {
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [handleResize]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.target && (event.target as any).tagName?.toLowerCase() === 'input') {
        return;
      }

      // See ADR-089: canvas shortcuts ignore focused controls and inputs
      const focused = event.target as HTMLElement | null;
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
          setShowDebugInfo(prev => {
            const newValue = !prev;
            if (newValue) {
              console.group('Debug Information');
              console.groupEnd();

              (window as any).DEBUG_HIT_AREAS = true;
            } else {
              (window as any).DEBUG_HIT_AREAS = false;
            }
            return newValue;
          });
          break;

        case 'h':
          console.group('Keyboard Shortcuts');
          console.groupEnd();
          break;

        case 'escape':
          graph.clearSelection?.();
          break;

        case 'a':
          if (event.ctrlKey || event.metaKey) {
            event.preventDefault();
            const visibleNodes = Array.from(enhancedNodesRef.current.values())
              .filter(node => node.isVisible);

            visibleNodes.forEach(node => {
              graph.toggleNodeSelection(node.id);
            });
          }
          break;

        case 'tab':
          event.preventDefault();
          const selectedNodes = Array.from(viewState.selectedNodes);
          if (selectedNodes.length > 0) {
            const direction = event.shiftKey ? -1 : 1;
            focusedNodeIndexRef.current = (focusedNodeIndexRef.current + direction + selectedNodes.length) % selectedNodes.length;

            const focusedNodeId = selectedNodes[focusedNodeIndexRef.current];

            navigateToNode(focusedNodeId, { highlight: true, openModal: false });
          } else {
          }
          break;

        case 'enter':
          if (viewState.hoveredNode) {
            const node = enhancedNodesRef.current.get(viewState.hoveredNode);
            if (node?.track && onTrackSelect) {
              onTrackSelect(node.track);
            }
          }
          break;

        case 'arrowup':
        case 'arrowdown':
        case 'arrowleft':
        case 'arrowright':
          event.preventDefault();

          if (zoomBehaviorRef.current && containerRef.current) {
            const panAmount = 50;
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
          if (showDebugInfo) {
          }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewState, showDebugInfo, graph, onTrackSelect, navigateToNode, zoomBy, fitView, togglePause]);

  useEffect(() => {
    scheduleFrameUpdate();
  }, [viewState.showLabels, viewState.showEdges, viewState.nodeSize, viewState.edgeOpacity, scheduleFrameUpdate]);

  // See ADR-089: rebind PIXI ticker when renderFrame closure updates
  useEffect(() => {
    if (pixiAppRef.current?.ticker) {
      pixiAppRef.current.ticker.remove(renderFrame as any);
      pixiAppRef.current.ticker.add(renderFrame as any);
    }
  }, [renderFrame]);

  useEffect(() => {
    scheduleFrameUpdate();
  }, [viewState.selectedNodes, scheduleFrameUpdate]);

  useEffect(() => {
    focusedNodeIndexRef.current = 0;
  }, [viewState.selectedNodes]);

  useEffect(() => {
    scheduleFrameUpdate();
  }, [viewState.hoveredNode, scheduleFrameUpdate]);

  useEffect(() => {
    scheduleFrameUpdate();
  }, [pathfindingState.currentPath, pathfindingState.selectedWaypoints, scheduleFrameUpdate]);

  useEffect(() => {
    const navRequest = viewState.navigationRequest;
    if (!navRequest) return;

    navigateToNode(navRequest.nodeId, navRequest.options);

    if (navRequest.options?.selectNode !== false) {
      graph.selectNode(navRequest.nodeId);
    }
  }, [viewState.navigationRequest, navigateToNode, graph]);


  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    if (nodeRightClickedRef.current) {
      e.preventDefault();
      return;
    }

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
        fitToContent,
        centerOnNode,
      });
    }
  }, [openContextMenu, forceSettings, setForceSettings, useSpriteMode, setUseSpriteMode, fitToContent, centerOnNode]);

  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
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
          <span className="sn-loading-state__inline" role="status">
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

      {isInitialized && (
        <GraphControlsDock
          zoom={viewState.zoom || 1}
          minZoom={minZoom}
          paused={layoutPaused}
          nodes={viewCounts.nodes}
          links={viewCounts.links}
          ofNodes={viewCounts.capped ? graphData.nodes.length : undefined}
          view={graphView}
          onViewChange={changeView}
          announcement={announcement}
          onZoomIn={() => zoomBy(1)}
          onZoomOut={() => zoomBy(-1)}
          onFit={fitView}
          onReset={resetView}
          onTogglePause={togglePause}
        />
      )}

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