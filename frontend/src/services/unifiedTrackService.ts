import { UnifiedTrack, TargetPriority } from '../types/unifiedTrack';
import { LibraryTrack, loadLibrary } from '../features/musicLibrary/data';
import { SN } from '../lib/songnodes';

const BASE_URL = import.meta.env.BASE_URL;

export async function fetchTargetTracks(): Promise<UnifiedTrack[]> {
  const res = await fetch('/api/v1/target-tracks');
  if (!res.ok) throw new Error('Failed to fetch target tracks');

  const rawData = await res.json();

  return rawData.map((t: any) => ({
    id: t.track_id,
    artist: t.artist,
    title: t.title,
    mix: null, // See ADR-057: target_tracks has no mix column; preserve mix as null
    durationSec: null,
    bpm: null,
    key: null,
    energy: null,
    genre: (t.genres && t.genres.length > 0) ? t.genres[0] : null,
    label: null,
    source: 'backend',
    isTarget: t.is_active ?? true,
    targetPriority: t.priority || 'medium',
    tidalUrl: null
  }));
}

export async function fetchLibraryTracks(): Promise<{ tracks: UnifiedTrack[], source: 'backend' | 'library-fixture' }> {
  const file = await loadLibrary();
  const source = file._source || 'library-fixture';
  return {
    tracks: file.tracks.map(fromLibraryRow),
    source
  };
}

export function fromLibraryRow(track: LibraryTrack): UnifiedTrack {
  let bpmVal: number | null = null;
  if (track.bpm != null && !isNaN(track.bpm) && track.bpm > 0) {
    bpmVal = Math.round(track.bpm * 10) / 10;
  }

  // See ADR-057: normalize Camelot keys exclusively through SN.camelot
  const keyVal = track.k ? (SN?.camelot ? SN.camelot(track.k) : null) : null;

  return {
    id: track.id,
    artist: track.a,
    title: track.t,
    mix: track.m,
    durationSec: track.d,
    bpm: bpmVal,
    key: keyVal,
    energy: track.e,
    genre: track.g,
    label: track.lbl,
    source: 'library-fixture',
    isTarget: false,
    targetPriority: null,
    tidalUrl: track.tidal
  };
}
