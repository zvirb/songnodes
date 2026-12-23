import React, { useEffect, useRef, useState } from 'react';
import type { GraphSeat } from '../styles/design-system/index';
import { cssEase, interpolateSeatsPolar, POLAR_GLIDE_EASE, POLAR_GLIDE_MS, polarGlideMs } from '../lib/graphLayout';

export const MAX_GRAPH_TRAIL_STEPS = 12, BREADCRUMB_COLLAPSE_THRESHOLD = 4;
export const POLAR_GLIDE_MIN_MS = 180, POLAR_GLIDE_MAX_MS = 250;
export const PULSE_TAIL_SPAN = 0.32, PULSE_TAIL_STEPS = 5;
const STILL_WORLD_PX = 0.5;

export interface Point2D { x: number; y: number }
export interface GraphTrailStep { id: string; title: string; artist: string; camelotKey?: string | null }
export type VisibleBreadcrumbSlot =
  | { kind: 'crumb'; step: GraphTrailStep; index: number; isCurrent: boolean }
  | { kind: 'collapse'; hiddenCount: number; firstHiddenIndex: number };
export interface PolarTravel {
  from: Record<string, GraphSeat>; to: Record<string, GraphSeat>;
  fromAnchor: string | null; toAnchor: string | null; startedAt: number; durationMs: number; ease: string;
}
export interface TraversalPulse { fromId: string; toId: string; startsAt: number; durationMs: number }
export interface PulseTailSegment { from: Point2D; to: Point2D; alpha: number }
export interface TraversalPulseFrame {
  state: 'waiting' | 'active' | 'done'; progress: number; head: Point2D | null; tangent: Point2D | null;
  chevron: [Point2D, Point2D, Point2D] | null; tailSegments: PulseTailSegment[];
}
export interface HistorySegmentSpec {
  fromId: string; toId: string; stepIndex: number; totalSegments: number;
  isLatest: boolean; directLink: boolean; alpha: number; screenWidth: number;
}
export interface GraphBreadcrumbTrailProps {
  steps: readonly GraphTrailStep[]; onSelectStep: (step: GraphTrailStep, index: number) => void;
  buildHref?: (trackId: string) => string; className?: string; style?: React.CSSProperties;
}

