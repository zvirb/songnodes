import Graph from 'graphology';
import louvain from 'graphology-communities-louvain';
import { GraphData, GraphNode, GraphEdge } from '../types';
import { hashStringToColor } from './graphHelpers';


export interface Community {
  id: number;
  nodes: string[];
  size: number;
  color: string;
  centroid?: { x: number; y: number };
  averageBPM?: number;
  dominantGenre?: string;
  keyDistribution?: Record<string, number>;
}

export interface CommunityDetectionResult {
  communities: Community[];
  nodesCommunityMap: Map<string, number>;
  modularity: number;
  communityCount: number;
}

export function convertToGraphology(graphData: GraphData): Graph {
  const graph = new Graph({ type: 'undirected' });

  graphData.nodes.forEach(node => {
    graph.addNode(node.id, {
      label: node.label,
      x: node.x,
      y: node.y,
      ...node
    });
  });

  graphData.edges.forEach(edge => {
    try {
      if (!graph.hasEdge(edge.source, edge.target)) {
        graph.addEdge(edge.source, edge.target, {
          weight: edge.weight || 1,
          ...edge
        });
      }
    } catch (err) {
      console.warn(`Skipping edge ${edge.id}: ${err}`);
    }
  });

  return graph;
}

export function convertFromGraphology(graph: Graph): GraphData {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  graph.forEachNode((nodeId, attributes) => {
    nodes.push({
      id: nodeId,
      label: attributes.label || nodeId,
      x: attributes.x,
      y: attributes.y,
      ...attributes
    } as GraphNode);
  });

  graph.forEachEdge((edgeId, attributes, source, target) => {
    edges.push({
      id: edgeId,
      source,
      target,
      weight: attributes.weight || 1,
      type: attributes.type || 'adjacency',
      ...attributes
    } as GraphEdge);
  });

  return { nodes, edges };
}

function calculateCentroid(nodes: GraphNode[]): { x: number; y: number } {
  if (nodes.length === 0) {
    return { x: 0, y: 0 };
  }

  const validNodes = nodes.filter(n => typeof n.x === 'number' && typeof n.y === 'number');

  if (validNodes.length === 0) {
    return { x: 0, y: 0 };
  }

  const sumX = validNodes.reduce((sum, node) => sum + (node.x || 0), 0);
  const sumY = validNodes.reduce((sum, node) => sum + (node.y || 0), 0);

  return {
    x: sumX / validNodes.length,
    y: sumY / validNodes.length
  };
}

function calculateCommunityMetadata(nodes: GraphNode[]): {
  averageBPM?: number;
  dominantGenre?: string;
  keyDistribution?: Record<string, number>;
} {
  const bpms: number[] = [];
  const genres: string[] = [];
  const keys: string[] = [];

  nodes.forEach(node => {
    if (node.bpm) bpms.push(node.bpm);
    if (node.genre) genres.push(node.genre);
    if (node.key) keys.push(node.key);
    if (node.camelot_key) keys.push(node.camelot_key);
  });

  const averageBPM = bpms.length > 0
    ? bpms.reduce((sum, bpm) => sum + bpm, 0) / bpms.length
    : undefined;

  const genreCounts: Record<string, number> = {};
  genres.forEach(genre => {
    genreCounts[genre] = (genreCounts[genre] || 0) + 1;
  });
  const dominantGenre = Object.keys(genreCounts).length > 0
    ? Object.keys(genreCounts).reduce((a, b) => genreCounts[a] > genreCounts[b] ? a : b)
    : undefined;

  const keyDistribution: Record<string, number> = {};
  keys.forEach(key => {
    keyDistribution[key] = (keyDistribution[key] || 0) + 1;
  });

  return {
    averageBPM,
    dominantGenre,
    keyDistribution: Object.keys(keyDistribution).length > 0 ? keyDistribution : undefined
  };
}

