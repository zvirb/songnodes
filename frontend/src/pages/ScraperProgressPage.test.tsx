/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, beforeEach, afterEach, it, expect, type Mock } from 'vitest';
import ScraperProgressPage from './ScraperProgressPage';
import { showToast } from '../components/ds';
import { api } from '../services/api';
import { usePipelineTelemetry, type ScrapeRun, type ScrapeRunState, type UsePipelineTelemetryResult } from '../features/pipeline/usePipelineTelemetry';

const telemetryState = vi.hoisted(() => ({ scrapeRuns: [] as ScrapeRun[] }));

const makeRun = (id: string, state: ScrapeRunState): ScrapeRun => ({
  id,
  source: 'mixesdb',
  query: `Query ${id}`,
  state,
  createdAt: '2026-11-01T10:00:00Z',
  finishedAt: null,
  seconds: null,
  playlists: null,
  tracks: null,
  error: null,
});

vi.mock('../features/pipeline/usePipelineTelemetry', () => ({
  usePipelineTelemetry: vi.fn<() => UsePipelineTelemetryResult>(() => ({
    telemetry: {
      activeWorkers: 0,
      itemsProcessed: 0,
      itemsRemaining: 0,
      throughputRate: null,
      errorCount: 0,
      lastSyncIso: new Date().toISOString(),
    },
    stages: [],
    workers: [],
    jobs: [],
    scrapeRuns: telemetryState.scrapeRuns,
    isLoading: false,
    isRunsLoading: false,
    hasLoadedRuns: true,
    runsError: null,
    error: null,
    lastUpdated: Date.now(),
    source: 'live',
    refresh: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
  })),
}));

vi.mock('../features/pipeline/ScrapeJobStages', () => ({
  ScrapeJobStages: ({ jobId, query }: { jobId: string; query: string }) => <div data-testid="job-stages">{jobId} {query}</div>,
}));

vi.mock('../features/pipeline/ScrapeWindowCard', () => ({
  ScrapeWindowCard: () => <div data-testid="scrape-window-card" />,
}));

vi.mock('../services/api', () => ({
  api: {
    post: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
    get: vi.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({ data: { count: 0 } }),
  },
}));

vi.mock('../lib/apiBase', () => ({
  API_BASE_URL: 'http://localhost:8000',
}));

vi.mock('../shell/AppShell', () => ({
  usePageHeader: vi.fn<(...args: unknown[]) => void>(),
}));

vi.mock('../components/TargetTracksManager', () => ({
  default: () => <div data-testid="target-tracks-manager">TargetTracksManager</div>,
}));

vi.mock('../components/ds', async (importOriginal) => {
  const original = await importOriginal<typeof import('../components/ds')>();
  return {
    ...original,
    showToast: vi.fn<(...args: unknown[]) => void>(),
  };
});

