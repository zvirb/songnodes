import React, { useState, useRef, useEffect, FormEvent } from 'react';
import { RefreshCw, Activity, CheckCircle2, Server, ServerCrash, Clock, AlertTriangle, XCircle, ListFilter, ChevronRight } from 'lucide-react';
import TargetTracksManager from '../components/TargetTracksManager';
import { SN } from '../lib/songnodes';
import { ConfirmDialog, showToast, StatusPill, SectionHeading, TextField, SegmentedControl, Button, LoadingPanel } from '../components/ds';
import { usePipelineTelemetry, type ScrapeRun } from '../features/pipeline/usePipelineTelemetry';
import { ScrapeJobStages } from '../features/pipeline/ScrapeJobStages';
import { ScrapeWindowCard } from '../features/pipeline/ScrapeWindowCard';
import { useRunMonitor } from '../features/pipeline/RunMonitor';
import { RunsPage } from '../features/pipeline/RunsPage';
import { api } from '../services/api';
import { usePageHeader } from '../shell/AppShell';
import { PageHeader } from '../shell/PageParts';
import { API_BASE_URL } from '../lib/apiBase';
import './ScraperProgressPage.css';

const FIGURE_TILE_LABELS = ['Last run', 'Resolve yield', 'Review queue', 'Last backup'] as const;

const STATE_ALIASES: Record<string, { raw: string; label?: string }> = {
  done: { raw: 'completed' },
  succeeded: { raw: 'completed' },
  dead: { raw: 'failed' },
  warn: { raw: 'warning' },
  found_nothing: { raw: 'warning', label: 'Found nothing' },
  waiting: { raw: 'idle', label: 'Waiting' },
};

const formatFallbackStateLabel = (key: string): string => {
  const cleaned = key.replace(/[_-]+/g, ' ').trim();
  if (!cleaned || cleaned === '–' || cleaned === '-') return 'Idle';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
};

export const resolvePipelineStatus = (rawState?: string | null): { raw: string; label: string } => {
  const key = (rawState ?? '').trim().toLowerCase();
  if (!key || key === '–' || key === '-') {
    const idle = SN.status('idle');
    return { raw: 'idle', label: idle.label };
  }
  const alias = STATE_ALIASES[key];
  const lookupKey = alias ? alias.raw : key;
  const mapped = SN.status(lookupKey);
  const label = alias?.label
    ?? (mapped.label.toLowerCase() === lookupKey && lookupKey.includes('_')
      ? formatFallbackStateLabel(lookupKey)
      : mapped.label === '–'
        ? 'Idle'
        : mapped.label);
  return { raw: lookupKey, label };
};

