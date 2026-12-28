import { create } from 'zustand';
import { devtools, persist, subscribeWithSelector, createJSONStorage } from 'zustand/middleware';
import {
  GraphData,
  GraphNode,
  GraphEdge,
  Track,
  SearchFilters,
  SearchResult,
  ViewState,
  PanelState,
  PerformanceMetrics,
  Setlist,
  SetlistTrack,
  DEFAULT_CONFIG,
} from '../types';
import {
  PathfindingState,
  PathResult,
  PathConstraints,
  PathfindingAlgorithm,
  DEFAULT_CONSTRAINTS,
  AVAILABLE_ALGORITHMS,
} from '../types/pathfinding';
import { filterNodes, filterEdges } from '../utils/filterNodes';
import { Community, CommunityDetectionResult } from '../utils/communityDetection';
import { API_BASE_URL } from '../lib/apiBase';

interface MusicServiceCredentials {
  tidal?: {
    clientId: string;
    clientSecret: string;
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: number;
    isConnected?: boolean;
    lastValidated?: number;
  };
  spotify?: {
    clientId: string;
    clientSecret: string;
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: number;
    isConnected?: boolean;
    lastValidated?: number;
  };
}

interface AppState {
  graphData: GraphData;
  originalGraphData: GraphData | null;

  viewState: ViewState;
  panelState: PanelState;

  searchQuery: string;
  searchResults: SearchResult[];
  searchFilters: SearchFilters;

  performanceMetrics: PerformanceMetrics;

  currentSetlist: Setlist | null;
  savedSetlists: Setlist[];

  pathfindingState: PathfindingState;

  musicCredentials: MusicServiceCredentials;

  communityState: {
    communities: Community[];
    nodesCommunityMap: Map<string, number>;
    modularity: number;
    communityCount: number;
    expandedCommunities: Set<number>;
    highlightedNode: string | null;
    highlightedNeighbors: Set<string>;
    isDetecting: boolean;
    lastDetectionTime: number | null;
  };

  simulationState: {
    alpha: number;
    isSettled: boolean;
    lastAlphaUpdate: number;
  };

  isLoading: boolean;
  error: string | null;
}

interface GraphActions {
  setGraphData: (data: GraphData) => void;
  updateNodePositions: (positions: Array<{ id: string; x: number; y: number }>) => void;
  selectNode: (nodeId: string) => void;
  deselectNode: (nodeId: string) => void;
  clearSelection: () => void;
  toggleNodeSelection: (nodeId: string) => void;
  setHoveredNode: (nodeId: string | null) => void;
  updateNodeProperty: (nodeId: string, property: keyof GraphNode, value: any) => void;
  resetGraphData: () => void;
}

interface ViewActions {
  setSelectedTool: (tool: ViewState['selectedTool']) => void;
  updateViewport: (zoom: number, pan: { x: number; y: number }) => void;
  toggleLabels: () => void;
  toggleEdges: () => void;
  setNodeSize: (size: number) => void;
  setEdgeOpacity: (opacity: number) => void;
  toggleEdgeTypeVisibility: (edgeType: GraphEdge['type']) => void;
  resetView: () => void;
  navigateToNode: (nodeId: string, options?: { highlight?: boolean; openModal?: boolean; selectNode?: boolean }) => void;
  setGenreFilter: (genre: string | null) => void;
}

interface PanelActions {
  toggleLeftPanel: (panel: PanelState['leftPanel']) => void;
  toggleRightPanel: (panel: PanelState['rightPanel']) => void;
  toggleBottomPanel: (panel: PanelState['bottomPanel']) => void;
  setPanelWidth: (panel: 'left' | 'right', width: number) => void;
  setPanelHeight: (panel: 'bottom', height: number) => void;
  closeAllPanels: () => void;
}

interface SearchActions {
  setSearchQuery: (query: string) => void;
  setSearchResults: (results: SearchResult[]) => void;
  setSearchFilters: (filters: Partial<SearchFilters>) => void;
  clearSearch: () => void;
  applyFilters: (filters: SearchFilters) => void;
}

interface CredentialActions {
  updateCredentials: (service: keyof MusicServiceCredentials, credentials: any) => void;
  clearCredentials: (service?: keyof MusicServiceCredentials) => void;
  testConnection: (service: keyof MusicServiceCredentials) => Promise<boolean>;
  loadCredentialsFromStorage: () => void;
  saveCredentialsToStorage: () => void;
  setConnectionStatus: (service: keyof MusicServiceCredentials, isConnected: boolean) => void;
}

interface SetlistActions {
  createNewSetlist: (name: string) => void;
  loadSetlist: (setlist: Setlist) => void;
  saveCurrentSetlist: () => void;
  addTrackToSetlist: (track: Track, position?: number) => void;
  removeTrackFromSetlist: (trackId: string) => void;
  moveTrackInSetlist: (trackId: string, newPosition: number) => void;
  updateSetlistTrack: (trackId: string, updates: Partial<SetlistTrack>) => void;
  clearSetlist: () => void;
}

