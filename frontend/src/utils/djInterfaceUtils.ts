
import { GraphNode, Track } from '../types';

export { trackFromNode as transformNodeToTrack } from './trackMetadata';

export const isValidTrackNode = (node: GraphNode): boolean => {
  const hasTitle = node.title || node.metadata?.title || node.metadata?.label;
  const hasArtist = node.artist || node.metadata?.artist;
  return Boolean(hasTitle && hasArtist);
};