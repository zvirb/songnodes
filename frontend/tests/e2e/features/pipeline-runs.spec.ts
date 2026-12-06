import type { Page } from '@playwright/test';
import { test, expect, openRoute } from '../fixtures';

/**
 * Feature check (UX-T03): the pipeline Health page (problems first, four figure tiles, the real review queue
 * count) and the Run history view with status filters, the stages inspector and the run monitor's
 * yield-drop and failure banners. Source: PR #591 "UX-T03: Pipeline health page and run history (UX-03)"
 * (with CIC07 review queue count and CIC08 route smoke). There is no plan/agents brief for UX-T03.
 * API responses come from the test-only fixtures below (page.route); no mock data in source.
 * Report: tests/feature-checks/FC-pipeline-runs.md.
 */

const NOW = new Date('2026-12-05T01:00:00Z');
const iso = (minutesAgo: number) => new Date(NOW.getTime() - minutesAgo * 60_000).toISOString();

/** A scrape job in the GET /api/v1/jobs shape; `tracks` null means the scraper reported no counts. */
const run = (n: number, status: 'queued' | 'running' | 'succeeded' | 'dead', tracks: number | null, playlists: number | null = tracks === null ? null : 2) => ({
  job_id: `fx-run-${String(n).padStart(4, '0')}-0000-0000`, kind: 'scrape', idempotency_key: `fx-${n}`, status, attempts: 1, max_attempts: 3,
  run_after: iso(n * 60), started_at: status === 'queued' ? null : iso(n * 60), finished_at: ['succeeded', 'dead'].includes(status) ? iso(n * 60 - 2) : null,
  last_error: status === 'dead' ? 'Fixture: spider crashed' : null,
  payload: { source: n % 2 ? 'mixesdb' : '1001tracklists', search_query: `Fixture query ${n}` },
  result: status === 'succeeded' ? { bronze_playlists: playlists, bronze_tracks: tracks } : null,
  created_at: iso(n * 60), updated_at: iso(n * 60 - 2),
});

/** Newest first, as the API returns them. One running, three done, one found nothing, one failed. */
const MIXED = [run(1, 'running', null), run(2, 'succeeded', 40), run(3, 'succeeded', 38), run(4, 'succeeded', 0, 0), run(5, 'dead', null), run(6, 'succeeded', 41)];
/** Latest finished run yields 5 tracks after four runs averaging 40: a yield drop. */
const YIELD_DROP = [run(1, 'succeeded', 5), run(2, 'succeeded', 40), run(3, 'succeeded', 42), run(4, 'succeeded', 38), run(5, 'succeeded', 40)];
const HEALTHY = [run(1, 'succeeded', 41), run(2, 'succeeded', 40), run(3, 'succeeded', 39)];

const OUTBOX = {
  consumers: [
    { consumer: 'projection_tracks', backlog: 0, updated_at: iso(2) },
    { consumer: 'graph_projection', backlog: 0, updated_at: iso(2) },
  ],
  dead_letters: 0, projection: {},
};

const stagesFor = (jobId: string) => ({
  job_id: jobId, kind: 'scrape', last_progress_at: iso(1),
  stages: [
    { key: 'queued', label: 'Queued', state: 'done', started_at: iso(60), finished_at: iso(59), detail: null },
    { key: 'scrape', label: 'Scraping and saving raw data', state: 'done', started_at: iso(59), finished_at: iso(58), detail: null,
      progress: { pages: 4, playlists: 2, tracks: 40, updated_at: iso(58) } },
    { key: 'ingest', label: 'Ingest to silver', state: 'done', started_at: iso(58), finished_at: iso(57), detail: null },
    { key: 'projection', label: 'Graph projection', state: 'done', started_at: iso(57), finished_at: iso(56), detail: null },
  ],
});

async function routeRunsApi(page: Page, jobs: unknown[], reviewCount = 12) {
  await page.clock.setFixedTime(NOW);
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/v1/jobs') return route.fulfill({ json: jobs });
    if (path === '/api/v1/outbox/status') return route.fulfill({ json: OUTBOX });
    if (path === '/api/v1/library/review-queue/count') return route.fulfill({ json: { count: reviewCount } });
    if (path === '/api/v1/scrape/window') return route.fulfill({ json: { starts_on: null, ends_on: null, updated_at: null } });
    const stages = path.match(/^\/api\/v1\/jobs\/([^/]+)\/stages$/);
    if (stages) return route.fulfill({ json: stagesFor(stages[1]) });
    return route.fulfill({ json: {} });
  });
}

const runsTable = (page: Page) => page.getByRole('table', { name: 'Pipeline and scrape run history' });
const chip = (page: Page, label: RegExp) => page.locator('.sn-chip').filter({ hasText: label });
const banner = (page: Page) => page.locator('.sn-banner[role="alert"]');

