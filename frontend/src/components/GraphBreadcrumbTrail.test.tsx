/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { POLAR_GLIDE_EASE, POLAR_GLIDE_MS } from '../lib/graphLayout';
import {
  BREADCRUMB_COLLAPSE_THRESHOLD,
  GraphBreadcrumbTrail,
  MAX_GRAPH_TRAIL_STEPS,
  buildHistoryPolylineSegments,
  computeEdgeChevron,
  formatTrailStepLabel,
  isReducedMotion,
  jumpToGraphTrail,
  pointOnEdgeCurve,
  polarTravelFrame,
  pushGraphTrail,
  readReducedMotion,
  resolvePolarDurationMs,
  startPolarTravel,
  startTraversalPulse,
  traversalPulseFrame,
  visibleBreadcrumbSlots,
  type GraphTrailStep,
} from './GraphBreadcrumbTrail';

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('data-motion');
});

const step = (id: string, artist: string, title: string, camelotKey: string | null = '8A'): GraphTrailStep => ({
  id,
  artist,
  title,
  camelotKey,
});

const TRAIL_FOUR: GraphTrailStep[] = [
  step('trk-1', 'Bicep', 'Glue', '8A'),
  step('trk-2', 'Overmono', 'So U Kno', '9A'),
  step('trk-3', 'Interplanetary Criminal', 'Slow Burner', '9B'),
  step('trk-4', 'Sammy Virji', 'If U Need It', '10B'),
];

const TRAIL_SIX: GraphTrailStep[] = [
  ...TRAIL_FOUR,
  step('trk-5', 'Joy Orbison', 'flight fm', '7A'),
  step('trk-6', 'Four Tet', 'Baby', '8A'),
];