interface PathfindingActions {
  setStartTrack: (trackId: string) => void;
  setEndTrack: (trackId: string) => void;
  addWaypoint: (trackId: string) => void;
  removeWaypoint: (trackId: string) => void;
  clearWaypoints: () => void;
  setPathConstraints: (constraints: Partial<PathConstraints>) => void;
  setPathAlgorithm: (algorithm: PathfindingAlgorithm) => void;
  setCurrentPath: (path: PathResult | null) => void;
  setPathCalculating: (calculating: boolean) => void;
  clearPath: () => void;
  resetPathfinding: () => void;
}

interface PerformanceActions {
  updatePerformanceMetrics: (metrics: Partial<PerformanceMetrics>) => void;
  resetPerformanceMetrics: () => void;
}

interface GeneralActions {
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  resetState: () => void;
}

interface CommunityActions {
  detectCommunities: (resolution?: number) => void;
  setCommunityResults: (results: CommunityDetectionResult) => void;
  toggleCommunityExpanded: (communityId: number) => void;
  expandCommunity: (communityId: number) => void;
  collapseCommunity: (communityId: number) => void;
  highlightNeighborhood: (nodeId: string, neighborIds: string[]) => void;
  clearHighlight: () => void;
  filterByCommunities: (communityIds: number[]) => void;
  resetCommunities: () => void;
}

interface SimulationActions {
  updateSimulationAlpha: (alpha: number) => void;
  setSimulationSettled: (settled: boolean) => void;
}

interface StoreState extends AppState {
  graph: GraphActions;
  view: ViewActions;
  panels: PanelActions;
  search: SearchActions;
  setlist: SetlistActions;
  pathfinding: PathfindingActions;
  performance: PerformanceActions;
  general: GeneralActions;
  credentials: CredentialActions;
  community: CommunityActions;
  simulation: SimulationActions;

  viewSettings: ViewState;
  updateViewSettings: (settings: Partial<ViewState>) => void;
  activePanel: PanelState['leftPanel'] | PanelState['rightPanel'] | PanelState['bottomPanel'];
  setActivePanel: (panel: PanelState['leftPanel'] | PanelState['rightPanel'] | PanelState['bottomPanel']) => void;
  metrics: PerformanceMetrics;
  updateMetrics: (metrics: Partial<PerformanceMetrics>) => void;
  nodes: GraphNode[];
  selectNode: (nodeId: string) => void;
  updateFilter: (filters: Partial<SearchFilters>) => void;
  addToSetlist: (track: Track, position?: number) => void;
  updateNodePosition: (nodeId: string, position: { x: number; y: number }) => void;
  toggleSidebar: () => void;
  clearHighlights: () => void;
  resetFilters: () => void;
  clearSetlist: () => void;
  sidebarOpen: boolean;
  filteredNodes: GraphNode[];
  filteredEdges: any[];
  edges: any[];
}

const initialState: AppState = {
  graphData: { nodes: [], edges: [] },
  originalGraphData: null,

  viewState: {
    selectedTool: 'select',
    selectedNodes: new Set(),
    hoveredNode: null,
    zoom: DEFAULT_CONFIG.ui.defaultZoom,
    pan: { x: 0, y: 0 },
    showLabels: true, // See ADR-053: labels and edges are permanently enabled
    showEdges: true,
    nodeSize: DEFAULT_CONFIG.graph.defaultRadius,
    edgeOpacity: 0.6,
    colorBy: undefined,
    sizeBy: 'uniform',
    edgeDisplay: 'all',
    hiddenEdgeTypes: new Set(),
    performanceMode: 'balanced',
    showStats: false,
    navigationRequest: null,
    viewMode: '2d',
    activeGenreFilter: null,
  },

  panelState: {
    leftPanel: null,
    rightPanel: null,
    bottomPanel: null,
    leftPanelWidth: 320,
    rightPanelWidth: 320,
    bottomPanelHeight: 200,
  },

  searchQuery: '',
  searchResults: [],
  searchFilters: {},

  performanceMetrics: {
    frameRate: 0,
    renderTime: 0,
    nodeCount: 0,
    edgeCount: 0,
    visibleNodes: 0,
    visibleEdges: 0,
    memoryUsage: 0,
    lastUpdate: Date.now(),
  },

  currentSetlist: null,
  savedSetlists: [],

  pathfindingState: {
    isCalculating: false,
    currentPath: null,
    alternatives: [],
    constraints: DEFAULT_CONSTRAINTS.flexible,
    selectedWaypoints: new Set(),
    startTrackId: null,
    endTrackId: null,
    previewPath: [],
    algorithm: AVAILABLE_ALGORITHMS[0],
    optimizationLevel: 'balanced',
    error: null,
  },

  musicCredentials: {},

  communityState: {
    communities: [],
    nodesCommunityMap: new Map(),
    modularity: 0,
    communityCount: 0,
    expandedCommunities: new Set(),
    highlightedNode: null,
    highlightedNeighbors: new Set(),
    isDetecting: false,
    lastDetectionTime: null,
  },

  simulationState: {
    alpha: 1.0,
    isSettled: false,
    lastAlphaUpdate: Date.now(),
  },

  isLoading: false,
  error: null,
};