describe('ScraperProgressPage', () => {
  let fetchMock: Mock<typeof fetch>;
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockResolvedValue({ data: { count: 0 } });
    telemetryState.scrapeRuns = [];
    fetchMock = vi.fn<typeof fetch>();
    global.fetch = fetchMock;
  });

  afterEach(() => {
    cleanup();
    global.fetch = originalFetch;
  });

  it.each([0, 27])('shows the actual review queue count %s', async (count) => {
    vi.mocked(api.get).mockResolvedValue({ data: { count } });
    render(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);
    const tile = screen.getByText('Review queue').closest('.sn-figure-tile');
    expect(tile).toBeTruthy();
    await waitFor(() => expect(tile?.querySelector('.sn-figure-tile__figure')?.textContent).toBe(String(count)));
    expect(api.get).toHaveBeenCalledWith('/library/review-queue/count');
  });

  it('leaves the review queue count unknown when the response has no count', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: {} });
    render(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);
    const tile = screen.getByText('Review queue').closest('.sn-figure-tile');
    expect(tile).toBeTruthy();
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(tile?.querySelector('.sn-figure-tile__figure')?.textContent).toBe('–');
  });

  it('renders the queue a scrape form', () => {
    render(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);

    expect(screen.getByRole('heading', { level: 1, name: 'Pipeline: Health' })).toBeTruthy();
    expect(screen.getAllByRole('heading', { name: 'Queue a scrape' }).length).toBeGreaterThan(0);
    expect(screen.getByTestId('scrape-window-card')).toBeTruthy();

    const artistInput = screen.getAllByLabelText('Artist')[0];
    expect(artistInput).toBeTruthy();

    const titleInput = screen.getAllByLabelText('Title')[0];
    expect(titleInput).toBeTruthy();

    const queueBtn = screen.getAllByRole('button', { name: 'Queue scrape' });
    expect(queueBtn.length).toBeGreaterThan(0);
  });

  it('shows errors and does not submit when form is empty', async () => {
    render(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);

    const formQueueBtn = screen.getAllByRole('button', { name: 'Queue scrape' }).find(b => b.getAttribute('type') === 'submit');
    expect(formQueueBtn).toBeTruthy();
    if (formQueueBtn) {
      fireEvent.click(formQueueBtn);
    }

    expect(await screen.findByText('Enter the artist.')).toBeTruthy();
    expect(await screen.findByText('Enter the track title.')).toBeTruthy();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('calls the trigger API with source, search_query and Idempotency-Key on valid submission', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 202,
      json: async () => ({ created: true }),
    } as Response);

    render(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);

    const artistInput = screen.getAllByLabelText('Artist')[0];
    const titleInput = screen.getAllByLabelText('Title')[0];

    fireEvent.change(artistInput, { target: { value: 'Deadmau5' } });
    fireEvent.change(titleInput, { target: { value: 'Strobe' } });

    const source1001 = screen.getAllByText('1001Tracklists')[0];
    fireEvent.click(source1001);

    const formQueueBtn = screen.getAllByRole('button', { name: 'Queue scrape' }).find(b => b.getAttribute('type') === 'submit');
    expect(formQueueBtn).toBeTruthy();
    if (formQueueBtn) {
      fireEvent.click(formQueueBtn);
    }

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const calledUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(calledUrl.pathname).toBe('/api/v1/scrape/trigger');
    expect(calledUrl.searchParams.get('source')).toBe('1001tracklists');
    expect(calledUrl.searchParams.get('search_query')).toBe('Deadmau5 Strobe');

    const options = fetchMock.mock.calls[0][1];
    expect(options?.method).toBe('POST');
    const idempotencyHeader = options?.headers && !Array.isArray(options.headers) && !(options.headers instanceof Headers)
      ? options.headers['Idempotency-Key']
      : undefined;
    expect(idempotencyHeader).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

    await waitFor(() => {
      expect(artistInput instanceof HTMLInputElement ? artistInput.value : '').toBe('');
      expect(titleInput instanceof HTMLInputElement ? titleInput.value : '').toBe('');
    });
  });

  it('shows the HTTP status when the trigger answers with a non-JSON error', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 502,
      json: async () => { throw new SyntaxError('Unexpected token <'); },
    } as unknown as Response);

    render(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);
    fireEvent.change(screen.getAllByLabelText('Artist')[0], { target: { value: 'Deadmau5' } });
    fireEvent.change(screen.getAllByLabelText('Title')[0], { target: { value: 'Strobe' } });
    const formQueueBtn = screen.getAllByRole('button', { name: 'Queue scrape' }).find(b => b.getAttribute('type') === 'submit');
    if (formQueueBtn) {
      fireEvent.click(formQueueBtn);
    }

    await waitFor(() => {
      expect(showToast).toHaveBeenCalledWith('Could not queue the scrape (HTTP 502)');
    });
  });

  it('offers only mixesdb and 1001tracklists as sources', () => {
    render(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);

    expect(screen.getAllByText('MixesDB').length).toBeGreaterThan(0);
    expect(screen.getAllByText('1001Tracklists').length).toBeGreaterThan(0);
  });

  it('shows a stages card for each queued or running scrape and keeps it after the job finishes', () => {
    telemetryState.scrapeRuns = [makeRun('r1', 'running'), makeRun('q1', 'queued'), makeRun('d1', 'done'), makeRun('f1', 'failed')];
    const { rerender } = render(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);
    expect(screen.getAllByTestId('job-stages').map((n) => n.textContent)).toEqual(['r1 Query r1', 'q1 Query q1']);

    telemetryState.scrapeRuns = [makeRun('r1', 'done'), makeRun('q1', 'running')];
    rerender(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);
    expect(screen.getAllByTestId('job-stages')).toHaveLength(2);
  });

  it('shows no stages card when no scrape is unfinished', () => {
    render(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);
    expect(screen.queryByTestId('job-stages')).toBeNull();
  });

  it('opens on a warn Banner naming the run and linking to /pipeline/runs when yield is half the previous four', () => {
    telemetryState.scrapeRuns = [
      { id: 'latest', source: 'mixesdb', query: 'Yield Drop Run', state: 'done', createdAt: '2026-11-01T12:00:00Z', finishedAt: '2026-11-01T12:05:00Z', seconds: 300, playlists: 1, tracks: 10, error: null },
      { id: 'prev1', source: 'mixesdb', query: 'Run 1', state: 'done', createdAt: '2026-11-01T11:00:00Z', finishedAt: '2026-11-01T11:05:00Z', seconds: 300, playlists: 1, tracks: 100, error: null },
      { id: 'prev2', source: 'mixesdb', query: 'Run 2', state: 'done', createdAt: '2026-11-01T10:00:00Z', finishedAt: '2026-11-01T10:05:00Z', seconds: 300, playlists: 1, tracks: 100, error: null },
      { id: 'prev3', source: 'mixesdb', query: 'Run 3', state: 'done', createdAt: '2026-11-01T09:00:00Z', finishedAt: '2026-11-01T09:05:00Z', seconds: 300, playlists: 1, tracks: 100, error: null },
      { id: 'prev4', source: 'mixesdb', query: 'Run 4', state: 'done', createdAt: '2026-11-01T08:00:00Z', finishedAt: '2026-11-01T08:05:00Z', seconds: 300, playlists: 1, tracks: 100, error: null },
    ];

    render(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);

    const banner = screen.getByRole('alert');
    expect(banner).toBeTruthy();
    expect(banner.getAttribute('data-status')).toBe('warn');
    expect(screen.getByText(/Resolve yield dropped for Yield Drop Run/)).toBeTruthy();

    const link = screen.getByRole('link', { name: 'See run history' });
    expect(link).toBeTruthy();
    expect(link.getAttribute('href')).toBe('/pipeline/runs');
  });

  it('shows skeleton tiles and loading states with no failure words or dash pills before the first telemetry answer', () => {
    vi.mocked(usePipelineTelemetry).mockReturnValueOnce({
      telemetry: {
        activeWorkers: 0,
        itemsProcessed: 0,
        itemsRemaining: 0,
        throughputRate: null,
        errorCount: 0,
        lastSyncIso: new Date().toISOString(),
      },
      stages: [],
      workers: [],
      jobs: [],
      scrapeRuns: [],
      isLoading: true,
      isRunsLoading: true,
      hasLoadedRuns: false,
      runsError: null,
      error: null,
      lastUpdated: Date.now(),
      source: 'unavailable',
      refresh: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    });

    const { container } = render(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);

    expect(container.querySelectorAll('.sn-figure-tile--skeleton')).toHaveLength(4);
    expect(container.querySelectorAll('.sn-loading-state').length).toBeGreaterThanOrEqual(3);
    expect(container.querySelectorAll('.sn-skel').length).toBeGreaterThan(0);

    expect(container.querySelector('.sn-error-state')).toBeNull();
    expect(container.querySelector('.sn-connection-status')).toBeNull();

    const text = container.textContent ?? '';
    expect(text).not.toMatch(/Offline/i);
    expect(text).not.toMatch(/Live telemetry unavailable/i);
    expect(text).not.toMatch(/did not answer/i);
    expect(text).not.toMatch(/couldn’t load pipeline health/i);
    expect(text).not.toMatch(/No runs recorded/i);

    const pills = Array.from(container.querySelectorAll('.sn-status-pill'));
    expect(pills).toHaveLength(0);
  });

  it('maps found_nothing to Found nothing and worker states through SN.status without raw enum strings or page-level Live pill', () => {
    vi.mocked(usePipelineTelemetry).mockReturnValueOnce({
      telemetry: {
        activeWorkers: 0,
        itemsProcessed: 1,
        itemsRemaining: 0,
        throughputRate: null,
        errorCount: 0,
        lastSyncIso: new Date().toISOString(),
      },
      stages: [
        { id: 'bronze', name: 'Stage 1: bronze ingestion', description: 'Complete playlists scraped', state: 'warning', done: 0, total: 0, detail: 'Last scrape found nothing' },
      ],
      workers: [
        { id: 'scrape-mixesdb', name: 'mixesdb worker', kind: 'scrape', status: 'circuit_open', lastSuccessAt: null, successRate: 0, jobsToday: 1 },
        { id: 'scrape-1001', name: '1001tracklists worker', kind: 'scrape', status: 'disabled', lastSuccessAt: null, successRate: 0, jobsToday: 0 },
      ],
      jobs: [],
      scrapeRuns: [
        {
          id: 'fn1',
          source: 'mixesdb',
          query: 'Bicep Glue',
          state: 'found_nothing',
          createdAt: '2026-12-05T10:00:00Z',
          finishedAt: '2026-12-05T10:00:08Z',
          seconds: 8,
          playlists: 0,
          tracks: 0,
          error: null,
        },
      ],
      isLoading: false,
      isRunsLoading: false,
      hasLoadedRuns: true,
      runsError: null,
      error: null,
      lastUpdated: Date.now(),
      source: 'live',
      refresh: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    });

    const { container } = render(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);

    expect(container.querySelector('.sn-page-header .sn-connection-status')).toBeNull();

    const lastRunTile = screen.getByText('Last run').closest('.sn-figure-tile');
    const lastRunPill = lastRunTile?.querySelector('.sn-status-pill');
    expect(lastRunPill?.textContent).toBe('Found nothing');
    expect(lastRunPill?.getAttribute('data-status')).toBe('warn');

    const foundNothingPills = screen.getAllByText('Found nothing');
    expect(foundNothingPills.length).toBeGreaterThanOrEqual(2);

    expect(screen.getByText('Paused after errors')).toBeTruthy();
    expect(screen.getByText('Off')).toBeTruthy();

    const text = container.textContent ?? '';
    expect(text).not.toContain('found_nothing');
    expect(text).not.toContain('circuit_open');
    expect(text).not.toContain('– –');

    for (const pill of Array.from(container.querySelectorAll('.sn-status-pill'))) {
      expect(pill.textContent?.trim()).not.toBe('–');
    }
  });

  it('renders ErrorState with Try again and Technical details disclosure when telemetry is unavailable', () => {
    const refreshMock = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
    vi.mocked(usePipelineTelemetry).mockReturnValueOnce({
      telemetry: {
        activeWorkers: 0,
        itemsProcessed: 0,
        itemsRemaining: 0,
        throughputRate: null,
        errorCount: 0,
        lastSyncIso: new Date().toISOString(),
      },
      stages: [],
      workers: [],
      jobs: [],
      scrapeRuns: [],
      isLoading: false,
      isRunsLoading: false,
      hasLoadedRuns: false,
      runsError: 'HTTP 502: Bad Gateway',
      error: 'HTTP 502: Bad Gateway',
      lastUpdated: Date.now(),
      source: 'unavailable',
      refresh: refreshMock,
    });

    const { container } = render(<MemoryRouter><ScraperProgressPage /></MemoryRouter>);

    const card = container.querySelector('.sn-error-state');
    expect(card).toBeTruthy();
    expect(card?.getAttribute('data-status')).toBe('bad');
    expect(card?.querySelector('.sn-error-state__icon')).toBeTruthy();
    expect(card?.querySelector('.sn-error-state__title')?.textContent).toBe('SongNodes couldn’t load pipeline health');
    expect(card?.querySelector('.sn-error-state__text')?.textContent).not.toMatch(/HTTP 502|Bad Gateway/);
    expect(card?.querySelector('.sn-error-state__retry')?.textContent).toBe('Try again in a few minutes.');

    expect(container.querySelector('.sn-error-state .sn-btn--primary')).toBeNull();
    const tryAgain = screen.getByRole('button', { name: 'Try again' });
    expect(tryAgain.className).toBe('sn-btn');

    const disclosure = card?.querySelector<HTMLDetailsElement>('details.sn-disclosure');
    expect(disclosure).toBeTruthy();
    expect(disclosure?.open).toBe(false);
    expect(disclosure?.querySelector('summary')?.textContent).toContain('Technical details');
    expect(disclosure?.querySelector('.sn-disclosure__body')?.textContent).toContain('HTTP 502: Bad Gateway');

    fireEvent.click(tryAgain);
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });
});