test.describe('UX-T03: Health page', () => {
  test('opens as "Pipeline: Health" with one h1 and four figure tiles including the real review queue count', async ({ page }) => {
    await routeRunsApi(page, HEALTHY);
    await openRoute(page, '/pipeline');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Health');
    const tiles = page.getByRole('list', { name: 'Pipeline at a glance' }).getByRole('listitem');
    await expect(tiles).toHaveCount(4);
    for (const label of ['Last run', 'Resolve yield', 'Review queue', 'Last backup']) {
      await expect(tiles.filter({ hasText: label })).toHaveCount(1);
    }
    await expect(tiles.filter({ hasText: 'Review queue' }).locator('.sn-figure-tile__figure')).toHaveText('12');
    await expect(tiles.filter({ hasText: 'Review queue' }).getByRole('link', { name: 'Open review queue' })).toHaveAttribute('href', '/library/review');
    await expect(tiles.filter({ hasText: 'Last run' })).toContainText('41 tracks');
    await expect(tiles.filter({ hasText: 'Resolve yield' })).toContainText('Healthy');
    await expect(banner(page)).toHaveCount(0);
  });

  test('a review queue count the API does not give is an en dash, not zero', async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await routeRunsApi(page, HEALTHY);
    await page.route('**/api/v1/library/review-queue/count', (route) => route.fulfill({ json: { total: 'unknown' } }));
    await openRoute(page, '/pipeline');
    const tile = page.getByRole('list', { name: 'Pipeline at a glance' }).getByRole('listitem').filter({ hasText: 'Review queue' });
    await expect(tile.locator('.sn-figure-tile__figure')).toHaveText('–');
  });

  test('problems first: a failed run puts one bad banner at the top that opens the run history', async ({ page }) => {
    await routeRunsApi(page, MIXED);
    await openRoute(page, '/pipeline');
    await expect(banner(page)).toHaveCount(1);
    await expect(banner(page)).toHaveAttribute('data-status', 'bad');
    await expect(banner(page)).toContainText('Fixture query 5 failed after errors.');
    await banner(page).getByRole('link', { name: 'See the errors' }).click();
    await expect(runsTable(page)).toBeVisible();
  });

  test('run monitor: a run yielding under half the previous four runs\' average raises a yield-drop warning', async ({ page }) => {
    await routeRunsApi(page, YIELD_DROP);
    await openRoute(page, '/pipeline');
    await expect(banner(page)).toHaveAttribute('data-status', 'warn');
    await expect(banner(page)).toContainText('Resolve yield dropped for Fixture query 1.');
    await expect(banner(page)).toContainText('Fell to 5 tracks, less than half of the previous 4 runs average (40 tracks).');
    const tile = page.getByRole('list', { name: 'Pipeline at a glance' }).getByRole('listitem').filter({ hasText: 'Resolve yield' });
    await expect(tile).toContainText('Yield drop');
    await expect(tile).toContainText('Avg 40 across last 4 runs');
  });
});

test.describe('UX-T03: Run history', () => {
  test('/pipeline/runs opens the run history with one h1 and every run', async ({ page }) => {
    await routeRunsApi(page, MIXED);
    await openRoute(page, '/pipeline/runs');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Run history');
    await expect(runsTable(page).locator('tbody tr')).toHaveCount(MIXED.length);
  });

  test('status chips count each state and filter the table', async ({ page }) => {
    await routeRunsApi(page, MIXED);
    await openRoute(page, '/pipeline/runs');
    await expect(chip(page, /^All runs \(6\)$/)).toBeVisible();
    await expect(chip(page, /^Running \(1\)$/)).toBeVisible();
    await expect(chip(page, /^Done \(3\)$/)).toBeVisible();
    await expect(chip(page, /^Found nothing \(1\)$/)).toBeVisible();
    await expect(chip(page, /^Failed \(1\)$/)).toBeVisible();
    await chip(page, /^Failed/).click();
    await expect(runsTable(page).locator('tbody tr')).toHaveCount(1);
    await expect(runsTable(page)).toContainText('Fixture query 5');
    await chip(page, /^Found nothing/).click();
    await expect(runsTable(page).locator('tbody tr')).toHaveCount(1);
    await expect(runsTable(page)).toContainText('Fixture query 4');
  });

  test('View stages opens the StagedProgress inspector for that run; Close inspector hides it', async ({ page }) => {
    await routeRunsApi(page, MIXED);
    await openRoute(page, '/pipeline/runs');
    const row = runsTable(page).locator('tbody tr').filter({ hasText: 'Fixture query 2' });
    await row.getByRole('button', { name: 'View stages' }).click();
    await expect(page.getByText('Inspect run: Fixture query 2')).toBeVisible();
    const inspector = page.locator('[aria-label="Stages of the scrape for Fixture query 2"]');
    await expect(inspector).toContainText('Graph projection');
    await expect(inspector).toContainText('4 pages, 2 playlists and 40 tracks read');
    await page.getByRole('button', { name: 'Close inspector' }).click();
    await expect(inspector).toHaveCount(0);
  });

  test('with no runs the table says so honestly', async ({ page }) => {
    await routeRunsApi(page, []);
    await openRoute(page, '/pipeline/runs');
    await expect(page.getByText('No runs recorded')).toBeVisible();
    await expect(page.getByText('No scrape or pipeline runs have run yet.')).toBeVisible();
  });

  test('Health and Run history move back and forth from the page buttons', async ({ page }) => {
    await routeRunsApi(page, HEALTHY);
    await openRoute(page, '/pipeline');
    await page.getByRole('button', { name: 'View all in run history' }).click();
    await expect(runsTable(page)).toBeVisible();
    await page.getByRole('button', { name: 'Back to health' }).click();
    await expect(page.getByRole('list', { name: 'Pipeline at a glance' })).toBeVisible();
  });

  test('switching to Run history updates the address to /pipeline/runs (back button and shared links work)', async ({ page }) => {
    test.fixme(true, 'UX-T03-URL: ScraperProgressPage.tsx setView("runs") changes only React state; the address stays /pipeline. See tests/feature-checks/FC-pipeline-runs.md');
    await routeRunsApi(page, HEALTHY);
    await openRoute(page, '/pipeline');
    await page.getByRole('button', { name: 'View all in run history' }).click();
    await expect(page).toHaveURL(/\/pipeline\/runs$/);
  });
});
