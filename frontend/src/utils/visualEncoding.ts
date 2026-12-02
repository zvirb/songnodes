
import { GraphNode, GraphEdge } from '../types';
import { CAMELOT_KEYS } from './camelotData';
import { getEnergyColor } from './energyUtils';

export const VISUAL_ENCODING = {
  NODE_SIZE: {
    MIN: 4,
    MAX: 24,
    DEFAULT: 8,
    SCALE_FACTOR: 2,
  },
  EDGE_THICKNESS: {
    MIN: 0.5,
    MAX: 8,
    DEFAULT: 1.5,
    SCALE_POWER: 0.7,
  },
  OPACITY: {
    NODE_DEFAULT: 1.0,
    NODE_FADED: 0.3,
    EDGE_DEFAULT: 0.6,
    EDGE_FADED: 0.15,
    EDGE_STRONG: 0.9,
    RECENCY_DECAY_DAYS: 30,
  },
  ENERGY_COLORS: {
    ENABLED: true,
    USE_CAMELOT: true,
  },
} as const;

export function calculateNodeDegrees(
  nodes: GraphNode[],
  edges: GraphEdge[]
): Map<string, number> {
  const degreeMap = new Map<string, number>();

  nodes.forEach(node => degreeMap.set(node.id, 0));

  edges.forEach(edge => {
    const sourceDegree = degreeMap.get(edge.source) || 0;
    const targetDegree = degreeMap.get(edge.target) || 0;
    degreeMap.set(edge.source, sourceDegree + 1);
    degreeMap.set(edge.target, targetDegree + 1);
  });

  return degreeMap;
}

export function getNodeSizeByCentrality(
  nodeId: string,
  degreeMap: Map<string, number>
): number {
  const degree = degreeMap.get(nodeId) || 0;

  if (degree === 0) {
    return VISUAL_ENCODING.NODE_SIZE.DEFAULT;
  }

  const logDegree = Math.log(degree + 1);
  const scaledSize = VISUAL_ENCODING.NODE_SIZE.MIN +
                     logDegree * VISUAL_ENCODING.NODE_SIZE.SCALE_FACTOR;

  return Math.max(
    VISUAL_ENCODING.NODE_SIZE.MIN,
    Math.min(VISUAL_ENCODING.NODE_SIZE.MAX, scaledSize)
  );
}

export function getEdgeThicknessByWeight(weight: number): number {
  if (weight <= 0) {
    return VISUAL_ENCODING.EDGE_THICKNESS.MIN;
  }

  const normalizedWeight = Math.max(0, Math.min(1, weight));

  const scaledThickness = VISUAL_ENCODING.EDGE_THICKNESS.MIN +
    Math.pow(normalizedWeight, VISUAL_ENCODING.EDGE_THICKNESS.SCALE_POWER) *
    (VISUAL_ENCODING.EDGE_THICKNESS.MAX - VISUAL_ENCODING.EDGE_THICKNESS.MIN);

  return Math.max(
    VISUAL_ENCODING.EDGE_THICKNESS.MIN,
    Math.min(VISUAL_ENCODING.EDGE_THICKNESS.MAX, scaledThickness)
  );
}

export function getEnergyBasedColor(node: GraphNode): number {
  if (VISUAL_ENCODING.ENERGY_COLORS.USE_CAMELOT && node.key) {
    const camelotKey = CAMELOT_KEYS.find(k => k.id === node.key);
    if (camelotKey) {
      return parseInt(camelotKey.energyColor.replace('#', ''), 16);
    }
  }

  if (node.energy !== undefined && node.energy > 0) {
    const parsed = parseInt(getEnergyColor(Math.round(node.energy)).replace('#', ''), 16);
    if (!Number.isNaN(parsed)) return parsed;
  }

  if (node.metadata?.energy) {
    const parsed = parseInt(getEnergyColor(Math.round(node.metadata.energy)).replace('#', ''), 16);
    if (!Number.isNaN(parsed)) return parsed;
  }

  return 0x4a90e2;
}

