
import * as PIXI from 'pixi.js';
import {
  calculateNodeVisualProperties,
  calculateEdgeVisualProperties,
  getVisualEncodingStats,
  type NodeVisualProperties,
  type EdgeVisualProperties,
} from './visualEncoding';
import {
  batchCalculateNodeLOD,
  applyNodeLOD,
  applyEdgeLOD,
  calculateLODStats,
  shouldUseAggressiveLOD,
  type LODViewport,
  type LODLevel,
} from './lodRenderer';
import {
  performEdgeBundling,
  getEdgeBundlingStats,
  type EdgeControlPoints,
} from './edgeBundling';
import { GraphNode, GraphEdge } from '../types';

export const INTEGRATION_REFS = `
// Visual encoding refs
const nodeVisualPropsRef = useRef<Map<string, NodeVisualProperties>>(new Map());
const edgeVisualPropsRef = useRef<Map<string, EdgeVisualProperties>>(new Map());
const edgeControlPointsRef = useRef<Map<string, EdgeControlPoints>>(new Map());
const nodeLODMapRef = useRef<Map<string, LODLevel>>(new Map());

// Visual encoding options
const [enableCentralitySizing, setEnableCentralitySizing] = useState(true);
const [enableEnergyColors, setEnableEnergyColors] = useState(true);
const [enableEdgeBundling, setEnableEdgeBundling] = useState(true);
const [enableLOD, setEnableLOD] = useState(true);
`;

export function calculateVisualPropertiesEffect(
  nodes: GraphNode[],
  edges: GraphEdge[],
  enableCentralitySizing: boolean,
  enableEnergyColors: boolean
): {
  nodeProps: Map<string, NodeVisualProperties>;
  edgeProps: Map<string, EdgeVisualProperties>;
} {
  const nodeProps = calculateNodeVisualProperties(nodes, edges, {
    enableCentralitySizing,
    enableEnergyColors,
  });

  const edgeProps = calculateEdgeVisualProperties(edges);

  const stats = getVisualEncodingStats(nodes, edges, nodeProps, edgeProps);
  console.log('Visual Encoding Stats:', stats);

  return { nodeProps, edgeProps };
}

export function calculateEdgeBundlingEffect(
  edges: GraphEdge[],
  nodes: GraphNode[],
  enableEdgeBundling: boolean
): Map<string, EdgeControlPoints> {
  if (!enableEdgeBundling || edges.length < 50) {
    return new Map();
  }

  const nodePositions = new Map<string, { x: number; y: number }>();
  nodes.forEach(node => {
    if (node.x !== undefined && node.y !== undefined) {
      nodePositions.set(node.id, { x: node.x, y: node.y });
    }
  });

  const controlPoints = performEdgeBundling(edges, nodePositions);

  const stats = getEdgeBundlingStats(controlPoints);
  console.log('Edge Bundling Stats:', stats);

  return controlPoints;
}

export function enhancedUpdateNodeVisuals(
  node: any,
  lodLevel: LODLevel,
  nodeVisualProps: Map<string, NodeVisualProperties>,
  enableCentralitySizing: boolean,
  enableEnergyColors: boolean,
  getNodeColor: (node: any) => number,
  viewState: any,
  DEFAULT_CONFIG: any
) {
  if (!node.pixiNode || !node.pixiCircle || !node.pixiLabel) return;

  const visualProps = nodeVisualProps.get(node.id);

  const screenRadius = enableCentralitySizing && visualProps
    ? visualProps.size
    : (node.screenRadius || viewState.nodeSize || DEFAULT_CONFIG.graph.defaultRadius);

  node.screenRadius = screenRadius;

  const color = enableEnergyColors && visualProps
    ? visualProps.color
    : getNodeColor(node);

  if (node.pixiCircle instanceof PIXI.Sprite) {
    node.pixiCircle.tint = color;
  } else if (node.pixiCircle instanceof PIXI.Graphics) {
    node.pixiCircle.clear();
    node.pixiCircle.circle(0, 0, screenRadius);
    node.pixiCircle.fill(color);
  }

  applyNodeLOD(
    node.pixiNode,
    node.pixiCircle,
    node.pixiLabel,
    lodLevel,
    screenRadius
  );

  const shouldShowLabel = viewState.showLabels && lodLevel <= 1;
  if (node.pixiLabel) {
    node.pixiLabel.visible = shouldShowLabel;
    if (shouldShowLabel) {
      node.pixiLabel.position.set(screenRadius + 4, -screenRadius * 0.3);
    }
  }

  if (visualProps) {
    node.pixiNode.alpha = visualProps.opacity;
  }
}

