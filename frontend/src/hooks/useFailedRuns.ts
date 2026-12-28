import { useEffect, useState } from 'react';

export const FAILED_RUNS_URL = '/api/v1/jobs?limit=200';
export const FAILED_RUNS_WINDOW_MS = 24 * 60 * 60 * 1000;
// See ADR-094: five-minute poll; runs take minutes
export const FAILED_RUNS_POLL_MS = 5 * 60 * 1000;

const FAILED_STATUSES = new Set(['dead']);

const field = (job: object, key: string): unknown => Reflect.get(job, key);

const timeOf = (value: unknown): number | null => {
  if (typeof value !== 'string' || value === '') return null;
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? t : null;
};

// See ADR-094: null means unknown, never a made-up zero
export function countFailedRuns(jobs: unknown, now: number, windowMs: number = FAILED_RUNS_WINDOW_MS): number | null {
  if (!Array.isArray(jobs)) return null;
  const since = now - windowMs;
  let count = 0;
  const list: unknown[] = jobs;
  for (const job of list) {
    if (!job || typeof job !== 'object') continue;
    if (field(job, 'kind') !== 'scrape') continue;
    const status = field(job, 'status');
    if (typeof status !== 'string' || !FAILED_STATUSES.has(status)) continue;
    const at = timeOf(field(job, 'finished_at')) ?? timeOf(field(job, 'updated_at')) ?? timeOf(field(job, 'created_at'));
    if (at === null || at < since || at > now) continue;
    count += 1;
  }
  return count;
}

export type FailedRuns =
  | { state: 'loading' }
  | { state: 'known'; count: number }
  | { state: 'unknown' };

export function useFailedRuns(pollMs: number = FAILED_RUNS_POLL_MS): FailedRuns {
  const [result, setResult] = useState<FailedRuns>({ state: 'loading' });

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;

    const read = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const res = await fetch(FAILED_RUNS_URL, { signal: controller.signal });
        const count = res.ok ? countFailedRuns(await res.json(), Date.now()) : null;
        if (active) setResult(count === null ? { state: 'unknown' } : { state: 'known', count });
      } catch (error) {
        if (active && !(error instanceof DOMException && error.name === 'AbortError')) setResult({ state: 'unknown' });
      }
    };

    void read();
    const timer = window.setInterval(() => { void read(); }, pollMs);
    return () => {
      active = false;
      window.clearInterval(timer);
      controller?.abort();
    };
  }, [pollMs]);

  return result;
}
