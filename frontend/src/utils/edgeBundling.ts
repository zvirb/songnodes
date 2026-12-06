
import { GraphNode, GraphEdge } from '../types';

export const EDGE_BUNDLING = {
  ENABLED: true,
  STRENGTH: 0.6,
  SUBDIVISION_POINTS: 3,
  MIN_EDGE_COUNT: 50,
  SIMILARITY_THRESHOLD: 150,
  USE_CURVES: true,
  CURVE_CONTROL_OFFSET: 0.3,
} as const;

export interface PositionedEdge extends GraphEdge {
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  angle: number;
  length: number;
}

export interface EdgeBundle {
  edges: PositionedEdge[];
  centroidX: number;
  centroidY: number;
  avgAngle: number;
  weight: number;
}

export interface EdgeControlPoints {
  edgeId: string;
  sourceX: number;
  sourceY: number;
  controlX1: number;
  controlY1: number;
  controlX2?: number;
  controlY2?: number;
  targetX: number;
  targetY: number;
  isBundled: boolean;
  bundleStrength: number;
}

function calculateAngle(x1: number, y1: number, x2: number, y2: number): number {
  return Math.atan2(y2 - y1, x2 - x1);
}

function calculateDistance(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

function normalizeAngle(angle: number): number {
  while (angle < 0) angle += Math.PI * 2;
  while (angle >= Math.PI * 2) angle -= Math.PI * 2;
  return angle;
}

function areAnglesSimilar(angle1: number, angle2: number, threshold: number = Math.PI / 6): boolean {
  const norm1 = normalizeAngle(angle1);
  const norm2 = normalizeAngle(angle2);
  const diff = Math.abs(norm1 - norm2);
  return diff < threshold || diff > (Math.PI * 2 - threshold);
}

export function calculatePositionedEdges(
  edges: GraphEdge[],
  nodePositions: Map<string, { x: number; y: number }>
): PositionedEdge[] {
  const positionedEdges: PositionedEdge[] = [];

  for (const edge of edges) {
    const sourcePos = nodePositions.get(edge.source);
    const targetPos = nodePositions.get(edge.target);

    if (!sourcePos || !targetPos) continue;

    const angle = calculateAngle(sourcePos.x, sourcePos.y, targetPos.x, targetPos.y);
    const length = calculateDistance(sourcePos.x, sourcePos.y, targetPos.x, targetPos.y);

    positionedEdges.push({
      ...edge,
      sourceX: sourcePos.x,
      sourceY: sourcePos.y,
      targetX: targetPos.x,
      targetY: targetPos.y,
      angle,
      length,
    });
  }

  return positionedEdges;
}

export function groupEdgesIntoBundles(
  positionedEdges: PositionedEdge[]
): EdgeBundle[] {
  if (positionedEdges.length < EDGE_BUNDLING.MIN_EDGE_COUNT) {
    return [];
  }

  const bundles: EdgeBundle[] = [];
  const processed = new Set<string>();

  const sortedEdges = [...positionedEdges].sort((a, b) => a.angle - b.angle);

  for (const edge of sortedEdges) {
    if (processed.has(edge.id)) continue;

    const bundle: EdgeBundle = {
      edges: [edge],
      centroidX: (edge.sourceX + edge.targetX) / 2,
      centroidY: (edge.sourceY + edge.targetY) / 2,
      avgAngle: edge.angle,
      weight: edge.weight,
    };

    processed.add(edge.id);

    for (const otherEdge of sortedEdges) {
      if (processed.has(otherEdge.id)) continue;

      const angleSimilar = areAnglesSimilar(edge.angle, otherEdge.angle);
      const centroidDistance = calculateDistance(
        bundle.centroidX,
        bundle.centroidY,
        (otherEdge.sourceX + otherEdge.targetX) / 2,
        (otherEdge.sourceY + otherEdge.targetY) / 2
      );

      if (angleSimilar && centroidDistance < EDGE_BUNDLING.SIMILARITY_THRESHOLD) {
        bundle.edges.push(otherEdge);
        processed.add(otherEdge.id);

        const totalX = bundle.edges.reduce((sum, e) => sum + (e.sourceX + e.targetX) / 2, 0);
        const totalY = bundle.edges.reduce((sum, e) => sum + (e.sourceY + e.targetY) / 2, 0);
        bundle.centroidX = totalX / bundle.edges.length;
        bundle.centroidY = totalY / bundle.edges.length;

        const totalAngle = bundle.edges.reduce((sum, e) => sum + e.angle, 0);
        bundle.avgAngle = totalAngle / bundle.edges.length;

        bundle.weight += otherEdge.weight;
      }
    }

    if (bundle.edges.length >= 2) {
      bundles.push(bundle);
    }
  }

  return bundles;
}

export function calculateEdgeControlPoints(
  positionedEdges: PositionedEdge[],
  bundles: EdgeBundle[]
): Map<string, EdgeControlPoints> {
  const controlPoints = new Map<string, EdgeControlPoints>();

  const edgeToBundleMap = new Map<string, EdgeBundle>();
  for (const bundle of bundles) {
    for (const edge of bundle.edges) {
      edgeToBundleMap.set(edge.id, bundle);
    }
  }

  for (const edge of positionedEdges) {
    const bundle = edgeToBundleMap.get(edge.id);

    if (!bundle || bundle.edges.length < 2) {
      const controlPoints1 = calculateSimpleCurveControlPoint(
        edge.sourceX,
        edge.sourceY,
        edge.targetX,
        edge.targetY,
        0.2
      );

      controlPoints.set(edge.id, {
        edgeId: edge.id,
        sourceX: edge.sourceX,
        sourceY: edge.sourceY,
        controlX1: controlPoints1.x,
        controlY1: controlPoints1.y,
        targetX: edge.targetX,
        targetY: edge.targetY,
        isBundled: false,
        bundleStrength: 0,
      });
    } else {
      const bundleStrength = EDGE_BUNDLING.STRENGTH * Math.min(1, bundle.edges.length / 10);

      const controlPoints1 = calculateBundleControlPoint(
        edge.sourceX,
        edge.sourceY,
        bundle.centroidX,
        bundle.centroidY,
        bundleStrength
      );

      const controlPoints2 = calculateBundleControlPoint(
        edge.targetX,
        edge.targetY,
        bundle.centroidX,
        bundle.centroidY,
        bundleStrength
      );

      controlPoints.set(edge.id, {
        edgeId: edge.id,
        sourceX: edge.sourceX,
        sourceY: edge.sourceY,
        controlX1: controlPoints1.x,
        controlY1: controlPoints1.y,
        controlX2: controlPoints2.x,
        controlY2: controlPoints2.y,
        targetX: edge.targetX,
        targetY: edge.targetY,
        isBundled: true,
        bundleStrength,
      });
    }
  }

  return controlPoints;
}

function calculateSimpleCurveControlPoint(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  offset: number
): { x: number; y: number } {
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;

  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.sqrt(dx * dx + dy * dy);

  if (length === 0) {
    return { x: midX, y: midY };
  }

  const perpX = -dy / length;
  const perpY = dx / length;

  return {
    x: midX + perpX * length * offset,
    y: midY + perpY * length * offset,
  };
}

function calculateBundleControlPoint(
  x: number,
  y: number,
  centroidX: number,
  centroidY: number,
  strength: number
): { x: number; y: number } {
  return {
    x: x + (centroidX - x) * strength,
    y: y + (centroidY - y) * strength,
  };
}

export function performEdgeBundling(
  edges: GraphEdge[],
  nodePositions: Map<string, { x: number; y: number }>
): Map<string, EdgeControlPoints> {
  if (edges.length < EDGE_BUNDLING.MIN_EDGE_COUNT || !EDGE_BUNDLING.ENABLED) {
    const controlPoints = new Map<string, EdgeControlPoints>();
    for (const edge of edges) {
      const sourcePos = nodePositions.get(edge.source);
      const targetPos = nodePositions.get(edge.target);
      if (!sourcePos || !targetPos) continue;

      controlPoints.set(edge.id, {
        edgeId: edge.id,
        sourceX: sourcePos.x,
        sourceY: sourcePos.y,
        controlX1: (sourcePos.x + targetPos.x) / 2,
        controlY1: (sourcePos.y + targetPos.y) / 2,
        targetX: targetPos.x,
        targetY: targetPos.y,
        isBundled: false,
        bundleStrength: 0,
      });
    }
    return controlPoints;
  }

  const positionedEdges = calculatePositionedEdges(edges, nodePositions);

  const bundles = groupEdgesIntoBundles(positionedEdges);

  const controlPoints = calculateEdgeControlPoints(positionedEdges, bundles);

  return controlPoints;
}

export interface EdgeBundlingStats {
  totalEdges: number;
  bundledEdges: number;
  unbundledEdges: number;
  bundleCount: number;
  avgEdgesPerBundle: number;
  maxEdgesInBundle: number;
}

export function getEdgeBundlingStats(
  controlPoints: Map<string, EdgeControlPoints>
): EdgeBundlingStats {
  const bundled = Array.from(controlPoints.values()).filter(cp => cp.isBundled);
  const unbundled = Array.from(controlPoints.values()).filter(cp => !cp.isBundled);

  const bundleCount = bundled.length > 0 ? Math.ceil(bundled.length / 5) : 0;

  return {
    totalEdges: controlPoints.size,
    bundledEdges: bundled.length,
    unbundledEdges: unbundled.length,
    bundleCount,
    avgEdgesPerBundle: bundleCount > 0 ? bundled.length / bundleCount : 0,
    maxEdgesInBundle: bundleCount > 0 ? Math.max(...bundled.map(e => e.bundleStrength * 10)) : 0,
  };
}