export function enhancedUpdateEdgeVisuals(
  edge: any,
  lodLevel: LODLevel,
  edgeVisualProps: Map<string, EdgeVisualProperties>,
  edgeControlPoints: Map<string, EdgeControlPoints>,
  enableEdgeBundling: boolean,
  getEdgeColor: (edge: any) => number,
  viewState: any
) {
  if (!edge.pixiEdge || !edge.sourceNode || !edge.targetNode) return;
  if (typeof edge.sourceNode.x !== 'number' || typeof edge.sourceNode.y !== 'number' ||
      typeof edge.targetNode.x !== 'number' || typeof edge.targetNode.y !== 'number') {
    return;
  }

  const visualProps = edgeVisualProps.get(edge.id);
  const controlPoints = enableEdgeBundling ? edgeControlPoints.get(edge.id) : null;

  const thickness = visualProps?.thickness || 1.5;

  const color = getEdgeColor(edge);

  edge.pixiEdge.clear();

  if (controlPoints && controlPoints.isBundled) {
    edge.pixiEdge.moveTo(controlPoints.sourceX, controlPoints.sourceY);

    if (controlPoints.controlX2 !== undefined && controlPoints.controlY2 !== undefined) {
      edge.pixiEdge.bezierCurveTo(
        controlPoints.controlX1,
        controlPoints.controlY1,
        controlPoints.controlX2,
        controlPoints.controlY2,
        controlPoints.targetX,
        controlPoints.targetY
      );
    } else {
      edge.pixiEdge.quadraticCurveTo(
        controlPoints.controlX1,
        controlPoints.controlY1,
        controlPoints.targetX,
        controlPoints.targetY
      );
    }

    edge.pixiEdge.stroke({ width: thickness, color, alpha: visualProps?.opacity || 0.6 });
  } else {
    edge.pixiEdge.moveTo(edge.sourceNode.x, edge.sourceNode.y);
    edge.pixiEdge.lineTo(edge.targetNode.x, edge.targetNode.y);
    edge.pixiEdge.stroke({ width: thickness, color, alpha: visualProps?.opacity || 0.6 });
  }

  applyEdgeLOD(edge.pixiEdge, lodLevel, thickness);
}

