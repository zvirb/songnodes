// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, cleanup } from '@testing-library/react';
import { mapJobsToTelemetry, mapOutboxToStages, mapJobsToWorkers, mapScrapeRuns, mapPipelineStages, usePipelineTelemetry } from './usePipelineTelemetry';
import { JobResponse, OutboxStatusResponse } from '../../utils/dataLoaderUtils';
import { api } from '../../services/api';

vi.mock('../../services/api', () => ({
  api: {
    get: vi.fn<(...args: unknown[]) => Promise<{ data: unknown }>>(),
  },
}));

const makeScrapeJob = (id: string, query: string, status: JobResponse['status'] = 'succeeded'): JobResponse => ({
  job_id: id,
  kind: 'scrape',
  idempotency_key: `key-${id}`,
  status,
  attempts: 1,
  max_attempts: 3,
  run_after: '2026-12-05T00:00:00Z',
  started_at: '2026-12-05T00:00:05Z',
  finished_at: status === 'running' ? null : '2026-12-05T00:01:05Z',
  last_error: null,
  payload: { source: '1001tracklists', search_query: query },
  result: status === 'succeeded' ? { bronze_playlists: 1, bronze_tracks: 18 } : null,
  created_at: '2026-12-05T00:00:00Z',
  updated_at: '2026-12-05T00:01:05Z',
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('usePipelineTelemetry mappers', () => {
  it('mapJobsToTelemetry computes correct totals', () => {
    const jobs = [
      { status: 'succeeded', kind: 'scrape', finished_at: new Date().toISOString() },
      { status: 'succeeded', kind: 'scrape', finished_at: new Date().toISOString() },
      { status: 'queued', kind: 'scrape' },
      { status: 'running', kind: 'scrape' },
      { status: 'running', kind: 'enrich' },
      { status: 'dead', kind: 'scrape' },
    ] as unknown as JobResponse[];

    const t = mapJobsToTelemetry(jobs);
    expect(t.itemsProcessed).toBe(2);
    expect(t.itemsRemaining).toBe(3);
    expect(t.errorCount).toBe(1);
    expect(t.activeWorkers).toBe(2);
    expect(t.throughputRate).toBe(2 / 15);
  });

  it('mapOutboxToStages handles empty data without inventing progress', () => {
    const outbox: OutboxStatusResponse = { consumers: [], dead_letters: 0, projection: {} };
    const stages = mapOutboxToStages(outbox);

    const silver = stages.find(s => s.id === 'silver')!;
    expect(silver.state).toBe('waiting');
    expect(silver.total).toBe(0);
    expect(stages.find(s => s.id === 'bronze')!.state).toBe('waiting');
  });

  it('mapScrapeRuns flags a finished scrape that saved nothing', () => {
    const base = { kind: 'scrape', attempts: 1, max_attempts: 3, idempotency_key: 'k', run_after: '', last_error: null, updated_at: '' };
    const runs = mapScrapeRuns([
      { ...base, job_id: 'd', kind: 'projection_consume', status: 'succeeded', payload: {}, created_at: '2026-10-27T09:31:00Z', started_at: null, finished_at: null, result: {} },
      { ...base, job_id: 'c', status: 'running', payload: { source: 'mixesdb', search_query: 'x' }, created_at: '2026-10-27T09:30:00Z', started_at: '2026-10-27T09:30:00Z', finished_at: null, result: null },
      { ...base, job_id: 'b', status: 'succeeded', payload: { source: 'mixesdb', search_query: 'Eric Prydz Opus' }, created_at: '2026-10-27T09:20:00Z', started_at: '2026-10-27T09:20:00Z', finished_at: '2026-10-27T09:22:00Z',
        result: { bronze_playlists: 2, bronze_tracks: 31 } },
      { ...base, job_id: 'a', status: 'succeeded', payload: { source: 'mixesdb', search_query: 'Deadmau5 Strobe' }, created_at: '2026-10-27T09:12:13Z', started_at: '2026-10-27T09:12:13Z', finished_at: '2026-10-27T09:17:28Z',
        result: { found_nothing: true, bronze_playlists: 0, bronze_tracks: 0, scraper: { duration_seconds: 315.07 } } },
    ] as unknown as JobResponse[]);
    expect(runs.map(r => [r.id, r.state])).toEqual([['c', 'running'], ['b', 'done'], ['a', 'found_nothing']]);
    expect(runs[2].seconds).toBeCloseTo(315.07);
    expect(runs[1].tracks).toBe(31);
  });

  it('mapPipelineStages reports a stalled consumer and a scrape that found nothing', () => {
    const now = new Date('2026-10-27T09:36:00Z').getTime();
    const outbox: OutboxStatusResponse = {
      consumers: [
        { consumer: 'graph_projection', backlog: 15, updated_at: '2026-10-27T03:44:02Z' },
        { consumer: 'projection_tracks', backlog: 0, updated_at: '2026-10-27T09:29:58Z' },
      ],
      dead_letters: 0,
      projection: { missing: 32, extra: 0, stale: 3, source_total: 35, projection_total: 3 },
    };
    const runs = mapScrapeRuns([{ job_id: 'a', kind: 'scrape', status: 'succeeded', payload: { search_query: 'Deadmau5 Strobe' }, created_at: '2026-10-27T09:12:13Z', finished_at: '2026-10-27T09:17:28Z', result: { found_nothing: true } } as unknown as JobResponse]);
    const byId = Object.fromEntries(mapPipelineStages(outbox, runs, now).map(s => [s.id, s]));
    expect(byId.bronze.state).toBe('warning');
    expect(byId.bronze.detail).toContain('found nothing');
    expect(byId.silver.state).toBe('done');
    // See ADR-051: outbox consumer updated_at reflects last handled event, not poll time
    expect(byId.silver.detail).toMatch(/^Up to date, last change handled /);
    expect(byId.gold.state).toBe('failed');
    expect(byId.gold.detail).toContain('Stalled');
    expect(byId.serving.state).toBe('warning');
    expect([byId.serving.done, byId.serving.total]).toEqual([3, 35]);
  });

  it('mapJobsToWorkers correctly creates worker health lists', () => {
    const now = new Date();
    const jobs = [
      { status: 'succeeded', kind: 'scrape', payload: { source: '1001tracklists' }, finished_at: now.toISOString() },
      { status: 'succeeded', kind: 'scrape', payload: { source: '1001tracklists' }, finished_at: now.toISOString() },
      { status: 'dead', kind: 'scrape', payload: { source: '1001tracklists' } },
      { status: 'running', kind: 'enrich', payload: { source: 'spotify' }, search_query: 'test' },
      { status: 'running', kind: 'projection_consume', payload: {} },
    ] as unknown as JobResponse[];

    const workers = mapJobsToWorkers(jobs);
    expect(workers.length).toBe(3);

    const w1 = workers.find(w => w.name === '1001tracklists worker');
    expect(w1).toBeDefined();
    expect(w1?.successRate).toBeCloseTo(66.67, 1);

    const w2 = workers.find(w => w.name === 'spotify worker');
    expect(w2).toBeDefined();
    expect(w2?.status).toBe('running');

    const noSourceWorker = workers.find(w => w.kind === 'projection_consume');
    expect(noSourceWorker?.name).toBe('');
    expect(noSourceWorker?.activeTarget).toBeUndefined();
  });
});

describe('usePipelineTelemetry hook', () => {
  beforeEach(() => {
    // See ADR-051: avoid over-mocking timers/hooks that would infinite-loop startPolling
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('fetches data successfully initially', async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url.includes('/jobs')) return Promise.resolve({ data: [] });
      if (url.includes('/outbox')) return Promise.resolve({ data: { consumers: [], dead_letters: 0, projection: {} } });
      return Promise.reject(new Error('Unknown url'));
    });

    const { result } = renderHook(() => usePipelineTelemetry());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.isRunsLoading).toBe(true);
    expect(result.current.hasLoadedRuns).toBe(false);
    expect(result.current.source).toBe('unavailable');

    await vi.waitFor(() => {
      if (result.current.isLoading) throw new Error('still loading');
    }, { timeout: 1000 });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isRunsLoading).toBe(false);
    expect(result.current.hasLoadedRuns).toBe(true);
    expect(result.current.source).toBe('live');
    expect(result.current.error).toBeNull();
    expect(result.current.runsError).toBeNull();
  });

  it('handles api errors gracefully initially', async () => {
    vi.mocked(api.get).mockRejectedValue(new Error('API Error'));

    const { result } = renderHook(() => usePipelineTelemetry());

    await vi.waitFor(() => {
      if (result.current.isLoading) throw new Error('still loading');
    }, { timeout: 1000 });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isRunsLoading).toBe(false);
    expect(result.current.hasLoadedRuns).toBe(false);
    expect(result.current.source).toBe('unavailable');
    expect(result.current.error).toBe('API Error');
    expect(result.current.runsError).toBe('API Error');
  });

  it('publishes scrapeRuns immediately when jobs endpoints answer while outbox/status is still pending', async () => {
    const outboxDeferred = deferred<{ data: OutboxStatusResponse }>();
    const scrapeJobs = [makeScrapeJob('run-1', 'Bicep Glue'), makeScrapeJob('run-2', 'Fred again', 'running')];

    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/jobs?kind=scrape&limit=50') return Promise.resolve({ data: scrapeJobs });
      if (url === '/jobs?limit=200') return Promise.resolve({ data: scrapeJobs });
      if (url === '/outbox/status') return outboxDeferred.promise;
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    });

    const { result } = renderHook(() => usePipelineTelemetry());

    await vi.waitFor(() => {
      expect(result.current.isRunsLoading).toBe(false);
      expect(result.current.hasLoadedRuns).toBe(true);
      expect(result.current.scrapeRuns).toHaveLength(2);
    }, { timeout: 1000 });

    expect(result.current.source).toBe('live');
    expect(result.current.isLoading).toBe(true);

    outboxDeferred.resolve({ data: { consumers: [], dead_letters: 0, projection: {} } });

    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.stages).toHaveLength(4);
    }, { timeout: 1000 });
  });

  it('seeds scrapeRuns from /jobs?limit=200 if /jobs?kind=scrape&limit=50 is slower and updates when scrape query finishes', async () => {
    const scrapeDeferred = deferred<{ data: JobResponse[] }>();
    const outboxDeferred = deferred<{ data: OutboxStatusResponse }>();
    const initialRun = makeScrapeJob('run-1', 'Bicep Glue');
    const fullRuns = [initialRun, makeScrapeJob('run-2', 'Overmono Good Lies')];

    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/jobs?limit=200') return Promise.resolve({ data: [initialRun] });
      if (url === '/jobs?kind=scrape&limit=50') return scrapeDeferred.promise;
      if (url === '/outbox/status') return outboxDeferred.promise;
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    });

    const { result } = renderHook(() => usePipelineTelemetry());

    await vi.waitFor(() => {
      expect(result.current.isRunsLoading).toBe(false);
      expect(result.current.hasLoadedRuns).toBe(true);
      expect(result.current.scrapeRuns.map(r => r.id)).toEqual(['run-1']);
    }, { timeout: 1000 });

    scrapeDeferred.resolve({ data: fullRuns });
    outboxDeferred.resolve({ data: { consumers: [], dead_letters: 0, projection: {} } });

    await vi.waitFor(() => {
      expect(result.current.scrapeRuns.map(r => r.id)).toEqual(['run-1', 'run-2']);
      expect(result.current.isLoading).toBe(false);
    }, { timeout: 1000 });
  });

  it('keeps isRunsLoading true when /jobs?limit=200 has only housekeeping jobs while /jobs?kind=scrape&limit=50 is pending', async () => {
    const scrapeDeferred = deferred<{ data: JobResponse[] }>();
    const housekeepingOnly: JobResponse[] = [
      {
        job_id: 'hk-1',
        kind: 'projection_consume',
        idempotency_key: 'hk',
        status: 'succeeded',
        attempts: 1,
        max_attempts: 3,
        run_after: '2026-12-05T00:00:00Z',
        started_at: '2026-12-05T00:00:00Z',
        finished_at: '2026-12-05T00:00:01Z',
        last_error: null,
        payload: {},
        result: {},
        created_at: '2026-12-05T00:00:00Z',
        updated_at: '2026-12-05T00:00:01Z',
      },
    ];

    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/jobs?limit=200') return Promise.resolve({ data: housekeepingOnly });
      if (url === '/jobs?kind=scrape&limit=50') return scrapeDeferred.promise;
      if (url === '/outbox/status') return Promise.resolve({ data: { consumers: [], dead_letters: 0, projection: {} } });
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    });

    const { result } = renderHook(() => usePipelineTelemetry());

    await vi.waitFor(() => {
      expect(result.current.jobs).toHaveLength(1);
    }, { timeout: 1000 });

    expect(result.current.isRunsLoading).toBe(true);
    expect(result.current.hasLoadedRuns).toBe(false);

    scrapeDeferred.resolve({ data: [makeScrapeJob('run-9', 'Four Tet')] });

    await vi.waitFor(() => {
      expect(result.current.isRunsLoading).toBe(false);
      expect(result.current.hasLoadedRuns).toBe(true);
      expect(result.current.scrapeRuns.map(r => r.id)).toEqual(['run-9']);
    }, { timeout: 1000 });
  });

  it('surfaces scrapeRuns even when /outbox/status fails', async () => {
    const scrapeJobs = [makeScrapeJob('run-1', 'Bicep Glue')];

    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/jobs?kind=scrape&limit=50') return Promise.resolve({ data: scrapeJobs });
      if (url === '/jobs?limit=200') return Promise.resolve({ data: scrapeJobs });
      if (url === '/outbox/status') return Promise.reject(new Error('Outbox timeout'));
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    });

    const { result } = renderHook(() => usePipelineTelemetry());

    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    }, { timeout: 1000 });

    expect(result.current.isRunsLoading).toBe(false);
    expect(result.current.hasLoadedRuns).toBe(true);
    expect(result.current.runsError).toBeNull();
    expect(result.current.source).toBe('live');
    expect(result.current.scrapeRuns).toHaveLength(1);
  });
});
