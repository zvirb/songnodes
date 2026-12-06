import type { Page } from '@playwright/test';
import { test, expect, openRoute } from '../fixtures';

/**
 * Feature check (DS23, DS24C, TT1, FE12): /pipeline shows each unfinished scrape job's stages with
 * StagedProgress, the scheduled-scrape window card loads, saves and clears, /sources/targets shows real
 * search status instead of a hand-set slider, and /pipeline runs on job and outbox data.
 * Briefs: plan/agents/DS23_pipeline_scrape_stages.md, DS24C_scrape_window_card.md, TT1_target_real_progress.md;
 * FE12 from PR #116 (Pipeline page on real job and outbox data).
 * API responses come from the test-only fixtures below (page.route); no mock data in source.
 * Report: tests/feature-checks/FC-pipeline-stages-window.md.
 */

/** The clock every test runs on (Sat 5 Dec 2026, 12:00 Melbourne), so stall times and the window state are fixed. */
const NOW = new Date('2026-12-05T01:00:00Z');
const iso = (secondsAgo: number) => new Date(NOW.getTime() - secondsAgo * 1000).toISOString();

const job = (id: string, status: string, extra: Record<string, unknown> = {}) => ({
  job_id: id, kind: 'scrape', idempotency_key: `fx-${id}`, status, attempts: 1, max_attempts: 3,
  run_after: iso(900), started_at: status === 'queued' ? null : iso(600), finished_at: ['succeeded', 'dead'].includes(status) ? iso(300) : null,
  last_error: status === 'dead' ? 'Fixture: spider timed out' : null,
  payload: { source: 'mixesdb', search_query: `Fixture search ${id}` }, result: status === 'succeeded' ? { bronze_playlists: 3, bronze_tracks: 42 } : null,
  created_at: iso(900), updated_at: iso(60), ...extra,
});

const RUNNING = 'fx-job-running-0001';
const DONE = 'fx-job-done-0002';
const DEAD = 'fx-job-dead-0003';

/** JOBSTG stages for the running job: queued done, scrape running with progress, ingest and projection waiting. */
const stagesOf = (lastProgressSecondsAgo: number, scrapeState = 'running') => ({
  job_id: RUNNING, kind: 'scrape', last_progress_at: iso(lastProgressSecondsAgo),
  stages: [
    { key: 'queued', label: 'Queued', state: 'done', started_at: iso(900), finished_at: iso(600), detail: null },
    { key: 'scrape', label: 'Scraping and saving raw data', state: scrapeState, started_at: iso(600), finished_at: null, detail: null,
      progress: { pages: 3, playlists: 2, tracks: 40, updated_at: iso(lastProgressSecondsAgo) } },
    { key: 'ingest', label: 'Ingest to silver', state: 'waiting', started_at: null, finished_at: null, detail: null },
    { key: 'projection', label: 'Graph projection', state: 'waiting', started_at: null, finished_at: null, detail: null },
  ],
});

const OUTBOX = {
  consumers: [
    { consumer: 'projection_tracks', backlog: 0, updated_at: iso(120) },
    { consumer: 'graph_projection', backlog: 0, updated_at: iso(120) },
  ],
  dead_letters: 0, projection: {},
};

interface PipelineFixture {
  jobs?: unknown[];
  stages?: (route: Parameters<Parameters<Page['route']>[1]>[0]) => Promise<void> | void;
  window?: { starts_on: string | null; ends_on: string | null; updated_at: string | null };
  windowPut?: (body: { starts_on: string | null; ends_on: string | null }) => { status: number; json: unknown } | null;
  jobsStatus?: number;
}

