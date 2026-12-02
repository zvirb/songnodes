import type { GraphNode, Track } from '../types';

type RecordValue = Record<string, unknown>;
const object = (value: unknown): RecordValue =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as RecordValue : {};

// See ADR-081: fresh direct/metadata values including explicit nulls override cache
export function trackFromNode(input: GraphNode | Record<string, unknown>): Track {
  const node = input as unknown as RecordValue;
  const metadata = object(node.metadata);
  const nested = object(node.track);
  const sources = [node, metadata, nested];
  const field = (...names: string[]) => {
    for (const source of sources) {
      for (const name of names) if (source[name] !== undefined) return source[name];
    }
    return undefined;
  };
  const number = (value: unknown): number | undefined => {
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  };
  const text = (value: unknown): string | undefined =>
    typeof value === 'string' && value.trim() ? value : undefined;
  const identifier = (value: unknown): string | undefined =>
    typeof value === 'number' && Number.isFinite(value) ? String(value) : text(value);

  const durationMsRaw = field('duration_ms');
  const durationMs = number(durationMsRaw);
  const seconds = number(field('duration', 'duration_seconds'));
  const duration = durationMsRaw !== undefined
    ? durationMs !== undefined && durationMs >= 0 ? durationMs / 1000 : undefined
    : seconds !== undefined && seconds >= 0 ? seconds : undefined;
  const bpm = number(field('bpm'));
  const key = text(field('key', 'musical_key'));
  const camelotKey = text(field('camelot_key', 'camelotKey'));
  // See ADR-081: leave missing title empty; display sites render en dash
  const title = text(field('title', 'name', 'track_name')) ?? text(field('label')) ?? '';
  const releaseDate = text(field('release_date'));
  const genre = field('genre', 'category');
  const track: Track = {
    ...nested,
    id: identifier(node.id ?? node.track_id ?? nested.id) ?? '',
    name: title, title,
    // See ADR-081: leave missing artist empty so hasValidArtist rejects it
    artist: text(field('artist', 'artist_name')) ?? '',
    bpm: bpm !== undefined && bpm > 0 ? bpm : undefined,
    key, musical_key: text(field('musical_key', 'key')),
    camelotKey, camelot_key: camelotKey,
    energy: number(field('energy')), energy_scale: text(field('energy_scale')),
    danceability: number(field('danceability')), valence: number(field('valence')),
    duration, duration_seconds: duration,
    duration_ms: duration !== undefined ? duration * 1000 : undefined,
    genre: Array.isArray(genre) ? text(genre[0]) : text(genre),
    genres: Array.isArray(field('genres')) ? field('genres') as string[] : Array.isArray(genre) ? genre : undefined,
    album: text(field('album')), release_date: releaseDate,
    year: number(field('year', 'release_year')) ?? (releaseDate ? number(releaseDate.slice(0, 4)) : undefined),
    isrc: text(field('isrc')), spotify_id: identifier(field('spotify_id')),
    apple_music_id: identifier(field('apple_music_id')), beatport_id: identifier(field('beatport_id')),
    tidal_id: identifier(field('tidal_id')), deezer_id: identifier(field('deezer_id')),
    // See ADR-081: metadata.label is display text, never record_label fallback
    record_label: text(field('record_label')), mix_name: text(field('mix_name', 'version')),
    preview_url: text(field('preview_url')),
    status: 'unplayed', metadata,
  };
  for (const name of ['intro', 'outro', 'waveform', 'beatgrid', 'lastPlayed', 'playCount',
                       'tags', 'mood', 'notes', 'cuePoints'] as const) {
    if (field(name) !== undefined) Object.assign(track, { [name]: field(name) });
  }
  return track;
}

// See ADR-081: single node mapper for initial, reload, and legacy API responses
export function graphNodeFromApi(raw: GraphNode | Record<string, unknown>): GraphNode {
  const node = raw as unknown as RecordValue;
  const track = trackFromNode(raw);
  const position = object(node.position);
  const hash = track.id.split('').reduce((acc, char) => ((acc << 5) - acc) + char.charCodeAt(0), 0);
  return {
    ...node, ...track, id: track.id, type: 'track', track_id: textId(node.track_id),
    label: typeof object(node.metadata).label === 'string' ? object(node.metadata).label as string : track.name,
    x: typeof position.x === 'number' ? position.x : typeof node.x === 'number' ? node.x : ((hash & 0xFFFF) / 0xFFFF) * 1600 - 800,
    y: typeof position.y === 'number' ? position.y : typeof node.y === 'number' ? node.y : (((hash >> 16) & 0xFFFF) / 0xFFFF) * 1200 - 600,
    metadata: object(node.metadata), track,
  };
}

const textId = (value: unknown) => typeof value === 'string' ? value : undefined;

// See ADR-081: never convert uncalibrated stored energy to rating or percentage
export function formatStoredEnergy(energy?: number, scale?: string): string {
  return energy === undefined || !Number.isFinite(energy)
    ? '–' : `${energy} (${scale || 'scale not recorded'})`;
}

// See ADR-081: displayEnergy enforces 1-10 integer or null without default 5
export interface DisplayEnergy { value: number | null; converted: boolean; needsCheck: boolean; raw?: number }
export function displayEnergy(energy?: number | null, scale?: string | null): DisplayEnergy {
  const raw = energy == null ? undefined : Number(energy);
  const none: DisplayEnergy = { value: null, converted: false, needsCheck: false, raw };
  if (raw === undefined || !Number.isFinite(raw) || raw <= 0 || raw > 10) return none;
  const clamp = (n: number) => Math.min(10, Math.max(1, Math.round(n)));
  if (scale === 'legacy_0_1') return raw <= 1 ? { value: clamp(raw * 10), converted: true, needsCheck: false, raw } : none;
  if (scale === 'dj_1_10') return raw >= 1 ? { value: clamp(raw), converted: false, needsCheck: false, raw } : none;
  if (raw <= 1 && !Number.isInteger(raw)) return { value: clamp(raw * 10), converted: true, needsCheck: true, raw };
  if (Number.isInteger(raw)) return { value: raw, converted: false, needsCheck: false, raw };
  return none;
}

// See ADR-081: legacy timed router requires measured duration for every track
export function routeTracksFromNodes(nodes: (GraphNode | Record<string, unknown>)[]) {
  return nodes.map(node => {
    const track = trackFromNode(node);
    if (track.duration_ms === undefined || track.duration_ms <= 0) {
      throw new Error(`Cannot calculate a timed route: duration is unknown for ${track.name || 'a track with no title'}. Enrich track durations first.`);
    }
    return {
      id: track.id, name: track.name, artist: track.artist,
      duration_ms: Math.round(track.duration_ms), camelot_key: track.camelot_key,
      bpm: track.bpm, energy: track.energy,
    };
  });
}
