
import { SN } from '../../lib/songnodes';
import type { CamelotKey, CompatibilityLevel, Track, TrackRecommendation, GraphEdge } from './types';

// See ADR-088: score unknown keys as clash via SN.compat
export const getKeyCompatibility = (key1: CamelotKey | string | undefined, key2: CamelotKey | string | undefined): CompatibilityLevel => {
  const a = key1 ? SN.camelot(key1) : null;
  const b = key2 ? SN.camelot(key2) : null;
  if (!a || !b) return 'clash';
  const level = SN.compat(a, b).level;
  return level === 'perfect' || level === 'compatible' || level === 'possible' ? level : 'clash';
};

export const calculateRecommendations = (
  currentTrack: Track | null,
  allTracks: Track[],
  graphEdges?: GraphEdge[]
): TrackRecommendation[] => {
  if (!currentTrack) return [];

  const adjacencyMap = new Map<string, { weight: number; type: string }>();
  if (graphEdges && graphEdges.length > 0) {
    graphEdges.forEach(edge => {
      if (edge.source === currentTrack.id) {
        adjacencyMap.set(edge.target, { weight: edge.weight, type: edge.type });
      } else if (edge.target === currentTrack.id) {
        adjacencyMap.set(edge.source, { weight: edge.weight, type: edge.type });
      }
    });
  }

  return allTracks
    .filter(track => track.id !== currentTrack.id)
    .map(track => {
      const recommendation: TrackRecommendation = {
        track,
        score: 0,
        reasons: [],
        compatibility: {
          harmonic: 'clash',
          energy: 'risky',
          bpm: 'needs_adjustment'
        }
      };

      const adjacency = adjacencyMap.get(track.id);
      if (adjacency) {
        const adjacencyScore = 60 + (adjacency.weight * 20);
        recommendation.score += adjacencyScore;
        recommendation.reasons.push({
          type: 'history',
          description: `Mixed together in real DJ sets (${adjacency.type})`,
          weight: adjacencyScore
        });
      }

      const keyCompat = getKeyCompatibility(currentTrack.key as CamelotKey, track.key as CamelotKey);
      if (keyCompat === 'perfect') {
        recommendation.score += 25;
        recommendation.reasons.push({
          type: 'harmonic',
          description: 'Perfect harmonic match',
          weight: 25
        });
        recommendation.compatibility.harmonic = 'perfect';
      } else if (keyCompat === 'compatible') {
        recommendation.score += 15;
        recommendation.reasons.push({
          type: 'harmonic',
          description: 'Harmonically compatible',
          weight: 15
        });
        recommendation.compatibility.harmonic = 'compatible';
      }

      if (track.energy !== undefined && currentTrack.energy !== undefined) {
        const energyDiff = Math.abs(track.energy - currentTrack.energy);
        if (energyDiff <= 1) {
          recommendation.score += 15;
          recommendation.reasons.push({
            type: 'energy',
            description: energyDiff === 0 ? 'Same energy level' : 'Smooth energy transition',
            weight: 15
          });
          recommendation.compatibility.energy = 'perfect';
        } else if (energyDiff <= 2) {
          recommendation.score += 10;
          recommendation.reasons.push({
            type: 'energy',
            description: 'Manageable energy change',
            weight: 10
          });
          recommendation.compatibility.energy = 'good';
        }
      }

      if (track.bpm !== undefined && currentTrack.bpm !== undefined && currentTrack.bpm > 0) {
        const bpmDiff = Math.abs(track.bpm - currentTrack.bpm);
        const bpmPercent = (bpmDiff / currentTrack.bpm) * 100;

        if (bpmPercent <= 2) {
          recommendation.score += 15;
          recommendation.reasons.push({
            type: 'bpm',
            description: 'Perfect tempo match',
            weight: 15
          });
          recommendation.compatibility.bpm = 'perfect';
        } else if (bpmPercent <= 6) {
          recommendation.score += 10;
          recommendation.reasons.push({
            type: 'bpm',
            description: 'Close tempo (pitch adjust)',
            weight: 10
          });
          recommendation.compatibility.bpm = 'close';
        }
      }

      return recommendation;
    })
    .sort((a, b) => b.score - a.score);
};

// See ADR-088: interim 80/60/40 recommendation bands rendered via CompatibilityBadge
export const scoreBand = (score: number): { level: 'perfect' | 'compatible' | 'possible' | 'clash'; label: string } => {
  if (score >= 80) return { level: 'perfect', label: `${score} strong` };
  if (score >= 60) return { level: 'compatible', label: `${score} good` };
  if (score >= 40) return { level: 'possible', label: `${score} fair` };
  return { level: 'clash', label: `${score} weak` };
};

export const formatDuration = (durationSeconds: number | undefined): string =>
  durationSeconds && durationSeconds > 0 ? SN.format.duration(durationSeconds) : '–';

export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  delay: number
): ((...args: Parameters<T>) => void) => {
  let timeoutId: NodeJS.Timeout;

  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  };
};

export const groupRecommendations = (recommendations: TrackRecommendation[]): Record<string, TrackRecommendation[]> => {
  return {
    excellent: recommendations.filter(r => r.score >= 80),
    good: recommendations.filter(r => r.score >= 60 && r.score < 80),
    acceptable: recommendations.filter(r => r.score < 60)
  };
};

export const filterBySearch = (recommendations: TrackRecommendation[], query: string): TrackRecommendation[] => {
  if (!query.trim()) return recommendations;

  const lowerQuery = query.toLowerCase();
  return recommendations.filter(rec =>
    rec.track.name.toLowerCase().includes(lowerQuery) ||
    rec.track.artist.toLowerCase().includes(lowerQuery) ||
    rec.track.genre?.toLowerCase().includes(lowerQuery)
  );
};
