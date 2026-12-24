/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { cssEase, interpolateSeats, seatTracks, SEAT_MORPH_MS } from './graphLayout';
import { previousAnchorAfter, seatsNow, startTravel, travelCamera, travelFrame, travelMs, travelProgress } from './graphTravel';
import { resolvePolarDurationMs, startTraversalPulse, traversalPulseFrame } from '../components/GraphBreadcrumbTrail';

const from = { a: { x: 0, y: 0, ring: 0 }, b: { x: 100, y: 0, ring: 1 }, c: { x: 0, y: 80, ring: 1 } };
const to = { a: { x: -100, y: 0, ring: 1 }, b: { x: 0, y: 0, ring: 0 }, c: { x: -60, y: 60, ring: 1 }, d: { x: 90, y: 0, ring: 1 } };
const linear = (t: number) => t;
const standard = cssEase('cubic-bezier(0.2, 0, 0, 1)');

describe('travelMs', () => {
  it('uses the motion token and cuts under reduced motion', () => {
    expect(travelMs(SEAT_MORPH_MS, false)).toBe(320);
    expect(travelMs(320, true)).toBe(0);
    expect(travelMs(Number.NaN, false)).toBe(0);
    expect(travelMs(-5, false)).toBe(0);
  });
});

describe('startTravel', () => {
  it('is a cut (null) with no duration or when nothing that had a seat moves', () => {
    expect(startTravel(from, to, 0, 0)).toBeNull();
    expect(startTravel(from, { ...from }, 0, 320)).toBeNull();
    expect(startTravel({}, to, 0, 320)).toBeNull();
  });
  it('starts one morph when a seated track moves', () => {
    expect(startTravel(from, to, 1000, 320)).toEqual({ from, to, startedAt: 1000, durationMs: 320 });
  });
});

describe('travelFrame', () => {
  const started = startTravel(from, to, 1000, 320);
  if (!started) throw new Error('startTravel returned null for a moving re-seat');
  const travel = started;

  it('starts where tracks were and lands exactly on the new seats', () => {
    const start = travelFrame(travel, 1000, linear);
    expect(start.done).toBe(false);
    expect(start.seats.a).toEqual({ x: 0, y: 0, ring: 1 });
    expect(start.seats.d).toEqual(to.d); // no old seat: appears at its new seat
    const end = travelFrame(travel, 1320, linear);
    expect(end.done).toBe(true);
    expect(end.seats).toEqual(to);
    expect(travelFrame(travel, 99999, linear).seats).toEqual(to);
  });

  it('method 1 (eased straight line) agrees with method 2 (interpolateSeats at the eased progress) mid-way', () => {
    for (const ms of [40, 160, 280]) {
      const t = (ms) / 320;
      const viaFrame = travelFrame(travel, 1000 + ms, standard).seats;
      const direct = interpolateSeats(from, to, standard(t));
      for (const id of Object.keys(to)) {
        expect(viaFrame[id].x).toBeCloseTo(direct[id].x, 9);
        expect(viaFrame[id].y).toBeCloseTo(direct[id].y, 9);
      }
      // independent recompute for track b: start + (end - start) * eased progress
      expect(viaFrame.b.x).toBeCloseTo(100 + (0 - 100) * standard(t), 9);
    }
  });

  it('moves every track monotonically along its line with ease-standard (no overshoot)', () => {
    let last = -Infinity;
    for (let ms = 0; ms <= 320; ms += 16) {
      const ax = travelFrame(travel, 1000 + ms, standard).seats.a.x;
      const along = (0 - ax) / 100; // a goes 0 -> -100
      expect(along).toBeGreaterThanOrEqual(last - 1e-9);
      expect(along).toBeLessThanOrEqual(1 + 1e-9);
      last = along;
    }
  });

  it('treats a bad ease value as linear and progress outside the window as clamped', () => {
    expect(travelFrame(travel, 1160, () => Number.NaN).seats.b.x).toBeCloseTo(50, 9);
    expect(travelProgress(travel, 0)).toBe(0);
    expect(travelProgress({ ...travel, durationMs: 0 }, 1000)).toBe(1);
  });
});