export function isReducedMotion(motionAttr?: string | null, prefersReduced?: boolean): boolean {
  return motionAttr === 'reduce' ? true : motionAttr === 'full' ? false : (prefersReduced ?? false);
}
export function readReducedMotion(): boolean {
  const attr = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-motion') : null;
  const prefers = typeof window !== 'undefined' ? (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false) : false;
  return isReducedMotion(attr, prefers);
}
export function resolvePolarDurationMs(reducedMotion: boolean, read?: (name: string) => number | undefined): number {
  if (reducedMotion) return 0;
  const raw = polarGlideMs(read);
  return !Number.isFinite(raw) || raw <= 0 ? 0 : Math.min(POLAR_GLIDE_MAX_MS, Math.max(POLAR_GLIDE_MIN_MS, raw));
}
export function startPolarTravel(
  from: Record<string, GraphSeat>, to: Record<string, GraphSeat>, now: number, durationMs: number,
  anchors: { fromAnchor?: string | null; toAnchor?: string | null } = {}, ease: string = POLAR_GLIDE_EASE,
): PolarTravel | null {
  if (!(durationMs > 0)) return null;
  const moves = Object.entries(to).some(([id, end]) => Boolean(from[id]) && Math.hypot(end.x - from[id].x, end.y - from[id].y) > STILL_WORLD_PX);
  return moves ? { from, to, fromAnchor: anchors.fromAnchor ?? null, toAnchor: anchors.toAnchor ?? null, startedAt: now, durationMs, ease } : null;
}
export function polarTravelFrame(travel: PolarTravel, now: number): { seats: Record<string, GraphSeat>; progress: number; done: boolean } {
  const raw = travel.durationMs > 0 ? (now - travel.startedAt) / travel.durationMs : 1;
  const progress = !Number.isFinite(raw) ? 1 : Math.min(1, Math.max(0, raw));
  return progress >= 1
    ? { seats: interpolateSeatsPolar(travel.from, travel.to, 1, travel.ease), progress: 1, done: true }
    : { seats: interpolateSeatsPolar(travel.from, travel.to, progress, travel.ease), progress, done: false };
}
export function pointOnEdgeCurve(start: Point2D, end: Point2D, control: Point2D | null, u: number): { point: Point2D; tangent: Point2D } {
  const t = Math.min(1, Math.max(0, Number.isFinite(u) ? u : 0));
  if (!control) {
    const dx = end.x - start.x, dy = end.y - start.y, len = Math.hypot(dx, dy);
    return { point: { x: start.x + dx * t, y: start.y + dy * t }, tangent: len > 1e-6 ? { x: dx / len, y: dy / len } : { x: 1, y: 0 } };
  }
  const inv = 1 - t, point = { x: inv * inv * start.x + 2 * inv * t * control.x + t * t * end.x, y: inv * inv * start.y + 2 * inv * t * control.y + t * t * end.y };
  let tx = 2 * inv * (control.x - start.x) + 2 * t * (end.x - control.x), ty = 2 * inv * (control.y - start.y) + 2 * t * (end.y - control.y), tLen = Math.hypot(tx, ty);
  if (tLen <= 1e-6) { tx = end.x - start.x; ty = end.y - start.y; tLen = Math.hypot(tx, ty); }
  return { point, tangent: tLen > 1e-6 ? { x: tx / tLen, y: ty / tLen } : { x: 1, y: 0 } };
}
export function computeEdgeChevron(start: Point2D, end: Point2D, control: Point2D | null, u: number, armLength: number): [Point2D, Point2D, Point2D] | null {
  if (!(armLength > 0) || Math.hypot(end.x - start.x, end.y - start.y) < 1e-4) return null;
  const { point: tip, tangent } = pointOnEdgeCurve(start, end, control, u), back = armLength * 0.85, spread = armLength * 0.65, nx = -tangent.y, ny = tangent.x;
  return [{ x: tip.x - tangent.x * back + nx * spread, y: tip.y - tangent.y * back + ny * spread }, tip, { x: tip.x - tangent.x * back - nx * spread, y: tip.y - tangent.y * back - ny * spread }];
}
export function startTraversalPulse(opts: {
  fromId: string | null; toId: string | null; hasLink: boolean; now: number; afterMs: number; durationMs?: number; reducedMotion: boolean;
}): TraversalPulse | null {
  if (opts.reducedMotion || !opts.hasLink || !opts.fromId || !opts.toId || opts.fromId === opts.toId) return null;
  const durationMs = opts.durationMs != null && Number.isFinite(opts.durationMs) && opts.durationMs > 0 ? opts.durationMs : POLAR_GLIDE_MS;
  return { fromId: opts.fromId, toId: opts.toId, startsAt: opts.now + Math.max(0, opts.afterMs || 0), durationMs };
}
export function traversalPulseFrame(
  pulse: TraversalPulse, now: number, start: Point2D, end: Point2D, control: Point2D | null, armLength: number, tailSpan = PULSE_TAIL_SPAN,
): TraversalPulseFrame {
  if (now < pulse.startsAt) return { state: 'waiting', progress: 0, head: null, tangent: null, chevron: null, tailSegments: [] };
  const raw = pulse.durationMs > 0 ? (now - pulse.startsAt) / pulse.durationMs : 1;
  if (!Number.isFinite(raw) || raw >= 1) return { state: 'done', progress: 1, head: null, tangent: null, chevron: null, tailSegments: [] };
  const eased = Math.min(1, Math.max(0, cssEase(POLAR_GLIDE_EASE)(Math.max(0, raw))));
  const { point: head, tangent } = pointOnEdgeCurve(start, end, control, eased), chevron = computeEdgeChevron(start, end, control, eased, armLength);
  const tailStart = Math.max(0, eased - Math.max(0.05, tailSpan)), tailSegments: PulseTailSegment[] = [];
  if (eased - tailStart > 1e-3) {
    for (let i = 0; i < PULSE_TAIL_STEPS; i += 1) {
      const u0 = tailStart + ((eased - tailStart) * i) / PULSE_TAIL_STEPS, u1 = tailStart + ((eased - tailStart) * (i + 1)) / PULSE_TAIL_STEPS;
      tailSegments.push({ from: pointOnEdgeCurve(start, end, control, u0).point, to: pointOnEdgeCurve(start, end, control, u1).point, alpha: +(0.2 + 0.8 * ((i + 1) / PULSE_TAIL_STEPS)).toFixed(3) });
    }
  }
  return { state: 'active', progress: eased, head, tangent, chevron, tailSegments };
}
const cleanPart = (val?: string | null): string => { const s = (val ?? '').trim(); return s && s !== '–' ? s : ''; };
export function formatTrailStepLabel(step: Pick<GraphTrailStep, 'id' | 'title' | 'artist'>): string {
  const artist = cleanPart(step.artist), title = cleanPart(step.title);
  return artist && title ? `${artist} – ${title}` : (title || artist || step.id);
}
export function pushGraphTrail(trail: readonly GraphTrailStep[], step: GraphTrailStep, maxSteps = MAX_GRAPH_TRAIL_STEPS): GraphTrailStep[] {
  const id = step.id.trim();
  if (!id) return [...trail];
  const limit = Math.max(1, Math.floor(maxSteps)), normalized: GraphTrailStep = { ...step, id };
  if (trail.length > 0 && trail[trail.length - 1].id === id) return [...trail.slice(0, -1), normalized];
  const next = [...trail, normalized];
  return next.length > limit ? next.slice(next.length - limit) : next;
}
export function jumpToGraphTrail(trail: readonly GraphTrailStep[], target: number | string): GraphTrailStep[] {
  if (typeof target === 'number') return !Number.isInteger(target) || target < 0 || target >= trail.length ? [...trail] : trail.slice(0, target + 1);
  for (let i = trail.length - 1; i >= 0; i -= 1) if (trail[i].id === target) return trail.slice(0, i + 1);
  return [...trail];
}
export function visibleBreadcrumbSlots(steps: readonly GraphTrailStep[], expanded: boolean, collapseThreshold = BREADCRUMB_COLLAPSE_THRESHOLD): VisibleBreadcrumbSlot[] {
  if (steps.length === 0) return [];
  if (expanded || steps.length <= Math.max(3, collapseThreshold)) return steps.map((step, index) => ({ kind: 'crumb', step, index, isCurrent: index === steps.length - 1 }));
  const lastIdx = steps.length - 1;
  return [
    { kind: 'crumb', step: steps[0], index: 0, isCurrent: false },
    { kind: 'collapse', hiddenCount: steps.length - 3, firstHiddenIndex: 1 },
    { kind: 'crumb', step: steps[lastIdx - 1], index: lastIdx - 1, isCurrent: false },
    { kind: 'crumb', step: steps[lastIdx], index: lastIdx, isCurrent: true },
  ];
}
export function buildHistoryPolylineSegments(
  steps: readonly Pick<GraphTrailStep, 'id'>[], seatedIds: ReadonlySet<string>, hasLink: (fromId: string, toId: string) => boolean,
): HistorySegmentSpec[] {
  const seated: string[] = [];
  for (const step of steps) if (seatedIds.has(step.id) && seated[seated.length - 1] !== step.id) seated.push(step.id);
  if (seated.length < 2) return [];
  const totalSegments = seated.length - 1;
  return seated.slice(0, -1).map((fromId, i) => ({
    fromId, toId: seated[i + 1], stepIndex: i, totalSegments, isLatest: i === totalSegments - 1,
    directLink: hasLink(fromId, seated[i + 1]), alpha: totalSegments === 1 ? 1 : +(0.6 + 0.4 * (i / (totalSegments - 1))).toFixed(3), screenWidth: i === totalSegments - 1 ? 3.5 : 3,
  }));
}

