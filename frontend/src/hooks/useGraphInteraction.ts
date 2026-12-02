import { useCallback, useRef, useEffect } from 'react';
import { useStore } from '../store/useStore';
import { GraphNode, Point, Bounds } from '../types';
import { getNeighborhood } from '../utils/graphHelpers';
import { SpatialIndex } from '../utils/spatialIndex';

export interface GraphInteractionOptions {
  useSpatialIndex?: boolean;
  hoverRadius?: number;
  enableBoxSelect?: boolean;
}

export const useGraphInteraction = (options: GraphInteractionOptions = {}) => {
  const {
    useSpatialIndex = true,
    hoverRadius = 20,
    enableBoxSelect = true,
  } = options;

  const selectNode = useStore(state => state.graph.selectNode);
  const setHoveredNode = useStore(state => state.graph.setHoveredNode);
  const addTrackToSetlist = useStore(state => state.setlist.addTrackToSetlist);
  const updateNodePositions = useStore(state => state.graph.updateNodePositions);
  const highlightNeighborhood = useStore(state => state.community?.highlightNeighborhood);
  const clearHighlight = useStore(state => state.community?.clearHighlight);
  const graphData = useStore(state => state.graphData);

  const spatialIndexRef = useRef<SpatialIndex | null>(null);

  useEffect(() => {
    if (useSpatialIndex) {
      if (!spatialIndexRef.current) {
        spatialIndexRef.current = new SpatialIndex();
      }
      if (graphData.nodes.length > 0) {
        spatialIndexRef.current.buildIndex(graphData.nodes);
      }
    }
  }, [graphData.nodes, useSpatialIndex]);

  useEffect(() => {
    return () => {
      spatialIndexRef.current?.clear();
    };
  }, []);

  const handleNodeClick = useCallback((node: GraphNode, event?: MouseEvent | React.MouseEvent) => {
    const isCtrlPressed = event?.ctrlKey || event?.metaKey;
    const isShiftPressed = event?.shiftKey;

    if (isCtrlPressed || isShiftPressed) {
      selectNode(node.id);
    } else {
      selectNode(node.id);

      const neighborhood = getNeighborhood(graphData, node.id, 1);

      if (highlightNeighborhood) {
        highlightNeighborhood(node.id, neighborhood.nodes.map(n => n.id));
      }
    }
  }, [selectNode, highlightNeighborhood, graphData]);

  const handleNodeRightClick = useCallback((node: GraphNode, event: React.MouseEvent) => {
    event.preventDefault();
    if (node.track) {
      addTrackToSetlist(node.track);
    }
  }, [addTrackToSetlist]);

  const handleNodeHover = useCallback((node: GraphNode, isHovering: boolean) => {
    setHoveredNode(isHovering ? node.id : null);
  }, [setHoveredNode]);

  const handleDrag = useCallback((nodeId: string, x: number, y: number) => {
    updateNodePositions([{ id: nodeId, x, y }]);

    if (spatialIndexRef.current) {
      spatialIndexRef.current.updateNode(nodeId, x, y);
    }
  }, [updateNodePositions]);

  const handleDoubleClick = useCallback((node: GraphNode) => {
    selectNode(node.id);

    const neighborhood = getNeighborhood(graphData, node.id, 2);

    if (highlightNeighborhood) {
      highlightNeighborhood(node.id, neighborhood.nodes.map(n => n.id));
    }
  }, [selectNode, highlightNeighborhood, graphData]);

  const handleClearHighlight = useCallback(() => {
    if (clearHighlight) {
      clearHighlight();
    }
  }, [clearHighlight]);

  const findNodeAtPoint = useCallback((point: Point, maxRadius: number = hoverRadius): GraphNode | null => {
    if (spatialIndexRef.current && useSpatialIndex) {
      return spatialIndexRef.current.findNodeAtPoint(point, maxRadius);
    }

    let closestNode: GraphNode | null = null;
    let closestDistance = maxRadius;

    for (const node of graphData.nodes) {
      if (typeof node.x === 'number' && typeof node.y === 'number') {
        const dx = node.x - point.x;
        const dy = node.y - point.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < closestDistance) {
          closestDistance = distance;
          closestNode = node;
        }
      }
    }

    return closestNode;
  }, [graphData.nodes, hoverRadius, useSpatialIndex]);

  const findNodesInRadius = useCallback((center: Point, radius: number): GraphNode[] => {
    if (spatialIndexRef.current && useSpatialIndex) {
      return spatialIndexRef.current.findNodesInRadius(center, radius);
    }

    return graphData.nodes.filter(node => {
      if (typeof node.x === 'number' && typeof node.y === 'number') {
        const dx = node.x - center.x;
        const dy = node.y - center.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        return distance <= radius;
      }
      return false;
    });
  }, [graphData.nodes, useSpatialIndex]);

  const findNodesInRectangle = useCallback((bounds: Bounds): GraphNode[] => {
    if (spatialIndexRef.current && useSpatialIndex) {
      return spatialIndexRef.current.findNodesInRectangle(bounds);
    }

    const x1 = bounds.x;
    const y1 = bounds.y;
    const x2 = bounds.x + bounds.width;
    const y2 = bounds.y + bounds.height;

    return graphData.nodes.filter(node => {
      if (typeof node.x === 'number' && typeof node.y === 'number') {
        return node.x >= x1 && node.x <= x2 && node.y >= y1 && node.y <= y2;
      }
      return false;
    });
  }, [graphData.nodes, useSpatialIndex]);

  const handleBoxSelect = useCallback((bounds: Bounds) => {
    if (!enableBoxSelect) return;

    const selectedNodes = findNodesInRectangle(bounds);
    selectedNodes.forEach(node => selectNode(node.id));
  }, [findNodesInRectangle, selectNode, enableBoxSelect]);

  const getSpatialIndexStats = useCallback(() => {
    return spatialIndexRef.current?.getStats() || null;
  }, []);

  const rebuildSpatialIndex = useCallback(() => {
    if (spatialIndexRef.current && graphData.nodes.length > 0) {
      spatialIndexRef.current.buildIndex(graphData.nodes);
    }
  }, [graphData.nodes]);

  return {
    handleNodeClick,
    handleNodeRightClick,
    handleNodeHover,
    handleDrag,
    handleDoubleClick,
    handleClearHighlight,
    findNodeAtPoint,
    findNodesInRadius,
    findNodesInRectangle,
    handleBoxSelect,
    getSpatialIndexStats,
    rebuildSpatialIndex,
  };
};