describe('GraphBreadcrumbTrail component', () => {
  it('renders nothing when the trail is empty', () => {
    const noop = vi.fn<(s: GraphTrailStep, idx: number) => void>();
    const { container } = render(<GraphBreadcrumbTrail steps={[]} onSelectStep={noop} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders visited steps as links and marks only the active track with aria-current="page"', () => {
    const noop = vi.fn<(s: GraphTrailStep, idx: number) => void>();
    render(<GraphBreadcrumbTrail steps={TRAIL_FOUR.slice(0, 3)} onSelectStep={noop} />);
    const nav = screen.getByRole('navigation', { name: 'Navigation trail' });
    expect(nav.classList.contains('sn-breadcrumbs')).toBe(true);
    expect(nav.classList.contains('sn-breadcrumbs--trail')).toBe(true);
    expect(nav.querySelector('.sn-breadcrumbs__caption')?.textContent).toBe('Navigation trail');

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0].textContent).toBe('Bicep – Glue');
    expect(links[0].getAttribute('title')).toBe('Bicep – Glue');
    expect(links[0].getAttribute('href')).toContain('track=trk-1');
    expect(links[0].classList.contains('sn-link')).toBe(true);
    expect(links[0].classList.contains('sn-m-graph')).toBe(true);
    expect(links[1].textContent).toBe('Overmono – So U Kno');

    const current = nav.querySelector('.sn-breadcrumbs__current');
    expect(current?.textContent).toBe('Interplanetary Criminal – Slow Burner');
    expect(current?.getAttribute('aria-current')).toBe('page');
    expect(current?.tagName).toBe('SPAN');
  });

  it('navigates back to an earlier crumb on click and isolates canvas pointer/wheel events', () => {
    const onSelectStep = vi.fn<(s: GraphTrailStep, idx: number) => void>();
    const onCanvasEvent = vi.fn<() => void>();
    render(
      <div role="presentation" onPointerDown={onCanvasEvent} onWheel={onCanvasEvent} onClick={onCanvasEvent}>
        <GraphBreadcrumbTrail steps={TRAIL_FOUR} onSelectStep={onSelectStep} />
      </div>,
    );
    const secondCrumb = screen.getByRole('link', { name: 'Overmono – So U Kno' });
    fireEvent.pointerDown(secondCrumb);
    fireEvent.wheel(secondCrumb);
    fireEvent.click(secondCrumb);

    expect(onSelectStep).toHaveBeenCalledTimes(1);
    expect(onSelectStep).toHaveBeenCalledWith(TRAIL_FOUR[1], 1);
    expect(onCanvasEvent).not.toHaveBeenCalled();

    fireEvent.click(secondCrumb, { ctrlKey: true });
    expect(onSelectStep).toHaveBeenCalledTimes(1);
  });

  it('collapses middle crumbs past 4 levels and moves keyboard focus to the first revealed crumb on expand', () => {
    expect(BREADCRUMB_COLLAPSE_THRESHOLD).toBe(4);
    const noop = vi.fn<(s: GraphTrailStep, idx: number) => void>();
    const { rerender } = render(<GraphBreadcrumbTrail steps={TRAIL_SIX} onSelectStep={noop} />);

    expect(screen.queryByRole('link', { name: 'Overmono – So U Kno' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Interplanetary Criminal – Slow Burner' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Bicep – Glue' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Joy Orbison – flight fm' })).toBeTruthy();
    expect(screen.getByText('Four Tet – Baby').getAttribute('aria-current')).toBe('page');

    const collapseBtn = screen.getByRole('button', { name: 'Show 3 more levels' });
    fireEvent.click(collapseBtn);

    expect(screen.queryByRole('button', { name: /Show .* more/ })).toBeNull();
    const firstRevealed = screen.getByRole('link', { name: 'Overmono – So U Kno' });
    expect(firstRevealed).toBeTruthy();
    expect(document.activeElement).toBe(firstRevealed);
    expect(screen.getAllByRole('link')).toHaveLength(5);

    rerender(<GraphBreadcrumbTrail steps={TRAIL_SIX.slice(0, 5)} onSelectStep={noop} />);
    expect(screen.getByRole('button', { name: 'Show 2 more levels' })).toBeTruthy();
  });

  it('supports Space activation and ArrowLeft / ArrowRight / Home / End keyboard traversal', () => {
    const onSelectStep = vi.fn<(s: GraphTrailStep, idx: number) => void>();
    render(<GraphBreadcrumbTrail steps={TRAIL_FOUR} onSelectStep={onSelectStep} />);

    const links = screen.getAllByRole('link');
    links[0].focus();
    expect(document.activeElement).toBe(links[0]);

    fireEvent.keyDown(links[0], { key: 'ArrowRight' });
    expect(document.activeElement).toBe(links[1]);

    fireEvent.keyDown(links[1], { key: 'End' });
    expect(document.activeElement).toBe(links[2]);

    fireEvent.keyDown(links[2], { key: 'Home' });
    expect(document.activeElement).toBe(links[0]);

    fireEvent.keyDown(links[0], { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(links[2]);

    fireEvent.keyDown(links[2], { key: ' ' });
    expect(onSelectStep).toHaveBeenCalledWith(TRAIL_FOUR[2], 2);
  });
});

describe('history trail state reducer and polyline helpers', () => {
  it('formats labels cleanly with missing fields or placeholder en-dashes', () => {
    expect(formatTrailStepLabel({ id: 'a', artist: 'Bicep', title: 'Glue' })).toBe('Bicep – Glue');
    expect(formatTrailStepLabel({ id: 'b', artist: '–', title: 'Untitled' })).toBe('Untitled');
    expect(formatTrailStepLabel({ id: 'c', artist: 'Burial', title: '' })).toBe('Burial');
    expect(formatTrailStepLabel({ id: 'fallback-id', artist: '', title: '–' })).toBe('fallback-id');
  });

  it('pushes steps, deduplicates consecutive visits, caps history length, and rewinds on jump', () => {
    let trail: GraphTrailStep[] = [];
    for (let i = 0; i < MAX_GRAPH_TRAIL_STEPS + 3; i += 1) {
      trail = pushGraphTrail(trail, step(`t-${i}`, `Artist ${i}`, `Track ${i}`));
    }
    expect(trail).toHaveLength(MAX_GRAPH_TRAIL_STEPS);
    expect(trail[0].id).toBe('t-3');
    expect(trail[trail.length - 1].id).toBe(`t-${MAX_GRAPH_TRAIL_STEPS + 2}`);

    const updated = pushGraphTrail(trail, step(`t-${MAX_GRAPH_TRAIL_STEPS + 2}`, 'Updated Artist', 'Updated Track'));
    expect(updated).toHaveLength(MAX_GRAPH_TRAIL_STEPS);
    expect(updated[updated.length - 1].artist).toBe('Updated Artist');

    expect(pushGraphTrail(updated, step('   ', 'Blank', 'Id'))).toEqual(updated);
    expect(jumpToGraphTrail(TRAIL_FOUR, 1).map((s) => s.id)).toEqual(['trk-1', 'trk-2']);
    expect(jumpToGraphTrail(TRAIL_FOUR, 'trk-3').map((s) => s.id)).toEqual(['trk-1', 'trk-2', 'trk-3']);
    expect(jumpToGraphTrail(TRAIL_FOUR, 99)).toEqual(TRAIL_FOUR);
    expect(jumpToGraphTrail(TRAIL_FOUR, 'missing')).toEqual(TRAIL_FOUR);
    expect(visibleBreadcrumbSlots([], false)).toEqual([]);
  });

  it('builds persistent history polyline segments across seated tracks with >= 3px screen width and recency alpha', () => {
    const seated = new Set(['trk-1', 'trk-2', 'trk-4']);
    const edges = new Set(['trk-1|trk-2']);
    const segs = buildHistoryPolylineSegments(
      TRAIL_FOUR,
      seated,
      (a, b) => edges.has(a < b ? `${a}|${b}` : `${b}|${a}`),
    );
    expect(segs).toHaveLength(2);
    expect(segs[0]).toMatchObject({ fromId: 'trk-1', toId: 'trk-2', directLink: true, isLatest: false, screenWidth: 3 });
    expect(segs[1]).toMatchObject({ fromId: 'trk-2', toId: 'trk-4', directLink: false, isLatest: true, screenWidth: 3.5, alpha: 1 });
    expect(segs[1].alpha).toBeGreaterThan(segs[0].alpha);
    expect(buildHistoryPolylineSegments(TRAIL_FOUR.slice(0, 1), seated, () => true)).toEqual([]);
  });
});

describe('polar glide, reduced motion, and directional traversal pulse helpers', () => {
  it('respects html[data-motion] override and prefers-reduced-motion for 180-250ms polar glide duration', () => {
    expect(isReducedMotion('reduce', false)).toBe(true);
    expect(isReducedMotion('full', true)).toBe(false);
    expect(isReducedMotion(null, true)).toBe(true);
    expect(isReducedMotion(null, false)).toBe(false);

    document.documentElement.setAttribute('data-motion', 'reduce');
    expect(readReducedMotion()).toBe(true);
    expect(resolvePolarDurationMs(readReducedMotion())).toBe(0);

    document.documentElement.setAttribute('data-motion', 'full');
    expect(readReducedMotion()).toBe(false);
    expect(resolvePolarDurationMs(false, () => undefined)).toBe(POLAR_GLIDE_MS);
    expect(resolvePolarDurationMs(false, () => 120)).toBe(180);
    expect(resolvePolarDurationMs(false, () => 340)).toBe(250);
    expect(resolvePolarDurationMs(false, () => 0)).toBe(0);
  });

  it('progresses polar seat travel along shortest orbital arcs and lands exactly on target seats', () => {
    const r = 100;
    const a0 = (165 * Math.PI) / 180;
    const a1 = (-165 * Math.PI) / 180;
    const from = {
      prevAnchor: { x: 0, y: 0, ring: 0 },
      nextAnchor: { x: 98.6, y: 0, ring: 1 },
      orb: { x: r * Math.cos(a0), y: r * Math.sin(a0), ring: 1 },
    };
    const to = {
      prevAnchor: { x: -98.6, y: 0, ring: 1 },
      nextAnchor: { x: 0, y: 0, ring: 0 },
      orb: { x: r * Math.cos(a1), y: r * Math.sin(a1), ring: 1 },
    };

    expect(startPolarTravel(from, to, 1000, 0)).toBeNull();
    expect(startPolarTravel(from, from, 1000, 200)).toBeNull();

    const travel = startPolarTravel(from, to, 1000, 200, { fromAnchor: 'prevAnchor', toAnchor: 'nextAnchor' });
    if (!travel) throw new Error('expected polar travel');
    expect(travel.ease).toBe(POLAR_GLIDE_EASE);

    const mid = polarTravelFrame(travel, 1100);
    expect(mid.done).toBe(false);
    expect(Math.hypot(mid.seats.orb.x, mid.seats.orb.y)).toBeCloseTo(100, 3);
    expect(mid.seats.orb.x).toBeLessThan(-90);
    expect(mid.seats.nextAnchor.x).toBeLessThan(49.3);

    const end = polarTravelFrame(travel, 1200);
    expect(end.done).toBe(true);
    expect(end.seats).toEqual(to);
  });

  it('runs a one-shot directional chevron and stepped gradient pulse after seat glide only when linked and motion is on', () => {
    expect(startTraversalPulse({ fromId: 'a', toId: 'b', hasLink: true, now: 500, afterMs: 200, reducedMotion: true })).toBeNull();
    expect(startTraversalPulse({ fromId: 'a', toId: 'b', hasLink: false, now: 500, afterMs: 200, reducedMotion: false })).toBeNull();
    expect(startTraversalPulse({ fromId: 'a', toId: 'a', hasLink: true, now: 500, afterMs: 200, reducedMotion: false })).toBeNull();

    const pulse = startTraversalPulse({ fromId: 'a', toId: 'b', hasLink: true, now: 500, afterMs: 200, durationMs: 200, reducedMotion: false });
    if (!pulse) throw new Error('expected traversal pulse');
    expect(pulse).toEqual({ fromId: 'a', toId: 'b', startsAt: 700, durationMs: 200 });

    const startPt = { x: -98.6, y: 0 };
    const endPt = { x: 0, y: 0 };
    expect(traversalPulseFrame(pulse, 650, startPt, endPt, null, 9).state).toBe('waiting');

    const active = traversalPulseFrame(pulse, 800, startPt, endPt, { x: -49.3, y: 20 }, 9);
    expect(active.state).toBe('active');
    if (!active.chevron || !active.tangent) throw new Error('expected active chevron and tangent');
    const [leftWing, tip, rightWing] = active.chevron;
    const wingMidX = (leftWing.x + rightWing.x) / 2;
    const wingMidY = (leftWing.y + rightWing.y) / 2;
    const forwardDot = (tip.x - wingMidX) * active.tangent.x + (tip.y - wingMidY) * active.tangent.y;
    expect(forwardDot).toBeGreaterThan(0);
    expect(active.tailSegments.length).toBeGreaterThan(0);
    expect(active.tailSegments[active.tailSegments.length - 1].alpha).toBe(1);
    expect(active.tailSegments[0].alpha).toBeLessThan(1);

    expect(traversalPulseFrame(pulse, 900, startPt, endPt, null, 9).state).toBe('done');
    expect(computeEdgeChevron({ x: 0, y: 0 }, { x: 0, y: 0 }, null, 0.5, 8)).toBeNull();
    expect(pointOnEdgeCurve({ x: 0, y: 0 }, { x: 10, y: 0 }, null, 0.5).point).toEqual({ x: 5, y: 0 });
  });
});
