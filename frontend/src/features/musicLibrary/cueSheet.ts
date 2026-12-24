// See ADR-093: cumulative times and page limits
import type { LibraryTrack, SavedSet } from './data';
import { playSecs, shapeOf } from './setBuilder';


export interface Verdict { level: string; label: string }
export interface CueHelpers {
  energyStep: (prev: number, next: number, before?: number) => Verdict;
  compat: (a: string, b: string) => Verdict;
  bpmStep: (a: number, b: number) => Verdict;
}

export interface CueTransition { worst: 'perfect' | 'compatible' | 'possible' | 'clash' | null; parts: string[] }
export interface CueRow {
  slot: number;
  locked: boolean;
  timeIn: number;
  artist: string | null;
  title: string | null;
  bpm: number | null;
  key: string | null;
  energy: number | null;
  transition: CueTransition | null;
}

export interface Known { a: string | null; t: string | null; m: string | null; bpm: number | null; k: string | null; e: number | null; d: number | null }

const RANK: Record<string, number> = { perfect: 0, compatible: 1, possible: 2, clash: 3 };

export const ROWS_PER_PAGE = 24;
export const pageCount = (rows: number) => Math.max(1, Math.ceil(rows / ROWS_PER_PAGE));

export const partText = (label: string) => label.replace(/-(\d)/, '−$1').replace('+0 BPM', 'same BPM');

export function trackOf(st: SavedSet['tracks'][number], byId: Map<string, LibraryTrack>): Known {
  const t = byId.get(st.id);
  if (t) return t;
  return { a: st.a ?? null, t: st.t ?? null, m: st.m ?? null, bpm: st.bpm ?? null, k: st.k ?? null, e: st.e ?? null, d: null };
}

export function transitionOf(prev: Known, next: Known, before: Known | null, h: CueHelpers): CueTransition {
  const vs = [h.energyStep(prev.e ?? 0, next.e ?? 0, before?.e ?? undefined), h.compat(prev.k ?? '', next.k ?? ''), h.bpmStep(prev.bpm ?? 0, next.bpm ?? 0)];
  const known = vs.filter((v) => v.level in RANK).sort((a, b) => RANK[b.level] - RANK[a.level]);
  return { worst: (known[0]?.level as CueTransition['worst']) ?? null, parts: vs.map((v) => partText(v.label)) };
}

export function cueRows(set: SavedSet, byId: Map<string, LibraryTrack>, h: CueHelpers, locks: boolean[] = []): CueRow[] {
  const ts = set.tracks.map((st) => trackOf(st, byId));
  let at = 0;
  return ts.map((t, i) => {
    const timeIn = at;
    at += playSecs(t);
    return {
      slot: i + 1,
      locked: !!locks[i],
      timeIn,
      artist: t.a ?? null,
      title: t.t ? (t.m ? `${t.t} (${t.m})` : t.t) : null,
      bpm: t.bpm ?? null,
      key: t.k ?? null,
      energy: t.e ?? null,
      transition: i ? transitionOf(ts[i - 1], t, i > 1 ? ts[i - 2] : null, h) : null,
    };
  });
}

export interface CueHead { shape: string; seconds: number; tracks: number; bpmLow: number | null; bpmHigh: number | null }

export function cueHead(set: SavedSet, byId: Map<string, LibraryTrack>): CueHead {
  const ts = set.tracks.map((st) => trackOf(st, byId));
  const bpms = ts.map((t) => t.bpm).filter((b): b is number => b != null && b > 0);
  return {
    shape: shapeOf(set.shape).name,
    seconds: ts.reduce((a, t) => a + playSecs(t), 0),
    tracks: ts.length,
    bpmLow: bpms.length ? Math.min(...bpms) : null,
    bpmHigh: bpms.length ? Math.max(...bpms) : null,
  };
}