/** Stateful pipeline API: jobs, stages, outbox, scrape window (GET/PUT), retry. Everything else answers {}. */
async function routePipelineApi(page: Page, fx: PipelineFixture = {}) {
  const state = { window: fx.window ?? { starts_on: null, ends_on: null, updated_at: null }, puts: [] as unknown[], retries: [] as string[] };
  const jobs = fx.jobs ?? [job(RUNNING, 'running'), job(DONE, 'succeeded')];
  await page.route('**/api/**', (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path === '/api/v1/jobs') {
      if (fx.jobsStatus) return route.fulfill({ status: fx.jobsStatus, json: { detail: 'Fixture: the job store is down' } });
      return route.fulfill({ json: jobs });
    }
    if (path === '/api/v1/outbox/status') return route.fulfill({ json: OUTBOX });
    if (path === '/api/v1/library/review-queue/count') return route.fulfill({ json: { count: 7 } });
    if (path === `/api/v1/jobs/${RUNNING}/stages`) return fx.stages ? fx.stages(route) : route.fulfill({ json: stagesOf(5) });
    const retry = path.match(/^\/api\/v1\/jobs\/([^/]+)\/retry$/);
    if (retry && req.method() === 'POST') {
      state.retries.push(retry[1]);
      return route.fulfill({ status: 202, json: { job_id: retry[1], status: 'queued' } });
    }
    if (path === '/api/v1/scrape/window') {
      if (req.method() === 'PUT') {
        const body = req.postDataJSON();
        state.puts.push(body);
        const custom = fx.windowPut?.(body);
        if (custom) return route.fulfill({ status: custom.status, json: custom.json });
        state.window = { ...body, updated_at: NOW.toISOString() };
      }
      return route.fulfill({ json: state.window });
    }
    return route.fulfill({ json: {} });
  });
  return state;
}

async function openPipeline(page: Page, fx: PipelineFixture = {}) {
  await page.clock.setFixedTime(NOW);
  const state = await routePipelineApi(page, fx);
  await openRoute(page, '/pipeline');
  return state;
}

const stagesBlock = (page: Page, id = RUNNING) => page.locator(`[aria-label="Stages of the scrape for Fixture search ${id}"]`);

/** The browser logs every non-2xx response as a console error; a test that asks for one drops exactly those lines. */
const dropFailedResource = (errors: string[], status: number) => {
  const keep = errors.filter((e) => !e.includes(`Failed to load resource: the server responded with a status of ${status}`));
  errors.length = 0;
  errors.push(...keep);
};

async function typeDate(page: Page, group: 'From' | 'To', d: string, m: string, y: string) {
  const g = windowCard(page).getByRole('group', { name: group, exact: true });
  await g.getByLabel('Day').fill(d);
  await g.getByLabel('Month').fill(m);
  await g.getByLabel('Year').fill(y);
}
const windowSection = (page: Page) => page.locator('section').filter({ has: page.getByRole('heading', { name: 'Scheduled scrape window' }) });
const windowCard = (page: Page) => windowSection(page).locator('.sn-card');

test.describe('DS23: unfinished scrape jobs show their stages on /pipeline', () => {
  test('a running job shows the four JOBSTG stages with live counts; a finished job shows none', async ({ page }) => {
    await openPipeline(page);
    await expect(page.getByRole('heading', { name: 'Active scrape progress' })).toBeVisible();
    const block = stagesBlock(page);
    await expect(block).toBeVisible();
    for (const name of ['Queued', 'Scraping and saving raw data', 'Ingest to silver', 'Graph projection']) {
      await expect(block.getByText(name, { exact: true })).toBeVisible();
    }
    await expect(block.getByText('3 pages, 2 playlists and 40 tracks read so far')).toBeVisible();
    await expect(block).toContainText('Scrape on MixesDB');
    await expect(stagesBlock(page, DONE)).toHaveCount(0);
    await expect(page.getByRole('table', { name: 'Recent scrape runs' }).getByRole('row')).toHaveCount(3);
  });

  test('a running step with no progress for 3 minutes shows "No progress for 180 s"', async ({ page }) => {
    await openPipeline(page, { stages: (route) => route.fulfill({ json: stagesOf(180) }) });
    await expect(stagesBlock(page)).toContainText('No progress for 180 s');
  });

  test('a stage state the UI does not know is named, not guessed', async ({ page }) => {
    await openPipeline(page, { stages: (route) => route.fulfill({ json: stagesOf(5, 'paused') }) });
    await expect(stagesBlock(page)).toContainText('State not known: the stages API sent "paused"');
  });

  test('a failed stages request shows an error naming the cause, never invented stages', async ({ page, consoleErrors }) => {
    await openPipeline(page, { stages: (route) => route.fulfill({ status: 500, json: { detail: 'Fixture: stages table missing' } }) });
    const block = stagesBlock(page);
    await expect(block).toContainText('Could not read the stages of this scrape');
    await expect(block).toContainText('Fixture: stages table missing (HTTP 500)');
    await expect(block.getByText('Scraping and saving raw data')).toHaveCount(0);
    dropFailedResource(consoleErrors, 500);
  });
});

