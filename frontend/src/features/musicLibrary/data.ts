// See ADR-080: preserve compact pipeline field keys and map at API edges
import { DRAFT_KEY, lsGet, lsSet } from './storage';
import { withLastGood } from '../../lib/lastGood';

export interface LibraryTrack {
  id: string;
  a: string;
  t: string;
  m: string | null;
  d: number | null;
  bpm: number | null;
  k: string | null;
  e: number | null;
  p: string | null;
  rot: number | null;
  tags: string[];
  src: string[];
  first: string | null;
  last: string | null;
  g: string | null;
  lbl: string | null;
  sync: string | null;
  tidal: string | null;
  dz: string | null;
  bp: string | null;
  chart: { rank: number; weeks: number; peak?: number } | null;
  rev: boolean;
  ovr: boolean;
  local: boolean;

  mbid?: string;
  mbconf?: string;
  mbdump?: string;
  source_url?: string;
}

export interface LibrarySource { id: string; prior: number; club: boolean; on: boolean }
export interface LibraryRun { date: string; added: number; rejected: number; promoted: number; demoted: number; archived: number; review_queue: number }

export interface LibraryFile {
  generated: string | null;
  ledger_updated: string;
  counts: { tracks: number; pending: number; rejected: number; beatport_check: number };
  sources: LibrarySource[];
  runs: LibraryRun[];
  tracks: LibraryTrack[];
  _source?: 'backend' | 'library-fixture';
  /** Set when the API did not answer and this is the copy saved on this device (ISO time it was saved). */
  _savedCopyAt?: string;
}

export type ReviewQueueReason = 'missing_bpm' | 'energy_estimate' | 'needs_review';

export interface ReviewQueueItem {
  track_id: string;
  artist: string;
  title: string;
  mix_version?: string | null;
  bpm?: number | null;
  key?: string | null;
  energy_score?: number | null;
  genre?: string | null;
  genre_pillar?: string | null;
  rotation_status?: string | null;
  local_path?: string | null;
  reason: ReviewQueueReason;
  bpm_method?: string | null;
  source_method?: string | null;
  crate?: string | null;
  src?: string[];
}

const REVIEW_ROTATION_LABEL: Record<number, string> = {
  1: 'High Rotation',
  2: 'Standard',
  3: 'Cold Crash',
};

const REVIEW_ROTATION_CODE: Record<string, number> = {
  'High Rotation': 1,
  'Standard': 2,
  'Cold Crash': 3,
};

let cache: Promise<LibraryFile> | null = null;
const LAST_GOOD_KEY = 'library';

/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
export function mapApiToLibraryTrack(row: any): LibraryTrack {
  return {
    id: row.id,
    a: row.a,
    t: row.t,
    m: row.m ?? null,
    d: row.d ?? null,
    bpm: row.bpm ?? null,
    k: row.k ?? null,
    e: row.e ?? null,
    p: row.p ?? null,
    rot: row.rot ?? null,
    tags: row.tags ?? [],
    src: row.src ?? [],
    first: row.first ?? null,
    last: row.last ?? null,
    g: row.g ?? null,
    lbl: row.lbl ?? null,
    sync: row.sync ?? null,
    tidal: row.tidal ?? null,
    dz: row.dz ?? null,
    bp: row.bp ?? null,
    chart: row.chart ?? null,
    rev: row.rev ?? false,
    ovr: row.ovr ?? false,
    local: row.local ?? false,
    mbid: row.mbid ?? undefined,
    mbconf: row.mbconf ?? undefined,
    mbdump: row.mbdump ?? undefined,
    source_url: row.source_url ?? undefined,
  };
}

export function loadLibrary(forceRefresh = false): Promise<LibraryFile> {
  if (forceRefresh) {
    cache = null;
  }
  if (!cache) {
    cache = withLastGood<LibraryFile>(LAST_GOOD_KEY, async () => {
      const res = await fetch('/api/v1/library/search?limit=5000');
      if (!res.ok) {
        throw new Error(`Library search failed with status ${res.status}`);
      }
      /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
      const json = await res.json() as any[];
      const tracks = Array.isArray(json) ? json.map(mapApiToLibraryTrack) : [];
      return {
        generated: null, // See ADR-080: /api/v1/library/search does not return library build timestamp
        ledger_updated: new Date().toISOString(),
        counts: { tracks: tracks.length, pending: 0, rejected: 0, beatport_check: 0 },
        sources: [],
        runs: [],
        tracks,
        _source: 'backend' as const,
      };
    }).then((r) => (r.stale && r.savedAt ? { ...r.data, _savedCopyAt: r.savedAt } : r.data)).catch((err) => {
      cache = null;
      throw err;
    });
  }
  return cache;
}

