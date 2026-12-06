/** @vitest-environment jsdom */
import { renderHook, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { countFailedRuns, useFailedRuns, FAILED_RUNS_URL, FAILED_RUNS_WINDOW_MS } from './useFailedRuns';

const NOW = Date.parse('2026-12-05T12:00:00+11:00');
const hoursAgo = (h: number) => new Date(NOW - h * 3600 * 1000).toISOString();

type FetchLike = (input: string) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;

const job = (over: Record<string, unknown>) => ({
  job_id: 'j', kind: 'scrape', status: 'succeeded', created_at: hoursAgo(1), updated_at: hoursAgo(1), finished_at: hoursAgo(1), ...over,
});

const JOBS = [
  job({ status: 'dead', finished_at: hoursAgo(2) }),
  job({ status: 'dead', finished_at: hoursAgo(23.9) }),
  job({ status: 'dead', finished_at: hoursAgo(24.1) }),
  job({ status: 'dead', finished_at: null, updated_at: hoursAgo(5) }),
  job({ status: 'dead', finished_at: null, updated_at: null, created_at: hoursAgo(30) }),
  job({ status: 'dead', kind: 'enrich', finished_at: hoursAgo(1) }),
  job({ status: 'succeeded', finished_at: hoursAgo(1) }),
  job({ status: 'running', finished_at: null }),
  job({ status: 'dead', finished_at: 'not a date', updated_at: 'nor this', created_at: '' }),
];

/** Second method: a plain filter over the same rule, written independently of the loop in countFailedRuns. */
const byFilter = (jobs: Array<Record<string, unknown>>) => jobs.filter((j) => {
  const t = [j.finished_at, j.updated_at, j.created_at].map((v) => (typeof v === 'string' ? Date.parse(v) : NaN)).find((v) => !Number.isNaN(v));
  return j.kind === 'scrape' && j.status === 'dead' && t !== undefined && NOW - t <= FAILED_RUNS_WINDOW_MS && t <= NOW;
}).length;

describe('countFailedRuns', () => {
  it('counts failed scrape runs in the last 24 hours, by two methods', () => {
    expect(countFailedRuns(JOBS, NOW)).toBe(3);
    expect(byFilter(JOBS)).toBe(3);
  });

  it('is zero for an empty list and null for an answer that is not a list', () => {
    expect(countFailedRuns([], NOW)).toBe(0);
    expect(countFailedRuns({ detail: 'error' }, NOW)).toBeNull();
    expect(countFailedRuns(null, NOW)).toBeNull();
  });

  it('skips entries that are not objects', () => {
    expect(countFailedRuns([null, 3, 'x', job({ status: 'dead' })], NOW)).toBe(1);
  });
});

describe('useFailedRuns', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('reads the jobs feed and reports the count', async () => {
    const fetchMock = vi.fn<FetchLike>().mockResolvedValue({ ok: true, json: async () => [job({ status: 'dead', finished_at: new Date().toISOString() })] });
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useFailedRuns(60_000));
    expect(result.current).toEqual({ state: 'loading' });
    await waitFor(() => expect(result.current).toEqual({ state: 'known', count: 1 }));
    expect(fetchMock.mock.calls[0][0]).toBe(FAILED_RUNS_URL);
  });

  it('is unknown when the API answers with an error', async () => {
    vi.stubGlobal('fetch', vi.fn<FetchLike>().mockResolvedValue({ ok: false, json: async () => ({}) }));
    const { result } = renderHook(() => useFailedRuns(60_000));
    await waitFor(() => expect(result.current).toEqual({ state: 'unknown' }));
  });

  it('is unknown when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn<FetchLike>().mockRejectedValue(new TypeError('Failed to fetch')));
    const { result } = renderHook(() => useFailedRuns(60_000));
    await waitFor(() => expect(result.current).toEqual({ state: 'unknown' }));
  });
});
