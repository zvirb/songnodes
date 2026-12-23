import React, { useState, useMemo, useEffect, useRef } from 'react';
import { RefreshCw, Server } from 'lucide-react';
import { SN } from '../../lib/songnodes';
import { Button, StatusPill, DataTable, type DataTableColumn } from '../../components/ds';
import type { SongNodesResp } from '../../styles/design-system/index';
import { usePageHeader } from '../../shell/AppShell';
import { PageHeader } from '../../shell/PageParts';
import { usePipelineTelemetry, type ScrapeRun, type ScrapeRunState } from './usePipelineTelemetry';
import { ScrapeJobStages } from './ScrapeJobStages';

export interface RunsPageProps {
  onBack?: () => void;
}

const STATE_CONFIG: Record<ScrapeRunState, { label: string; raw: string }> = {
  queued: { label: 'Queued', raw: 'queued' },
  running: { label: 'Running', raw: 'running' },
  done: { label: 'Done', raw: 'succeeded' },
  failed: { label: 'Failed', raw: 'dead' },
  found_nothing: { label: 'Found nothing', raw: 'warn' },
};

const SKELETON_ROWS = [0, 1, 2, 3, 4, 5];

// SongNodes.rowActions and suggestionTips are in the design-system bundle but not in its SongNodesHelpers type (ADR-064 cast).
interface RowActionDef { id: string; name: string; icon?: string; tip?: string; menu?: boolean; danger?: boolean; state?: string }
interface RowApi {
  rowActions(list: RowActionDef[], o: { row?: string; id?: string }): string;
  suggestionTips(): void;
}
const ROW_API = (): RowApi => window.SongNodes as unknown as RowApi;

// RAC-050, SUG-001: a run row's one action is an icon action with a Tooltip, drawn by SongNodes.rowActions.
function runRowActionsHtml(r: ScrapeRun, open: boolean): string {
  const name = r.query || r.id;
  return ROW_API().rowActions([
    open
      ? { id: 'stages', name: 'Close stages', icon: 'x', tip: 'Closes the stage inspector for this run.' }
      : { id: 'stages', name: 'View stages', icon: 'list', tip: 'Shows each stage of this run, with its time and result.' },
  ], { row: name, id: `ra-run-${r.id.replace(/[^\w-]/g, '')}` });
}

function renderQueryCell(r: ScrapeRun): React.ReactNode {
  return (
    <div className="sn-track-cell">
      <span className="sn-track-cell__title">
        <span className="sn-track-cell__name" style={{ fontWeight: 600 }}>
          {r.query || '–'}
        </span>
      </span>
      <span className="sn-track-cell__meta">
        <span>Job {r.id.slice(0, 8)}</span>
      </span>
    </div>
  );
}

function renderSourceCell(r: ScrapeRun): React.ReactNode {
  const label = r.source === '1001tracklists' ? '1001Tracklists' : r.source === 'mixesdb' ? 'MixesDB' : r.source;
  return label ? <span>{label}</span> : <span className="sn-none">–</span>;
}

function renderStatusCell(r: ScrapeRun): React.ReactNode {
  const cfg = STATE_CONFIG[r.state] ?? { label: r.state, raw: r.state };
  return <StatusPill raw={cfg.raw} label={cfg.label} />;
}

function renderTracksCell(r: ScrapeRun): React.ReactNode {
  return r.tracks !== null ? <span>{SN.format.count(r.tracks)}</span> : <span className="sn-none">–</span>;
}

function renderTimeCell(r: ScrapeRun): React.ReactNode {
  return (
    <time dateTime={r.createdAt} title={SN.format.dateTime(r.createdAt)}>
      {SN.format.relative(r.createdAt)}
    </time>
  );
}

function renderDurationCell(r: ScrapeRun): React.ReactNode {
  return r.seconds !== null ? <span>{`${Math.round(r.seconds)} s`}</span> : <span className="sn-none">–</span>;
}

