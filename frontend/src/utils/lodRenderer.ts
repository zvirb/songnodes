
import * as PIXI from 'pixi.js';
import { GraphNode, GraphEdge } from '../types';

export const LOD_THRESHOLDS = {
  CLOSE_ZOOM: 1.5,
  MEDIUM_ZOOM: 0.75,
  FAR_ZOOM: 0.3,

  CLOSE_DISTANCE: 0.3,
  MEDIUM_DISTANCE: 0.6,
  FAR_DISTANCE: 0.9,

  HIGH_NODE_COUNT: 500,
  VERY_HIGH_NODE_COUNT: 1000,
} as const;

export const LOD_VISUAL_DETAIL = {
  LEVEL_0: {
    name: 'Close/Full Detail',
    showLabels: true,
    showAllLabels: true,
    showMetadata: true,
    showEffects: true,
    nodeQuality: 'high' as const,
    edgeQuality: 'high' as const,
    labelFontSize: 12,
    enableAnimations: true,
  },
  LEVEL_1: {
    name: 'Medium/Standard Detail',
    showLabels: true,
    showAllLabels: false,
    showMetadata: false,
    showEffects: true,
    nodeQuality: 'medium' as const,
    edgeQuality: 'medium' as const,
    labelFontSize: 11,
    enableAnimations: true,
  },
  LEVEL_2: {
    name: 'Far/Simplified',
    showLabels: false,
    showAllLabels: false,
    showMetadata: false,
    showEffects: false,
    nodeQuality: 'low' as const,
    edgeQuality: 'low' as const,
    labelFontSize: 10,
    enableAnimations: false,
  },
  LEVEL_3: {
    name: 'Culled/Not Rendered',
    showLabels: false,
    showAllLabels: false,
    showMetadata: false,
    showEffects: false,
    nodeQuality: 'none' as const,
    edgeQuality: 'none' as const,
    labelFontSize: 0,
    enableAnimations: false,
  },
} as const;

export type LODLevel = 0 | 1 | 2 | 3;
export type LODQuality = 'high' | 'medium' | 'low' | 'none';

export interface LODViewport {
  x: number;
  y: number;
  width: number;
  height: number;
  zoom: number;
  centerX: number;
  centerY: number;
}

export interface NodePosition {
  worldX: number;
  worldY: number;
  screenX: number;
  screenY: number;
}

export function calculateLODLevel(
  nodePosition: NodePosition,
  viewport: LODViewport,
  nodeCount: number,
  isSelected: boolean = false,
  isHovered: boolean = false
): LODLevel {
  if (isSelected || isHovered) {
    return 0;
  }

  const buffer = 200;
  const isOutsideViewport =
    nodePosition.screenX < -buffer ||
    nodePosition.screenX > viewport.width + buffer ||
    nodePosition.screenY < -buffer ||
    nodePosition.screenY > viewport.height + buffer;

  if (isOutsideViewport) {
    return 3;
  }

  const dx = nodePosition.screenX - viewport.centerX;
  const dy = nodePosition.screenY - viewport.centerY;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const viewportDiagonal = Math.sqrt(
    viewport.width * viewport.width + viewport.height * viewport.height
  );
  const normalizedDistance = distance / viewportDiagonal;

  const zoom = viewport.zoom;

  if (zoom >= LOD_THRESHOLDS.CLOSE_ZOOM) {
    if (normalizedDistance < LOD_THRESHOLDS.CLOSE_DISTANCE) return 0;
    if (normalizedDistance < LOD_THRESHOLDS.MEDIUM_DISTANCE) return 1;
    return 2;
  }

  if (zoom >= LOD_THRESHOLDS.MEDIUM_ZOOM) {
    if (normalizedDistance < LOD_THRESHOLDS.CLOSE_DISTANCE) return 1;
    if (normalizedDistance < LOD_THRESHOLDS.FAR_DISTANCE) return 2;
    return 3;
  }

  if (zoom >= LOD_THRESHOLDS.FAR_ZOOM) {
    if (nodeCount > LOD_THRESHOLDS.VERY_HIGH_NODE_COUNT) {
      if (normalizedDistance < LOD_THRESHOLDS.CLOSE_DISTANCE) return 2;
      return 3;
    }
    if (normalizedDistance < LOD_THRESHOLDS.MEDIUM_DISTANCE) return 2;
    return 3;
  }

  if (nodeCount > LOD_THRESHOLDS.HIGH_NODE_COUNT) {
    return 3;
  }
  if (normalizedDistance < LOD_THRESHOLDS.CLOSE_DISTANCE) return 2;
  return 3;
}

export function worldToScreen(
  worldX: number,
  worldY: number,
  viewport: LODViewport
): { x: number; y: number } {
  return {
    x: worldX * viewport.zoom + viewport.x + viewport.centerX,
    y: worldY * viewport.zoom + viewport.y + viewport.centerY,
  };
}

