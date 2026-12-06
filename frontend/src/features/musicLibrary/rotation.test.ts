import { describe, it, expect } from 'vitest';
import {
  IDLE_BANDS, countIdleBands, filterByIdle, idleBandOf, idleFilterLabel, idleFromParams, idleToParam, melbourneToday, weeksSincePlayed,
} from './rotation';

/** Second method: step one calendar day at a time with Date setters, then divide by 7. */
function weeksByStepping(last: string, today: string): number {
  const d = new Date(`${last}T00:00:00Z`);
  const end = new Date(`${today}T00:00:00Z`);
  let days = 0;
  while (d < end) { d.setUTCDate(d.getUTCDate() + 1); days += 1; }
  return Math.floor(days / 7);
}

describe('weeksSincePlayed', () => {
  it('counts whole weeks between calendar dates', () => {
    expect(weeksSincePlayed('2026-12-05', '2026-12-05')).toBe(0);
    expect(weeksSincePlayed('2026-11-29', '2026-12-05')).toBe(0);
    expect(weeksSincePlayed('2026-11-28', '2026-12-05')).toBe(1);
    expect(weeksSincePlayed('2026-10-10', '2026-12-05')).toBe(8);
    expect(weeksSincePlayed('2026-06-06T21:30:00', '2026-12-05')).toBe(26);
  });

  it('agrees with day-by-day stepping across month, year and daylight-saving boundaries', () => {
    const today = '2027-01-03';
    for (const last of ['2026-12-31', '2026-10-04', '2026-04-05', '2026-02-28', '2025-12-25', '2024-02-29']) {
      expect(weeksSincePlayed(last, today)).toBe(weeksByStepping(last, today));
    }
  });

  it('gives null for no or unreadable play date and 0 for a future date', () => {
    expect(weeksSincePlayed(null, '2026-12-05')).toBeNull();
    expect(weeksSincePlayed(undefined, '2026-12-05')).toBeNull();
    expect(weeksSincePlayed('soon', '2026-12-05')).toBeNull();
    expect(weeksSincePlayed('2026-12-20', '2026-12-05')).toBe(0);
  });
});

describe('idleBandOf', () => {
  it('maps weeks to the fixed, non-overlapping bands', () => {
    expect(idleBandOf(null)).toBe('none');
    expect(idleBandOf(0)).toBeNull();
    expect(idleBandOf(3)).toBeNull();
    expect(idleBandOf(4)).toBe('4');
    expect(idleBandOf(7)).toBe('4');
    expect(idleBandOf(8)).toBe('8');
    expect(idleBandOf(11)).toBe('8');
    expect(idleBandOf(12)).toBe('12');
    expect(idleBandOf(25)).toBe('12');
    expect(idleBandOf(26)).toBe('26');
    expect(idleBandOf(400)).toBe('26');
  });

  it('places every week count 0..60 in at most one band', () => {
    for (let w = 0; w <= 60; w++) {
      const hits = IDLE_BANDS.filter((b) => b.id !== 'none' && w >= b.min && w <= b.max).length;
      expect(hits).toBe(w < 4 ? 0 : 1);
    }
  });
});

describe('filterByIdle and countIdleBands', () => {
  const today = '2026-12-05';
  const tracks = [
    { id: 'fresh', last: '2026-12-01' },
    { id: 'five', last: '2026-10-31' },
    { id: 'nine', last: '2026-10-03' },
    { id: 'old', last: '2025-01-01' },
    { id: 'never', last: null },
  ];

  it('keeps every track when no band is chosen', () => {
    expect(filterByIdle(tracks, [], today).map((t) => t.id)).toEqual(['fresh', 'five', 'nine', 'old', 'never']);
  });

  it('keeps tracks in any chosen band and never guesses a missing date', () => {
    expect(filterByIdle(tracks, ['8'], today).map((t) => t.id)).toEqual(['nine']);
    expect(filterByIdle(tracks, ['4', '26'], today).map((t) => t.id)).toEqual(['five', 'old']);
    expect(filterByIdle(tracks, ['none'], today).map((t) => t.id)).toEqual(['never']);
  });

  it('counts per band, and the counts match the filter', () => {
    const counts = countIdleBands(tracks, today);
    expect(counts).toEqual({ 4: 1, 8: 1, 12: 0, 26: 1, none: 1 });
    for (const b of IDLE_BANDS) expect(filterByIdle(tracks, [b.id], today).length).toBe(counts[b.id]);
  });
});

describe('URL and labels', () => {
  it('round-trips the chosen bands in fixed order and drops unknown values', () => {
    expect(idleFromParams(new URLSearchParams('idle=26,8,bogus'))).toEqual(['8', '26']);
    expect(idleFromParams(new URLSearchParams(''))).toEqual([]);
    expect(idleToParam(['26', 'none', '4'])).toBe('4,26,none');
    expect(idleToParam([])).toBeNull();
  });

  it('labels the active filter', () => {
    expect(idleFilterLabel(['8', 'none'])).toBe('Not played in: 8–11 weeks, No play date');
  });

  it('reads today in Melbourne, not UTC', () => {
    // 14:00 UTC on 5 Dec is 01:00 on 6 Dec in Melbourne (AEDT, +11).
    expect(melbourneToday(new Date('2026-12-05T14:00:00Z'))).toBe('2026-12-06');
    // 13:00 UTC on 5 Jun is 23:00 on 5 Jun in Melbourne (AEST, +10).
    expect(melbourneToday(new Date('2026-06-05T13:00:00Z'))).toBe('2026-06-05');
  });
});
