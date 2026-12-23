/** @vitest-environment jsdom */
import { beforeAll, describe, expect, it } from 'vitest';
import type { LibraryTrack, SavedSet } from '../musicLibrary/data';
import { mixedSecs, playSecs } from '../musicLibrary/setBuilder';
import { cueHead, cueRows, pageCount, partText, type CueHelpers } from './cueSheet';

let h: CueHelpers;
beforeAll(async () => {
  await import('../../styles/design-system/bundle.js');
  h = (window as unknown as { SongNodes: CueHelpers }).SongNodes;
});

const lib = (id: string, a: string, t: string, bpm: number | null, k: string | null, e: number | null, d: number | null): LibraryTrack =>
  ({ id, a, t, m: null, d, bpm, k, e, p: null, rot: null, tags: [], src: [], first: null, last: null, g: null, lbl: null } as unknown as LibraryTrack);

const L = [
  lib('t1', 'Bicep', 'Glue', 124, '8A', 5, 420),
  lib('t2', 'Four Tet', 'Baby', 125, '9A', 6, 300),
  lib('t3', 'Overmono', 'So U Kno', 140, '3B', 8, null),
];
const byId = new Map(L.map((t) => [t.id, t]));
const set = (ids: string[], extra: SavedSet['tracks'] = []): SavedSet => ({
  id: 'set-1', name: 'Friday', shape: 'journey', minutes: 60, mix: {}, pool: 'active', seed: 1,
  updated: '2026-12-12T01:00:00Z', created: '2026-12-12T01:00:00Z',
  tracks: [...ids.map((id) => ({ id, tgt: 5 })), ...extra],
});

describe('cueRows', () => {
  it('times each slot from 0:00 by mixed play time, and the last start plus its play time equals the page total (two methods)', () => {
    const rows = cueRows(set(['t1', 't2', 't3']), byId, h);
    expect(rows.map((r) => r.timeIn)).toEqual([0, playSecs(L[0]), playSecs(L[0]) + playSecs(L[1])]);
    expect(rows[2].timeIn + playSecs(L[2])).toBe(mixedSecs(L));
    expect(cueHead(set(['t1', 't2', 't3']), byId).seconds).toBe(mixedSecs(L));
  });

  it('opens with no transition and prints the worst verdict with every part after it', () => {
    const rows = cueRows(set(['t1', 't2', 't3']), byId, h);
    expect(rows[0].transition).toBeNull();
    expect(rows[1].transition).toEqual({ worst: 'compatible', parts: ['energy +1', '+1 key', '+1 BPM'] });
    expect(rows[2].transition?.worst).toBe('clash');
    expect(rows[2].transition?.parts).toContain('key clash');
  });

  it('falls back to the saved copy of a track and leaves missing values empty for "–" and "key ?"', () => {
    const rows = cueRows(set(['t1'], [{ id: 'gone', tgt: 6, a: 'Joy Orbison', t: 'Flight FM', e: 7, k: null, bpm: null }, { id: 'nothing', tgt: 6 }]), byId, h);
    expect(rows[1]).toMatchObject({ artist: 'Joy Orbison', title: 'Flight FM', key: null, bpm: null, energy: 7 });
    expect(rows[1].transition?.parts).toContain('key ?');
    expect(rows[2]).toMatchObject({ artist: null, title: null, energy: null });
  });

  it('marks locked slots only from the lock flags given', () => {
    expect(cueRows(set(['t1', 't2']), byId, h, [false, true]).map((r) => r.locked)).toEqual([false, true]);
    expect(cueRows(set(['t1', 't2']), byId, h).map((r) => r.locked)).toEqual([false, false]);
  });
});

describe('cueHead and pages', () => {
  it('gives the shape name, track count and BPM range', () => {
    expect(cueHead(set(['t1', 't2', 't3']), byId)).toMatchObject({ tracks: 3, bpmLow: 124, bpmHigh: 140 });
    expect(cueHead(set([]), byId)).toMatchObject({ tracks: 0, bpmLow: null, bpmHigh: null, seconds: 0 });
  });
  it('fits 24 tracks on one page and 25 to 48 on two', () => {
    expect([0, 1, 24, 25, 48, 49].map(pageCount)).toEqual([1, 1, 1, 2, 2, 3]);
  });
  it('prints a real minus sign and "same BPM"', () => {
    expect(partText('drop -3: trough reset')).toBe('drop −3: trough reset');
    expect(partText('+0 BPM')).toBe('same BPM');
  });
});