export function getOpacityByRecency(
  lastConnectionDate?: Date | string
): number {
  if (!lastConnectionDate) {
    return VISUAL_ENCODING.OPACITY.EDGE_DEFAULT;
  }

  const date = typeof lastConnectionDate === 'string'
    ? new Date(lastConnectionDate)
    : lastConnectionDate;

  const daysSinceConnection = (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24);

  const recencyFactor = Math.max(
    0,
    1 - (daysSinceConnection / VISUAL_ENCODING.OPACITY.RECENCY_DECAY_DAYS)
  );

  return VISUAL_ENCODING.OPACITY.EDGE_FADED +
         recencyFactor * (VISUAL_ENCODING.OPACITY.EDGE_DEFAULT - VISUAL_ENCODING.OPACITY.EDGE_FADED);
}

export function getEdgeOpacity(
  weight: number,
  lastConnectionDate?: Date | string
): number {
  const baseOpacity = weight > 0.7
    ? VISUAL_ENCODING.OPACITY.EDGE_STRONG
    : VISUAL_ENCODING.OPACITY.EDGE_DEFAULT;

  if (!lastConnectionDate) {
    return baseOpacity;
  }

  const recencyOpacity = getOpacityByRecency(lastConnectionDate);
  return Math.max(recencyOpacity, baseOpacity * 0.5);
}

export interface NodeVisualProperties {
  size: number;
  color: number;
  opacity: number;
}

export function calculateNodeVisualProperties(
  nodes: GraphNode[],
  edges: GraphEdge[],
  options: {
    enableCentralitySizing?: boolean;
    enableEnergyColors?: boolean;
  } = {}
): Map<string, NodeVisualProperties> {
  const {
    enableCentralitySizing = true,
    enableEnergyColors = true,
  } = options;

  const properties = new Map<string, NodeVisualProperties>();
  const degreeMap = enableCentralitySizing
    ? calculateNodeDegrees(nodes, edges)
    : new Map<string, number>();

  nodes.forEach(node => {
    const size = enableCentralitySizing
      ? getNodeSizeByCentrality(node.id, degreeMap)
      : VISUAL_ENCODING.NODE_SIZE.DEFAULT;

    const color = enableEnergyColors
      ? getEnergyBasedColor(node)
      : 0x4a90e2;

    properties.set(node.id, {
      size,
      color,
      opacity: VISUAL_ENCODING.OPACITY.NODE_DEFAULT,
    });
  });

  return properties;
}

export interface EdgeVisualProperties {
  thickness: number;
  opacity: number;
}

export function calculateEdgeVisualProperties(
  edges: GraphEdge[]
): Map<string, EdgeVisualProperties> {
  const properties = new Map<string, EdgeVisualProperties>();

  edges.forEach(edge => {
    const thickness = getEdgeThicknessByWeight(edge.weight);
    const opacity = getEdgeOpacity(edge.weight);

    properties.set(edge.id, {
      thickness,
      opacity,
    });
  });

  return properties;
}

export interface VisualEncodingStats {
  nodeCount: number;
  edgeCount: number;
  avgDegree: number;
  maxDegree: number;
  minDegree: number;
  avgNodeSize: number;
  avgEdgeThickness: number;
  degreeDistribution: {
    low: number;
    medium: number;
    high: number;
  };
}

export function getVisualEncodingStats(
  nodes: GraphNode[],
  edges: GraphEdge[],
  nodeProps: Map<string, NodeVisualProperties>,
  edgeProps: Map<string, EdgeVisualProperties>
): VisualEncodingStats {
  const degreeMap = calculateNodeDegrees(nodes, edges);
  const degrees = Array.from(degreeMap.values());

  const avgDegree = degrees.reduce((a, b) => a + b, 0) / degrees.length || 0;
  const maxDegree = Math.max(...degrees, 0);
  const minDegree = Math.min(...degrees, 0);

  const sizes = Array.from(nodeProps.values()).map(p => p.size);
  const avgNodeSize = sizes.reduce((a, b) => a + b, 0) / sizes.length || 0;

  const thicknesses = Array.from(edgeProps.values()).map(p => p.thickness);
  const avgEdgeThickness = thicknesses.reduce((a, b) => a + b, 0) / thicknesses.length || 0;

  const degreeDistribution = {
    low: degrees.filter(d => d <= 2).length,
    medium: degrees.filter(d => d > 2 && d <= 5).length,
    high: degrees.filter(d => d > 5).length,
  };

  return {
    nodeCount: nodes.length,
    edgeCount: edges.length,
    avgDegree,
    maxDegree,
    minDegree,
    avgNodeSize,
    avgEdgeThickness,
    degreeDistribution,
  };
}
