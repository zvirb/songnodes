import { Track } from './index';

export interface PathOptions {
  startTrackId: string;
  endTrackId: string;
  waypoints: Set<string>;
  avoidNodes?: Set<string>;
  preferredKeys?: string[];
  maxBpmChange?: number;
  maxPathLength?: number;
  energyFlow?: 'ascending' | 'descending' | 'plateau' | 'wave' | 'any';
  genreConstraints?: string[];
  timeConstraints?: {
    minDuration?: number;
    maxDuration?: number;
  };
}

export interface PathNode {
  id: string;
  track: Track;
  position: number;
  isWaypoint: boolean;
  transitionScore: number;
  cumulativeWeight: number;
  parentId: string | null;
  distanceFromStart: number;
}

export interface PathEdgeWeight {
  edgeId: string;
  sourceId: string;
  targetId: string;
  baseWeight: number;
  harmonic: number;
  bpmCompatibility: number;
  energyFlow: number;
  genreCompatibility: number;
  timeCompatibility: number;
  totalWeight: number;
  factors: {
    harmonicWeight: number;
    bpmWeight: number;
    energyWeight: number;
    genreWeight: number;
    timeWeight: number;
  };
}

export interface PathResult {
  success: boolean;
  path: PathNode[];
  totalWeight: number;
  totalDuration: number;
  averageTransitionScore: number;
  keyTransitions: Array<{
    fromKey: string;
    toKey: string;
    compatibility: number;
  }>;
  bpmTransitions: Array<{
    fromBpm: number;
    toBpm: number;
    change: number;
    changePercent: number;
  }>;
  energyProfile: Array<{
    position: number;
    energy: number;
    change: number;
  }>;
  genreTransitions: Array<{
    fromGenre: string;
    toGenre: string;
    compatibility: number;
  }>;
  waypointsIncluded: string[];
  waypointsSkipped: string[];
  alternativePaths?: PathResult[];
  metadata: {
    searchTime?: number;
    nodesExplored?: number;
    algorithmsUsed: string[];
    optimizationPasses: number;
  };
}

// See ADR-040: ServerPathResult uses millisecond durations at the REST boundary
export interface ServerPathResult {
  success: boolean;
  path: Array<{
    track: { id: string; name: string; artist: string; duration_ms: number;
      camelot_key?: string; bpm?: number; energy?: number };
    connection_strength?: number;
    key_compatible: boolean;
    cumulative_duration_ms: number;
    is_synthetic_edge?: boolean;
  }>;
  total_duration_ms: number;
  target_duration_ms: number;
  duration_difference_ms: number;
  waypoints_visited: string[];
  waypoints_missed: string[];
  average_connection_strength: number;
  key_compatibility_score: number;
  message: string;
}

export interface PathConstraints {
  harmonicCompatibility: {
    enabled: boolean;
    weight: number;
    strictMode: boolean;
    allowedKeyJumps?: number;
  };
  bpmCompatibility: {
    enabled: boolean;
    weight: number;
    maxChange: number;
    preferredChange: number;
    allowAcceleration: boolean;
    allowDeceleration: boolean;
  };
  energyFlow: {
    enabled: boolean;
    weight: number;
    flowType: 'ascending' | 'descending' | 'plateau' | 'wave' | 'any';
    maxEnergyJump: number;
    preferredEnergyJump: number;
  };
  genreCompatibility: {
    enabled: boolean;
    weight: number;
    allowedGenres?: string[];
    genreTransitionMatrix?: Record<string, Record<string, number>>;
    strictMode: boolean;
  };
  timing: {
    enabled: boolean;
    weight: number;
    targetDuration?: number;
    minTrackDuration?: number;
    maxTrackDuration?: number;
    considerMixPoints: boolean;
  };
}

export interface PathfindingAlgorithm {
  name: 'dijkstra' | 'astar' | 'bidirectional' | 'genetic' | 'hybrid';
  description: string;
  bestFor: string[];
  config?: Record<string, any>;
}

export interface PathfindingState {
  isCalculating: boolean;
  currentPath: PathResult | null;
  alternatives: PathResult[];
  constraints: PathConstraints;
  selectedWaypoints: Set<string>;
  startTrackId: string | null;
  endTrackId: string | null;
  previewPath: PathNode[];
  algorithm: PathfindingAlgorithm;
  optimizationLevel: 'fast' | 'balanced' | 'thorough';
  error: string | null;
}

export interface WaypointValidation {
  waypointId: string;
  isReachable: boolean;
  reachabilityScore: number;
  alternativeSuggestions?: string[];
  conflictsWith?: string[];
  reason?: string;
}

export interface PathOptimization {
  type: 'reorder_waypoints' | 'substitute_tracks' | 'adjust_constraints' | 'split_path';
  description: string;
  improvement: number;
  tradeoffs: string[];
  apply: () => PathResult;
}