describe('seatsNow', () => {
  it('reads where seated tracks are drawn now, skipping unseated or unplaced ones', () => {
    const nodes = [
      { id: 'a', x: 12, y: -4, seat: { x: 0, y: 0, ring: 0 } },
      { id: 'b', x: 5, y: 5 },
      { id: 'c', x: Number.NaN, y: 0, seat: { x: 1, y: 1, ring: 2 } },
    ];
    expect(seatsNow(nodes)).toEqual({ a: { x: 12, y: -4, ring: 0 } });
  });
});

describe('travelCamera', () => {
  const range = { min: 0.25, max: 4 };
  const fit = { x: 10, y: -6, k: 0.8 };

  it('Whole library always fits', () => {
    expect(travelCamera('library', fit, 2, range)).toBe(fit);
  });
  it('Neighbourhood keeps a closer reading zoom, centred on the new anchor', () => {
    expect(travelCamera('neighbourhood', fit, 2, range)).toEqual({ x: 0, y: 0, k: 2 });
    expect(travelCamera('neighbourhood', fit, 9, range)).toEqual({ x: 0, y: 0, k: 4 });
  });
  it('Neighbourhood zooms in to the fit when the fit is closer', () => {
    expect(travelCamera('neighbourhood', fit, 0.5, range)).toBe(fit);
    expect(travelCamera('neighbourhood', fit, Number.NaN, range)).toBe(fit);
  });
  it('no fit, no move', () => {
    expect(travelCamera('neighbourhood', null, 2, range)).toBeNull();
  });
  it('the new anchor is at the centre the camera aims at (seatTracks puts it at 0, 0)', () => {
    const { seats, anchor } = seatTracks(
      [{ id: 'p' }, { id: 'q' }, { id: 'r' }], [{ source: 'p', target: 'q', weight: 1 }, { source: 'q', target: 'r', weight: 1 }], 'q',
    );
    expect(anchor).toBe('q');
    expect(seats.q.x).toBeCloseTo(0, 9);
    expect(seats.q.y).toBeCloseTo(0, 9);
  });
});

describe('travel cues (GraphStyles DATA-170, MOT-065, MOT-073)', () => {
  it('records the former anchor as the previous anchor on each anchor change, and keeps it otherwise', () => {
    let prev: string | null = null;
    prev = previousAnchorAfter(prev, null, 'a');
    expect(prev).toBeNull();
    prev = previousAnchorAfter(prev, 'a', 'b');
    expect(prev).toBe('a');
    prev = previousAnchorAfter(prev, 'b', 'b');
    expect(prev).toBe('a');
    prev = previousAnchorAfter(prev, 'b', 'c');
    expect(prev).toBe('b');
    prev = previousAnchorAfter(prev, 'c', null);
    expect(prev).toBe('c');
  });

  const startPt = { x: 0, y: 0 }, endPt = { x: 100, y: 0 };

  it('plays the pulse once after the seats have moved and never loops', () => {
    const pulse = startTraversalPulse({ fromId: 'a', toId: 'b', hasLink: true, now: 1000, afterMs: SEAT_MORPH_MS, durationMs: 200, reducedMotion: false });
    expect(pulse).not.toBeNull();
    if (!pulse) return;
    expect(pulse.startsAt).toBe(1000 + SEAT_MORPH_MS);
    expect(traversalPulseFrame(pulse, 1000 + SEAT_MORPH_MS - 1, startPt, endPt, null, 9).state).toBe('waiting');
    expect(traversalPulseFrame(pulse, 1000 + SEAT_MORPH_MS + 100, startPt, endPt, null, 9).state).toBe('active');
    for (const later of [200, 201, 400, 2000, 20000]) {
      expect(traversalPulseFrame(pulse, pulse.startsAt + later, startPt, endPt, null, 9).state).toBe('done');
    }
  });

  it('draws no pulse and no animation under reduced motion', () => {
    expect(startTraversalPulse({ fromId: 'a', toId: 'b', hasLink: true, now: 1000, afterMs: SEAT_MORPH_MS, reducedMotion: true })).toBeNull();
    expect(resolvePolarDurationMs(true)).toBe(0);
    expect(travelMs(SEAT_MORPH_MS, true)).toBe(0);
    expect(startTravel(from, to, 1000, travelMs(SEAT_MORPH_MS, true))).toBeNull();
  });
});