/** Single source of truth for tracks flagged for metadata/energy review across Home, Library and Review queue. */
export function getReviewTracks(tracks: LibraryTrack[]): LibraryTrack[] {
  return tracks.filter((t) => t.rev);
}

/** Single count shared by Library, Home and Review queue. */
export function countTracksNeedingReview(tracks: LibraryTrack[]): number {
  return getReviewTracks(tracks).length;
}

export function mapLibraryTrackToReviewItem(track: LibraryTrack): ReviewQueueItem {
  const reason: ReviewQueueReason =
    track.bpm == null
      ? 'missing_bpm'
      : track.e == null
        ? 'energy_estimate'
        : 'needs_review';

  return {
    track_id: track.id,
    artist: track.a,
    title: track.t,
    mix_version: track.m,
    bpm: track.bpm,
    key: track.k,
    energy_score: track.e,
    genre: track.g,
    genre_pillar: track.p,
    rotation_status: track.rot != null ? (REVIEW_ROTATION_LABEL[track.rot] ?? null) : null,
    local_path: null,
    reason,
    src: track.src,
  };
}

export async function loadReviewQueue(forceRefresh = false): Promise<ReviewQueueItem[]> {
  const lib = await loadLibrary(forceRefresh);
  return getReviewTracks(lib.tracks).map(mapLibraryTrackToReviewItem);
}

export function applyReviewOverrideToLibraryCache(
  trackId: string,
  patch: { energy_score?: number; genre_pillar?: string; rotation_status?: string }
): void {
  if (!cache) return;
  cache = cache.then((lib) => ({
    ...lib,
    tracks: lib.tracks.map((t) => {
      if (t.id !== trackId) return t;
      return {
        ...t,
        e: patch.energy_score !== undefined ? patch.energy_score : t.e,
        p: patch.genre_pillar !== undefined ? patch.genre_pillar : t.p,
        rot: patch.rotation_status !== undefined ? (REVIEW_ROTATION_CODE[patch.rotation_status] ?? t.rot) : t.rot,
        rev: patch.energy_score !== undefined ? false : t.rev,
        ovr: true,
      };
    }),
  }));
}

export const SAVED_SETS_KEY = 'sn-music-library-sets';

export interface SavedSetTrack {
  id: string;
  tgt: number;
  a?: string; t?: string; m?: string | null; e?: number | null; k?: string | null; bpm?: number | null;
  tidal?: string | null;
  move?: string | null;
  track_id?: string;
}

export interface SavedSet {
  id: string;
  name: string;
  shape: string;
  minutes: number;
  mix: Record<string, number>;
  pool: string;
  seed: number;
  tracks: SavedSetTrack[];
  updated: string;
  created: string;
  description?: string;
}

let serverSetsCache: SavedSet[] = [];

const isServerId = (id: string) => /^\d+$/.test(id);

const sameContent = (a: SavedSet, b: SavedSet) =>
  a.name === b.name &&
  a.tracks.length === b.tracks.length &&
  a.tracks.every((t, i) => t.id === b.tracks[i].id);

function remapStoredDraftId(idMap: Map<string, string>): void {
  if (!idMap.size) return;
  const draft = lsGet<{ id?: unknown } | null>(DRAFT_KEY, null);
  if (draft && typeof draft.id === 'string' && idMap.has(draft.id)) {
    lsSet(DRAFT_KEY, { ...draft, id: idMap.get(draft.id) });
  }
}

export interface SavedSetsRead {
  sets: SavedSet[];
  source: 'server' | 'device';
  remapped: Record<string, string>;
}