export interface PathAnalysis {
  harmonicAnalysis: {
    totalCompatibleTransitions: number;
    averageCompatibility: number;
    problematicTransitions: Array<{
      fromTrack: string;
      toTrack: string;
      fromKey: string;
      toKey: string;
      compatibilityScore: number;
    }>;
    keyDistribution: Record<string, number>;
  };
  bpmAnalysis: {
    averageBpm: number;
    bpmRange: [number, number];
    largestBpmJump: number;
    bpmProgression: 'ascending' | 'descending' | 'mixed' | 'stable';
    problematicTransitions: Array<{
      fromTrack: string;
      toTrack: string;
      fromBpm: number;
      toBpm: number;
      change: number;
    }>;
  };
  energyAnalysis: {
    energyProfile: 'ascending' | 'descending' | 'plateau' | 'wave' | 'chaotic';
    averageEnergy: number;
    energyRange: [number, number];
    energyConsistency: number;
    peakEnergy: { position: number; energy: number };
    lowEnergy: { position: number; energy: number };
  };
  genreAnalysis: {
    genreDistribution: Record<string, number>;
    genreDiversity: number;
    genreTransitionQuality: number;
    dominantGenre: string;
  };
  overallQuality: {
    score: number;
    strengths: string[];
    weaknesses: string[];
    recommendations: string[];
  };
}

export const DEFAULT_CONSTRAINTS: Record<string, PathConstraints> = {
  strict_harmonic: {
    harmonicCompatibility: {
      enabled: true,
      weight: 0.9,
      strictMode: true,
      allowedKeyJumps: 1,
    },
    bpmCompatibility: {
      enabled: true,
      weight: 0.7,
      maxChange: 10,
      preferredChange: 5,
      allowAcceleration: true,
      allowDeceleration: true,
    },
    energyFlow: {
      enabled: true,
      weight: 0.6,
      flowType: 'any',
      maxEnergyJump: 0.3,
      preferredEnergyJump: 0.2,
    },
    genreCompatibility: {
      enabled: false,
      weight: 0.3,
      strictMode: false,
    },
    timing: {
      enabled: false,
      weight: 0.2,
      considerMixPoints: true,
    },
  },
  flexible: {
    harmonicCompatibility: {
      enabled: true,
      weight: 0.5,
      strictMode: false,
      allowedKeyJumps: 3,
    },
    bpmCompatibility: {
      enabled: true,
      weight: 0.6,
      maxChange: 20,
      preferredChange: 10,
      allowAcceleration: true,
      allowDeceleration: true,
    },
    energyFlow: {
      enabled: true,
      weight: 0.4,
      flowType: 'any',
      maxEnergyJump: 0.5,
      preferredEnergyJump: 0.3,
    },
    genreCompatibility: {
      enabled: true,
      weight: 0.4,
      strictMode: false,
    },
    timing: {
      enabled: false,
      weight: 0.2,
      considerMixPoints: false,
    },
  },
  energy_focused: {
    harmonicCompatibility: {
      enabled: true,
      weight: 0.3,
      strictMode: false,
      allowedKeyJumps: 5,
    },
    bpmCompatibility: {
      enabled: true,
      weight: 0.4,
      maxChange: 30,
      preferredChange: 15,
      allowAcceleration: true,
      allowDeceleration: true,
    },
    energyFlow: {
      enabled: true,
      weight: 0.9,
      flowType: 'ascending',
      maxEnergyJump: 0.2,
      preferredEnergyJump: 0.1,
    },
    genreCompatibility: {
      enabled: true,
      weight: 0.5,
      strictMode: false,
    },
    timing: {
      enabled: false,
      weight: 0.1,
      considerMixPoints: false,
    },
  },
};

export const AVAILABLE_ALGORITHMS: PathfindingAlgorithm[] = [
  {
    name: 'dijkstra',
    description: 'Classic shortest path algorithm, guaranteed optimal',
    bestFor: ['small graphs', 'guaranteed optimal paths', 'few waypoints'],
  },
  {
    name: 'astar',
    description: 'A* with harmonic heuristic, faster than Dijkstra',
    bestFor: ['medium graphs', 'harmonic-focused paths', 'balanced performance'],
  },
  {
    name: 'bidirectional',
    description: 'Search from both ends, good for long paths',
    bestFor: ['large graphs', 'long paths', 'distant start/end points'],
  },
  {
    name: 'genetic',
    description: 'Evolutionary algorithm, good for complex waypoint sets',
    bestFor: ['many waypoints', 'complex constraints', 'creative solutions'],
  },
  {
    name: 'hybrid',
    description: 'Combines multiple algorithms based on problem characteristics',
    bestFor: ['all scenarios', 'automatic optimization', 'best results'],
  },
];
