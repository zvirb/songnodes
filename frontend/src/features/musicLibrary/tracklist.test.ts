// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { SN } from '../../lib/songnodes';
import type { LibraryTrack } from './data';
import { blankDraft, byIdOf, playSecs, tracklistText, tracklistTracks, type Draft, type TracklistWriter } from './setBuilder';

const write: TracklistWriter = (name, tracks) => SN.tracklistText(name, tracks);

// See PRT-067, PRT-069: Copy tracklist copies SongNodes.tracklistText output for the running order.
const track = (id: string, a: string, t: string, d: number, k: string | null, bpm: number | null, m: string | null = null): LibraryTrack => ({
  id, a, t, m, d, bpm, k, e: 6, p: null, rot: null, tags: [], src: [], first: null, last: null, g: null, lbl: null, sync: null,
  tidal: null, dz: null, bp: null, chart: null, rev: false, ovr: false, local: false,
});

const TRACKS = [
  track('t1', 'Josh Baker', 'Lost In Muzik', 400, '8A', 126),
  track('t2', 'Bicep', 'Glue', 300, '8A', 128, 'Original Mix'),
  track('t3', 'Overmono', 'So U Kno', 450, null, null),
];

const draftOf = (ids: (string | null)[], name = 'Peak time Friday'): Draft => ({
  ...blankDraft(), name, slots: ids.map((id) => ({ id, lock: false, tgt: 5 })),
});

describe('tracklistText (Copy tracklist)', () => {
  it('writes a three-track set with slot, cumulative mixed time, artist – title and [key · BPM]', () => {
    const text = tracklistText(draftOf(['t1', 't2', 't3']), byIdOf(TRACKS), write);
    // play times: 400 s -> 240 s, 300 s -> 180 s, 450 s -> 270 s (playSecs); starts 0:00, 4:00, 7:00; total 690 s
    expect([playSecs(TRACKS[0]), playSecs(TRACKS[1]), playSecs(TRACKS[2])]).toEqual([240, 180, 270]);
    expect(text).toBe(
      `Peak time Friday · ${SN.format.span(690)} · 3 tracks\n`
      + '01  0:00  Josh Baker – Lost In Muzik  [8A · 126]\n'
      + '02  4:00  Bicep – Glue (Original Mix)  [8A · 128]\n'
      + '03  7:00  Overmono – So U Kno  [– · –]\n',
    );
    const lines = text.trimEnd().split('\n').slice(1);
    for (const line of lines.slice(0, 2)) expect(line).toMatch(/^\d{2} {2}\d+:\d{2} {2}.+ – .+ {2}\[\w+ · \d+\]$/);
  });

  it('is exactly the design system writer output for the filled slots, skipping empty ones', () => {
    const d = draftOf(['t2', null, 't1'], '  ');
    const byId = byIdOf(TRACKS);
    expect(tracklistText(d, byId, write)).toBe(SN.tracklistText('Untitled set', tracklistTracks(d, byId)));
    expect(tracklistTracks(d, byId).map((x) => x.artist)).toEqual(['Bicep', 'Josh Baker']);
  });
});