export function calculateNodePosition(
  node: { x?: number; y?: number },
  viewport: LODViewport
): NodePosition {
  const worldX = node.x || 0;
  const worldY = node.y || 0;
  const screen = worldToScreen(worldX, worldY, viewport);

  return {
    worldX,
    worldY,
    screenX: screen.x,
    screenY: screen.y,
  };
}

export function getLODVisualDetail(level: LODLevel) {
  switch (level) {
    case 0: return LOD_VISUAL_DETAIL.LEVEL_0;
    case 1: return LOD_VISUAL_DETAIL.LEVEL_1;
    case 2: return LOD_VISUAL_DETAIL.LEVEL_2;
    case 3: return LOD_VISUAL_DETAIL.LEVEL_3;
    default: return LOD_VISUAL_DETAIL.LEVEL_1;
  }
}

export function applyNodeLOD(
  node: PIXI.Container,
  circle: PIXI.Graphics | PIXI.Sprite,
  label: PIXI.Text | null,
  level: LODLevel,
  baseRadius: number
): void {
  const detail = getLODVisualDetail(level);

  if (level === 3) {
    node.visible = false;
    return;
  }

  node.visible = true;

  if (circle instanceof PIXI.Graphics) {
    switch (detail.nodeQuality) {
      case 'high':
        circle.alpha = 1.0;
        break;
      case 'medium':
        circle.alpha = 0.95;
        break;
      case 'low':
        circle.alpha = 0.85;
        circle.scale.set(0.8);
        break;
    }
  } else if (circle instanceof PIXI.Sprite) {
    switch (detail.nodeQuality) {
      case 'high':
        circle.alpha = 1.0;
        circle.scale.set(1.0);
        break;
      case 'medium':
        circle.alpha = 0.95;
        circle.scale.set(0.95);
        break;
      case 'low':
        circle.alpha = 0.85;
        circle.scale.set(0.7);
        break;
    }
  }

  if (label) {
    label.visible = detail.showLabels;
    if (detail.showLabels) {
      label.style.fontSize = detail.labelFontSize;
      label.alpha = level === 0 ? 1.0 : 0.85;
    }
  }
}

export function applyEdgeLOD(
  edge: PIXI.Graphics,
  level: LODLevel,
  baseThickness: number
): void {
  const detail = getLODVisualDetail(level);

  if (level === 3) {
    edge.visible = false;
    return;
  }

  edge.visible = true;

  switch (detail.edgeQuality) {
    case 'high':
      edge.alpha = 0.6;
      break;
    case 'medium':
      edge.alpha = 0.5;
      break;
    case 'low':
      edge.alpha = 0.3;
      break;
  }
}

export function batchCalculateNodeLOD(
  nodes: Array<{ id: string; x?: number; y?: number }>,
  viewport: LODViewport,
  selectedNodes: Set<string>,
  hoveredNode: string | null
): Map<string, LODLevel> {
  const lodMap = new Map<string, LODLevel>();
  const nodeCount = nodes.length;

  for (const node of nodes) {
    const position = calculateNodePosition(node, viewport);
    const isSelected = selectedNodes.has(node.id);
    const isHovered = hoveredNode === node.id;
    const level = calculateLODLevel(position, viewport, nodeCount, isSelected, isHovered);
    lodMap.set(node.id, level);
  }

  return lodMap;
}

export interface LODStats {
  level0Count: number;
  level1Count: number;
  level2Count: number;
  level3Count: number;
  totalNodes: number;
  visibleNodes: number;
  culledNodes: number;
  averageLevel: number;
}

export function calculateLODStats(lodMap: Map<string, LODLevel>): LODStats {
  const counts = { 0: 0, 1: 0, 2: 0, 3: 0 };

  for (const level of lodMap.values()) {
    counts[level]++;
  }

  const totalNodes = lodMap.size;
  const visibleNodes = counts[0] + counts[1] + counts[2];
  const culledNodes = counts[3];

  const levelSum = counts[0] * 0 + counts[1] * 1 + counts[2] * 2 + counts[3] * 3;
  const averageLevel = totalNodes > 0 ? levelSum / totalNodes : 0;

  return {
    level0Count: counts[0],
    level1Count: counts[1],
    level2Count: counts[2],
    level3Count: counts[3],
    totalNodes,
    visibleNodes,
    culledNodes,
    averageLevel,
  };
}

export function shouldUseAggressiveLOD(
  nodeCount: number,
  edgeCount: number,
  zoom: number
): boolean {
  if (nodeCount > LOD_THRESHOLDS.VERY_HIGH_NODE_COUNT) return true;

  if (nodeCount > LOD_THRESHOLDS.HIGH_NODE_COUNT && zoom < LOD_THRESHOLDS.MEDIUM_ZOOM) {
    return true;
  }

  if (edgeCount > 2000) return true;

  return false;
}
