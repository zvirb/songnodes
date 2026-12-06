import { GraphNode, GraphEdge, SearchFilters } from '../types';

// See ADR-081: shared node filter keeps visualization and pathfinder IDs aligned
export function filterNodes(nodes: GraphNode[], filters: SearchFilters): GraphNode[] {
  return nodes.filter(node => {
    if (node.type !== 'track' || !node.track) return true;

    const track = node.track;

    if (filters.genre && filters.genre.length > 0) {
      if (!track.genre || !filters.genre.includes(track.genre)) {
        return false;
      }
    }

    if (filters.keyRange && filters.keyRange.length > 0) {
      if (!track.camelotKey || !filters.keyRange.includes(track.camelotKey)) {
        return false;
      }
    }

    if (filters.bpmRange) {
      if (!track.bpm || track.bpm < filters.bpmRange[0] || track.bpm > filters.bpmRange[1]) {
        return false;
      }
    }

    if (filters.energyRange) {
      if (!track.energy || track.energy < filters.energyRange[0] || track.energy > filters.energyRange[1]) {
        return false;
      }
    }

    if (filters.yearRange) {
      const year = track.year || track.release_year;
      if (!year || year < filters.yearRange[0] || year > filters.yearRange[1]) {
        return false;
      }
    }

    if (filters.artist && filters.artist.length > 0) {
      if (!track.artist || !filters.artist.includes(track.artist)) {
        return false;
      }
    }

    if (filters.minPopularity !== undefined && filters.minPopularity > 0) {
      if (!track.popularity || track.popularity < filters.minPopularity) {
        return false;
      }
    }

    if (filters.hasPreview) {
      if (!track.preview_url) {
        return false;
      }
    }

    return true;
  });
}

export function filterEdges(
  edges: GraphEdge[],
  visibleNodeIds: Set<string>,
  hiddenEdgeTypes?: Set<GraphEdge['type']>
): GraphEdge[] {
  return edges.filter(edge => {
    const endpointsVisible =
      visibleNodeIds.has(edge.source.toString()) &&
      visibleNodeIds.has(edge.target.toString());

    const typeVisible = !hiddenEdgeTypes || !hiddenEdgeTypes.has(edge.type);

    return endpointsVisible && typeVisible;
  });
}
