import { graphNodeFromApi } from '../utils/trackMetadata';
import { sanitizeObject } from '../lib/utils';
import { API_BASE_URL } from '../lib/apiBase';
import {
  GraphData,
  GraphApiResponse,
  TrackSearchResponse,
  SearchFilters,
  ApiResponse,
  Track,
  DEFAULT_CONFIG
} from '../types';

function isExternalUrl(targetUrl: string): boolean {
  if (targetUrl.startsWith('/') && !targetUrl.startsWith('//')) {
    return false;
  }
  try {
    const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
    const parsed = new URL(targetUrl, currentOrigin);
    if (parsed.origin === currentOrigin) {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

// See ADR-057: strip sensitive auth headers on third-party/CDN requests
function stripSensitiveHeaders(targetUrl: string, headers: Record<string, string>): Record<string, string> {
  if (!isExternalUrl(targetUrl)) {
    return headers;
  }
  const sanitized = { ...headers };
  const sensitiveKeys = ['authorization', 'x-api-key', 'api-key', 'x-auth-token', 'cookie', 'set-cookie'];
  Object.keys(sanitized).forEach(key => {
    if (sensitiveKeys.includes(key.toLowerCase())) {
      delete sanitized[key];
    }
  });
  return sanitized;
}

// See ADR-057: sanitize error messages before surfacing to UI
function sanitizeErrorMessage(error: unknown): string {
  if (!error) return 'An unexpected error occurred';
  if (error instanceof Error && error.name === 'AbortError') {
    return 'Request timed out';
  }

  let raw = typeof error === 'string' ? error : (error instanceof Error ? error.message : String(error));

  raw = raw.replace(/(api[_-]?key|token|secret|password|auth|bearer)\s*[:=]\s*\S+/gi, '$1=[REDACTED]');

  raw = raw.replace(/(\/|\w:\\)[^\s:]+:\d+:\d+/g, '[source]');
  raw = raw.replace(/at\s+.*:\d+:\d+/g, '');
  raw = raw.replace(/VITE_[A-Z0-9_]+/g, '[ENV_VAR]');

  if (
    raw.includes('SyntaxError') ||
    raw.includes('TypeError') ||
    raw.includes('ReferenceError') ||
    raw.length > 250
  ) {
    return 'An error occurred while processing the request';
  }

  return raw.trim() || 'An error occurred';
}

class ApiClient {
  private baseUrl: string;
  private timeout: number;
  private requestId: number = 0;

  constructor(baseUrl: string = DEFAULT_CONFIG.api.baseUrl, timeout: number = DEFAULT_CONFIG.api.timeout) {
    this.baseUrl = baseUrl;
    this.timeout = timeout;
  }

  private getRequestId(): string {
    return `req_${Date.now()}_${++this.requestId}`;
  }

  private createAbortController(timeoutMs?: number): AbortController {
    const controller = new AbortController();
    const timeout = timeoutMs || this.timeout;

    setTimeout(() => {
      controller.abort();
    }, timeout);

    return controller;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    timeoutMs?: number
  ): Promise<ApiResponse<T>> {
    const requestId = this.getRequestId();
    const controller = this.createAbortController(timeoutMs);
    const startTime = Date.now();

    try {
      const url = `${this.baseUrl}${endpoint}`;
      const rawHeaders = (options.headers as Record<string, string>) || {};
      const safeHeaders = stripSensitiveHeaders(url, {
        'Content-Type': 'application/json',
        'X-Request-ID': requestId,
        ...rawHeaders,
      });

      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: safeHeaders,
      });

      const responseTime = Date.now() - startTime;

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      const sanitizedData = sanitizeObject<T>(data);

      return {
        data: sanitizedData,
        status: 'success',
        timestamp: Date.now(),
        requestId,
      };

    } catch (error) {
      const responseTime = Date.now() - startTime;
      const safeMessage = sanitizeErrorMessage(error);
      console.error(`[API] Error in ${responseTime}ms (${requestId}): ${safeMessage}`);

      return {
        data: {} as T,
        status: 'error',
        message: safeMessage,
        timestamp: Date.now(),
        requestId,
      };
    }
  }

  async get<T>(endpoint: string, params?: Record<string, any>, timeoutMs?: number): Promise<ApiResponse<T>> {
    let fullUrl: string;
    let queryString = '';

    // See ADR-057: serialize query params manually because URL constructor rejects relative baseUrl
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          if (Array.isArray(value)) {
            value.forEach(v => searchParams.append(key, String(v)));
          } else {
            searchParams.set(key, String(value));
          }
        }
      });
      queryString = searchParams.toString();
    }

    if (this.baseUrl.startsWith('http')) {
      const url = new URL(endpoint, this.baseUrl);
      if (queryString) {
        url.search = queryString;
      }
      fullUrl = url.pathname + (queryString ? '?' + queryString : '');
    } else {
      fullUrl = endpoint + (queryString ? '?' + queryString : '');
    }

    return this.request<T>(fullUrl, {
      method: 'GET',
    }, timeoutMs);
  }

  async post<T>(endpoint: string, data?: any, timeoutMs?: number): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    }, timeoutMs);
  }

  async put<T>(endpoint: string, data?: any, timeoutMs?: number): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    }, timeoutMs);
  }

  async delete<T>(endpoint: string, timeoutMs?: number): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'DELETE',
    }, timeoutMs);
  }
}

