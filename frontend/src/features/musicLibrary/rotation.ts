/**
 * Rotation freshness (WQ00166): how long since a library track was last played on a tracked show.
 *
 * The only play date the library keeps is `last` (last heard on a show, a calendar date in
 * Australia/Melbourne). A track with no `last` has no play history: it is never guessed, it goes
 * in the "No play date" band and its cell shows the en dash.
 *
 * Bands do not overlap, so FilterChip's "pick any number" rule holds: picking two bands shows both.
 */
import type { LibraryTrack } from './data';

export type IdleBand = '4' | '8' | '12' | '26' | 'none';

export interface IdleBandDef { id: IdleBand; label: string; min: number; max: number }

/** Fixed order (FilterChip: never reorder by count). Weeks are whole weeks since the last play. */
export const IDLE_BANDS: readonly IdleBandDef[] = [
  { id: '4', label: '4–7 weeks', min: 4, max: 7 },
  { id: '8', label: '8–11 weeks', min: 8, max: 11 },
  { id: '12', label: '12–25 weeks', min: 12, max: 25 },
  { id: '26', label: '26+ weeks', min: 26, max: Number.POSITIVE_INFINITY },
  { id: 'none', label: 'No play date', min: Number.NaN, max: Number.NaN },
];

const IDS = new Set<string>(IDLE_BANDS.map((b) => b.id));
const DAY_MS = 86400000;

/** The URL parameter that carries the chosen bands, e.g. `?idle=8,26`. */
export const IDLE_PARAM = 'idle';

/** Today's calendar date in Australia/Melbourne as YYYY-MM-DD (the library's time zone of record). */
export function melbourneToday(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Melbourne', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function dayNumber(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const n = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(n) ? null : Math.round(n / DAY_MS);
}

/** Whole weeks between the last play and today (both calendar dates); null when there is no usable play date. A date after today counts as 0. */
export function weeksSincePlayed(last: string | null | undefined, today: string): number | null {
  const a = dayNumber(last);
  const b = dayNumber(today);
  if (a == null || b == null) return null;
  return Math.floor(Math.max(0, b - a) / 7);
}

/** The band a track falls in; null when it was played in the last 4 weeks. */
export function idleBandOf(weeks: number | null): IdleBand | null {
  if (weeks == null) return 'none';
  const band = IDLE_BANDS.find((b) => b.id !== 'none' && weeks >= b.min && weeks <= b.max);
  return band ? band.id : null;
}

/** Tracks in any of the chosen bands; every track when no band is chosen. */
export function filterByIdle<T extends Pick<LibraryTrack, 'last'>>(tracks: readonly T[], bands: readonly IdleBand[], today: string): T[] {
  if (!bands.length) return [...tracks];
  const want = new Set(bands);
  return tracks.filter((t) => {
    const band = idleBandOf(weeksSincePlayed(t.last, today));
    return band != null && want.has(band);
  });
}

/** How many tracks sit in each band (tracks played in the last 4 weeks are in none). */
export function countIdleBands(tracks: readonly Pick<LibraryTrack, 'last'>[], today: string): Record<IdleBand, number> {
  const out: Record<IdleBand, number> = { 4: 0, 8: 0, 12: 0, 26: 0, none: 0 };
  for (const t of tracks) {
    const band = idleBandOf(weeksSincePlayed(t.last, today));
    if (band) out[band] += 1;
  }
  return out;
}

/** Bands from `?idle=`; unknown values are dropped and the fixed order is kept. */
export function idleFromParams(params: URLSearchParams): IdleBand[] {
  const raw = (params.get(IDLE_PARAM) ?? '').split(',').map((s) => s.trim());
  return IDLE_BANDS.map((b) => b.id).filter((id) => raw.includes(id) && IDS.has(id));
}

/** The `?idle=` value for the chosen bands, or null when none is chosen. */
export function idleToParam(bands: readonly IdleBand[]): string | null {
  const set = new Set(bands);
  const ids = IDLE_BANDS.map((b) => b.id).filter((id) => set.has(id));
  return ids.length ? ids.join(',') : null;
}

/** Chip label for the active-filter list, e.g. "Not played in: 8–11 weeks, No play date". */
export function idleFilterLabel(bands: readonly IdleBand[]): string {
  const set = new Set(bands);
  return `Not played in: ${IDLE_BANDS.filter((b) => set.has(b.id)).map((b) => b.label).join(', ')}`;
}
