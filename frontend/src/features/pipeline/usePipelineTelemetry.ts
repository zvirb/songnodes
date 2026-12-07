import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../../services/api';
import { SN } from '../../lib/songnodes';
import {
  PipelineBatchTelemetry,
  MedallionStageInfo,
  ScraperWorkerHealth,
  JobResponse,
  OutboxStatusResponse,
} from '../../utils/dataLoaderUtils';

export const mapJobsToTelemetry = (jobs: JobResponse[]): PipelineBatchTelemetry => {
  let itemsProcessed = 0;
  let itemsRemaining = 0;
  let errorCount = 0;
  const activeKinds = new Set<string>();
  const recentFinishedTimes: number[] = [];
  const now = Date.now();
  const fifteenMinsAgo = now - 15 * 60 * 1000;

  jobs.forEach(job => {
    if (job.status === 'succeeded') {
      itemsProcessed++;
      if (job.finished_at) {
        const time = new Date(job.finished_at).getTime();
        if (time >= fifteenMinsAgo) {
          recentFinishedTimes.push(time);
        }
      }
    } else if (job.status === 'queued' || job.status === 'running') {
      itemsRemaining++;
      if (job.status === 'running') {
        activeKinds.add(job.kind);
      }
    } else if (job.status === 'dead') {
      errorCount++;
    }
  });

  let throughputRate: number | null = null;
  if (recentFinishedTimes.length >= 2) {
    throughputRate = recentFinishedTimes.length / 15;
  }

  return {
    activeWorkers: activeKinds.size,
    itemsProcessed,
    itemsRemaining,
    throughputRate,
    errorCount,
    lastSyncIso: new Date().toISOString(),
  };
};

// See ADR-051: exclude periodic housekeeping job kinds from pipeline work views
export const HOUSEKEEPING_KINDS = new Set(['projection_consume', 'ingest_pending']);

export type ScrapeRunState = 'queued' | 'running' | 'found_nothing' | 'done' | 'failed';