// See ADR-057: route API clients through relative /api proxy for containerized deployments
const apiClient = new ApiClient('/api');
const graphApiClient = new ApiClient('/api');

export const graphApi = {
  async getGraphData(filters?: SearchFilters): Promise<GraphApiResponse> {
    try {
      const response = await graphApiClient.get<{nodes: any[], edges: any[]}>('/graph/data');

      if (response.status === 'error') {
        return {
          data: { nodes: [], edges: [] },
          status: 'error',
          message: 'Failed to fetch graph data',
          timestamp: Date.now(),
          metadata: {
            totalNodes: 0,
            totalEdges: 0,
            filters,
            processingTime: 0,
          },
        };
      }

      const nodes = (response.data.nodes || []).map(graphNodeFromApi);

      const nodeIds = new Set(nodes.map(n => n.id));

      const edges = (response.data.edges || [])
        .filter((edge: any) => nodeIds.has(edge.source) && nodeIds.has(edge.target))
        .map((edge: any) => ({
          id: edge.id,
          source: edge.source, // See ADR-057: graph API edges use source/target keys (not source_id/target_id)
          target: edge.target,
          weight: edge.weight || 1,
          type: edge.edge_type as any || edge.type || 'adjacency',
        }));


      const graphData: GraphData = sanitizeObject({ nodes, edges });

      return {
        data: graphData,
        status: 'success',
        timestamp: Date.now(),
        metadata: {
          totalNodes: graphData.nodes.length,
          totalEdges: graphData.edges.length,
          filters,
          processingTime: 0,
        },
      };
    } catch (error) {
      const safeMsg = sanitizeErrorMessage(error);
      console.error('Failed to fetch graph data:', safeMsg);
      return {
        data: { nodes: [], edges: [] },
        status: 'error',
        message: safeMsg,
        timestamp: Date.now(),
        metadata: {
          totalNodes: 0,
          totalEdges: 0,
          filters,
          processingTime: 0,
        },
      };
    }
  },

  async getTrackGraph(trackIds: string[], maxDepth: number = 2): Promise<GraphApiResponse> {
    const response = await graphApiClient.post<GraphData>('/graph/tracks', {
      trackIds,
      maxDepth,
    });

    return {
      ...response,
      metadata: {
        totalNodes: response.data.nodes?.length || 0,
        totalEdges: response.data.edges?.length || 0,
        processingTime: 0,
      },
    };
  },

  async getNodeNeighborhood(nodeId: string, radius: number = 1): Promise<GraphApiResponse> {
    const response = await graphApiClient.get<GraphData>(`/graph/neighborhood/${nodeId}`, {
      radius,
    });

    return {
      ...response,
      metadata: {
        totalNodes: response.data.nodes?.length || 0,
        totalEdges: response.data.edges?.length || 0,
        processingTime: 0,
      },
    };
  },

  async updateNodePositions(positions: Array<{ id: string; x: number; y: number }>): Promise<ApiResponse<boolean>> {
    return graphApiClient.post<boolean>('/graph/positions', { positions });
  },

  async getGraphStats(): Promise<ApiResponse<{
    nodeCount: number;
    edgeCount: number;
    avgDegree: number;
    density: number;
    components: number;
  }>> {
    return graphApiClient.get('/graph/stats');
  },
};