export function enhancedRenderFrame(
  lodSystemRef: any,
  pixiAppRef: any,
  enhancedNodesRef: any,
  enhancedEdgesRef: any,
  viewportRef: any,
  viewState: any,
  nodeLODMapRef: any,
  enableLOD: boolean,
  updateNodeVisuals: (node: any, lodLevel: number) => void,
  updateEdgeVisuals: (edge: any, lodLevel: number) => void,
  frameRef: any
) {
  if (!lodSystemRef.current || !pixiAppRef.current) return;

  const currentFrame = frameRef.current++;

  if (enableLOD) {
    const nodes: { id: string; x?: number; y?: number }[] = Array.from(enhancedNodesRef.current.values());
    const viewport = viewportRef.current;

    const lodViewport = {
      x: viewport.x,
      y: viewport.y,
      width: viewport.width,
      height: viewport.height,
      zoom: viewport.zoom,
      centerX: viewport.width / 2,
      centerY: viewport.height / 2,
    };

    const lodMap = batchCalculateNodeLOD(
      nodes,
      lodViewport,
      viewState.selectedNodes,
      viewState.hoveredNode
    );

    nodeLODMapRef.current = lodMap;

    if (currentFrame % 60 === 0) {
      const stats = calculateLODStats(lodMap);
      console.log('LOD Stats:', stats);
    }
  }

  if (viewState.showEdges) {
    enhancedEdgesRef.current.forEach((edge: any) => {
      const lodLevel = enableLOD
        ? Math.max(
            nodeLODMapRef.current.get(edge.source.id) || 0,
            nodeLODMapRef.current.get(edge.target.id) || 0
          )
        : 0;

      const shouldRender = lodLevel < 3;

      if (edge.pixiEdge) {
        edge.pixiEdge.visible = shouldRender;
        edge.isVisible = shouldRender;

        if (shouldRender) {
          updateEdgeVisuals(edge, lodLevel);
        }
      }
    });
  }

  enhancedNodesRef.current.forEach((node: any) => {
    const lodLevel = enableLOD ? (nodeLODMapRef.current.get(node.id) || 0) : 0;
    const shouldRender = lodLevel < 3;

    if (node.pixiNode) {
      node.pixiNode.visible = shouldRender;
      node.isVisible = shouldRender;

      if (shouldRender) {
        updateNodeVisuals(node, lodLevel);
      }
    }
  });
}

export const VISUAL_ENCODING_UI = `
<div className="visual-encoding-controls">
  <label>
    <input
      type="checkbox"
      checked={enableCentralitySizing}
      onChange={(e) => setEnableCentralitySizing(e.target.checked)}
    />
    Node Size by Centrality
  </label>

  <label>
    <input
      type="checkbox"
      checked={enableEnergyColors}
      onChange={(e) => setEnableEnergyColors(e.target.checked)}
    />
    Energy-based Colors
  </label>

  <label>
    <input
      type="checkbox"
      checked={enableEdgeBundling}
      onChange={(e) => setEnableEdgeBundling(e.target.checked)}
    />
    Edge Bundling
  </label>

  <label>
    <input
      type="checkbox"
      checked={enableLOD}
      onChange={(e) => setEnableLOD(e.target.checked)}
    />
    LOD Rendering
  </label>
</div>
`;

export const INTEGRATION_USE_EFFECTS = `
// Calculate visual properties when data changes
useEffect(() => {
  if (!graphData.nodes.length) return;

  const { nodeProps, edgeProps } = calculateVisualPropertiesEffect(
    graphData.nodes,
    graphData.edges,
    enableCentralitySizing,
    enableEnergyColors
  );

  nodeVisualPropsRef.current = nodeProps;
  edgeVisualPropsRef.current = edgeProps;

  scheduleFrameUpdate();
}, [graphData.nodes, graphData.edges, enableCentralitySizing, enableEnergyColors]);

// Calculate edge bundling when data or positions change
useEffect(() => {
  if (!graphData.edges.length) return;

  const controlPoints = calculateEdgeBundlingEffect(
    graphData.edges,
    graphData.nodes,
    enableEdgeBundling
  );

  edgeControlPointsRef.current = controlPoints;

  scheduleFrameUpdate();
}, [graphData.nodes, graphData.edges, enableEdgeBundling]);
`;

export interface VisualEncodingPerformance {
  fps: number;
  renderTime: number;
  nodeUpdateTime: number;
  edgeUpdateTime: number;
  lodCalculationTime: number;
  visibleNodes: number;
  visibleEdges: number;
}

export function monitorVisualEncodingPerformance(
  startTime: number,
  endTime: number,
  visibleNodes: number,
  visibleEdges: number
): VisualEncodingPerformance {
  const renderTime = endTime - startTime;
  const fps = 1000 / renderTime;

  return {
    fps,
    renderTime,
    nodeUpdateTime: 0,
    edgeUpdateTime: 0,
    lodCalculationTime: 0,
    visibleNodes,
    visibleEdges,
  };
}