export async function readSavedSetsAsync(): Promise<SavedSetsRead> {
  const localSets = readSavedSets();
  try {
    const res = await fetch('/api/v1/library/sets');
    if (res.ok) {
      /* eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-type-assertion */
      const data = await res.json() as any[];
      /* eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-type-assertion */
      const mapped = data.map((d: any) => ({
        ...d,
        id: String(d.id),
        /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
        tracks: (d.tracks || []).map((t: any) => ({ ...t, id: t.track_id || t.id }))
      })) as SavedSet[];

      serverSetsCache = JSON.parse(JSON.stringify(mapped));

      // See ADR-080: pair server sets with local copies by id or content to prevent duplicates
      const merged: SavedSet[] = [];
      const used = new Set<SavedSet>();
      const idMap = new Map<string, string>();

      for (const serverSet of mapped) {
        let local = localSets.find(s => !used.has(s) && s.id === serverSet.id);
        if (!local) {
          local = localSets.find(s => !used.has(s) && !isServerId(s.id) && sameContent(s, serverSet));
          if (local) idMap.set(local.id, serverSet.id);
        }
        if (local) {
          used.add(local);
          merged.push({ ...local, ...serverSet, name: serverSet.name, description: serverSet.description, tracks: serverSet.tracks });
        } else {
          merged.push(serverSet);
        }
      }

      // See ADR-080: keep unsynced local sets while dropping numeric ids deleted on server
      for (const localSet of localSets) {
        if (!used.has(localSet) && !isServerId(localSet.id)) {
          merged.push(localSet);
        }
      }

      writeSavedSets(merged);
      remapStoredDraftId(idMap);
      return { sets: merged, source: 'server', remapped: Object.fromEntries(idMap) };
    }
  } catch (e) {
    console.warn('API sets read failed, falling back to local storage', e);
  }
  return { sets: localSets, source: 'device', remapped: {} };
}

const pendingCreates = new Map<string, Promise<string>>();

export async function writeSavedSetsAsync(sets: SavedSet[]): Promise<SavedSet[]> {
  const currentIds = new Set(sets.map(s => s.id));

  const toDelete = serverSetsCache.filter(s => !currentIds.has(s.id));
  const toSave = sets.filter(s => {
    const prev = serverSetsCache.find(x => x.id === s.id);
    return !prev || prev.updated !== s.updated || prev.name !== s.name;
  });

  let hasError = false;

  for (const s of toDelete) {
    try {
      const res = await fetch(`/api/v1/library/sets/${s.id}`, { method: 'DELETE' });
      if (!res.ok) hasError = true;
    } catch (e) {
      console.warn(`Failed to delete set ${s.id}`, e);
      hasError = true;
    }
  }

  const idMap = new Map<string, string>();

  for (const s of toSave) {
    const isNew = !isServerId(s.id);
    const intId = isNew ? 0 : parseInt(s.id, 10);

    if (isNew && pendingCreates.has(s.id)) {
      try {
        const newId = await pendingCreates.get(s.id);
        if (newId) idMap.set(s.id, newId);
      } catch {
        hasError = true;
      }
      continue;
    }

    const savePromise = (async () => {
      try {
        const res = await fetch(`/api/v1/library/sets/${intId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: s.name,
            description: s.description || '',
            tracks: s.tracks.map(t => ({ track_id: t.id }))
          }),
        });
        if (res.ok) {
          /* eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-type-assertion */
          const data = await res.json() as { id?: unknown } | null;
          if (intId === 0) {
            // See ADR-080: retain local id if create response omits id so next read pairs by content
            const id = Number(data?.id);
            if (Number.isInteger(id) && id > 0) return String(id);
            hasError = true;
          }
        } else {
          hasError = true;
        }
      } catch (e) {
        console.warn(`Failed to save set ${s.id}`, e);
        hasError = true;
      }
      return null;
    })();

    if (isNew) {
      pendingCreates.set(s.id, savePromise.then(id => id || ''));
    }

    const newId = await savePromise;
    if (newId) {
      idMap.set(s.id, newId);
    }

    if (isNew) {
      pendingCreates.delete(s.id);
    }
  }

  const updatedSets = sets.map(s => idMap.has(s.id) ? { ...s, id: idMap.get(s.id)! } : s);

  if (!hasError) {
    serverSetsCache = JSON.parse(JSON.stringify(updatedSets));
  }

  writeSavedSets(updatedSets);
  remapStoredDraftId(idMap);
  return updatedSets;
}

export function readSavedSets(): SavedSet[] {
  try {
    const raw = localStorage.getItem(SAVED_SETS_KEY);
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-type-assertion */
    return raw ? (JSON.parse(raw) as SavedSet[]) : [];
  } catch {
    return [];
  }
}

export function writeSavedSets(sets: SavedSet[]): void {
  try { localStorage.setItem(SAVED_SETS_KEY, JSON.stringify(sets)); } catch {}
}
