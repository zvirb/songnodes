
import { GraphNode, GraphEdge } from '../types';
import { CAMELOT_KEYS } from './camelotData';

export type KeyCompatibilityType = 'same' | 'perfect' | 'compatible' | 'semitone' | 'incompatible';

export const GENRE_CLUSTERS: Record<string, string[]> = {
  electronic: ['techno', 'house', 'trance', 'electro', 'edm', 'progressive', 'deep house', 'tech house'],
  hiphop: ['hip hop', 'rap', 'trap', 'r&b', 'rnb', 'urban'],
  rock: ['rock', 'indie', 'alternative', 'punk', 'metal', 'grunge'],
  pop: ['pop', 'dance', 'disco', 'funk', 'soul'],
  latin: ['reggaeton', 'latin', 'salsa', 'bachata', 'merengue'],
  chill: ['ambient', 'chillout', 'lounge', 'downtempo', 'lo-fi', 'lofi'],
  bass: ['dubstep', 'drum and bass', 'dnb', 'jungle', 'bass'],
};

function computeKeyCompatibility(key1: string, key2: string): KeyCompatibilityType {
  if (key1 === key2) return 'same';

  const num1 = parseInt(key1.slice(0, -1), 10);
  const letter1 = key1.slice(-1);
  const num2 = parseInt(key2.slice(0, -1), 10);
  const letter2 = key2.slice(-1);

  if (isNaN(num1) || isNaN(num2) || num1 < 1 || num1 > 12 || num2 < 1 || num2 > 12) {
    return 'incompatible';
  }
  if (!['A', 'B'].includes(letter1) || !['A', 'B'].includes(letter2)) {
    return 'incompatible';
  }

  if (num1 === num2 && letter1 !== letter2) {
    return 'perfect';
  }

  if (letter1 === letter2) {
    const numDiff = Math.abs(num1 - num2);
    const wrappedDiff = Math.min(numDiff, 12 - numDiff);

    if (wrappedDiff === 1) return 'compatible';
    if (wrappedDiff === 2) return 'semitone';
  }

  return 'incompatible';
}

// See ADR-081: precomputed 24x24 Camelot tables avoid hot-loop string parsing
const KEY_COMPATIBILITY_TABLE: Record<string, Record<string, KeyCompatibilityType>> = {};
const HARMONIC_DISTANCE_TABLE: Record<string, Record<string, number>> = {};

for (const k1 of CAMELOT_KEYS) {
  KEY_COMPATIBILITY_TABLE[k1.id] = {};
  HARMONIC_DISTANCE_TABLE[k1.id] = {};
  for (const k2 of CAMELOT_KEYS) {
    const comp = computeKeyCompatibility(k1.id, k2.id);
    KEY_COMPATIBILITY_TABLE[k1.id][k2.id] = comp;

    let dist = 2.0;
    switch (comp) {
      case 'same':
        dist = 0.5;
        break;
      case 'perfect':
        dist = 0.6;
        break;
      case 'compatible':
        dist = 0.8;
        break;
      case 'semitone':
        dist = 1.2;
        break;
      default:
        dist = 2.0;
        break;
    }
    HARMONIC_DISTANCE_TABLE[k1.id][k2.id] = dist;
  }
}

export function checkKeyCompatibility(
  key1: string | null | undefined,
  key2: string | null | undefined
): KeyCompatibilityType {
  if (!key1 || !key2) return 'incompatible';
  if (key1 === key2) return 'same';

  const cached = KEY_COMPATIBILITY_TABLE[key1]?.[key2];
  if (cached !== undefined) return cached;

  return computeKeyCompatibility(key1, key2);
}

export function getHarmonicDistance(
  key1: string | null | undefined,
  key2: string | null | undefined
): number {
  if (!key1 || !key2) return 2.0;
  if (key1 === key2) return 0.5;

  const cached = HARMONIC_DISTANCE_TABLE[key1]?.[key2];
  if (cached !== undefined) return cached;

  const compatibility = computeKeyCompatibility(key1, key2);

  switch (compatibility) {
    case 'same':
      return 0.5;
    case 'perfect':
      return 0.6;
    case 'compatible':
      return 0.8;
    case 'semitone':
      return 1.2;
    case 'incompatible':
    default:
      return 2.0;
  }
}