export const useStore = create<StoreState>()(
  devtools(
    persist(
      subscribeWithSelector((set, get) => ({
        ...initialState,

        graph: {
          setGraphData: (data) => {
            set((state) => {
              const newState = {
                ...state,
                graphData: data,
                originalGraphData: state.originalGraphData || data,
                performanceMetrics: {
                  ...state.performanceMetrics,
                  nodeCount: data.nodes.length,
                  edgeCount: data.edges.length,
                  lastUpdate: Date.now(),
                },
              };
              return newState;
            }, false, 'graph/setGraphData');
          },

          updateNodePositions: (positions) => {
            set((state) => {
              const nodeMap = new Map(state.graphData.nodes.map(node => [node.id, node]));
              let rejectedCount = 0;

              positions.forEach(({ id, x, y }) => {
                const node = nodeMap.get(id);
                if (node) {
                  // See ADR-053: reject exploded cached node positions (> 5000) so simulation re-initializes them
                  const maxReasonablePosition = 5000;
                  if (Math.abs(x) > maxReasonablePosition || Math.abs(y) > maxReasonablePosition) {
                    rejectedCount++;
                    return;
                  }
                  node.x = x;
                  node.y = y;
                }
              });

              return {
                ...state,
                graphData: {
                  ...state.graphData,
                  nodes: [...nodeMap.values()],
                },
              };
            }, false, 'graph/updateNodePositions');
          },

          selectNode: (nodeId) => {
            set((state) => ({
              ...state,
              viewState: {
                ...state.viewState,
                selectedNodes: new Set([...state.viewState.selectedNodes, nodeId]),
              },
            }), false, 'graph/selectNode');
          },

          deselectNode: (nodeId) => {
            set((state) => {
              const newSelection = new Set(state.viewState.selectedNodes);
              newSelection.delete(nodeId);

              return {
                ...state,
                viewState: {
                  ...state.viewState,
                  selectedNodes: newSelection,
                },
              };
            }, false, 'graph/deselectNode');
          },

          clearSelection: () => {
            set((state) => ({
              ...state,
              viewState: {
                ...state.viewState,
                selectedNodes: new Set(),
              },
            }), false, 'graph/clearSelection');
          },

          toggleNodeSelection: (nodeId) => {
            const { viewState } = get();
            if (viewState.selectedNodes.has(nodeId)) {
              get().graph.deselectNode(nodeId);
            } else {
              get().graph.selectNode(nodeId);
            }
          },

          setHoveredNode: (nodeId) => {
            set((state) => ({
              ...state,
              viewState: {
                ...state.viewState,
                hoveredNode: nodeId,
              },
            }), false, 'graph/setHoveredNode');
          },

          updateNodeProperty: (nodeId, property, value) => {
            set((state) => ({
              ...state,
              graphData: {
                ...state.graphData,
                nodes: state.graphData.nodes.map(node =>
                  node.id === nodeId ? { ...node, [property]: value } : node
                ),
              },
            }), false, 'graph/updateNodeProperty');
          },

          resetGraphData: () => {
            const { originalGraphData } = get();
            if (originalGraphData) {
              get().graph.setGraphData(originalGraphData);
            }
          },
        },

        view: {
          setSelectedTool: (tool) => {
            set((state) => ({
              ...state,
              viewState: {
                ...state.viewState,
                selectedTool: tool,
              },
            }), false, 'view/setSelectedTool');
          },

          updateViewport: (zoom, pan) => {
            set((state) => ({
              ...state,
              viewState: {
                ...state.viewState,
                zoom: Math.max(DEFAULT_CONFIG.ui.minZoom, Math.min(DEFAULT_CONFIG.ui.maxZoom, zoom)),
                pan,
              },
            }), false, 'view/updateViewport');
          },

          toggleLabels: () => {
          // See ADR-053: toggleLabels is intentionally disabled (labels always shown)
          },

          toggleEdges: () => {
          // See ADR-053: toggleEdges is intentionally disabled (edges always shown)
          },

          setNodeSize: (size) => {
            set((state) => ({
              ...state,
              viewState: {
                ...state.viewState,
                nodeSize: Math.max(DEFAULT_CONFIG.graph.minRadius, Math.min(DEFAULT_CONFIG.graph.maxRadius, size)),
              },
            }), false, 'view/setNodeSize');
          },

          setEdgeOpacity: (opacity) => {
            set((state) => ({
              ...state,
              viewState: {
                ...state.viewState,
                edgeOpacity: Math.max(0, Math.min(1, opacity)),
              },
            }), false, 'view/setEdgeOpacity');
          },

          toggleEdgeTypeVisibility: (edgeType) => {
            set((state) => {
              const newHiddenTypes = new Set(state.viewState.hiddenEdgeTypes);

              if (newHiddenTypes.has(edgeType)) {
                newHiddenTypes.delete(edgeType);
              } else {
                newHiddenTypes.add(edgeType);
              }

              return {
                ...state,
                viewState: {
                  ...state.viewState,
                  hiddenEdgeTypes: newHiddenTypes,
                },
              };
            }, false, 'view/toggleEdgeTypeVisibility');

            get().search.applyFilters(get().searchFilters);
          },

          resetView: () => {
            set((state) => ({
              ...state,
              viewState: {
                ...state.viewState,
                zoom: DEFAULT_CONFIG.ui.defaultZoom,
                pan: { x: 0, y: 0 },
                selectedNodes: new Set(),
                hoveredNode: null,
              },
            }), false, 'view/resetView');
          },

          navigateToNode: (nodeId, options) => {
            set((state) => ({
              ...state,
              viewState: {
                ...state.viewState,
                navigationRequest: {
                  nodeId,
                  timestamp: Date.now(),
                  options: options || {},
                },
              },
            }), false, 'view/navigateToNode');
          },

          setGenreFilter: (genre) => {
            set((state) => ({
              ...state,
              viewState: {
                ...state.viewState,
                activeGenreFilter: genre,
              },
            }), false, 'view/setGenreFilter');

            get().search.applyFilters({
              ...get().searchFilters,
              genre: genre ? [genre] : undefined,
            });
          },
        },

        panels: {
          toggleLeftPanel: (panel) => {
            set((state) => ({
              ...state,
              panelState: {
                ...state.panelState,
                leftPanel: state.panelState.leftPanel === panel ? null : panel,
              },
            }), false, 'panels/toggleLeftPanel');
          },

          toggleRightPanel: (panel) => {
            set((state) => ({
              ...state,
              panelState: {
                ...state.panelState,
                rightPanel: state.panelState.rightPanel === panel ? null : panel,
              },
            }), false, 'panels/toggleRightPanel');
          },

          toggleBottomPanel: (panel) => {
            set((state) => ({
              ...state,
              panelState: {
                ...state.panelState,
                bottomPanel: state.panelState.bottomPanel === panel ? null : panel,
              },
            }), false, 'panels/toggleBottomPanel');
          },

          setPanelWidth: (panel, width) => {
            set((state) => ({
              ...state,
              panelState: {
                ...state.panelState,
                [`${panel}PanelWidth`]: Math.max(200, Math.min(800, width)),
              },
            }), false, 'panels/setPanelWidth');
          },

          setPanelHeight: (panel, height) => {
            set((state) => ({
              ...state,
              panelState: {
                ...state.panelState,
                [`${panel}PanelHeight`]: Math.max(100, Math.min(600, height)),
              },
            }), false, 'panels/setPanelHeight');
          },

          closeAllPanels: () => {
            set((state) => ({
              ...state,
              panelState: {
                ...state.panelState,
                leftPanel: null,
                rightPanel: null,
                bottomPanel: null,
              },
            }), false, 'panels/closeAllPanels');
          },
        },

        search: {
          setSearchQuery: (query) => {
            set((state) => ({
              ...state,
              searchQuery: query,
            }), false, 'search/setSearchQuery');
          },

          setSearchResults: (results) => {
            set((state) => ({
              ...state,
              searchResults: results,
            }), false, 'search/setSearchResults');
          },

          setSearchFilters: (filters) => {
            set((state) => ({
              ...state,
              searchFilters: {
                ...state.searchFilters,
                ...filters,
              },
            }), false, 'search/setSearchFilters');
          },

          clearSearch: () => {
            set((state) => ({
              ...state,
              searchQuery: '',
              searchResults: [],
              searchFilters: {},
            }), false, 'search/clearSearch');
          },

          applyFilters: (filters) => {
            get().search.setSearchFilters(filters);

            const state = get();
            const originalData = state.originalGraphData || state.graphData;

            const filteredNodes = filterNodes(originalData.nodes, filters);

            const visibleNodeIds = new Set(filteredNodes.map(n => n.id));

            const filteredEdges = filterEdges(
              originalData.edges,
              visibleNodeIds,
              state.viewState.hiddenEdgeTypes
            );

            get().graph.setGraphData({
              nodes: filteredNodes,
              edges: filteredEdges
            });
          },
        },

        setlist: {
          createNewSetlist: (name) => {
            const newSetlist: Setlist = {
              id: crypto.randomUUID(),
              name,
              tracks: [],
              created_at: new Date(),
              updated_at: new Date(),
            };

            set((state) => ({
              ...state,
              currentSetlist: newSetlist,
            }), false, 'setlist/createNewSetlist');
          },

          loadSetlist: (setlist) => {
            set((state) => ({
              ...state,
              currentSetlist: setlist,
            }), false, 'setlist/loadSetlist');
          },

          saveCurrentSetlist: () => {
            const { currentSetlist } = get();
            if (!currentSetlist) return;

            const updatedSetlist = {
              ...currentSetlist,
              updated_at: new Date(),
            };

            set((state) => ({
              ...state,
              currentSetlist: updatedSetlist,
              savedSetlists: [
                ...state.savedSetlists.filter(s => s.id !== updatedSetlist.id),
                updatedSetlist,
              ],
            }), false, 'setlist/saveCurrentSetlist');
          },

          addTrackToSetlist: (track, position) => {
            const { currentSetlist } = get();
            if (!currentSetlist) return;

            const newTrack: SetlistTrack = {
              id: crypto.randomUUID(),
              track,
              position: position ?? currentSetlist.tracks.length,
            };

            set((state) => {
              if (!state.currentSetlist) return state;

              const tracks = [...state.currentSetlist.tracks];
              if (position !== undefined) {
                tracks.splice(position, 0, newTrack);
                tracks.forEach((t, i) => {
                  t.position = i;
                });
              } else {
                tracks.push(newTrack);
              }

              return {
                ...state,
                currentSetlist: {
                  ...state.currentSetlist,
                  tracks,
                  updated_at: new Date(),
                },
              };
            }, false, 'setlist/addTrackToSetlist');
          },

          removeTrackFromSetlist: (trackId) => {
            set((state) => {
              if (!state.currentSetlist) return state;

              const tracks = state.currentSetlist.tracks
                .filter(t => t.id !== trackId)
                .map((t, i) => ({ ...t, position: i }));

              return {
                ...state,
                currentSetlist: {
                  ...state.currentSetlist,
                  tracks,
                  updated_at: new Date(),
                },
              };
            }, false, 'setlist/removeTrackFromSetlist');
          },

          moveTrackInSetlist: (trackId, newPosition) => {
            set((state) => {
              if (!state.currentSetlist) return state;

              const tracks = [...state.currentSetlist.tracks];
              const trackIndex = tracks.findIndex(t => t.id === trackId);

              if (trackIndex === -1) return state;

              const [movedTrack] = tracks.splice(trackIndex, 1);
              tracks.splice(newPosition, 0, movedTrack);

              tracks.forEach((t, i) => {
                t.position = i;
              });

              return {
                ...state,
                currentSetlist: {
                  ...state.currentSetlist,
                  tracks,
                  updated_at: new Date(),
                },
              };
            }, false, 'setlist/moveTrackInSetlist');
          },

          updateSetlistTrack: (trackId, updates) => {
            set((state) => {
              if (!state.currentSetlist) return state;

              return {
                ...state,
                currentSetlist: {
                  ...state.currentSetlist,
                  tracks: state.currentSetlist.tracks.map(t =>
                    t.id === trackId ? { ...t, ...updates } : t
                  ),
                  updated_at: new Date(),
                },
              };
            }, false, 'setlist/updateSetlistTrack');
          },

          clearSetlist: () => {
            set((state) => ({
              ...state,
              currentSetlist: null,
            }), false, 'setlist/clearSetlist');
          },
        },

        pathfinding: {
          setStartTrack: (trackId) => {
            set((state) => ({
              ...state,
              pathfindingState: {
                ...state.pathfindingState,
                startTrackId: trackId,
              },
            }), false, 'pathfinding/setStartTrack');
          },

          setEndTrack: (trackId) => {
            set((state) => ({
              ...state,
              pathfindingState: {
                ...state.pathfindingState,
                endTrackId: trackId,
              },
            }), false, 'pathfinding/setEndTrack');
          },

          addWaypoint: (trackId) => {
            set((state) => ({
              ...state,
              pathfindingState: {
                ...state.pathfindingState,
                selectedWaypoints: new Set([...state.pathfindingState.selectedWaypoints, trackId]),
              },
            }), false, 'pathfinding/addWaypoint');
          },

          removeWaypoint: (trackId) => {
            set((state) => {
              const newWaypoints = new Set(state.pathfindingState.selectedWaypoints);
              newWaypoints.delete(trackId);

              return {
                ...state,
                pathfindingState: {
                  ...state.pathfindingState,
                  selectedWaypoints: newWaypoints,
                },
              };
            }, false, 'pathfinding/removeWaypoint');
          },

          clearWaypoints: () => {
            set((state) => ({
              ...state,
              pathfindingState: {
                ...state.pathfindingState,
                selectedWaypoints: new Set(),
              },
            }), false, 'pathfinding/clearWaypoints');
          },

          setPathConstraints: (constraints) => {
            set((state) => ({
              ...state,
              pathfindingState: {
                ...state.pathfindingState,
                constraints: {
                  ...state.pathfindingState.constraints,
                  ...constraints,
                },
              },
            }), false, 'pathfinding/setPathConstraints');
          },

          setPathAlgorithm: (algorithm) => {
            set((state) => ({
              ...state,
              pathfindingState: {
                ...state.pathfindingState,
                algorithm,
              },
            }), false, 'pathfinding/setPathAlgorithm');
          },

          setCurrentPath: (path) => {
            set((state) => ({
              ...state,
              pathfindingState: {
                ...state.pathfindingState,
                currentPath: path,
                isCalculating: false,
              },
            }), false, 'pathfinding/setCurrentPath');
          },

          setPathCalculating: (calculating) => {
            set((state) => ({
              ...state,
              pathfindingState: {
                ...state.pathfindingState,
                isCalculating: calculating,
                error: calculating ? null : state.pathfindingState.error,
              },
            }), false, 'pathfinding/setPathCalculating');
          },

          clearPath: () => {
            set((state) => ({
              ...state,
              pathfindingState: {
                ...state.pathfindingState,
                currentPath: null,
                alternatives: [],
                previewPath: [],
                isCalculating: false,
                error: null,
              },
            }), false, 'pathfinding/clearPath');
          },

          resetPathfinding: () => {
            set((state) => ({
              ...state,
              pathfindingState: {
                ...initialState.pathfindingState,
              },
            }), false, 'pathfinding/resetPathfinding');
          },
        },

        performance: {
          updatePerformanceMetrics: (metrics) => {
            set((state) => ({
              ...state,
              performanceMetrics: {
                ...state.performanceMetrics,
                ...metrics,
                lastUpdate: Date.now(),
              },
            }), false, 'performance/updatePerformanceMetrics');
          },

          resetPerformanceMetrics: () => {
            set((state) => ({
              ...state,
              performanceMetrics: {
                ...initialState.performanceMetrics,
                lastUpdate: Date.now(),
              },
            }), false, 'performance/resetPerformanceMetrics');
          },
        },

        general: {
          setLoading: (loading) => {
            set((state) => ({
              ...state,
              isLoading: loading,
            }), false, 'general/setLoading');
          },

          setError: (error) => {
            set((state) => ({
              ...state,
              error,
            }), false, 'general/setError');
          },

          resetState: () => {
            set(initialState, false, 'general/resetState');
          },
        },

        credentials: {
          updateCredentials: (service, credentials) => {
            const currentServiceCreds = get().musicCredentials[service] || {};
            const newCredentials = {
              ...get().musicCredentials,
              [service]: {
                ...currentServiceCreds,
                ...credentials,
              },
            };

            set((state) => ({
              ...state,
              musicCredentials: newCredentials,
            }), false, `credentials/update${service.charAt(0).toUpperCase() + service.slice(1)}`);
          },

          clearCredentials: (service) => {
            const state = get();
            let newCredentials;

            if (service) {
              newCredentials = { ...state.musicCredentials };
              delete newCredentials[service];
            } else {
              newCredentials = {};
            }

            set({
              musicCredentials: newCredentials,
            }, false, 'credentials/clear');
          },

          testConnection: async (service) => {
            const state = get();
            const credentials = state.musicCredentials[service];

            if (!credentials) {
              return false;
            }

            try {
              set((state) => ({
                ...state,
                isLoading: true,
              }), false, 'credentials/testConnectionStart');

              switch (service) {
                case 'tidal':
                  try {
                    const response = await fetch(`${API_BASE_URL}/api/v1/music-auth/test/tidal`, {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                      },
                      body: JSON.stringify({
                        client_id: credentials.clientId,
                        client_secret: credentials.clientSecret,
                      }),
                    });

                    if (response.ok) {
                      const result = await response.json();
                      const isValid = result.valid;
                      get().credentials.setConnectionStatus(service, isValid);
                      return isValid;
                    } else {
                      const errorResult = await response.json();
                      console.error('Tidal connection test failed:', errorResult);
                      get().credentials.setConnectionStatus(service, false);
                      return false;
                    }
                  } catch (error) {
                    console.error('Tidal connection test failed:', error);
                    get().credentials.setConnectionStatus(service, false);
                    return false;
                  }

                case 'spotify':
                  try {
                    const response = await fetch(`${API_BASE_URL}/api/v1/music-auth/test/spotify`, {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                      },
                      body: JSON.stringify({
                        client_id: credentials.clientId,
                        client_secret: credentials.clientSecret,
                      }),
                    });

                    if (response.ok) {
                      const result = await response.json();
                      const isValid = result.valid;
                      get().credentials.setConnectionStatus(service, isValid);
                      return isValid;
                    } else {
                      get().credentials.setConnectionStatus(service, false);
                      return false;
                    }
                  } catch (error) {
                    console.error('Spotify connection test failed:', error);
                    get().credentials.setConnectionStatus(service, false);
                    return false;
                  }

                default:
                  return false;
              }
            } catch (error) {
              console.error(`Failed to test ${service} connection:`, error);
              get().credentials.setConnectionStatus(service, false);
              return false;
            } finally {
              set((state) => ({
                ...state,
                isLoading: false,
              }), false, 'credentials/testConnectionEnd');
            }
          },

          loadCredentialsFromStorage: () => {
          // See ADR-053: no-op compatibility shim; Zustand persist auto-hydrates credentials
          },

          saveCredentialsToStorage: () => {
          // See ADR-053: no-op compatibility shim; Zustand persist auto-saves credentials
          },

          setConnectionStatus: (service, isConnected) => {
            const newCredentials = {
              ...get().musicCredentials,
              [service]: {
                ...get().musicCredentials[service],
                isConnected,
                lastValidated: Date.now(),
              },
            };

            set((state) => ({
              ...state,
              musicCredentials: newCredentials,
            }), false, `credentials/setConnectionStatus${service.charAt(0).toUpperCase() + service.slice(1)}`);

            setTimeout(() => {
              const stored = localStorage.getItem('songnodes-store');
              if (stored) {
                try {
                  const parsed = JSON.parse(stored);
                  const hasCreds = parsed?.state?.musicCredentials?.[service]?.isConnected;
                } catch (e) {
                  console.error('❌ Failed to verify persistence:', e);
                }
              }
            }, 100);
          },
        },

        community: {
          detectCommunities: async (resolution = 1.0) => {
            set((state) => ({
              ...state,
              communityState: {
                ...state.communityState,
                isDetecting: true,
              },
            }), false, 'community/detectStart');

            try {
              const { detectCommunities } = await import('../utils/communityDetection');

              const graphData = get().graphData;
              const result = detectCommunities(graphData, { resolution });

              get().community.setCommunityResults(result);
            } catch (error) {
              console.error('Community detection failed:', error);
              set((state) => ({
                ...state,
                communityState: {
                  ...state.communityState,
                  isDetecting: false,
                },
                error: error instanceof Error ? error.message : 'Community detection failed',
              }), false, 'community/detectError');
            }
          },

          setCommunityResults: (results) => {
            set((state) => ({
              ...state,
              communityState: {
                ...state.communityState,
                communities: results.communities,
                nodesCommunityMap: results.nodesCommunityMap,
                modularity: results.modularity,
                communityCount: results.communityCount,
                isDetecting: false,
                lastDetectionTime: Date.now(),
              },
            }), false, 'community/setResults');
          },

          toggleCommunityExpanded: (communityId) => {
            set((state) => {
              const newExpanded = new Set(state.communityState.expandedCommunities);

              if (newExpanded.has(communityId)) {
                newExpanded.delete(communityId);
              } else {
                newExpanded.add(communityId);
              }

              return {
                ...state,
                communityState: {
                  ...state.communityState,
                  expandedCommunities: newExpanded,
                },
              };
            }, false, 'community/toggleExpanded');
          },

          expandCommunity: (communityId) => {
            set((state) => ({
              ...state,
              communityState: {
                ...state.communityState,
                expandedCommunities: new Set([...state.communityState.expandedCommunities, communityId]),
              },
            }), false, 'community/expand');
          },

          collapseCommunity: (communityId) => {
            set((state) => {
              const newExpanded = new Set(state.communityState.expandedCommunities);
              newExpanded.delete(communityId);

              return {
                ...state,
                communityState: {
                  ...state.communityState,
                  expandedCommunities: newExpanded,
                },
              };
            }, false, 'community/collapse');
          },

          highlightNeighborhood: (nodeId, neighborIds) => {
            set((state) => ({
              ...state,
              communityState: {
                ...state.communityState,
                highlightedNode: nodeId,
                highlightedNeighbors: new Set(neighborIds),
              },
            }), false, 'community/highlightNeighborhood');
          },

          clearHighlight: () => {
            set((state) => ({
              ...state,
              communityState: {
                ...state.communityState,
                highlightedNode: null,
                highlightedNeighbors: new Set(),
              },
            }), false, 'community/clearHighlight');
          },

          filterByCommunities: async (communityIds) => {
            try {
              const { filterByCommunities } = await import('../utils/communityDetection');

              const state = get();
              const originalData = state.originalGraphData || state.graphData;

              const filteredData = filterByCommunities(
                originalData,
                communityIds,
                state.communityState.nodesCommunityMap
              );

              get().graph.setGraphData(filteredData);
            } catch (error) {
              console.error('Failed to filter by communities:', error);
              set((state) => ({
                ...state,
                error: error instanceof Error ? error.message : 'Failed to filter communities',
              }), false, 'community/filterError');
            }
          },

          resetCommunities: () => {
            set((state) => ({
              ...state,
              communityState: {
                ...initialState.communityState,
              },
            }), false, 'community/reset');
          },
        },

        simulation: {
          updateSimulationAlpha: (alpha) => {
            const ALPHA_SETTLED_THRESHOLD = 0.001;
            const isSettled = alpha < ALPHA_SETTLED_THRESHOLD;

            set((state) => ({
              ...state,
              simulationState: {
                alpha,
                isSettled,
                lastAlphaUpdate: Date.now(),
              },
            }), false, 'simulation/updateAlpha');
          },

          setSimulationSettled: (settled) => {
            set((state) => ({
              ...state,
              simulationState: {
                ...state.simulationState,
                isSettled: settled,
              },
            }), false, 'simulation/setSettled');
          },
        },

        get viewSettings() {
          return get().viewState;
        },

        updateViewSettings: (settings) => {
          set((state) => ({
            ...state,
            viewState: {
              ...state.viewState,
              ...settings,
            },
          }), false, 'legacy/updateViewSettings');
        },

        get activePanel() {
          const { panelState } = get();
          return panelState.leftPanel || panelState.rightPanel || panelState.bottomPanel;
        },

        setActivePanel: (panel) => {
          const currentPanel = get().activePanel;
          if (currentPanel === panel) {
            get().panels.closeAllPanels();
          } else {
            get().panels.toggleLeftPanel(panel as any);
          }
        },

        get metrics() {
          return get().performanceMetrics;
        },

        updateMetrics: (metrics) => {
          get().performance.updatePerformanceMetrics(metrics);
        },

        get nodes() {
          return get().graphData.nodes;
        },

        selectNode: (nodeId) => {
          get().graph.selectNode(nodeId);
        },

        updateFilter: (filters) => {
          get().search.setSearchFilters(filters);
        },

        addToSetlist: (track, position) => {
          get().setlist.addTrackToSetlist(track, position);
        },

        updateNodePosition: (nodeId, position) => {
          get().graph.updateNodePositions([{ id: nodeId, ...position }]);
        },

        toggleSidebar: () => {
          const { panelState } = get();
          if (panelState.leftPanel) {
            get().panels.toggleLeftPanel(panelState.leftPanel);
          } else {
            get().panels.toggleLeftPanel('search');
          }
        },

        clearHighlights: () => {
          get().graph.clearSelection();
          get().graph.setHoveredNode(null);
        },

        resetFilters: () => {
          get().search.clearSearch();
        },

        get clearSetlist() {
          return get().setlist.clearSetlist;
        },

        get sidebarOpen() {
          const { panelState } = get();
          return panelState.leftPanel !== null;
        },

        get filteredNodes() {
          return get().graphData.nodes;
        },

        get filteredEdges() {
          return get().graphData.edges;
        },

        get edges() {
          return get().graphData.edges;
        },
      })),
      {
        name: 'songnodes-store',
        version: 6, // See ADR-053: persist schema v6 adds musicCredentials
        storage: createJSONStorage(() => localStorage),
        skipHydration: false,
        partialize: (state) => {
          const partialState = {
            panelState: state.panelState,
            viewState: {
              ...state.viewState,
              selectedNodes: [],
              hiddenEdgeTypes: Array.from(state.viewState.hiddenEdgeTypes || []),
              hoveredNode: null,
              // See ADR-053: do not persist graph camera pan/zoom (GR1)
              zoom: DEFAULT_CONFIG.ui.defaultZoom,
              pan: { x: 0, y: 0 },
            },
            searchFilters: state.searchFilters,
            savedSetlists: state.savedSetlists,
            pathfindingState: {
              ...state.pathfindingState,
              selectedWaypoints: [],
              isCalculating: false,
              currentPath: null,
              alternatives: [],
              previewPath: [],
              error: null,
            },
            musicCredentials: { ...state.musicCredentials },
          };

          return partialState;
        },
        // See ADR-053: merge with Object.assign instead of object spread to avoid evaluating store getters
        merge: (persistedState, currentState) => {
          return Object.assign(currentState, persistedState || {});
        },
        onRehydrateStorage: () => {
          return (state) => {
            if (state) {
              if (Array.isArray(state.viewState?.selectedNodes)) {
                state.viewState.selectedNodes = new Set(state.viewState.selectedNodes);
              }
              if (Array.isArray(state.viewState?.hiddenEdgeTypes)) {
                state.viewState.hiddenEdgeTypes = new Set(state.viewState.hiddenEdgeTypes);
              } else if (!state.viewState?.hiddenEdgeTypes) {
                state.viewState.hiddenEdgeTypes = new Set();
              }
              if (Array.isArray(state.pathfindingState?.selectedWaypoints)) {
                state.pathfindingState.selectedWaypoints = new Set(state.pathfindingState.selectedWaypoints);
              }

              // See ADR-053: drop any persisted camera from older versions on rehydration (GR1)
              if (state.viewState) {
                state.viewState.pan = { x: 0, y: 0 };
                state.viewState.zoom = DEFAULT_CONFIG.ui.defaultZoom;
              }

            }
          };
        },
      }
    ),
    {
      name: 'SongNodes Store',
    }
  )
);

