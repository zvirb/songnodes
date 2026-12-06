import { trackFromNode } from './trackMetadata';

import { GraphNode, GraphEdge, Track } from '../types';

export interface ConnectedTrack {
  track: Track;
  connectionStrength: number;
}

export const transformNodesToTracks = (nodes: GraphNode[]): Track[] => {
  return (nodes || []).map(trackFromNode);
};

export const getConnectedTracks = (
  currentTrackId: string,
  edges: GraphEdge[],
  allTracks: Track[]
): ConnectedTrack[] => {
  if (!currentTrackId || !edges) return [];

  const connections: ConnectedTrack[] = [];
  const trackMap = new Map(allTracks.map(t => [t.id, t]));

  for (const edge of edges) {
    const sourceId = edge.source;
    const targetId = edge.target;

    let connectedId: string | null = null;
    if (sourceId === currentTrackId) {
      connectedId = targetId;
    } else if (targetId === currentTrackId) {
      connectedId = sourceId;
    }

    if (connectedId) {
      const track = trackMap.get(connectedId);
      if (track) {
        connections.push({
          track,
          connectionStrength: edge.weight || 1,
        });
      }
    }
  }

  return connections.sort((a, b) => b.connectionStrength - a.connectionStrength);
};