export function calculateBPMSimilarity(
  bpm1: number | null | undefined,
  bpm2: number | null | undefined
): number {
  if (!bpm1 || !bpm2) return 0.5;

  const ratio1 = Math.abs(bpm1 - bpm2);
  const ratio2 = Math.abs(bpm1 - bpm2 * 2);
  const ratio3 = Math.abs(bpm1 * 2 - bpm2);
  const minRatio = Math.min(ratio1, ratio2, ratio3);

  const similarity = Math.exp(-minRatio / 20);

  return Math.max(0, Math.min(1, similarity));
}

// See ADR-081: memoized genre cluster cache for D3 force-simulation hot loops
const GENRE_CLUSTER_CACHE = new Map<string, string>();

export function getGenreCluster(genre: string | null | undefined): string {
  if (!genre) return 'other';

  const cached = GENRE_CLUSTER_CACHE.get(genre);
  if (cached !== undefined) return cached;

  const normalizedGenre = genre.toLowerCase();
  let result = 'other';

  for (const [cluster, genres] of Object.entries(GENRE_CLUSTERS)) {
    if (genres.some(g => normalizedGenre.includes(g))) {
      result = cluster;
      break;
    }
  }

  GENRE_CLUSTER_CACHE.set(genre, result);
  return result;
}

export function isSameGenreCluster(
  genre1: string | null | undefined,
  genre2: string | null | undefined
): boolean {
  const cluster1 = getGenreCluster(genre1);
  const cluster2 = getGenreCluster(genre2);

  return cluster1 === cluster2 && cluster1 !== 'other';
}

export function getBPMRadialPosition(
  bpm: number | null | undefined,
  minBPM: number = 60,
  maxBPM: number = 180
): number {
  if (!bpm) return 0.5;

  const clampedBPM = Math.max(minBPM, Math.min(maxBPM, bpm));
  return (clampedBPM - minBPM) / (maxBPM - minBPM);
}

export function getNodeKey(node: GraphNode): string | null {
  return (
    node.key ||
    node.camelot_key ||
    node.metadata?.key ||
    node.metadata?.camelot_key ||
    node.track?.key ||
    node.track?.camelotKey ||
    null
  );
}

export function getNodeBPM(node: GraphNode): number | null {
  return (
    node.bpm ||
    node.metadata?.bpm ||
    node.track?.bpm ||
    null
  );
}

export function getNodeGenre(node: GraphNode): string | null {
  return (
    node.genre ||
    node.metadata?.genre ||
    node.track?.genre ||
    null
  );
}

export function getNodeDegree(node: GraphNode): number {
  return node.degree || node.connections || 1;
}

export function isPlaylistEdge(edge: GraphEdge): boolean {
  return edge.type === 'adjacency' || edge.type === 'collaboration' || edge.weight > 1;
}

export function getLinkStrengthMultiplier(edge: GraphEdge): number {
  const isPlaylist = isPlaylistEdge(edge);

  if (isPlaylist) {
    return Math.min(0.9, 0.5 + (edge.weight || 1) * 0.1);
  } else {
    return 0.2 + (edge.weight || 1) * 0.05;
  }
}

export function calculateMusicBasedDistance(
  sourceNode: GraphNode,
  targetNode: GraphNode,
  edge: GraphEdge,
  baseDistance: number = 120
): number {
  const sourceKey = getNodeKey(sourceNode);
  const targetKey = getNodeKey(targetNode);
  const sourceBPM = getNodeBPM(sourceNode);
  const targetBPM = getNodeBPM(targetNode);

  let distance = baseDistance;

  const harmonicMultiplier = getHarmonicDistance(sourceKey, targetKey);
  distance *= harmonicMultiplier;

  const bpmSimilarity = calculateBPMSimilarity(sourceBPM, targetBPM);
  const bpmMultiplier = 1.0 - (bpmSimilarity * 0.3);
  distance *= bpmMultiplier;

  const edgeMultiplier = isPlaylistEdge(edge) ? 0.8 : 1.2;
  distance *= edgeMultiplier;

  return distance;
}