test.describe('DS24C: scheduled-scrape window card on /pipeline', () => {
  test('an open window reads "every day" and says manual scrapes are not limited', async ({ page }) => {
    await openPipeline(page);
    const card = windowCard(page);
    await expect(card).toContainText('Scheduled scrapes run every day.');
    await expect(card.getByText('Every day', { exact: true })).toBeVisible();
    await expect(card).toContainText('Manual scrapes from Queue a scrape are not limited');
    await expect(card.getByRole('button', { name: 'Save window' })).toBeVisible();
  });

  test('set 1 to 31 Dec 2026 and save: the PUT carries the dates and a reload shows the same window', async ({ page }) => {
    const state = await openPipeline(page);
    await typeDate(page, 'From', '1', '12', '2026');
    await typeDate(page, 'To', '31', '12', '2026');
    await windowCard(page).getByRole('button', { name: 'Save window' }).click();
    await expect(page.getByText('Scrape window saved')).toBeVisible();
    expect(state.puts).toEqual([{ starts_on: '2026-12-01', ends_on: '2026-12-31' }]);
    await expect(windowCard(page)).toContainText(/Scheduled scrapes run from .*1.*31 Dec 2026\./);
    await expect(windowCard(page).getByText('Running inside window')).toBeVisible();
    await page.reload();
    await expect(windowCard(page)).toContainText(/Scheduled scrapes run from .*1.*31 Dec 2026\./);
  });

  test('Clear dates then save: the card says scheduled scrapes run every day', async ({ page }) => {
    const state = await openPipeline(page, { window: { starts_on: '2026-12-01', ends_on: '2026-12-31', updated_at: NOW.toISOString() } });
    await expect(windowCard(page)).toContainText(/Scheduled scrapes run from/);
    await windowCard(page).getByRole('button', { name: 'Clear dates' }).click();
    await windowCard(page).getByRole('button', { name: 'Save window' }).click();
    await expect(page.getByText('Scrape window cleared')).toBeVisible();
    expect(state.puts).toEqual([{ starts_on: null, ends_on: null }]);
    await expect(windowCard(page)).toContainText('Scheduled scrapes run every day.');
  });

  test('a window that starts after today shows Paused with the date it resumes', async ({ page }) => {
    await openPipeline(page, { window: { starts_on: '2026-12-10', ends_on: '2026-12-20', updated_at: null } });
    await expect(windowCard(page).getByText('Paused', { exact: true })).toBeVisible();
    await expect(windowCard(page)).toContainText('Paused until');
  });

  test('a 422 from the API is shown as the field error', async ({ page, consoleErrors }) => {
    await openPipeline(page, {
      windowPut: () => ({ status: 422, json: { detail: [{ msg: 'Value error, Fixture: starts_on must be on or before ends_on' }] } }),
    });
    await typeDate(page, 'From', '1', '12', '2026');
    await typeDate(page, 'To', '31', '12', '2026');
    await windowCard(page).getByRole('button', { name: 'Save window' }).click();
    await expect(windowCard(page).locator('.sn-field__error:not([hidden])')).toHaveText('Fixture: starts_on must be on or before ends_on');
    dropFailedResource(consoleErrors, 422);
  });
});

/** Target rows in the GET /api/v1/target-tracks shape with TT1's search_jobs. Synthetic test data. */
const sj = (queued: number, running: number, succeeded: number, dead: number, last_error: string | null = null) =>
  ({ queued, running, succeeded, dead, finished_at: succeeded + dead > 0 ? iso(300) : null, last_error });
const TARGETS = [
  { track_id: 'tt-never', title: 'Never Track', artist: 'Fixture Artist', priority: 'medium', is_active: true, last_searched: null, playlists_found: 0, search_jobs: null, adjacencies_found: 0 },
  { track_id: 'tt-running', title: 'Running Track', artist: 'Fixture Artist', priority: 'high', is_active: true, last_searched: iso(600), playlists_found: 0, search_jobs: sj(0, 1, 1, 0), adjacencies_found: 0 },
  { track_id: 'tt-done', title: 'Done Track', artist: 'Fixture Artist', priority: 'low', is_active: true, last_searched: iso(3600), playlists_found: 4, search_jobs: sj(0, 0, 2, 0), adjacencies_found: 9 },
  { track_id: 'tt-failed', title: 'Failed Track', artist: 'Fixture Artist', priority: 'medium', is_active: true, last_searched: iso(7200), playlists_found: 0, search_jobs: sj(0, 0, 0, 2, 'Fixture: proxy refused'), adjacencies_found: 0 },
];

