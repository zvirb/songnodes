
import { GraphNode, GraphEdge, TrackConnection } from '../types';
import { CAMELOT_KEYS } from './camelotData';
import { SN } from '../lib/songnodes';

export const normalizeCamelotKey = (key?: string | null): string | null => {
  if (!key) return null;
  return SN.camelot(String(key)) || null;
};

export const getTrackKey = (node: GraphNode): string | null => {
  const raw = node.key ||
              node.camelotKey ||
              node.camelot_key ||
              node.metadata?.key ||
              node.metadata?.camelot_key ||
              node.metadata?.musical_key ||
              node.track?.camelotKey ||
              node.track?.key;
  return normalizeCamelotKey(raw);
};

export const getTracksByKey = (nodes: GraphNode[]): Record<string, GraphNode[]> => {
  const result: Record<string, GraphNode[]> = {};
  for (const node of nodes) {
    const key = getTrackKey(node);
    if (key) {
      if (!result[key]) {
        result[key] = [];
      }
      result[key].push(node);
    }
  }
  return result;
};

export interface ModulationInfo {
  exactMatch: string;
  relative: string;
  adjacentPlus1: string;
  adjacentMinus1: string;
  energyBoostPlus2: string;
  energyBoostPlus7: string;
}

export const getModulationTargets = (code: string | null | undefined): ModulationInfo | null => {
  const normalized = normalizeCamelotKey(code);
  if (!normalized) return null;

  const letter = normalized.slice(-1) as 'A' | 'B';
  const num = parseInt(normalized, 10);
  if (isNaN(num) || num < 1 || num > 12) return null;

  const otherLetter = letter === 'A' ? 'B' : 'A';
  const plus1Num = (num % 12) + 1;
  const minus1Num = ((num + 10) % 12) + 1;
  const plus2Num = ((num + 1) % 12) + 1;
  const plus7Num = ((num + 6) % 12) + 1;

  return {
    exactMatch: `${num}${letter}`,
    relative: `${num}${otherLetter}`,
    adjacentPlus1: `${plus1Num}${letter}`,
    adjacentMinus1: `${minus1Num}${letter}`,
    energyBoostPlus2: `${plus2Num}${letter}`,
    energyBoostPlus7: `${plus7Num}${letter}`,
  };
};

export const getTrackConnections = (
  nodes: GraphNode[],
  edges: GraphEdge[],
  showHarmonicSuggestions: boolean
): TrackConnection[] => {
  const connectionMap = new Map<string, TrackConnection>();
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const tracksByKey = getTracksByKey(nodes);

  for (const edge of edges) {
    const sourceNode = nodeMap.get(edge.source);
    const targetNode = nodeMap.get(edge.target);
    if (sourceNode && targetNode) {
      const sourceKey = getTrackKey(sourceNode);
      const targetKey = getTrackKey(targetNode);
      if (sourceKey && targetKey) {
        const connectionId = [sourceKey, targetKey].sort().join('-');
        let connection = connectionMap.get(connectionId);
        if (!connection) {
          connection = {
            sourceKey,
            targetKey,
            weight: 0,
            isPlaylistEdge: true,
            isHarmonicSuggestion: false,
            trackPairs: [],
          };
          connectionMap.set(connectionId, connection);
        }
        connection.weight += edge.weight || 1;
        connection.trackPairs.push({ source: sourceNode, target: targetNode, edge });
      }
    }
  }

  if (showHarmonicSuggestions) {
    for (const sourceKey in tracksByKey) {
      const keyData = CAMELOT_KEYS.find(k => k.id === sourceKey);
      if (keyData) {
        for (const targetKey of keyData.compatible) {
          const connectionId = [sourceKey, targetKey].sort().join('-');
          if (!connectionMap.has(connectionId) && tracksByKey[targetKey]) {
            connectionMap.set(connectionId, {
              sourceKey,
              targetKey,
              weight: 1,
              isPlaylistEdge: false,
              isHarmonicSuggestion: true,
              trackPairs: [],
            });
          }
        }
      }
    }
  }

  return Array.from(connectionMap.values());
};
