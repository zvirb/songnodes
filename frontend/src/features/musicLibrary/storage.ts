// See ADR-080: wrap storage access so blocked storage degrades gracefully to in-memory
import type { LibraryTrack } from './data';
import { sanitiseDraft, type Draft } from './setBuilder';

export function lsGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function lsSet(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

export const FILTERS_KEY = 'sn-filters-library';
export const DRAFT_KEY = 'sn-set-draft';

export const readDraft = (): Draft => sanitiseDraft(lsGet<unknown>(DRAFT_KEY, null));
export const writeDraft = (d: Draft) => lsSet(DRAFT_KEY, d);

export const bannerKey = (page: string) => `sn-banner-keyed-${page}`;

export function normaliseTracks(tracks: LibraryTrack[], camelot: (k: string | null | undefined) => string | null): LibraryTrack[] {
  return tracks.map((t) => ({ ...t, k: t.k ? camelot(t.k) : null, tags: t.tags || [], src: t.src || [] }));
}

// See ADR-080: parse zoneless pipeline run timestamps as Australia/Melbourne local time
export function melbourneStamp(s: string | null | undefined, timeOf: (d: Date) => string): Date | null {
  if (!s) return null;
  if (/[zZ]|[+-]\d\d:?\d\d$/.test(s)) { const d = new Date(s); return Number.isNaN(d.getTime()) ? null : d; }
  const m = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s);
  if (!m) return null;
  const hhmm = m[2] ? `${m[2]}:${m[3]}` : '12:00';
  const local = m[2] ? s : `${m[1]}T12:00:00`;
  for (const off of ['+11:00', '+10:00']) {
    const d = new Date(local + off);
    if (!Number.isNaN(d.getTime()) && timeOf(d) === hhmm) return d;
  }
  const d = new Date(local + '+10:00');
  return Number.isNaN(d.getTime()) ? null : d;
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