export const searchApi = {
  // See ADR-057: searchTracks intentionally falls back to local Fuse.js over loaded graph nodes
  async searchTracks(query: string, filters?: SearchFilters): Promise<TrackSearchResponse> {

    const response = await apiClient.post<Array<{
      track: Track;
      score: number;
      matches: Array<{
        field: string;
        value: string;
        indices: number[][];
      }>;
    }>>('/v1/search/tracks', {
      query,
      filters,
    });

    return {
      data: sanitizeObject(response.data || []),
      status: response.status,
      timestamp: Date.now(),
      metadata: {
        query,
        totalResults: response.data?.length || 0,
        searchTime: 0,
        filters,
      },
    };
  },

  async getSearchSuggestions(query: string): Promise<ApiResponse<string[]>> {
    return apiClient.get('/v1/search/suggestions', { query });
  },

  async getPopularSearches(): Promise<ApiResponse<string[]>> {
    return apiClient.get('/v1/search/popular');
  },

  async getFilterMetadata(): Promise<ApiResponse<{
    genres: string[];
    keyRanges: string[];
    bpmRange: [number, number];
    yearRange: [number, number];
    artists: { name: string; count: number }[];
  }>> {
    return apiClient.get('/v1/search/filters');
  },
};

export const trackApi = {
  async getTrackDetails(trackId: string): Promise<ApiResponse<Track>> {
    return apiClient.get(`/v1/tracks/${trackId}`);
  },

  async getTrackRelationships(trackId: string): Promise<ApiResponse<{
    similar: Track[];
    collaborations: Track[];
    sameArtist: Track[];
    sameAlbum: Track[];
    keyCompatible: Track[];
  }>> {
    return apiClient.get(`/v1/tracks/${trackId}/relationships`);
  },

  async getTracks(trackIds: string[]): Promise<ApiResponse<Track[]>> {
    return apiClient.post('/v1/tracks/batch', { trackIds });
  },

  async getTrackPreview(trackId: string): Promise<ApiResponse<{ previewUrl: string }>> {
    return apiClient.get(`/v1/tracks/${trackId}/preview`);
  },
};

export const pathfindingApi = {
  async findPath(
    startTrackId: string,
    endTrackId: string,
    waypoints: string[] = [],
    constraints?: any
  ): Promise<ApiResponse<{
    path: Array<{ trackId: string; weight: number; position: number }>;
    totalWeight: number;
    metadata: {
      searchTime: number;
      nodesExplored: number;
      algorithm: string;
    };
  }>> {
    return apiClient.post('/v1/pathfinding/find', {
      startTrackId,
      endTrackId,
      waypoints,
      constraints,
    });
  },

  async validateWaypoints(
    startTrackId: string,
    endTrackId: string,
    waypoints: string[]
  ): Promise<ApiResponse<Array<{
    waypointId: string;
    isReachable: boolean;
    reachabilityScore: number;
    alternativeSuggestions?: string[];
  }>>> {
    return apiClient.post('/v1/pathfinding/validate', {
      startTrackId,
      endTrackId,
      waypoints,
    });
  },

  async getPathAlternatives(
    startTrackId: string,
    endTrackId: string,
    waypoints: string[] = [],
    count: number = 3
  ): Promise<ApiResponse<Array<{
    path: Array<{ trackId: string; weight: number; position: number }>;
    totalWeight: number;
    quality: number;
  }>>> {
    return apiClient.post('/v1/pathfinding/alternatives', {
      startTrackId,
      endTrackId,
      waypoints,
      count,
    });
  },
};