export function detectCommunities(
  graphData: GraphData,
  options: {
    resolution?: number;
    randomWalk?: boolean;
  } = {}
): CommunityDetectionResult {
  const { resolution = 1.0 } = options;

  const graph = convertToGraphology(graphData);

  const communityAssignments = louvain(graph, {
    resolution,
  });

  const nodesCommunityMap = new Map<string, number>();
  const communityNodesMap = new Map<number, string[]>();

  Object.entries(communityAssignments).forEach(([nodeId, communityId]) => {
    const commId = communityId as number;
    nodesCommunityMap.set(nodeId, commId);

    if (!communityNodesMap.has(commId)) {
      communityNodesMap.set(commId, []);
    }
    communityNodesMap.get(commId)!.push(nodeId);
  });

  const nodeMap = new Map(graphData.nodes.map(n => [n.id, n]));

  const communities: Community[] = [];
  let communityIndex = 0;

  communityNodesMap.forEach((nodeIds, communityId) => {
    const communityNodes = nodeIds
      .map(id => nodeMap.get(id))
      .filter((n): n is GraphNode => n !== undefined);

    const centroid = calculateCentroid(communityNodes);
    const metadata = calculateCommunityMetadata(communityNodes);

    const color = hashStringToColor(`community-${communityId}`);
    const colorHex = `#${color.r.toString(16).padStart(2, '0')}${color.g.toString(16).padStart(2, '0')}${color.b.toString(16).padStart(2, '0')}`;

    communities.push({
      id: communityId,
      nodes: nodeIds,
      size: nodeIds.length,
      color: colorHex,
      centroid,
      ...metadata
    });

    communityIndex++;
  });

  communities.sort((a, b) => b.size - a.size);

  const modularity = calculateModularity(graph, communityAssignments);

  return {
    communities,
    nodesCommunityMap,
    modularity,
    communityCount: communities.length
  };
}

function calculateModularity(
  graph: Graph,
  communityAssignments: { [key: string]: number }
): number {
  const m = graph.size;
  if (m === 0) return 0;

  let modularity = 0;

  graph.forEachEdge((edge, attributes, source, target) => {
    const communitySource = communityAssignments[source];
    const communityTarget = communityAssignments[target];

    if (communitySource === communityTarget) {
      const degreeSource = graph.degree(source);
      const degreeTarget = graph.degree(target);

      const contribution = 1 - (degreeSource * degreeTarget) / (2 * m);
      modularity += contribution;
    }
  });

  return modularity / (2 * m);
}

export function assignCommunityColors(
  graphData: GraphData,
  communities: Community[],
  nodesCommunityMap: Map<string, number>
): GraphData {
  const colorMap = new Map(communities.map(c => [c.id, c.color]));

  const nodesWithColors = graphData.nodes.map(node => {
    const communityId = nodesCommunityMap.get(node.id);
    const color = communityId !== undefined ? colorMap.get(communityId) : undefined;

    return {
      ...node,
      communityId,
      communityColor: color,
      metadata: {
        ...node.metadata,
        communityId,
        communityColor: color
      }
    };
  });

  return {
    nodes: nodesWithColors,
    edges: graphData.edges
  };
}

export function filterByCommunities(
  graphData: GraphData,
  communityIds: number[],
  nodesCommunityMap: Map<string, number>
): GraphData {
  const communitySet = new Set(communityIds);

  const filteredNodes = graphData.nodes.filter(node => {
    const communityId = nodesCommunityMap.get(node.id);
    return communityId !== undefined && communitySet.has(communityId);
  });

  const nodeIdSet = new Set(filteredNodes.map(n => n.id));

  const filteredEdges = graphData.edges.filter(edge =>
    nodeIdSet.has(edge.source) && nodeIdSet.has(edge.target)
  );

  return {
    nodes: filteredNodes,
    edges: filteredEdges
  };
}

export function getNodeCommunity(
  nodeId: string,
  communities: Community[]
): Community | undefined {
  return communities.find(c => c.nodes.includes(nodeId));
}

export function getNeighboringCommunities(
  communityId: number,
  graphData: GraphData,
  nodesCommunityMap: Map<string, number>
): Set<number> {
  const neighborCommunities = new Set<number>();

  const communityNodes = new Set(
    Array.from(nodesCommunityMap.entries())
      .filter(([_, commId]) => commId === communityId)
      .map(([nodeId, _]) => nodeId)
  );

  graphData.edges.forEach(edge => {
    const sourceInCommunity = communityNodes.has(edge.source);
    const targetInCommunity = communityNodes.has(edge.target);

    if (sourceInCommunity && !targetInCommunity) {
      const targetCommunity = nodesCommunityMap.get(edge.target);
      if (targetCommunity !== undefined) {
        neighborCommunities.add(targetCommunity);
      }
    } else if (!sourceInCommunity && targetInCommunity) {
      const sourceCommunity = nodesCommunityMap.get(edge.source);
      if (sourceCommunity !== undefined) {
        neighborCommunities.add(sourceCommunity);
      }
    }
  });

  return neighborCommunities;
}