const ScraperProgressPage: React.FC = () => {
  const [view, setView] = useState<'health' | 'runs'>(() => {
    if (typeof window !== 'undefined') {
      if (window.location.pathname === '/pipeline/runs' || window.location.hash === '#runs' || window.location.search.includes('view=runs')) {
        return 'runs';
      }
    }
    return 'health';
  });

  usePageHeader({ lead: 'Pipeline', title: view === 'runs' ? 'Run history' : 'Health', current: 'pipeline' });
  const {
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
    source: telemetrySource,
    refresh,
  } = usePipelineTelemetry();

  const [hasSettledOnce, setHasSettledOnce] = useState(() => !isLoading);
  if (!isLoading && !hasSettledOnce) {
    setHasSettledOnce(true);
  }

  const hasLivePayload =
    telemetrySource === 'live' &&
    (!isLoading || hasLoadedRuns === true || stages.length > 0 || workers.length > 0 || jobs.length > 0 || scrapeRuns.length > 0);
  const [hasConnectedOnce, setHasConnectedOnce] = useState(() => hasLivePayload);
  if (hasLivePayload && !hasConnectedOnce) {
    setHasConnectedOnce(true);
  }

  const isRunsSlotLoading = (isRunsLoading ?? isLoading) && !hasSettledOnce && !hasLoadedRuns && scrapeRuns.length === 0 && !runsError && !error;
  const isStagesSlotLoading = isLoading && !hasSettledOnce && stages.length === 0 && !error;
  const isWorkersSlotLoading = isLoading && !hasSettledOnce && workers.length === 0 && jobs.length === 0 && !hasLoadedRuns && !error;

  const [slowTilesReady, setSlowTilesReady] = useState(false);
  useEffect(() => {
    if (!isRunsSlotLoading) return undefined;
    const timer = window.setTimeout(() => setSlowTilesReady(true), 1000);
    return () => {
      window.clearTimeout(timer);
      setSlowTilesReady(false);
    };
  }, [isRunsSlotLoading]);

  // See ADR-071: read dedicated count contract instead of assuming paginated list
  const [reviewQueueTotal, setReviewQueueTotal] = useState<number | null>(null);
  useEffect(() => {
    if (typeof api?.get === 'function') {
      api.get('/library/review-queue/count')
        .then((res) => {
          if (res?.data && Number.isInteger(res.data.count) && res.data.count >= 0) {
            setReviewQueueTotal(res.data.count);
          }
        })
        .catch(() => {
        });
    }
  }, []);

  const failedStage = stages.find((s) => s.state === 'failed');
  const { yieldMetrics, worstCondition, lastFinishedRun } = useRunMonitor(
    scrapeRuns,
    telemetry.errorCount,
    failedStage?.detail ?? null,
  );

  const [retryingJob, setRetryingJob] = useState<string | null>(null);
  const [confirmRetryId, setConfirmRetryId] = useState<string | null>(null);
  const [retryError, setRetryError] = useState<string | null>(null);

  const [artist, setArtist] = useState('');
  const [title, setTitle] = useState('');
  const [source, setSource] = useState<'mixesdb' | '1001tracklists'>('mixesdb');
  const [artistError, setArtistError] = useState('');
  const [titleError, setTitleError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const artistRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const idempotencyKeyRef = useRef<string | null>(null);

  // See ADR-071: retain up to 5 active scrape stage cards for the duration of this visit
  const [watched, setWatched] = useState<ScrapeRun[]>([]);
  const activeRuns = scrapeRuns.filter((r) => r.state === 'queued' || r.state === 'running').slice(0, 5);
  const nextWatched = [...activeRuns, ...watched.filter((w) => !activeRuns.some((a) => a.id === w.id))].slice(0, 5);
  if (nextWatched.map((w) => w.id).join() !== watched.map((w) => w.id).join()) setWatched(nextWatched);

  const handleRetryJob = async () => {
    if (!confirmRetryId) return;
    const jobId = confirmRetryId;
    setConfirmRetryId(null);
    setRetryingJob(jobId);
    setRetryError(null);
    try {
      await api.post(`/jobs/${jobId}/retry`);
      await refresh();
    } catch (err) {
      console.error('Failed to retry job:', err);
      setRetryError(err instanceof Error ? err.message : 'Failed to retry job');
    } finally {
      setRetryingJob(null);
    }
  };

  const handleQueueJob = async (e?: FormEvent) => {
    if (e) {
      e.preventDefault();
    }

    const trimmedArtist = artist.trim();
    const trimmedTitle = title.trim();
    let hasError = false;

    setArtistError('');
    setTitleError('');

    if (!trimmedArtist) {
      setArtistError('Enter the artist.');
      hasError = true;
    }
    if (!trimmedTitle) {
      setTitleError('Enter the track title.');
      hasError = true;
    }

    if (!trimmedArtist && !trimmedTitle) {
      artistRef.current?.focus();
    } else if (!trimmedArtist) {
      artistRef.current?.focus();
    } else if (!trimmedTitle) {
      titleRef.current?.focus();
    }

    if (hasError) return;

    const query = `${trimmedArtist} ${trimmedTitle}`;
    if (query.length > 255) {
      setArtistError('Combined artist and title must be at most 255 characters.');
      artistRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }

    try {
      const params = new URLSearchParams({
        source,
        search_query: query,
      });

      const response = await fetch(`${API_BASE_URL || ''}/api/v1/scrape/trigger?${params.toString()}`, {
        method: 'POST',
        headers: {
          'Idempotency-Key': idempotencyKeyRef.current,
        },
      });

      if (!response.ok) {
        let detail: unknown;
        try {
          detail = (await response.json())?.detail;
        } catch {
          detail = undefined;
        }
        showToast(typeof detail === 'string' ? detail : `Could not queue the scrape (HTTP ${response.status})`);
        return;
      }

      const data = await response.json();

      if (response.status === 202) {
        if (data.created === false) {
          showToast('Already queued');
        } else {
          showToast(`Queued ${query} on ${source}`);
        }
        setArtist('');
        setTitle('');
        setArtistError('');
        setTitleError('');
        idempotencyKeyRef.current = null;
        await refresh();
      } else {
        const detail = data.detail;
        if (typeof detail === 'string') {
          showToast(detail);
        } else {
          showToast(`Could not queue the scrape (HTTP ${response.status})`);
        }
      }
    } catch (err) {
      console.error('Failed to queue job:', err);
      showToast('Could not queue the scrape');
    } finally {
      setIsSubmitting(false);
    }
  };

  const deadJobs = jobs.filter((j) => j.status === 'dead');

  if (view === 'runs') {
    return <RunsPage onBack={() => setView('health')} />;
  }

  if (!hasConnectedOnce && !isLoading && error && telemetrySource === 'unavailable') {
    return (
      <main className="sn-page__main" id="main" tabIndex={-1}>
        <PageHeader mod="pipeline" lead="Pipeline" title="Health" />
        <section className="sn-error-state" data-status="bad" aria-labelledby="pipeline-error-title">
          <div className="sn-error-state__icon" aria-hidden="true">
            <Server size={20} strokeWidth={2} />
          </div>
          <h2 className="sn-error-state__title" id="pipeline-error-title">
            SongNodes couldn’t load pipeline health
          </h2>
          <div className="sn-error-state__text">
            The pipeline service didn’t answer. Your saved scrapes and configuration are unaffected.
          </div>
          <p className="sn-error-state__retry">
            Try again in a few minutes.
          </p>
          <div className="sn-error-state__actions">
            <button type="button" className="sn-btn" onClick={() => { void refresh(); }}>
              Try again
            </button>
          </div>
          <details className="sn-disclosure" style={{ gridColumn: '1 / -1', marginTop: 'var(--space-2)' }}>
            <summary>
              <span className="sn-disclosure__chev" aria-hidden="true">
                <ChevronRight size={16} strokeWidth={2} />
              </span>
              Technical details
            </summary>
            <div className="sn-disclosure__body">
              <p className="sn-mono">{error}</p>
            </div>
          </details>
        </section>
      </main>
    );
  }

  const lastRunPill = resolvePipelineStatus(lastFinishedRun?.state ?? activeRuns[0]?.state ?? 'idle');
  const yieldPill = yieldMetrics.isYieldAlert
    ? { raw: 'degraded', label: 'Yield drop' }
    : resolvePipelineStatus('healthy');
  const backupPill = resolvePipelineStatus('not_configured');

  return (
    <main className="sn-page-monitor sn-page__main" id="main" tabIndex={-1}>
      <div className="sn-page-monitor__section">
        <PageHeader
          mod="pipeline"
          lead="Pipeline"
          title="Health"
          desc="Is anything broken right now? Scrapers, proxies and enrichment that feed the graph and the library."
          actions={
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <button
                className="sn-btn sn-btn--quiet sn-btn--sm"
                type="button"
                onClick={() => setView('runs')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)' }}
              >
                <ListFilter size={14} />
                <span>Run history</span>
              </button>
              <button
                className="sn-btn sn-btn--sm"
                type="button"
                onClick={() => { void refresh(); }}
                disabled={isLoading}
                title={hasConnectedOnce ? `Last synced ${SN.format.time(new Date(lastUpdated))}` : undefined}
                aria-live="polite"
              >
                <RefreshCw size={14} aria-hidden="true" className={isLoading ? 'sn-spinner' : ''} />
                {isLoading ? 'Syncing…' : 'Sync now'}
              </button>
            </div>
          }
        />

        {!isRunsSlotLoading && worstCondition && (
          <div
            className="sn-banner"
            data-status={worstCondition.status}
            role="alert"
            style={{ marginBottom: 'var(--space-4)' }}
          >
            <span className="sn-banner__icon">
              {worstCondition.status === 'bad' ? <ServerCrash size={18} /> : <AlertTriangle size={18} />}
            </span>
            <div className="sn-banner__body">
              <p className="sn-banner__content">
                <span className="sn-banner__title">{worstCondition.title}</span> {worstCondition.message}
              </p>
              <div className="sn-banner__actions">
                <a
                  className="sn-btn sn-btn--sm"
                  href={worstCondition.linkHref}
                  onClick={(e) => {
                    e.preventDefault();
                    setView('runs');
                  }}
                >
                  {worstCondition.linkText}
                </a>
              </div>
            </div>
          </div>
        )}

        {hasConnectedOnce && !isLoading && Boolean(error) && !worstCondition && (
          <div className="sn-banner" data-status="warn" style={{ marginBottom: 'var(--space-4)' }}>
            <span className="sn-banner__icon">
              <Activity size={18} aria-hidden="true" />
            </span>
            <div className="sn-banner__body">
              <p className="sn-banner__content">
                <span className="sn-banner__title">Live telemetry unavailable.</span> The REST API did not answer /api/v1/jobs or /api/v1/outbox/status.
              </p>
            </div>
          </div>
        )}
      </div>

      {isRunsSlotLoading ? (
        <div
          className="sn-figure-tile-row sn-skeleton sn-skeleton--grid"
          role="list"
          aria-label="Pipeline at a glance"
          aria-busy="true"
          data-slow={slowTilesReady ? '' : undefined}
          style={{ marginBottom: 'var(--space-6)' }}
        >
          <output className="sn-skeleton__say">Loading pipeline health…</output>
          {FIGURE_TILE_LABELS.map((tileLabel) => (
            <div key={tileLabel} className="sn-figure-tile sn-figure-tile--skeleton" role="listitem">
              <span className="sn-skel" aria-hidden="true" />
              <span className="sn-figure-tile__label">{tileLabel}</span>
              <span className="sn-skel sn-skeleton__bar" data-w="3" aria-hidden="true" />
            </div>
          ))}
        </div>
      ) : (
        <div className="sn-figure-tile-row" role="list" aria-label="Pipeline at a glance" style={{ marginBottom: 'var(--space-6)' }}>
          <div className="sn-figure-tile" role="listitem">
            <span className="sn-figure-tile__figure">
              {lastFinishedRun?.finishedAt ? SN.format.time(lastFinishedRun.finishedAt) : '–'}
            </span>
            <span className="sn-figure-tile__label">Last run</span>
            <span className="sn-figure-tile__delta">
              {lastFinishedRun ? `${lastFinishedRun.source} · ${SN.format.count(lastFinishedRun.tracks ?? 0)} tracks` : 'No runs recorded'}
            </span>
            <div className="sn-figure-tile__foot">
              <StatusPill raw={lastRunPill.raw} label={lastRunPill.label} />
            </div>
          </div>

          <div className="sn-figure-tile" role="listitem">
            <span className="sn-figure-tile__figure">
              {yieldMetrics.currentYield > 0 ? SN.format.count(yieldMetrics.currentYield) : '–'}
            </span>
            <span className="sn-figure-tile__label">Resolve yield</span>
            <span className="sn-figure-tile__delta">
              {yieldMetrics.avgYield > 0 ? `Avg ${Math.round(yieldMetrics.avgYield)} across last 4 runs` : 'Baseline establishing'}
            </span>
            <div className="sn-figure-tile__foot">
              <StatusPill raw={yieldPill.raw} label={yieldPill.label} />
            </div>
          </div>

          <div className="sn-figure-tile" role="listitem">
            <span className="sn-figure-tile__figure">
              {reviewQueueTotal === null ? '–' : SN.format.count(reviewQueueTotal)}
            </span>
            <span className="sn-figure-tile__label">Review queue</span>
            <span className="sn-figure-tile__delta">Tracks needing curator review</span>
            <div className="sn-figure-tile__foot">
              <a className="sn-link sn-m-pipeline" href="/library/review">
                Open review queue
              </a>
            </div>
          </div>

          <div className="sn-figure-tile" role="listitem">
            <span className="sn-figure-tile__figure">None</span>
            <span className="sn-figure-tile__label">Last backup</span>
            <span className="sn-figure-tile__delta">No backup recorded</span>
            <div className="sn-figure-tile__foot">
              <StatusPill raw={backupPill.raw} label={backupPill.label} />
            </div>
          </div>
        </div>
      )}

      <details className="sn-disclosure sn-disclosure--boxed" style={{ marginBottom: 'var(--space-6)' }}>
        <summary>
          <h2 className="sn-title title-s" style={{ margin: 0, display: 'inline' }}>Queue a scrape</h2>
          <span className="sn-disclosure__hint">Targeted search on MixesDB or 1001Tracklists</span>
        </summary>
        <div className="sn-disclosure__body" style={{ marginTop: 'var(--space-4)' }}>
          <form
            onSubmit={handleQueueJob}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-4)',
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
              <TextField
                label="Artist"
                value={artist}
                onChange={setArtist}
                error={artistError}
                ref={artistRef}
              />
              <TextField
                label="Title"
                value={title}
                onChange={setTitle}
                error={titleError}
                ref={titleRef}
              />
            </div>
            <div>
              <SegmentedControl<'mixesdb' | '1001tracklists'>
                options={[
                  { value: 'mixesdb', label: 'MixesDB' },
                  { value: '1001tracklists', label: '1001Tracklists' },
                ]}
                value={source}
                onChange={setSource}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
              <Button type="submit" kind="primary" disabled={isSubmitting} busy={isSubmitting} busyLabel="Queueing scrape…">
                Queue scrape
              </Button>
            </div>
          </form>
        </div>
      </details>

      <ScrapeWindowCard />

      {watched.length > 0 && (
        <section className="sn-page__section" style={{ marginBottom: 'var(--space-6)' }}>
          <SectionHeading title="Active scrape progress" count={`${watched.length} active`} />
          <div style={{ display: 'grid', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
            {watched.map((r) => <ScrapeJobStages key={r.id} jobId={r.id} query={r.query} source={r.source} />)}
          </div>
        </section>
      )}

      <section className="sn-page__section" style={{ marginBottom: 'var(--space-6)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
          <SectionHeading title="Recent scrape runs" count={isRunsSlotLoading ? undefined : `${SN.format.count(scrapeRuns.length)} total`} />
          <button
            type="button"
            className="sn-btn sn-btn--quiet sn-btn--sm"
            onClick={() => setView('runs')}
          >
            View all in run history
          </button>
        </div>
        {isRunsSlotLoading ? (
          <LoadingPanel rows={4} message="Loading recent scrape runs…" />
        ) : scrapeRuns.length > 0 ? (
          <div className="sn-tablebox">
            <table className="sn-table" aria-label="Recent scrape runs">
              <thead>
                <tr>
                  <th scope="col">Search</th>
                  <th scope="col">Source</th>
                  <th scope="col">Status</th>
                  <th scope="col">Started</th>
                  <th scope="col" className="num">Duration</th>
                  <th scope="col" className="num">Playlists</th>
                  <th scope="col" className="num">Tracks</th>
                </tr>
              </thead>
              <tbody>
                {scrapeRuns.slice(0, 10).map((r) => {
                  const runPill = resolvePipelineStatus(r.state);
                  return (
                    <tr key={r.id}>
                      <td className="body-strong">
                        {r.query || <span className="sn-none">–</span>}
                      </td>
                      <td>{r.source || <span className="sn-none">–</span>}</td>
                      <td>
                        <StatusPill
                          raw={runPill.raw}
                          label={runPill.label}
                          title={r.error || undefined}
                        />
                      </td>
                      <td>
                        <time dateTime={r.createdAt} title={SN.format.dateTime(r.createdAt)}>
                          {SN.format.time(r.createdAt)}
                        </time>
                      </td>
                      <td className="num data">
                        {r.seconds !== null ? `${Math.round(r.seconds)} s` : <span className="sn-none">–</span>}
                      </td>
                      <td className="num data">
                        {r.playlists !== null ? SN.format.count(r.playlists) : <span className="sn-none">–</span>}
                      </td>
                      <td className="num data">
                        {r.tracks !== null ? SN.format.count(r.tracks) : <span className="sn-none">–</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="body" style={{ color: 'var(--fg-2)' }}>No scrape runs recorded yet.</p>
        )}
      </section>

      <section className="sn-page__section" style={{ marginBottom: 'var(--space-6)' }}>
        <SectionHeading title="Medallion pipeline flow" count="4 stages" />
        {isStagesSlotLoading ? (
          <LoadingPanel rows={4} message="Loading pipeline stages…" />
        ) : (
          <div style={{ border: '1px solid var(--line)', padding: 'var(--space-5)', backgroundColor: 'var(--surface-1)', borderRadius: 'var(--radius-card)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {stages.map((stg) => {
              const pct = stg.total > 0 ? Math.round((stg.done / stg.total) * 100) : 0;
              const stagePill = resolvePipelineStatus(stg.state);

              return (
                <div key={stg.id} style={{ border: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', padding: 'var(--space-3)', backgroundColor: 'var(--surface-2)', borderRadius: 'var(--radius-control)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      {stg.state === 'done' && <CheckCircle2 size={18} color="var(--status-ok)" />}
                      {stg.state === 'running' && <RefreshCw size={18} className="sn-spinner" color="var(--brand)" />}
                      {stg.state === 'waiting' && <Clock size={18} color="var(--fg-2)" aria-hidden="true" />}
                      {stg.state === 'failed' && <XCircle size={18} color="var(--status-bad)" />}
                      {stg.state === 'warning' && <AlertTriangle size={18} color="var(--status-warn)" />}

                      <span className="body-strong">
                        {stg.name}
                      </span>
                      <StatusPill raw={stagePill.raw} label={stagePill.label} />
                    </div>

                    <div className="data">
                      {stg.done === 0 && stg.total === 0 ? <span className="sn-none">–</span> : `${SN.format.count(stg.done)} / ${SN.format.count(stg.total)} (${pct}%)`}
                    </div>
                  </div>

                  <div className="caption" style={stg.state === 'warning' ? { color: 'var(--status-warn)' } : undefined}>
                    {stg.state === 'warning' ? stg.detail : <>{stg.description}{stg.detail ? `. ${stg.detail}` : ''}</>}
                  </div>

                  {stg.total > 0 && (
                    <div style={{ height: 'var(--space-2)', width: '100%', backgroundColor: 'var(--surface-3)', borderRadius: 'var(--radius-pill)', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, backgroundColor: stg.state === 'done' ? 'var(--status-ok)' : 'var(--brand)', transition: 'width var(--duration-base) var(--ease-standard)' }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="sn-page__section" style={{ marginBottom: 'var(--space-6)' }}>
        <SectionHeading title="Workers" count={isWorkersSlotLoading ? undefined : `${SN.format.count(workers.length)} ${workers.length === 1 ? 'worker' : 'workers'}`} />
        {isWorkersSlotLoading ? (
          <LoadingPanel rows={3} message="Loading workers…" />
        ) : workers.length > 0 ? (
          <div className="sn-tablebox" style={{ overflowX: 'auto' }}>
            <table className="sn-table" aria-label="Worker health">
              <thead>
                <tr>
                  <th scope="col">Worker</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="num">Success rate</th>
                  <th scope="col" className="num">Jobs today</th>
                  <th scope="col">Working on</th>
                </tr>
              </thead>
              <tbody>
                {workers.map((w) => {
                  const workerPill = resolvePipelineStatus(w.status);
                  return (
                    <tr key={w.id}>
                      <td className="body-strong">
                        {w.name || <span className="sn-none">–</span>}
                      </td>
                      <td>{w.kind}</td>
                      <td>
                        <StatusPill raw={workerPill.raw} label={workerPill.label} />
                      </td>
                      <td className="num data">
                        {w.successRate > 0 ? `${w.successRate.toFixed(1)}%` : <span className="sn-none">–</span>}
                      </td>
                      <td className="num data">
                        {SN.format.count(w.jobsToday)}
                      </td>
                      <td>
                        {w.activeTarget ? (
                          <span className="data">
                            {w.activeTarget}
                          </span>
                        ) : (
                          <span className="caption">Idle</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="body">No workers are currently active.</p>
        )}
      </section>

      {deadJobs.length > 0 && (
        <section className="sn-page__section" style={{ marginBottom: 'var(--space-6)' }}>
          <SectionHeading title="Dead jobs requiring retry" count={`${deadJobs.length} jobs`} />
          {retryError && (
            <div className="sn-inline-message" data-status="bad" role="status" style={{ marginBottom: 'var(--space-3)' }}>
              <span>{retryError}</span>
            </div>
          )}
          <div className="sn-tablebox" style={{ overflowX: 'auto' }}>
            <table className="sn-table" aria-label="Dead jobs">
              <thead>
                <tr>
                  <th scope="col">Job</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Last error</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {deadJobs.map((j) => (
                  <tr key={j.job_id}>
                    <td className="data">{j.job_id.substring(0, 8)}</td>
                    <td>{j.kind}</td>
                    <td className="caption data sn-last-error" title={j.last_error || ''}>
                      {j.last_error || <span className="sn-none">–</span>}
                    </td>
                    <td>
                      <button
                        className="sn-btn sn-btn--quiet sn-btn--sm"
                        aria-label={`Retry dead job ${j.job_id}`}
                        onClick={() => setConfirmRetryId(j.job_id)}
                        disabled={retryingJob === j.job_id}
                        aria-live="polite"
                      >
                        {retryingJob === j.job_id ? <RefreshCw size={14} className="sn-spinner" /> : <RefreshCw size={14} />}
                        Retry
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="sn-page__section">
        <SectionHeading title="Pending & failed scrape targets queue" />
        <div style={{ border: '1px solid var(--line)', padding: 'var(--space-4)', backgroundColor: 'var(--surface-1)', borderRadius: 'var(--radius-card)' }}>
          <TargetTracksManager embedded filterStatus="pending" />
        </div>
      </section>

      {confirmRetryId && (
        <ConfirmDialog
          open={!!confirmRetryId}
          title="Retry Job"
          confirmLabel="Retry Job"
          onConfirm={handleRetryJob}
          onCancel={() => setConfirmRetryId(null)}
        >
          <p>Are you sure you want to retry this job? It will be moved back to the queue.</p>
        </ConfirmDialog>
      )}
    </main>
  );
};

export default ScraperProgressPage;