export const setlistApi = {
  async saveSetlist(setlist: {
    name: string;
    tracks: Array<{ trackId: string; position: number }>;
    description?: string;
    tags?: string[];
  }): Promise<ApiResponse<{ id: string }>> {
    return apiClient.post('/v1/setlists', setlist);
  },

  async getSetlists(): Promise<ApiResponse<Array<{
    id: string;
    name: string;
    trackCount: number;
    duration: number;
    created_at: string;
    updated_at: string;
  }>>> {
    return apiClient.get('/v1/setlists');
  },

  async getSetlist(setlistId: string): Promise<ApiResponse<{
    id: string;
    name: string;
    tracks: Array<{
      track: Track;
      position: number;
      transition_notes?: string;
    }>;
    created_at: string;
    updated_at: string;
  }>> {
    return apiClient.get(`/v1/setlists/${setlistId}`);
  },

  async deleteSetlist(setlistId: string): Promise<ApiResponse<boolean>> {
    return apiClient.delete(`/v1/setlists/${setlistId}`);
  },

  async exportSetlist(setlistId: string, format: 'json' | 'csv' | 'txt' | 'm3u'): Promise<ApiResponse<string>> {
    return apiClient.get(`/v1/setlists/${setlistId}/export`, { format });
  },
};

export const healthApi = {
  async checkHealth(): Promise<ApiResponse<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    version: string;
    uptime: number;
    services: Record<string, 'up' | 'down'>;
  }>> {
    return apiClient.get('/health');
  },

  async getMetrics(): Promise<ApiResponse<{
    requests: number;
    errors: number;
    avgResponseTime: number;
    memory: number;
    cpu: number;
  }>> {
    return apiClient.get('/metrics');
  },
};

const createTargetTracksClient = () => {
  const baseURL = `${API_BASE_URL || ''}/api/v1`;

  const request = async (method: string, url: string, data?: any) => {
    const targetUrl = `${baseURL}${url}`;
    const safeHeaders = stripSensitiveHeaders(targetUrl, {
      'Content-Type': 'application/json',
    });

    try {
      const response = await fetch(targetUrl, {
        method,
        headers: safeHeaders,
        body: data ? JSON.stringify(data) : undefined,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const rawData = response.status === 204 ? null : await response.json();
      return { data: rawData ? sanitizeObject(rawData) : null };
    } catch (error) {
      const safeMsg = sanitizeErrorMessage(error);
      console.error(`[TargetTracks API Error]: ${safeMsg}`);
      throw new Error(safeMsg);
    }
  };

  return {
    get: (url: string, params?: Record<string, any>) => {
      let fullUrl = url;
      if (params) {
        const searchParams = new URLSearchParams();
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            searchParams.set(key, String(value));
          }
        });
        const queryString = searchParams.toString();
        fullUrl = queryString ? `${url}?${queryString}` : url;
      }
      return request('GET', fullUrl);
    },
    post: (url: string, data?: any) => request('POST', url, data),
    put: (url: string, data?: any) => request('PUT', url, data),
    delete: (url: string) => request('DELETE', url),
  };
};

export const api = {
  graph: graphApi,
  search: searchApi,
  tracks: trackApi,
  pathfinding: pathfindingApi,
  setlist: setlistApi,
  health: healthApi,
  ...createTargetTracksClient(),
};

export default api;
