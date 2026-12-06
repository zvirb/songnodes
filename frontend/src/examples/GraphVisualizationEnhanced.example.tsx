// See ADR-034: reference-only example, do not import in production code

import React, { useRef, useEffect, useCallback, useState } from 'react';
import * as PIXI from 'pixi.js';
import {
  calculateNodeVisualProperties,
  calculateEdgeVisualProperties,
  getVisualEncodingStats,
  type NodeVisualProperties,
  type EdgeVisualProperties,
} from '../utils/visualEncoding';
import {
  batchCalculateNodeLOD,
  applyNodeLOD,
  applyEdgeLOD,
  calculateLODStats,
  type LODViewport,
  type LODLevel,
} from '../utils/lodRenderer';
import {
  performEdgeBundling,
  getEdgeBundlingStats,
  type EdgeControlPoints,
} from '../utils/edgeBundling';

export function GraphVisualizationEnhancedExample() {
  const nodeVisualPropsRef = useRef<Map<string, NodeVisualProperties>>(new Map());
  const edgeVisualPropsRef = useRef<Map<string, EdgeVisualProperties>>(new Map());
  const edgeControlPointsRef = useRef<Map<string, EdgeControlPoints>>(new Map());
  const nodeLODMapRef = useRef<Map<string, LODLevel>>(new Map());

  const [enableCentralitySizing, setEnableCentralitySizing] = useState(true);
  const [enableEnergyColors, setEnableEnergyColors] = useState(true);
  const [enableEdgeBundling, setEnableEdgeBundling] = useState(true);
  const [enableLOD, setEnableLOD] = useState(true);

  const pixiAppRef = useRef<PIXI.Application | null>(null);
  const enhancedNodesRef = useRef<Map<string, any>>(new Map());
  const enhancedEdgesRef = useRef<Map<string, any>>(new Map());
  const viewportRef = useRef<any>(null);
  const frameRef = useRef<number>(0);

  const graphData = {
    nodes: [] as any[],
    edges: [] as any[],
  };
  const viewState = {
    showLabels: true,
    showEdges: true,
    selectedNodes: new Set<string>(),
    hoveredNode: null as string | null,
    nodeSize: 8,
  };

  useEffect(() => {
    if (!graphData.nodes.length) return;

    console.log('📊 Calculating visual encoding properties...');

    const nodeProps = calculateNodeVisualProperties(graphData.nodes, graphData.edges, {
      enableCentralitySizing,
      enableEnergyColors,
    });

    const edgeProps = calculateEdgeVisualProperties(graphData.edges);

    nodeVisualPropsRef.current = nodeProps;
    edgeVisualPropsRef.current = edgeProps;

    const stats = getVisualEncodingStats(graphData.nodes, graphData.edges, nodeProps, edgeProps);
    console.log('Visual Encoding Stats:', {
      nodeCount: stats.nodeCount,
      edgeCount: stats.edgeCount,
      avgDegree: stats.avgDegree.toFixed(2),
      maxDegree: stats.maxDegree,
      avgNodeSize: stats.avgNodeSize.toFixed(2),
      avgEdgeThickness: stats.avgEdgeThickness.toFixed(2),
      degreeDistribution: stats.degreeDistribution,
    });

  }, [graphData.nodes, graphData.edges, enableCentralitySizing, enableEnergyColors]);

  useEffect(() => {
    if (!graphData.edges.length || !enableEdgeBundling) {
      edgeControlPointsRef.current = new Map();
      return;
    }

    console.log('🔗 Calculating edge bundling...');

    const nodePositions = new Map<string, { x: number; y: number }>();
    graphData.nodes.forEach(node => {
      if (node.x !== undefined && node.y !== undefined) {
        nodePositions.set(node.id, { x: node.x, y: node.y });
      }
    });

    const controlPoints = performEdgeBundling(graphData.edges, nodePositions);
    edgeControlPointsRef.current = controlPoints;

    const stats = getEdgeBundlingStats(controlPoints);
    console.log('Edge Bundling Stats:', {
      totalEdges: stats.totalEdges,
      bundledEdges: stats.bundledEdges,
      unbundledEdges: stats.unbundledEdges,
      bundleCount: stats.bundleCount,
      avgEdgesPerBundle: stats.avgEdgesPerBundle.toFixed(2),
    });

  }, [graphData.nodes, graphData.edges, enableEdgeBundling]);

  const updateNodeVisuals = useCallback((node: any, lodLevel: LODLevel) => {
    if (!node.pixiNode || !node.pixiCircle || !node.pixiLabel) return;

    const visualProps = nodeVisualPropsRef.current.get(node.id);

    const screenRadius = enableCentralitySizing && visualProps
      ? visualProps.size
      : (node.screenRadius || viewState.nodeSize || 8);

    node.screenRadius = screenRadius;

    const color = enableEnergyColors && visualProps
      ? visualProps.color
      : 0x4a90e2;

    if (node.pixiCircle instanceof PIXI.Sprite) {
      node.pixiCircle.tint = color;
    } else if (node.pixiCircle instanceof PIXI.Graphics) {
      node.pixiCircle.clear();
      node.pixiCircle.circle(0, 0, screenRadius);
      node.pixiCircle.fill(color);
    }

    if (enableLOD) {
      applyNodeLOD(
        node.pixiNode,
        node.pixiCircle,
        node.pixiLabel,
        lodLevel,
        screenRadius
      );
    }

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

    node.lodLevel = lodLevel;
    node.lastUpdateFrame = frameRef.current;
  }, [viewState, enableCentralitySizing, enableEnergyColors, enableLOD]);

  const updateEdgeVisuals = useCallback((edge: any, lodLevel: LODLevel) => {
    if (!edge.pixiEdge || !edge.sourceNode || !edge.targetNode) return;
    if (typeof edge.sourceNode.x !== 'number' || typeof edge.sourceNode.y !== 'number' ||
        typeof edge.targetNode.x !== 'number' || typeof edge.targetNode.y !== 'number') {
      return;
    }

    const visualProps = edgeVisualPropsRef.current.get(edge.id);
    const controlPoints = enableEdgeBundling ? edgeControlPointsRef.current.get(edge.id) : null;

    const thickness = visualProps?.thickness || 1.5;

    const color = 0x8e8e93;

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

    if (enableLOD) {
      applyEdgeLOD(edge.pixiEdge, lodLevel, thickness);
    }

    edge.lodLevel = lodLevel;
    edge.lastUpdateFrame = frameRef.current;
  }, [viewState, enableEdgeBundling, enableLOD]);

  const renderFrame = useCallback(() => {
    if (!pixiAppRef.current) return;

    const currentFrame = frameRef.current++;

    if (enableLOD) {
      const nodes = Array.from(enhancedNodesRef.current.values());
      const viewport = viewportRef.current;

      if (!viewport) return;

      const lodViewport: LODViewport = {
        x: viewport.x || 0,
        y: viewport.y || 0,
        width: viewport.width || 800,
        height: viewport.height || 600,
        zoom: viewport.zoom || 1,
        centerX: (viewport.width || 800) / 2,
        centerY: (viewport.height || 600) / 2,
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
        console.log('LOD Stats:', {
          level0: stats.level0Count,
          level1: stats.level1Count,
          level2: stats.level2Count,
          level3: stats.level3Count,
          visible: stats.visibleNodes,
          culled: stats.culledNodes,
          avgLevel: stats.averageLevel.toFixed(2),
        });
      }
    }

    if (viewState.showEdges) {
      enhancedEdgesRef.current.forEach(edge => {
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
            updateEdgeVisuals(edge, lodLevel as LODLevel);
          }
        }
      });
    }

    enhancedNodesRef.current.forEach(node => {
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
  }, [viewState, updateNodeVisuals, updateEdgeVisuals, enableLOD]);

  return (
    <div className="graph-visualization-enhanced">
      <div className="settings-panel">
        <h3>Visual Encoding</h3>

        <div className="control-group">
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

        <div className="stats-display">
          <p>Nodes: {nodeVisualPropsRef.current.size}</p>
          <p>Edges: {edgeVisualPropsRef.current.size}</p>
          <p>Bundled Edges: {Array.from(edgeControlPointsRef.current.values()).filter(cp => cp.isBundled).length}</p>
          <p>Visible Nodes: {Array.from(nodeLODMapRef.current.values()).filter(lod => lod < 3).length}</p>
        </div>
      </div>

      <div className="canvas-container">
      </div>
    </div>
  );
}