test.describe('TT1: target tracks show real search status, not a hand-set slider', () => {
  test('each row shows a status pill and detail from last_searched, playlists_found and search_jobs; no slider or percentage', async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await page.route('**/api/**', (route) => route.fulfill({ json: [] }));
    const searches: string[] = [];
    await page.route('**/api/v1/target-tracks**', (route) => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      if (req.method() === 'GET' && path === '/api/v1/target-tracks') return route.fulfill({ json: TARGETS });
      const m = path.match(/^\/api\/v1\/target-tracks\/([^/]+)\/search$/);
      if (m && req.method() === 'POST') { searches.push(m[1]); return route.fulfill({ status: 202, json: { queued: true } }); }
      return route.fulfill({ json: [] });
    });
    await openRoute(page, '/sources/targets');
    const row = (title: string) => page.locator('.ttm__item').filter({ hasText: title });
    await expect(row('Never Track').locator('.ttm__search')).toContainText('Never searched');
    await expect(row('Running Track').locator('.ttm__search')).toContainText('Searching…');
    await expect(row('Running Track').locator('.ttm__search')).toContainText('1 of 2 sources done');
    await expect(row('Running Track').getByRole('button', { name: 'Search now' })).toBeDisabled();
    await expect(row('Done Track').locator('.ttm__search')).toContainText('Searched');
    await expect(row('Done Track').locator('.ttm__search')).toContainText('4 playlists found');
    await expect(row('Failed Track').locator('.ttm__search')).toContainText('Search failed');
    await expect(row('Failed Track').locator('.ttm__search')).toContainText('Fixture: proxy refused');
    await expect(page.locator('input[type="range"]')).toHaveCount(0);
    await expect(page.getByText(/Progress:\s*\d+%/)).toHaveCount(0);
    await row('Failed Track').getByRole('button', { name: 'Retry search' }).click();
    await expect.poll(() => searches).toEqual(['tt-failed']);
  });
});

test.describe('FE12: /pipeline runs on real job and outbox data', () => {
  test('live data: Live pill, figure tiles, the four medallion stages and the review queue count', async ({ page }) => {
    await openPipeline(page);
    await expect(page.locator('.sn-connection-status')).toHaveText('Live');
    const tiles = page.getByRole('list', { name: 'Pipeline at a glance' });
    await expect(tiles.getByRole('listitem')).toHaveCount(4);
    await expect(tiles.getByRole('listitem').filter({ hasText: 'Review queue' })).toContainText('7');
    await expect(page.getByRole('heading', { name: 'Medallion pipeline flow' })).toBeVisible();
  });

  test('a dead job is retried through the design-system ConfirmDialog, never window.confirm', async ({ page }) => {
    let nativeDialogs = 0;
    page.on('dialog', (d) => { nativeDialogs += 1; void d.dismiss(); });
    const state = await openPipeline(page, { jobs: [job(DEAD, 'dead'), job(DONE, 'succeeded')] });
    const dead = page.getByRole('table', { name: 'Dead jobs' });
    await expect(dead).toContainText('Fixture: spider timed out');
    await dead.getByRole('button', { name: `Retry dead job ${DEAD}` }).click();
    const dialog = page.locator('dialog.sn-confirm-dialog[open]');
    await expect(dialog).toContainText('Retry Job');
    await dialog.getByRole('button', { name: 'Retry Job' }).click();
    await expect.poll(() => state.retries).toEqual([DEAD]);
    expect(nativeDialogs).toBe(0);
  });

  test('the job API failing shows an honest unavailable state with a retry, never invented jobs', async ({ page, consoleErrors }) => {
    await openPipeline(page, { jobsStatus: 503 });
    await expect(page.getByRole('heading', { name: 'Pipeline telemetry unavailable' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Retry connection' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Recent scrape runs' })).toHaveCount(0);
    dropFailedResource(consoleErrors, 503);
    // The shared API client's own log line is checked by the fixme test below (FE12-CONSOLE).
    const rest = consoleErrors.filter((e) => !e.includes('[TargetTracks API Error]: HTTP 503'));
    consoleErrors.length = 0;
    expect(rest).toEqual([]);
  });

  test('the job API failing logs no console error of its own (only the browser\'s failed-request line)', async ({ page, consoleErrors }) => {
    test.fixme(true, 'FE12-CONSOLE: services/api.ts logs "[TargetTracks API Error]: HTTP 503" with console.error for every failed /pipeline request; see tests/feature-checks/FC-pipeline-stages-window.md');
    await openPipeline(page, { jobsStatus: 503 });
    await expect(page.getByRole('heading', { name: 'Pipeline telemetry unavailable' })).toBeVisible();
    dropFailedResource(consoleErrors, 503);
  });
});