export interface ScrapeRun {
  id: string;
  source: string;
  query: string;
  state: ScrapeRunState;
  createdAt: string;
  finishedAt: string | null;
  seconds: number | null;
  playlists: number | null;
  tracks: number | null;
  error: string | null;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

// See ADR-051: map zero-result finished scrapes to found_nothing instead of done
export const mapScrapeRuns = (jobs: JobResponse[]): ScrapeRun[] => {
  const runs: ScrapeRun[] = jobs
    .filter((j) => j.kind === 'scrape')
    .map((j) => {
      const r = j.result ?? {};
      const scraper: Record<string, unknown> = r.scraper && typeof r.scraper === 'object' ? r.scraper : {};
      const playlists = num(r.bronze_playlists) ?? num(scraper.bronze_playlists_persisted);
      const tracks = num(r.bronze_tracks) ?? num(scraper.bronze_tracks_persisted);
      let state: ScrapeRunState;
      if (j.status === 'queued') state = 'queued';
      else if (j.status === 'running') state = 'running';
      else if (j.status === 'dead') state = 'failed';
      else if (r.found_nothing === true || (playlists ?? 0) === 0) state = 'found_nothing';
      else state = 'done';
      const seconds = num(scraper.duration_seconds) ?? (j.started_at && j.finished_at
        ? (new Date(j.finished_at).getTime() - new Date(j.started_at).getTime()) / 1000
        : null);
      return {
        id: j.job_id,
        source: String(j.payload?.source ?? ''),
        query: String(j.payload?.search_query ?? ''),
        state,
        createdAt: j.created_at,
        finishedAt: j.finished_at,
        seconds,
        playlists,
        tracks,
        error: j.last_error,
      };
    });
  return runs;
};

const STALL_MS = 10 * 60 * 1000;

// See ADR-051: derive 4 medallion stages from real signals and 10-min stall heuristic
export const mapPipelineStages = (outbox: OutboxStatusResponse, runs: ScrapeRun[], now = Date.now()): MedallionStageInfo[] => {
  const consumer = (id: string) => outbox.consumers.find((c) => c.consumer === id);
  const consumerStage = (id: string): Pick<MedallionStageInfo, 'state' | 'done' | 'total' | 'detail'> => {
    const c = consumer(id);
    if (!c) return { state: 'waiting', done: 0, total: 0, detail: `No ${id} consumer reported` };
    if (c.backlog === 0) return { state: 'done', done: 0, total: 0, detail: c.updated_at ? `Up to date, last change handled ${SN.format.relative(c.updated_at)}` : 'Up to date' };
    const age = c.updated_at ? now - new Date(c.updated_at).getTime() : Infinity;
    if (age > STALL_MS) {
      return { state: 'failed', done: 0, total: c.backlog, detail: `Stalled: ${SN.format.count(c.backlog)} waiting, no progress since ${c.updated_at ? SN.format.dateTime(c.updated_at) : 'it started'}` };
    }
    return { state: 'running', done: 0, total: c.backlog, detail: `${SN.format.count(c.backlog)} waiting` };
  };

  const active = runs.filter((r) => r.state === 'running' || r.state === 'queued');
  const lastFinished = runs.find((r) => r.state !== 'running' && r.state !== 'queued');
  let bronze: Pick<MedallionStageInfo, 'state' | 'done' | 'total' | 'detail'>;
  if (active.length > 0) {
    bronze = { state: 'running', done: 0, total: 0, detail: `Scraping ${active.map((r) => r.query || r.source).join(', ')}` };
  } else if (!lastFinished) {
    bronze = { state: 'waiting', done: 0, total: 0, detail: 'No scrape has run yet' };
  } else if (lastFinished.state === 'found_nothing') {
    bronze = { state: 'warning', done: 0, total: 0, detail: `Last scrape (${lastFinished.query || lastFinished.source}) found nothing` };
  } else if (lastFinished.state === 'failed') {
    bronze = { state: 'failed', done: 0, total: 0, detail: `Last scrape (${lastFinished.query || lastFinished.source}) failed` };
  } else {
    bronze = { state: 'done', done: 0, total: 0, detail: `Last scrape saved ${SN.format.count(lastFinished.playlists)} playlists, ${SN.format.count(lastFinished.tracks)} tracks` };
  }

  const p: Record<string, unknown> = outbox.projection ?? {};
  const sourceTotal = num(p.source_total) ?? 0;
  const projected = num(p.projection_total) ?? 0;
  const missing = num(p.missing) ?? 0;
  const stale = num(p.stale) ?? 0;
  const serving: Pick<MedallionStageInfo, 'state' | 'done' | 'total' | 'detail'> = sourceTotal === 0
    ? { state: 'waiting', done: 0, total: 0, detail: 'No tracks to serve yet' }
    : { state: missing + stale === 0 ? 'done' : 'warning', done: projected, total: sourceTotal,
        detail: missing + stale === 0 ? 'Graph matches the catalogue' : [
          missing > 0 ? `${SN.format.count(missing)} serving-index ${missing === 1 ? 'track is' : 'tracks are'} missing` : '',
          stale > 0 ? `${SN.format.count(stale)} serving-index ${stale === 1 ? 'track is' : 'tracks are'} out of date` : '',
        ].filter(Boolean).join('; ') };

  return [
    { id: 'bronze', name: 'Stage 1: bronze ingestion', description: 'Complete playlists scraped with positions', ...bronze },
    { id: 'silver', name: 'Stage 2: silver normalization', description: 'Canonical tracks and transitions (projection_tracks)', ...consumerStage('projection_tracks') },
    { id: 'gold', name: 'Stage 3: gold graphing', description: 'Graph projection of tracks and edges (graph_projection)', ...consumerStage('graph_projection') },
    { id: 'serving', name: 'Stage 4: serving index', description: 'Tracks visible in the graph', ...serving },
  ];
};

// See ADR-051: keep mapOutboxToStages compatibility alias for existing callers
export const mapOutboxToStages = (outbox: OutboxStatusResponse): MedallionStageInfo[] => mapPipelineStages(outbox, []);

export const mapJobsToWorkers = (jobs: JobResponse[]): ScraperWorkerHealth[] => {
  const workersMap = new Map<string, {
    kind: string;
    source: string;
    jobsToday: number;
    successesLast100: number;
    totalLast100: number;
    lastSuccessAt: string | null;
    status: 'idle' | 'running' | 'error' | 'disabled' | 'circuit_open';
    activeTarget?: string;
  }>();

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  jobs.forEach(job => {
    const source = job.payload?.source ?? '';
    const key = `${job.kind}-${source}`;

    if (!workersMap.has(key)) {
      workersMap.set(key, {
        kind: job.kind,
        source: source,
        jobsToday: 0,
        successesLast100: 0,
        totalLast100: 0,
        lastSuccessAt: null,
        status: 'idle',
      });
    }

    const worker = workersMap.get(key)!;

    if (job.finished_at && new Date(job.finished_at).getTime() >= todayStart.getTime()) {
      worker.jobsToday++;
    }

    if (job.status === 'running') {
      worker.status = 'running';
      worker.activeTarget = job.payload?.search_query || job.payload?.track_id || source || undefined;
    } else if (job.status === 'dead' && worker.status !== 'running') {
      worker.status = 'error';
    }

    if (job.status === 'succeeded' && job.finished_at) {
      if (!worker.lastSuccessAt || new Date(job.finished_at) > new Date(worker.lastSuccessAt)) {
        worker.lastSuccessAt = job.finished_at;
      }
    }
  });

  for (const [, worker] of workersMap.entries()) {
    const workerJobs = jobs.filter(j => j.kind === worker.kind && (j.payload?.source || 'unknown') === worker.source)
      .filter(j => j.status === 'succeeded' || j.status === 'dead')
      .sort((a, b) => {
         const tA = a.finished_at ? new Date(a.finished_at).getTime() : 0;
         const tB = b.finished_at ? new Date(b.finished_at).getTime() : 0;
         return tB - tA;
      })
      .slice(0, 100);

    worker.totalLast100 = workerJobs.length;
    worker.successesLast100 = workerJobs.filter(j => j.status === 'succeeded').length;
  }

  return Array.from(workersMap.values()).map(w => ({
    id: `${w.kind}-${w.source}`,
    name: w.source ? `${w.source} worker` : '',
    kind: w.kind,
    status: w.status,
    lastSuccessAt: w.lastSuccessAt,
    successRate: w.totalLast100 > 0 ? (w.successesLast100 / w.totalLast100) * 100 : 0,
    jobsToday: w.jobsToday,
    activeTarget: w.activeTarget,
  }));
};

const EMPTY_OUTBOX: OutboxStatusResponse = { consumers: [], dead_letters: 0, projection: {} };

const asJobList = (value: unknown): JobResponse[] =>
  Array.isArray(value)
    ? value.filter((item): item is JobResponse => Boolean(item && typeof item === 'object'))
    : [];

const asOutboxStatus = (value: unknown): OutboxStatusResponse => {
  if (!value || typeof value !== 'object') return EMPTY_OUTBOX;
  const obj = value as Partial<OutboxStatusResponse>;
  return {
    consumers: Array.isArray(obj.consumers) ? obj.consumers : [],
    dead_letters: typeof obj.dead_letters === 'number' ? obj.dead_letters : 0,
    projection: obj.projection && typeof obj.projection === 'object' ? obj.projection : {},
  };
};

const errorMessageOf = (err: unknown, fallback: string): string => {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
};

export interface UsePipelineTelemetryResult {
  telemetry: PipelineBatchTelemetry;
  stages: MedallionStageInfo[];
  workers: ScraperWorkerHealth[];
  jobs: JobResponse[];
  scrapeRuns: ScrapeRun[];
  isLoading: boolean;
  isRunsLoading?: boolean;
  hasLoadedRuns?: boolean;
  runsError?: string | null;
  error: string | null;
  lastUpdated: number;
  source: 'live' | 'unavailable';
  refresh: () => Promise<void>;
}

export const usePipelineTelemetry = (): UsePipelineTelemetryResult => {
  const [telemetry, setTelemetry] = useState<PipelineBatchTelemetry>({
    activeWorkers: 0,
    itemsProcessed: 0,
    itemsRemaining: 0,
    throughputRate: null,
    errorCount: 0,
    lastSyncIso: new Date().toISOString(),
  });
  const [stages, setStages] = useState<MedallionStageInfo[]>([]);
  const [workers, setWorkers] = useState<ScraperWorkerHealth[]>([]);
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [scrapeRuns, setScrapeRuns] = useState<ScrapeRun[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isRunsLoading, setIsRunsLoading] = useState(true);
  const [hasLoadedRuns, setHasLoadedRuns] = useState(false);
  const [runsError, setRunsError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number>(Date.now());
  const [source, setSource] = useState<'live' | 'unavailable'>('unavailable');

  const timeoutRef = useRef<number | null>(null);
  const isMounted = useRef(true);
  const fetchGenRef = useRef(0);
  const latestRunsRef = useRef<ScrapeRun[]>([]);
  const latestOutboxRef = useRef<OutboxStatusResponse | null>(null);
  const hasErrorRef = useRef(false);

  const fetchData = useCallback(async () => {
    if (document.hidden) return;

    const gen = ++fetchGenRef.current;
    let scrapeSettled = false;
    let jobsSettledWithRuns = false;
    let anySucceeded = false;
    let firstError: string | null = null;

    const isStale = () => !isMounted.current || gen !== fetchGenRef.current;

    // Settle each endpoint independently so slow outbox reconciliation never blocks run history.
    const jobsPromise = api.get('/jobs?limit=200').then(
      (jobsRes) => {
        if (isStale()) return;
        anySucceeded = true;
        const fetchedJobs = asJobList(jobsRes?.data);
        const pipelineJobs = fetchedJobs.filter((j) => !HOUSEKEEPING_KINDS.has(j.kind));

        setJobs(fetchedJobs);
        setTelemetry(mapJobsToTelemetry(pipelineJobs));
        setWorkers(mapJobsToWorkers(pipelineJobs));
        setSource('live');
        setError(null);
        hasErrorRef.current = false;
        setLastUpdated(Date.now());

        if (!scrapeSettled) {
          const fallbackRuns = mapScrapeRuns(fetchedJobs);
          if (fallbackRuns.length > 0) {
            jobsSettledWithRuns = true;
            latestRunsRef.current = fallbackRuns;
            setScrapeRuns(fallbackRuns);
            setIsRunsLoading(false);
            setHasLoadedRuns(true);
            setRunsError(null);
            if (latestOutboxRef.current) {
              setStages(mapPipelineStages(latestOutboxRef.current, fallbackRuns));
            }
          }
        }
      },
      (err: unknown) => {
        if (isStale()) return;
        const msg = errorMessageOf(err, 'Failed to fetch pipeline jobs');
        if (!firstError) firstError = msg;
      },
    );

    const scrapePromise = api.get('/jobs?kind=scrape&limit=50').then(
      (scrapeRes) => {
        if (isStale()) return;
        scrapeSettled = true;
        anySucceeded = true;
        const scrapeJobs = asJobList(scrapeRes?.data);
        const runs = mapScrapeRuns(scrapeJobs);
        latestRunsRef.current = runs;
        setScrapeRuns(runs);
        setIsRunsLoading(false);
        setHasLoadedRuns(true);
        setRunsError(null);
        setSource('live');
        setError(null);
        hasErrorRef.current = false;
        setLastUpdated(Date.now());
        if (latestOutboxRef.current) {
          setStages(mapPipelineStages(latestOutboxRef.current, runs));
        }
      },
      (err: unknown) => {
        if (isStale()) return;
        scrapeSettled = true;
        const msg = errorMessageOf(err, 'Failed to fetch scrape runs');
        if (!firstError) firstError = msg;
        if (!jobsSettledWithRuns) {
          setRunsError(msg);
          setIsRunsLoading(false);
        }
      },
    );

    const outboxPromise = api.get('/outbox/status').then(
      (outboxRes) => {
        if (isStale()) return;
        anySucceeded = true;
        const outboxStatus = asOutboxStatus(outboxRes?.data);
        latestOutboxRef.current = outboxStatus;
        setStages(mapPipelineStages(outboxStatus, latestRunsRef.current));
        setSource('live');
        setError(null);
        hasErrorRef.current = false;
        setLastUpdated(Date.now());
      },
      (err: unknown) => {
        if (isStale()) return;
        const msg = errorMessageOf(err, 'Failed to fetch outbox status');
        if (!firstError) firstError = msg;
      },
    );

    await Promise.allSettled([jobsPromise, scrapePromise, outboxPromise]);
    if (isStale()) return;

    if (!anySucceeded) {
      const msg = firstError || 'Failed to fetch pipeline data';
      setError(msg);
      hasErrorRef.current = true;
      setSource('unavailable');
      setIsRunsLoading(false);
    }
    setIsLoading(false);
  }, []);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setIsRunsLoading(true);
    await fetchData();
  }, [fetchData]);

  useEffect(() => {
    isMounted.current = true;
    void fetchData();

    const startPolling = () => {
      if (!isMounted.current) return;
      const interval = hasErrorRef.current ? 30000 : 10000;
      timeoutRef.current = window.setTimeout(() => {
        void fetchData().then(() => {
          startPolling();
        });
      }, interval);
    };

    startPolling();

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        void fetchData();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMounted.current = false;
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchData]);

  return {
    telemetry,
    stages,
    workers,
    jobs,
    scrapeRuns,
    isLoading,
    isRunsLoading,
    hasLoadedRuns,
    runsError,
    error,
    lastUpdated,
    source,
    refresh,
  };
};
