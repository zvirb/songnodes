import { useEffect, useSyncExternalStore } from 'react';
import { useStore } from '../store/useStore';
import { GraphNode, GraphEdge } from '../types';
import { graphNodeFromApi } from '../utils/trackMetadata';
import { hasValidArtist } from '../utils/dataLoaderUtils';
import { hoodSize } from '../lib/graphView';
import { buildIndexOffThread, packPositions, type PackedSpatialIndex } from '../lib/packedSpatialIndex';

export interface DataLoaderOptions {
  onlyIfEmpty?: boolean;
}

/**
 * How much of the library is in the graph store (GX8, Markus WQ03111 option a):
 * - partial: the Neighbourhood payload has painted; the whole library is still loading in the background
 * - complete: the whole library is in the store
 * - failed: the Neighbourhood painted but the whole library did not load (error names the cause)
 */
export type LibraryLoadState = 'idle' | 'partial' | 'complete' | 'failed';

export interface LibraryLoad {
  state: LibraryLoadState;
  /** Tracks in the graph store now. */
  loaded: number;
  error: string | null;
}

let libraryLoad: LibraryLoad = { state: 'idle', loaded: 0, error: null };
const libraryListeners = new Set<() => void>();

function setLibraryLoad(next: LibraryLoad): void {
  libraryLoad = next;
  libraryListeners.forEach(listener => listener());
}

export const getLibraryLoad = (): LibraryLoad => libraryLoad;

export function subscribeLibraryLoad(listener: () => void): () => void {
  libraryListeners.add(listener);
  return () => {
    libraryListeners.delete(listener);
  };
}

/** The DJ track list, QuickSearch and Pathfinder read this to say honestly that the library is still loading. */
export const useLibraryLoad = (): LibraryLoad => useSyncExternalStore(subscribeLibraryLoad, getLibraryLoad, getLibraryLoad);

/** Spatial index of the whole library's positions, built in graphIndex.worker.ts; item i is ids[i]. */
export interface GraphIndex {
  index: PackedSpatialIndex;
  ids: string[];
}

let graphIndex: GraphIndex | null = null;

export const getGraphIndex = (): GraphIndex | null => graphIndex;

/** Tracks with a valid artist and at least one link (ADR-062), with links between kept tracks only. */
export function graphFromPayload(
  data: any,
  edgeOverride: Partial<Pick<GraphEdge, 'type' | 'distance'>> = {},
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  // See ADR-062: exclude tracks without valid artist attribution
  const nodes: GraphNode[] = (Array.isArray(data?.nodes) ? data.nodes : [])
    .filter((node: any) => hasValidArtist(node))
    .map(graphNodeFromApi);
  const nodeIds = new Set(nodes.map(n => n.id));

  const rawEdges = Array.isArray(data?.edges) ? data.edges : [];
  const edges: GraphEdge[] = rawEdges
    .filter((edge: any) => nodeIds.has(edge.source) && nodeIds.has(edge.target))
    .map((edge: any, index: number) => ({
      id: edge.id || `edge-${index}`,
      source: edge.source,
      target: edge.target,
      weight: edge.weight || 1,
      distance: edge.distance || 1,
      type: edge.type || edge.edge_type || 'adjacency',
      ...edgeOverride,
    }));

  // See ADR-062: exclude isolated nodes with no edges
  const connectedNodeIds = new Set<string>();
  edges.forEach(edge => {
    connectedNodeIds.add(edge.source);
    connectedNodeIds.add(edge.target);
  });
  return { nodes: nodes.filter(node => connectedNodeIds.has(node.id)), edges };
}

const neighbourhoodUrl = (): string => {
  const { steps, max } = hoodSize();
  return `/api/graph/data?view=neighbourhood&steps=${steps}&max=${max}`;
};

async function fetchJson(url: string, signal: AbortSignal, label: string): Promise<any> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${label} answered ${response.status}`);
  return response.json();
}

const causeOf = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

export const useDataLoader = ({ onlyIfEmpty = false }: DataLoaderOptions = {}) => {
  const setGraphData = useStore(state => state.graph.setGraphData);
  const applyFilters = useStore(state => state.search.applyFilters);
  const setLoading = useStore(state => state.general.setLoading);
  const setError = useStore(state => state.general.setError);

  useEffect(() => {
    if (onlyIfEmpty && useStore.getState().graphData.nodes.length > 0) return;

    const controller = new AbortController();
    const { signal } = controller;

    const show = (graph: { nodes: GraphNode[]; edges: GraphEdge[] }, replacesNeighbourhood = false) => {
      // The store keeps its first payload as the filter base (originalGraphData) and applyFilters rebuilds
      // graphData from it, so the whole library has to replace the neighbourhood there as well.
      if (replacesNeighbourhood) useStore.setState({ originalGraphData: null });
      setGraphData(graph);
      applyFilters({});
      setLoading(false);
    };

    const indexLibrary = (nodes: GraphNode[]) => {
      const { ids, points } = packPositions(nodes);
      if (ids.length === 0) {
        graphIndex = null;
        return;
      }
      buildIndexOffThread(points)
        .then(index => {
          if (!signal.aborted) graphIndex = { index, ids };
        })
        .catch(error => console.error('The graph spatial index was not built:', error));
    };

    const loadData = async () => {
      setLoading(true);
      setError(null);

      // 1. Neighbourhood first paint: a bounded payload around the anchor (the most-linked track),
      //    sized by the current design system (graph-hood-steps, graph-hood-max).
      let painted = false;
      try {
        const hood = graphFromPayload(await fetchJson(neighbourhoodUrl(), signal, 'The neighbourhood API'));
        if (!signal.aborted && hood.nodes.length > 0) {
          show(hood);
          painted = true;
          setLibraryLoad({ state: 'partial', loaded: hood.nodes.length, error: null });
        }
      } catch (error) {
        if (signal.aborted) return;
        // The neighbourhood only speeds up the first paint; the whole-library load below decides the error.
        console.warn('Neighbourhood first paint skipped:', error);
      }

      // 2. The whole library, into the same store, so the DJ list, QuickSearch and Pathfinder see every track.
      try {
        // See ADR-062: fetch via same-origin API Gateway proxy instead of direct port 8084
        const library = graphFromPayload(await fetchJson('/api/graph/data?limit=10000&offset=0', signal, 'The graph API'));
        if (signal.aborted) return;
        show(library, painted);
        setLibraryLoad({ state: 'complete', loaded: library.nodes.length, error: null });
        indexLibrary(library.nodes);
        return;
      } catch (error) {
        if (signal.aborted) return;
        console.error('Failed to load graph data:', error);
        if (!painted) setError(`${causeOf(error, 'The graph API did not answer')}.`);
      }

      try {
        const fallback = graphFromPayload(await fetchJson('/api/graph', signal, 'The graph fallback'), { type: 'mix' as GraphEdge['type'], distance: 1 }); // fallback edges were always typed 'mix'
        if (signal.aborted) return;
        setError(null);
        show(fallback, painted);
        setLibraryLoad({ state: 'complete', loaded: fallback.nodes.length, error: null });
        indexLibrary(fallback.nodes);
      } catch (fallbackError) {
        if (signal.aborted) return;
        console.error('Failed to load from fallback:', fallbackError);
        setLoading(false);
        if (painted) {
          setLibraryLoad({
            state: 'failed',
            loaded: useStore.getState().graphData.nodes.length,
            error: causeOf(fallbackError, 'The graph API did not answer'),
          });
        }
      }
    };

    void loadData();
    return () => controller.abort();
  }, [onlyIfEmpty, setGraphData, applyFilters, setLoading, setError]);
};
