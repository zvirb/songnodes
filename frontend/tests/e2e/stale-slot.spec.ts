import type { Page, Route } from '@playwright/test';
import { test, expect, openRoute } from './fixtures';

/**
 * WQ03099 (SR8; RSP-004, RSP-005, RSP-060): when a person's own press reloads data that is on screen, the old
 * content stays in place as a stale slot (.sn-stale, aria-busy="true", a 'Stale' mark, no presses) until the
 * answer lands. Each test holds the API answer open, checks the mark, then releases it and checks the mark goes.
 * API answers come from the fixtures below (page.route); no mock data in source.
 */

/** A held answer: requests wait until release() is called; before hold() they answer at once. */
function gate() {
  let held = false;
  let open: (() => void) | null = null;
  let opened = Promise.resolve();
  return {
    hold() { held = true; opened = new Promise<void>((r) => { open = r; }); },
    release() { held = false; open?.(); },
    async wait() { if (held) await opened; },
  };
}

/** The slot turns stale (RSP-004, RSP-005, RSP-060), then, once the answer is released, returns to normal. */
async function expectStaleCycle(stale: ReturnType<Page['locator']>, release: () => void) {
  await expect(stale).toHaveCount(1);
  await expect(stale).toHaveAttribute('aria-busy', 'true');
  await expect(stale.locator(':scope > .sn-stale__mark')).toHaveText('Stale');
  expect(await stale.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
  const slot = await stale.elementHandle();
  release();
  await expect.poll(() => slot?.evaluate((el) => el.isConnected && !el.classList.contains('sn-stale') && !el.hasAttribute('aria-busy')
    && !el.querySelector(':scope > .sn-stale__mark'))).toBe(true);
}

const NOW = new Date('2026-12-05T01:00:00Z');
const iso = (minutesAgo: number) => new Date(NOW.getTime() - minutesAgo * 60_000).toISOString();
const run = (n: number) => ({
  job_id: `fx-run-${String(n).padStart(4, '0')}-0000-0000`, kind: 'scrape', idempotency_key: `fx-${n}`, status: 'succeeded', attempts: 1, max_attempts: 3,
  run_after: iso(n * 60), started_at: iso(n * 60), finished_at: iso(n * 60 - 2), last_error: null,
  payload: { source: n % 2 ? 'mixesdb' : '1001tracklists', search_query: `Fixture query ${n}` },
  result: { bronze_playlists: 2, bronze_tracks: 40 - n }, created_at: iso(n * 60), updated_at: iso(n * 60 - 2),
});

test('Run history: Refresh keeps the runs on screen as a stale slot until the answer lands', async ({ page }) => {
  const g = gate();
  await page.clock.setFixedTime(NOW);
  await page.route('**/api/**', async (route: Route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/v1/jobs') { await g.wait(); return route.fulfill({ json: [run(1), run(2), run(3)] }); }
    if (path === '/api/v1/outbox/status') return route.fulfill({ json: { consumers: [], dead_letters: 0, projection: {} } });
    return route.fulfill({ json: {} });
  });
  await openRoute(page, '/pipeline/runs');
  const table = page.getByRole('table', { name: 'Pipeline and scrape run history' });
  await expect(table.getByText('Fixture query 1')).toBeVisible();
  g.hold();
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(table.getByText('Fixture query 1')).toBeVisible();
  await expectStaleCycle(page.locator('.sn-stale').filter({ has: table }), () => g.release());
  await expect(table.getByText('Fixture query 1')).toBeVisible();
});

test('Target tracks: turning tracks off keeps the list on screen as a stale slot until it reloads', async ({ page }) => {
  const g = gate();
  const targets = [
    { track_id: 'tt-1', title: 'Fixture Target One', artist: 'Fixture Artist', is_active: true, priority: 'high' },
    { track_id: 'tt-2', title: 'Fixture Target Two', artist: 'Fixture Artist', is_active: true, priority: 'medium' },
  ];
  await page.route('**/api/**', async (route: Route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (req.method() === 'GET' && path === '/api/v1/target-tracks') { await g.wait(); return route.fulfill({ json: targets }); }
    if (req.method() === 'GET' && path === '/api/v1/target-tracks/suggestions') return route.fulfill({ json: [] });
    if (req.method() === 'PUT' && path.startsWith('/api/v1/target-tracks/')) return route.fulfill({ json: {} });
    return route.fulfill({ json: [] });
  });
  await openRoute(page, '/sources/targets');
  const list = page.locator('ul.ttm__list');
  await expect(list.getByText('Fixture Target One')).toBeVisible();
  await page.getByRole('checkbox', { name: /Select Fixture Artist – Fixture Target One/ }).check();
  g.hold();
  await page.getByRole('region', { name: 'Selected target tracks' }).getByRole('button', { name: 'Turn off' }).click();
  const slot = page.locator('.sn-stale').filter({ has: list });
  await expect(list.getByText('Fixture Target One')).toBeVisible();
  await expectStaleCycle(slot, () => g.release());
  await expect(list.getByText('Fixture Target One')).toBeVisible();
});

test('Library: the crate stays on screen as a stale slot while an import reloads it', async ({ page, withLibraryApi: _libraryApi }) => {
  const g = gate();
  await page.route('**/api/**', (route: Route) => {
    if (new URL(route.request().url()).pathname.startsWith('/api/v1/library/')) return route.fallback();
    return route.fulfill({ json: [] });
  });
  await page.route('**/api/v1/library/search**', async (route: Route) => { await g.wait(); return route.fallback(); });
  await page.route('**/api/v1/library/ingest', (route) => route.fulfill({ status: 202, json: { job_id: 'job-fx-1', created: true } }));
  await page.route('**/api/v1/jobs/job-fx-1', (route) => route.fulfill({ json: { id: 'job-fx-1', status: 'succeeded', result: { tracks: 1 } } }));
  await openRoute(page, '/library');
  const table = page.locator('table.sn-table');
  await expect(table.locator('tbody tr').first()).toBeVisible();
  await page.getByRole('button', { name: 'Import library' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Import library' });
  await dialog.locator('input[type="file"]').setInputFiles({ name: 'library.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ generated: '2026-11-30T09:15:00+11:00', tracks: [{ a: 'Fixture Artist', t: 'Fixture One' }] })) });
  g.hold();
  await dialog.getByRole('button', { name: 'Import', exact: true }).click();
  const slot = page.locator('.sn-data-table.sn-stale').filter({ has: table });
  await expect(table.locator('tbody tr').first()).toBeVisible();
  await expectStaleCycle(slot, () => g.release());
  await expect(table.locator('tbody tr').first()).toBeVisible();
});
