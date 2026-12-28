import type { LibraryTrack } from './data';

export type IdleBand = '4' | '8' | '12' | '26' | 'none';

export interface IdleBandDef { id: IdleBand; label: string; min: number; max: number }

export const IDLE_BANDS: readonly IdleBandDef[] = [
  { id: '4', label: '4–7 weeks', min: 4, max: 7 },
  { id: '8', label: '8–11 weeks', min: 8, max: 11 },
  { id: '12', label: '12–25 weeks', min: 12, max: 25 },
  { id: '26', label: '26+ weeks', min: 26, max: Number.POSITIVE_INFINITY },
  { id: 'none', label: 'No play date', min: Number.NaN, max: Number.NaN },
];

const IDS = new Set<string>(IDLE_BANDS.map((b) => b.id));
const DAY_MS = 86400000;

export const IDLE_PARAM = 'idle';

// See ADR-094: play dates are Melbourne calendar dates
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

export function weeksSincePlayed(last: string | null | undefined, today: string): number | null {
  const a = dayNumber(last);
  const b = dayNumber(today);
  if (a == null || b == null) return null;
  return Math.floor(Math.max(0, b - a) / 7);
}

// See ADR-094: no play date is its own band, never a guess
export function idleBandOf(weeks: number | null): IdleBand | null {
  if (weeks == null) return 'none';
  const band = IDLE_BANDS.find((b) => b.id !== 'none' && weeks >= b.min && weeks <= b.max);
  return band ? band.id : null;
}

export function filterByIdle<T extends Pick<LibraryTrack, 'last'>>(tracks: readonly T[], bands: readonly IdleBand[], today: string): T[] {
  if (!bands.length) return [...tracks];
  const want = new Set(bands);
  return tracks.filter((t) => {
    const band = idleBandOf(weeksSincePlayed(t.last, today));
    return band != null && want.has(band);
  });
}

export function countIdleBands(tracks: readonly Pick<LibraryTrack, 'last'>[], today: string): Record<IdleBand, number> {
  const out: Record<IdleBand, number> = { 4: 0, 8: 0, 12: 0, 26: 0, none: 0 };
  for (const t of tracks) {
    const band = idleBandOf(weeksSincePlayed(t.last, today));
    if (band) out[band] += 1;
  }
  return out;
}

export function idleFromParams(params: URLSearchParams): IdleBand[] {
  const raw = (params.get(IDLE_PARAM) ?? '').split(',').map((s) => s.trim());
  return IDLE_BANDS.map((b) => b.id).filter((id) => raw.includes(id) && IDS.has(id));
}

export function idleToParam(bands: readonly IdleBand[]): string | null {
  const set = new Set(bands);
  const ids = IDLE_BANDS.map((b) => b.id).filter((id) => set.has(id));
  return ids.length ? ids.join(',') : null;
}

export function idleFilterLabel(bands: readonly IdleBand[]): string {
  const set = new Set(bands);
  return `Not played in: ${IDLE_BANDS.filter((b) => set.has(b.id)).map((b) => b.label).join(', ')}`;
}