export const useGraphNodes = () => useStore(state => state.graphData.nodes);
export const useGraphEdges = () => useStore(state => state.graphData.edges);
export const useSelectedNodes = () => useStore(state => state.viewState.selectedNodes);
export const useSelectedTool = () => useStore(state => state.viewState.selectedTool);
export const useCurrentSetlist = () => useStore(state => state.currentSetlist);
export const usePathfindingState = () => useStore(state => state.pathfindingState);
export const usePerformanceMetrics = () => useStore(state => state.performanceMetrics);

export default useStore;

if (typeof window !== 'undefined') {
  (window as any).debugZustand = {
    getState: () => useStore.getState(),
    getMusicCredentials: () => useStore.getState().musicCredentials,
    getLocalStorage: () => {
      const stored = localStorage.getItem('songnodes-store');
      return stored ? JSON.parse(stored) : null;
    },
    injectTestCredentials: () => {
      useStore.getState().credentials.updateCredentials('tidal', {
        clientId: 'console-test-client',
        clientSecret: 'console-test-secret'
      });
    },
    verifyPersistence: () => {
      const state = useStore.getState().musicCredentials;
      const stored = localStorage.getItem('songnodes-store');
      const parsed = stored ? JSON.parse(stored) : null;

      return {
        zustandState: state,
        localStorageState: parsed?.state?.musicCredentials,
        match: JSON.stringify(state) === JSON.stringify(parsed?.state?.musicCredentials)
      };
    }
  };

}