export const RunsPage: React.FC<RunsPageProps> = () => {
  usePageHeader({ lead: 'Pipeline', title: 'Run history', current: 'pipeline' });

  const { scrapeRuns, isLoading, isRunsLoading, hasLoadedRuns, runsError, refresh } = usePipelineTelemetry();
  const [filter, setFilter] = useState<string>('all');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [slowLoadReady, setSlowLoadReady] = useState(false);
  // RSP-060: a person's Refresh keeps the runs on screen as a stale slot until the answer lands.
  const [reloading, setReloading] = useState(false);
  const tableSlotRef = useRef<HTMLDivElement>(null);

  const loadingRuns = isRunsLoading ?? isLoading;
  const hasData = scrapeRuns.length > 0;
  const runsLoaded = hasData || (hasLoadedRuns ?? (!loadingRuns && !runsError));
  const showLoadingSkeleton = loadingRuns && !hasData;
  const showInitialError = !loadingRuns && !hasData && Boolean(runsError);

  useEffect(() => {
    if (!showLoadingSkeleton) return undefined;
    const timer = window.setTimeout(() => setSlowLoadReady(true), 1000);
    return () => {
      window.clearTimeout(timer);
      setSlowLoadReady(false);
    };
  }, [showLoadingSkeleton]);

  const isSlowLoad = showLoadingSkeleton && slowLoadReady;

  const reloadRuns = () => {
    setReloading(true);
    void refresh().finally(() => setReloading(false));
  };

  useEffect(() => {
    const resp = (window.SongNodes as unknown as { resp?: SongNodesResp } | undefined)?.resp;
    resp?.stale(tableSlotRef.current, reloading && hasData);
  }, [reloading, hasData]);

  const filterCounts = useMemo(
    () => ({
      all: scrapeRuns.length,
      running: scrapeRuns.filter((r) => r.state === 'running').length,
      done: scrapeRuns.filter((r) => r.state === 'done').length,
      found_nothing: scrapeRuns.filter((r) => r.state === 'found_nothing').length,
      failed: scrapeRuns.filter((r) => r.state === 'failed').length,
    }),
    [scrapeRuns],
  );

  const filterOptions = useMemo(
    () => [
      { id: 'all', label: 'All runs', count: filterCounts.all },
      { id: 'running', label: 'Running', count: filterCounts.running },
      { id: 'done', label: 'Done', count: filterCounts.done },
      { id: 'found_nothing', label: 'Found nothing', count: filterCounts.found_nothing },
      { id: 'failed', label: 'Failed', count: filterCounts.failed },
    ],
    [filterCounts],
  );

  const filteredRuns = useMemo(() => {
    if (filter === 'all') return scrapeRuns;
    return scrapeRuns.filter((r) => r.state === filter);
  }, [scrapeRuns, filter]);

  const selectedRun = useMemo(
    () => scrapeRuns.find((r) => r.id === selectedJobId) ?? null,
    [scrapeRuns, selectedJobId],
  );

  const mainRef = useRef<HTMLElement>(null);
  const toggleRef = useRef((id: string) => { setSelectedJobId((cur) => (cur === id ? null : id)); });
  useEffect(() => {
    // Icon actions: one delegated listener (the buttons are drawn by SongNodes.rowActions); it stops the row's own open handler.
    const host = mainRef.current;
    const onClick = (e: MouseEvent) => {
      const btn = e.target instanceof Element ? e.target.closest('.sn-sugact__btn[data-act="stages"]') : null;
      const id = btn?.closest('[data-run-id]')?.getAttribute('data-run-id');
      if (!btn || !id) return;
      e.stopPropagation();
      toggleRef.current(id);
    };
    host?.addEventListener('click', onClick);
    ROW_API().suggestionTips();
    return () => { host?.removeEventListener('click', onClick); };
  }, []);

  const columns = useMemo<DataTableColumn<ScrapeRun>[]>(
    () => [
      {
        id: 'query',
        header: 'Target / Query',
        fixed: true,
        cell: renderQueryCell,
        sortValue: (r) => r.query,
      },
      {
        id: 'source',
        header: 'Source',
        cell: renderSourceCell,
        sortValue: (r) => r.source,
      },
      {
        id: 'state',
        header: 'Status',
        cell: renderStatusCell,
        sortValue: (r) => r.state,
      },
      {
        id: 'tracks',
        header: 'Tracks yield',
        numeric: true,
        cell: renderTracksCell,
        sortValue: (r) => r.tracks ?? -1,
      },
      {
        id: 'time',
        header: 'Created',
        cell: renderTimeCell,
        sortValue: (r) => new Date(r.createdAt).getTime(),
      },
      {
        id: 'duration',
        header: 'Duration',
        numeric: true,
        cell: renderDurationCell,
        sortValue: (r) => r.seconds ?? -1,
      },
    ],
    [],
  );

  return (
    <main className="sn-page__main" id="main" tabIndex={-1} ref={mainRef}>
      <PageHeader
        mod="pipeline"
        here="Run history"
        lead="Pipeline"
        title="Run history"
        desc="Complete history of scrape and pipeline runs, durations, and resolve yields."
        actions={
          <Button
            kind="quiet"
            size="sm"
            onClick={reloadRuns}
            disabled={loadingRuns}
            aria-busy={reloading || undefined}
          >
            <RefreshCw size={14} className={loadingRuns ? 'sn-spinner' : ''} aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        }
      />

      <div style={{ display: 'flex', gap: 'var(--space-2)', margin: 'var(--space-4) 0', flexWrap: 'wrap' }}>
        {filterOptions.map((c) => (
          <button
            key={c.id}
            type="button"
            className="sn-chip sn-filter-chip"
            aria-pressed={filter === c.id}
            data-empty={runsLoaded && c.count === 0 ? '' : undefined}
            onClick={() => setFilter(c.id)}
          >
            <span>{c.label}</span>
            {runsLoaded ? (
              <span className="sn-filter-chip__count">
                <span className="sn-sr">, </span>
                {SN.format.count(c.count)}
                <span className="sn-sr"> {c.count === 1 ? 'run' : 'runs'}</span>
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {selectedRun && (
        <div style={{ margin: 'var(--space-4) 0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-2)' }}>
            <span className="body-strong">Inspect run: {selectedRun.query || selectedRun.id}</span>
            <button
              type="button"
              className="sn-btn sn-btn--quiet sn-btn--sm"
              onClick={() => setSelectedJobId(null)}
            >
              Close inspector
            </button>
          </div>
          <ScrapeJobStages
            jobId={selectedRun.id}
            query={selectedRun.query}
            source={selectedRun.source}
          />
        </div>
      )}

      {showLoadingSkeleton ? (
        <div className="sn-loading-state" aria-busy="true" data-slow={isSlowLoad ? '' : undefined}>
          <div className="sn-data-table sn-data-table--stack">
            <div className="sn-data-table__bar">
              <span className="sn-data-table__count" aria-live="polite">
                <span
                  className="sn-skel"
                  aria-hidden="true"
                  style={{ ['--w' as string]: '5.5rem', ['--h' as string]: '0.9em' }}
                />
                <span className="sn-sr">Loading run history…</span>
              </span>
            </div>
            <div className="sn-tablebox sn-data-table__box" style={{ maxHeight: '480px' }}>
              <table className="sn-table" aria-busy="true">
                <caption>Pipeline and scrape run history</caption>
                <thead>
                  <tr>
                    <th scope="col">Target / Query</th>
                    <th scope="col">Source</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="num">Tracks yield</th>
                    <th scope="col">Created</th>
                    <th scope="col" className="num">Duration</th>
                    <th scope="col">Stages</th>
                  </tr>
                </thead>
                <tbody className="sn-skeleton" aria-busy="true">
                  {SKELETON_ROWS.map((rowIdx) => (
                    <tr key={rowIdx} className="sn-skeleton__row sn-data-table__skel" aria-hidden="true">
                      <td className="sn-data-table__track">
                        <span className="sn-skeleton__lines">
                          <span className="sn-skel sn-skeleton__bar" data-w="3" />
                          <span className="sn-skel sn-skeleton__bar" data-w="1" />
                        </span>
                      </td>
                      <td>
                        <span className="sn-skel sn-skeleton__bar" data-w="2" />
                      </td>
                      <td>
                        <span className="sn-skel sn-skeleton__bar" data-w="1" />
                      </td>
                      <td className="num">
                        <span className="sn-skel sn-skeleton__bar" data-w="1" data-end="" />
                      </td>
                      <td>
                        <span className="sn-skel sn-skeleton__bar" data-w="2" />
                      </td>
                      <td className="num">
                        <span className="sn-skel sn-skeleton__bar" data-w="1" data-end="" />
                      </td>
                      <td>
                        <span className="sn-skel sn-skeleton__bar" data-w="2" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="sn-loading-state__msg" role="status">
            Loading run history…
          </p>
        </div>
      ) : showInitialError ? (
        <section className="sn-error-state" data-status="bad" role="alert" aria-labelledby="runs-error-title">
          <div className="sn-error-state__icon" aria-hidden="true">
            <Server size={20} strokeWidth={2} />
          </div>
          <h2 className="sn-error-state__title" id="runs-error-title">
            Run history couldn’t be loaded
          </h2>
          <div className="sn-error-state__text">
            {runsError || 'The pipeline service did not answer.'}
          </div>
          <p className="sn-error-state__retry">
            Try again in a moment.
          </p>
          <div className="sn-error-state__actions">
            <button type="button" className="sn-btn" onClick={() => { void refresh(); }}>
              Try again
            </button>
          </div>
        </section>
      ) : (
        <div ref={tableSlotRef}>
        <DataTable<ScrapeRun>
          rows={filteredRuns}
          columns={columns}
          rowId={(r) => r.id}
          caption="Pipeline and scrape run history"
          state={filteredRuns.length === 0 ? 'empty' : 'data'}
          emptyMessage={{
            title: 'No runs recorded',
            body: filter === 'all'
              ? 'No scrape or pipeline runs have run yet.'
              : `No runs matching status filter "${filter}".`,
            action: filter !== 'all' ? (
              <button type="button" className="sn-btn sn-btn--sm" onClick={() => setFilter('all')}>
                Clear filter
              </button>
            ) : undefined,
          }}
          rowActions={(r) => (
            <div data-run-id={r.id} dangerouslySetInnerHTML={{ __html: runRowActionsHtml(r, selectedJobId === r.id) }} />
          )}
          onRowOpen={(r) => setSelectedJobId(selectedJobId === r.id ? null : r.id)}
        />
        </div>
      )}
    </main>
  );
};

export default RunsPage;
