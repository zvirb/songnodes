export type CamelotKey =
  | '1A' | '2A' | '3A' | '4A' | '5A' | '6A'
  | '7A' | '8A' | '9A' | '10A' | '11A' | '12A'
  | '1B' | '2B' | '3B' | '4B' | '5B' | '6B'
  | '7B' | '8B' | '9B' | '10B' | '11B' | '12B';

export type HarmonicCompatibility = 'perfect' | 'compatible' | 'possible' | 'clash';

export type EnergyLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type TrackStatus = 'unplayed' | 'playing' | 'played' | 'queued';

export type DJMode = 'plan' | 'play';

import type { Track } from './index';
export type { Track, CuePoint } from './index';

export interface MixTransition {
  fromTrack: Track;
  toTrack: Track;
  compatibility: HarmonicCompatibility;
  energyFlow: 'up' | 'down' | 'maintain';
  bpmDifference: number;
  recommendedMixPoint?: number;
  transitionType: 'blend' | 'cut' | 'effect' | 'echo';
}

export interface TrackRecommendation {
  track: Track;
  score: number;
  reasons: RecommendationReason[];
  compatibility: {
    harmonic: HarmonicCompatibility;
    energy: 'perfect' | 'good' | 'risky';
    bpm: 'perfect' | 'close' | 'needs_adjustment';
  };
}

export interface RecommendationReason {
  type: 'harmonic' | 'energy' | 'bpm' | 'genre' | 'history' | 'tag';
  description: string;
  weight: number;
}

export interface DJFilterCriteria {
  bpmRange?: {
    min: number;
    max: number;
    tolerance?: number;
  };
  keyCompatibility?: {
    currentKey: CamelotKey;
    allowPerfect: boolean;
    allowCompatible: boolean;
    allowSemitone: boolean;
  };
  energyRange?: {
    min: EnergyLevel;
    max: EnergyLevel;
    preferredDirection?: 'up' | 'down' | 'maintain';
  };
  tags?: string[];
  excludePlayed?: boolean;
  genre?: string[];
}

export interface DJSession {
  id: string;
  startTime: Date;
  endTime?: Date;
  tracks: PlayedTrack[];
  venue?: string;
  crowdSize?: number;
  notes?: string;
}

export interface PlayedTrack {
  track: Track;
  playedAt: Date;
  mixInTime?: number;
  mixOutTime?: number;
  crowdResponse?: 'negative' | 'neutral' | 'positive' | 'peak';
  transitionQuality?: 'poor' | 'good' | 'excellent';
}

export interface DJInterfaceState {
  mode: DJMode;
  nowPlaying: Track | null;
  upNext: Track | null;
  recommendations: TrackRecommendation[];
  filters: DJFilterCriteria;
  session: DJSession | null;
  visualizationMode: 'waveform' | 'spectrum' | 'phase';
  copilotEnabled: boolean;
}

export interface IntelligentBrowserConfig {
  maxRecommendations: number;
  sortBy: 'score' | 'bpm' | 'energy' | 'key';
  groupBy?: 'none' | 'compatibility' | 'energy';
  showReasons: boolean;
  autoUpdate: boolean;
  updateInterval: number;
}

export interface DJVisualTheme {
  primaryColor: string;
  successColor: string;
  warningColor: string;
  dangerColor: string;
  backgroundColor: string;
  textColor: string;
  minFontSize: number;
  contrastRatio: number;
}