const stopCanvasEvent = (e: React.SyntheticEvent) => e.stopPropagation();
const defaultTrackHref = (trackId: string): string => {
  if (typeof window === 'undefined') return `/graph?track=${encodeURIComponent(trackId)}`;
  const params = new URLSearchParams(window.location.search);
  params.set('track', trackId);
  return `${window.location.pathname || '/graph'}?${params.toString()}`;
};

export const GraphBreadcrumbTrail: React.FC<GraphBreadcrumbTrailProps> = ({ steps, onSelectStep, buildHref = defaultTrackHref, className = '', style }) => {
  const trailKey = steps.map((s) => s.id).join('|');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null), listRef = useRef<HTMLOListElement>(null);
  const crumbRefs = useRef<Map<number, HTMLAnchorElement>>(new Map()), pendingFocusRef = useRef<number | null>(null);
  const expanded = expandedKey === trailKey, hasSteps = steps.length > 0;

  useEffect(() => {
    const el = navRef.current;
    if (!hasSteps || !el) return undefined;
    const stop = (ev: Event) => ev.stopPropagation();
    const events = ['mousedown', 'touchstart', 'wheel', 'dblclick'] as const;
    events.forEach((evt) => el.addEventListener(evt, stop));
    return () => { events.forEach((evt) => el.removeEventListener(evt, stop)); };
  }, [hasSteps]);

  useEffect(() => {
    if (!expanded || pendingFocusRef.current === null) return;
    const targetIdx = pendingFocusRef.current;
    pendingFocusRef.current = null;
    crumbRefs.current.get(targetIdx)?.focus();
  }, [expanded]);

  if (steps.length === 0) return null;
  const handleControlKeyDown = (e: React.KeyboardEvent<HTMLElement>, step?: GraphTrailStep, index?: number) => {
    if (e.key === ' ' && step !== undefined && index !== undefined) {
      e.preventDefault(); e.stopPropagation(); onSelectStep(step, index);
      return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const controls = Array.from(listRef.current?.querySelectorAll<HTMLElement>('a, button') ?? []);
    const active = controls.indexOf(e.currentTarget);
    if (controls.length === 0 || active < 0) return;
    e.preventDefault(); e.stopPropagation();
    const nextIdx = e.key === 'Home' ? 0 : e.key === 'End' ? controls.length - 1 : (active + (e.key === 'ArrowRight' ? 1 : -1) + controls.length) % controls.length;
    controls[nextIdx]?.focus();
  };

  return (
    <nav ref={navRef} className={['sn-breadcrumbs', 'sn-breadcrumbs--trail', className].filter(Boolean).join(' ')} aria-label="Navigation trail" style={style}>
      <span className="sn-breadcrumbs__caption" aria-hidden="true">Navigation trail</span>
      <ol ref={listRef} className="sn-breadcrumbs__list">
        {visibleBreadcrumbSlots(steps, expanded).map((slot) => {
          if (slot.kind === 'collapse') {
            return (
              <li key="collapse" className="sn-breadcrumbs__item" data-collapse="">
                <button type="button" className="sn-breadcrumbs__collapse" aria-label={`Show ${slot.hiddenCount} more ${slot.hiddenCount === 1 ? 'level' : 'levels'}`}
                  onPointerDown={stopCanvasEvent} onWheel={stopCanvasEvent} onKeyDown={(e) => handleControlKeyDown(e)}
                  onClick={(e) => { e.stopPropagation(); pendingFocusRef.current = slot.firstHiddenIndex; setExpandedKey(trailKey); }}>…</button>
              </li>
            );
          }
          const label = formatTrailStepLabel(slot.step);
          if (slot.isCurrent) return <li key={`${slot.step.id}-${slot.index}`} className="sn-breadcrumbs__item"><span className="sn-breadcrumbs__current" aria-current="page" title={label}>{label}</span></li>;
          return (
            <li key={`${slot.step.id}-${slot.index}`} className="sn-breadcrumbs__item">
              <a ref={(el) => { if (el) crumbRefs.current.set(slot.index, el); else crumbRefs.current.delete(slot.index); }}
                className="sn-link sn-m-graph" href={buildHref(slot.step.id)} title={label}
                onPointerDown={stopCanvasEvent} onWheel={stopCanvasEvent}
                onClick={(e) => { e.stopPropagation(); if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); onSelectStep(slot.step, slot.index); } }}
                onKeyDown={(e) => handleControlKeyDown(e, slot.step, slot.index)}>{label}</a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default GraphBreadcrumbTrail;
