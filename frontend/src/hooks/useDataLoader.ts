import { useEffect } from 'react';
import { useStore } from '../store/useStore';
import { GraphNode, GraphEdge } from '../types';
import { graphNodeFromApi } from '../utils/trackMetadata';
import { hasValidArtist } from '../utils/dataLoaderUtils';

export interface DataLoaderOptions {
  onlyIfEmpty?: boolean;
}

export const useDataLoader = ({ onlyIfEmpty = false }: DataLoaderOptions = {}) => {
  const setGraphData = useStore(state => state.graph.setGraphData);
  const applyFilters = useStore(state => state.search.applyFilters);
  const setLoading = useStore(state => state.general.setLoading);
  const setError = useStore(state => state.general.setError);

  useEffect(() => {
    if (onlyIfEmpty && useStore.getState().graphData.nodes.length > 0) return;

    const loadData = async () => {
      setLoading(true);
      setError(null);

      try {
        // See ADR-062: fetch via same-origin API Gateway proxy instead of direct port 8084
        const response = await fetch('/api/graph/data?limit=10000&offset=0');

        if (!response.ok) {
          throw new Error(`The graph API answered ${response.status}`);
        }

        const data = await response.json();
        const nodesData = { nodes: data.nodes || [] };
        const edgesData = { edges: data.edges || [] };

        // See ADR-062: exclude tracks without valid artist attribution
        const allNodes = (nodesData.nodes || [])
          .filter((node: any) => hasValidArtist(node));

        const nodes: GraphNode[] = allNodes.map(graphNodeFromApi);

        const nodeIds = new Set(nodes.map(n => n.id));

        const rawEdges = Array.isArray(edgesData.edges) ? edgesData.edges : [];
        const edges: GraphEdge[] = rawEdges
          .filter((edge: any) => nodeIds.has(edge.source) && nodeIds.has(edge.target))
          .map((edge: any, index: number) => ({
            id: edge.id || `edge-${index}`,
            source: edge.source,
            target: edge.target,
            weight: edge.weight || 1,
            distance: edge.distance || 1,
            type: edge.type || edge.edge_type || 'adjacency',
          }));

        // See ADR-062: exclude isolated nodes with no edges
        const connectedNodeIds = new Set<string>();
        edges.forEach(edge => {
          connectedNodeIds.add(edge.source);
          connectedNodeIds.add(edge.target);
        });

        const connectedNodes = nodes.filter(node => connectedNodeIds.has(node.id));

        setGraphData({ nodes: connectedNodes, edges });
        applyFilters({});
        setLoading(false);
      } catch (error) {
        console.error('Failed to load graph data:', error);
        setError(`${error instanceof Error ? error.message : 'The graph API did not answer'}.`);

        try {
          const response = await fetch('/api/graph');
          if (!response.ok) throw new Error(`Graph fallback failed: ${response.status}`);
          const data = await response.json();

          // See ADR-062: exclude tracks without valid artist attribution
          const validNodes = (data.nodes || []).filter((node: any) => hasValidArtist(node));

          const nodes: GraphNode[] = validNodes.map(graphNodeFromApi);

          const edges: GraphEdge[] = (data.edges || []).map((edge: any, index: number) => ({
            id: `edge-${index}`,
            source: edge.source,
            target: edge.target,
            weight: edge.weight || 1,
            distance: 1,
            type: 'mix',
          }));

          // See ADR-062: exclude isolated nodes with no edges
          const connectedNodeIds = new Set<string>();
          edges.forEach(edge => {
            connectedNodeIds.add(edge.source);
            connectedNodeIds.add(edge.target);
          });
          const connectedNodes = nodes.filter(node => connectedNodeIds.has(node.id));

          setError(null);
          setGraphData({ nodes: connectedNodes, edges });
          applyFilters({});
          setLoading(false);
        } catch (fallbackError) {
          console.error('Failed to load from fallback:', fallbackError);
          setLoading(false);
        }
      }
    };

    loadData();
  }, [onlyIfEmpty, setGraphData, applyFilters, setLoading, setError]);
};
