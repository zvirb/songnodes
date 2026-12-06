import { test as plain, type Locator, type Page, type Request } from '@playwright/test';
import { test, expect, openRoute } from '../fixtures';

/**
 * Feature check (UX-T01, REL01): the Review queue page at /library/review, the overrides it writes
 * (POST /api/v1/library/overrides) and the review queue count endpoint the Pipeline page reads.
 * Sources: merged PR #589 (6d74c06e, UX-T01) and its STATUS slot, PR #604 (23acd20d, REL01). There is
 * no plan/agents brief for UX-T01. API responses come from the test-only fixtures below (page.route);
 * no mock data in source. Report: tests/feature-checks/FC-review-queue.md.
 */

type Item = {
  track_id: string; artist: string; title: string; mix_version?: string | null; bpm?: number | null;
  energy_score?: number | null; genre_pillar?: string | null; rotation_status?: string | null;
  local_path?: string | null; reason: 'missing_bpm' | 'energy_estimate' | 'needs_review'; crate?: string | null;
};

/** Test data in the GET /api/v1/library/review-queue shape: 2 missing BPM, 2 energy estimates, 1 needs check. */
const QUEUE: Item[] = [
  { track_id: 'fx-rq-001', artist: 'Fixture Artist A', title: 'Night Drive', mix_version: 'Extended Mix', bpm: null, energy_score: null, reason: 'missing_bpm', crate: 'Fixture crate 1' },
  { track_id: 'fx-rq-002', artist: 'Fixture Artist B', title: 'Low Tide', bpm: 124, energy_score: 7.4, genre_pillar: 'UKG', rotation_status: 'Standard', reason: 'energy_estimate' },
  { track_id: 'fx-rq-003', artist: 'Fixture Artist C', title: 'Static Bloom', bpm: 128, energy_score: 5, reason: 'energy_estimate' },
  { track_id: 'fx-rq-004', artist: 'Fixture Artist D', title: 'Iron Garden', bpm: 132, energy_score: 8, genre_pillar: 'Techno', rotation_status: 'High Rotation', local_path: '/music/fixture/iron-garden.flac', reason: 'needs_review' },
  { track_id: 'fx-rq-005', artist: 'Other Fixture', title: 'Sunrise Loop', bpm: null, energy_score: 6, reason: 'missing_bpm' },
];

type Api = { queueCalls: string[]; overrides: Record<string, unknown>[] };
type Opts = { queue?: Item[]; total?: number; queueStatus?: number; overrideStatus?: (body: Record<string, unknown>) => number };

/** Routes every request the page and shell make: review queue, overrides, count, and the shell's empty lists. */
async function routeApi(page: Page, opts: Opts = {}): Promise<Api> {
  const api: Api = { queueCalls: [], overrides: [] };
  let queueStatus = opts.queueStatus ?? 200;
  await page.route('**/api/**', (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    if (/^\/api\/v1\/(attributions|target-tracks)$/.test(path)) return route.fulfill({ json: [] });
    if (path === '/api/v1/library/review-queue' && req.method() === 'GET') {
      api.queueCalls.push(url.search);
      if (queueStatus !== 200) { queueStatus = 200; return route.fulfill({ status: 500, json: { detail: 'Fixture: review queue unavailable' } }); }
      const rows = opts.queue ?? QUEUE;
      return route.fulfill({ json: rows, headers: { 'X-Total-Count': String(opts.total ?? rows.length) } });
    }
    if (path === '/api/v1/library/review-queue/count') return route.fulfill({ json: { count: opts.total ?? (opts.queue ?? QUEUE).length } });
    if (path === '/api/v1/library/overrides' && req.method() === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      api.overrides.push(body);
      const status = opts.overrideStatus?.(body) ?? 200;
      if (status !== 200) return route.fulfill({ status, json: { detail: 'Fixture: overrides file is locked' } });
      return route.fulfill({ json: { track_id: body.track_id, saved: true } });
    }
    return route.fulfill({ status: 404, json: { detail: `not routed in review-queue.spec: ${path}` } });
  });
  return api;
}

const table = (page: Page) => page.getByRole('table', { name: 'Library review queue' });
const rows = (page: Page) => table(page).locator('tbody tr');
const row = (page: Page, text: string) => rows(page).filter({ hasText: text });
const chip = (page: Page, label: string) => page.locator('button.sn-filter-chip').filter({ hasText: label });
/** The editable cell (control plus its Saving / Saved / Save failed mark) that holds a control. */
const cellOf = (control: Locator) => control.locator('xpath=ancestor::div[contains(@class, "sn-editable-cell")][1]');
const toast = (page: Page) => page.getByRole('status', { name: 'Notifications' });
const isOverridePost = (r: Request) => r.url().endsWith('/api/v1/library/overrides') && r.method() === 'POST';

async function openQueue(page: Page) {
  await openRoute(page, '/library/review');
  await expect(rows(page)).toHaveCount(QUEUE.length);
}

test.describe('UX-T01: the review queue page', () => {
  test('opens at /library/review with its title, loads the queue once and lists every queued track', async ({ page }) => {
    const api = await routeApi(page);
    await openQueue(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Library: Review queue');
    expect(api.queueCalls).toContain('?limit=500');
    for (const it of QUEUE) await expect(row(page, it.title)).toContainText(it.artist);
    await expect(row(page, 'Night Drive')).toContainText('(Extended Mix)');
    await expect(row(page, 'Night Drive')).toContainText('Fixture crate 1');
  });

  test('filter chips show the count per issue and narrow the rows; the pressed chip is marked', async ({ page }) => {
    await routeApi(page);
    await openQueue(page);
    await expect(chip(page, 'All')).toHaveText('All 5');
    await expect(chip(page, 'All')).toHaveAttribute('aria-pressed', 'true');
    await expect(chip(page, 'Missing BPM')).toHaveText('Missing BPM 2');
    await expect(chip(page, 'Energy estimate')).toHaveText('Energy estimate 2');
    await expect(chip(page, 'Needs check')).toHaveText('Needs check 1');
    await chip(page, 'Missing BPM').click();
    await expect(chip(page, 'Missing BPM')).toHaveAttribute('aria-pressed', 'true');
    await expect(chip(page, 'All')).toHaveAttribute('aria-pressed', 'false');
    await expect(rows(page)).toHaveCount(2);
    await chip(page, 'Needs check').click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText('Iron Garden');
  });

  test('search filters by artist or title; no match offers "Clear filters", which restores the list', async ({ page }) => {
    await routeApi(page);
    await openQueue(page);
    const search = page.getByRole('searchbox', { name: 'Filter review queue tracks' });
    await search.fill('other fixture');
    await expect(rows(page)).toHaveCount(1);
    await search.fill('static');
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText('Fixture Artist C');
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(rows(page)).toHaveCount(5);
    await chip(page, 'Needs check').click();
    await search.fill('sunrise');
    await expect(page.getByText('No tracks match filter')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(rows(page)).toHaveCount(5);
    await expect(chip(page, 'All')).toHaveAttribute('aria-pressed', 'true');
  });

  test('each row shows its issue, energy (rounded), pillar, rotation and local path', async ({ page }) => {
    await routeApi(page);
    await openQueue(page);
    await expect(row(page, 'Night Drive')).toContainText('Missing BPM');
    await expect(row(page, 'Low Tide')).toContainText('Energy estimate');
    await expect(row(page, 'Iron Garden')).toContainText('Needs check');
    await expect(page.getByRole('spinbutton', { name: 'Energy for Fixture Artist B – Low Tide' })).toHaveValue('7');
    await expect(page.getByRole('combobox', { name: 'Genre pillar for Fixture Artist B – Low Tide' })).toHaveValue('UKG');
    await expect(page.getByRole('combobox', { name: 'Genre pillar for Fixture Artist D – Iron Garden' })).toHaveValue('Techno');
    await expect(page.getByRole('combobox', { name: 'Rotation for Fixture Artist D – Iron Garden' })).toHaveValue('High Rotation');
    await expect(page.getByRole('textbox', { name: 'Local file path for Fixture Artist D – Iron Garden' })).toHaveValue('/music/fixture/iron-garden.flac');
  });

  test('an empty queue says "Review queue is clear"', async ({ page }) => {
    await routeApi(page, { queue: [] });
    await openRoute(page, '/library/review');
    await expect(page.getByText('Review queue is clear')).toBeVisible();
    await expect(table(page)).toHaveCount(0);
    await expect(chip(page, 'All')).toHaveText('All 0');
  });

  test('"Refresh queue" loads the queue again', async ({ page }) => {
    const api = await routeApi(page);
    await openQueue(page);
    const before = api.queueCalls.length;
    await page.getByRole('button', { name: 'Refresh queue' }).click();
    await expect.poll(() => api.queueCalls.length).toBeGreaterThan(before);
    await expect(rows(page)).toHaveCount(5);
  });
});

test.describe('UX-T01: overrides written from the page', () => {
  test('stepping energy writes an override with the row\'s fields; the track leaves the queue and the counts drop', async ({ page }) => {
    const api = await routeApi(page);
    await openQueue(page);
    const post = page.waitForRequest(isOverridePost);
    await page.getByRole('button', { name: 'Increase energy for fixture artist b – low tide' }).click();
    await post;
    expect(api.overrides).toEqual([{
      track_id: 'fx-rq-002', artist: 'Fixture Artist B', title: 'Low Tide', energy_score: 8,
      genre_pillar: 'UKG', rotation_status: 'Standard',
    }]);
    await expect(toast(page)).toContainText('Override saved for Fixture Artist B – Low Tide');
    await expect(rows(page)).toHaveCount(4);
    await expect(row(page, 'Low Tide')).toHaveCount(0);
    await expect(chip(page, 'All')).toHaveText('All 4');
    await expect(chip(page, 'Energy estimate')).toHaveText('Energy estimate 1');
  });

  test('changing the pillar writes an override and keeps the row, marked Saved', async ({ page }) => {
    const api = await routeApi(page);
    await openQueue(page);
    const pillar = page.getByRole('combobox', { name: 'Genre pillar for Fixture Artist C – Static Bloom' });
    await pillar.selectOption('Electro');
    await expect(cellOf(pillar).locator('[aria-label="Saved"]')).toBeVisible();
    expect(api.overrides).toHaveLength(1);
    expect(api.overrides[0]).toMatchObject({ track_id: 'fx-rq-003', genre_pillar: 'Electro', energy_score: 5 });
    await expect(rows(page)).toHaveCount(5);
    await expect(toast(page)).toContainText('Override saved for Fixture Artist C – Static Bloom');
  });

  test('changing rotation writes rotation_status', async ({ page }) => {
    const api = await routeApi(page);
    await openQueue(page);
    const rotation = page.getByRole('combobox', { name: 'Rotation for Fixture Artist D – Iron Garden' });
    await rotation.selectOption('Cold Crash');
    await expect(cellOf(rotation).locator('[aria-label="Saved"]')).toBeVisible();
    expect(api.overrides[0]).toMatchObject({ track_id: 'fx-rq-004', rotation_status: 'Cold Crash', genre_pillar: 'Techno', local_path: '/music/fixture/iron-garden.flac' });
  });

  test('a local path is written on Enter', async ({ page }) => {
    const api = await routeApi(page);
    await openQueue(page);
    const path = page.getByRole('textbox', { name: 'Local file path for Fixture Artist A – Night Drive' });
    await path.fill('/music/fixture/night-drive.flac');
    await path.press('Enter');
    await expect(cellOf(path).locator('[aria-label="Saved"]')).toBeVisible();
    expect(api.overrides.length).toBeGreaterThanOrEqual(1);
    for (const o of api.overrides) expect(o).toMatchObject({ track_id: 'fx-rq-001', local_path: '/music/fixture/night-drive.flac' });
  });

  test.fixme('Enter writes a text edit once, not twice', async ({ page }) => {
    // UX-01 / EditableCell defect: commit() disables the input while saving, the disabled input blurs,
    // and onBlur runs commit() again with the stale committed value, so a second POST goes out. See RQ-ESCAPE.
    const api = await routeApi(page);
    await openQueue(page);
    const path = page.getByRole('textbox', { name: 'Local file path for Fixture Artist A – Night Drive' });
    await path.fill('/music/fixture/night-drive.flac');
    await path.press('Enter');
    await expect(cellOf(path).locator('[aria-label="Saved"]')).toBeVisible();
    await page.waitForTimeout(500);
    expect(api.overrides).toHaveLength(1);
  });

  test.fixme('Escape rolls an edit back without writing an override', async ({ page }) => {
    // UX-01 / EditableCell defect: Escape calls rollback() then blur(); the blur handler from the same
    // render runs commit() with the stale typed value, so the edit is written. See RQ-ESCAPE.
    const api = await routeApi(page);
    await openQueue(page);
    const path = page.getByRole('textbox', { name: 'Local file path for Fixture Artist A – Night Drive' });
    await path.fill('/music/fixture/typo.flac');
    await path.press('Escape');
    await expect(path).toHaveValue('');
    await page.waitForTimeout(500);
    expect(api.overrides).toHaveLength(0);
  });

  test('bulk actions set pillar and rotation for every selected row and clear the selection', async ({ page }) => {
    const api = await routeApi(page);
    await openQueue(page);
    await table(page).getByRole('checkbox', { name: 'Select row fx-rq-001' }).check();
    await table(page).getByRole('checkbox', { name: 'Select row fx-rq-005' }).check();
    await expect(page.getByText('2 selected')).toBeVisible();
    await page.getByRole('combobox', { name: 'Bulk genre pillar' }).selectOption('Techno');
    await page.getByRole('button', { name: 'Set pillar' }).click();
    await expect.poll(() => api.overrides.length).toBe(2);
    expect(api.overrides.map((o) => [o.track_id, o.genre_pillar])).toEqual([['fx-rq-001', 'Techno'], ['fx-rq-005', 'Techno']]);
    await expect(page.getByText('2 selected')).toHaveCount(0);
    await expect(page.getByRole('combobox', { name: 'Genre pillar for Other Fixture – Sunrise Loop' })).toHaveValue('Techno');
    await expect(toast(page)).toContainText('Set pillar to Techno for 2 tracks', { timeout: 15_000 });

    await table(page).getByRole('checkbox', { name: 'Select row fx-rq-003' }).check();
    await page.getByRole('combobox', { name: 'Bulk rotation' }).selectOption('High Rotation');
    await page.getByRole('button', { name: 'Set rotation' }).click();
    await expect.poll(() => api.overrides.length).toBe(3);
    expect(api.overrides[2]).toMatchObject({ track_id: 'fx-rq-003', rotation_status: 'High Rotation' });
    await expect(rows(page)).toHaveCount(5);
  });

  test.fixme('an energy estimate the curator agrees with can be accepted as-is (writes an override)', async ({ page }) => {
    // UX-01 defect: EditableCell.commit returns early when the value equals the shown value, so the
    // estimate (7 for Low Tide) can only be "accepted" by changing it. See FC-review-queue.md RQ-ACCEPT.
    const api = await routeApi(page);
    await openQueue(page);
    const energy = page.getByRole('spinbutton', { name: 'Energy for Fixture Artist B – Low Tide' });
    await energy.focus();
    await energy.press('Enter');
    await expect.poll(() => api.overrides.length).toBe(1);
    expect(api.overrides[0]).toMatchObject({ track_id: 'fx-rq-002', energy_score: 7 });
  });

  test.fixme('a track with no energy shows an empty energy field, not a made-up 6', async ({ page }) => {
    // UX-01 defect: ReviewQueuePage shows `row.energy_score ?? 6`. See FC-review-queue.md RQ-ACCEPT.
    await routeApi(page);
    await openQueue(page);
    await expect(page.getByRole('spinbutton', { name: 'Energy for Fixture Artist A – Night Drive' })).toHaveValue('');
  });

});

test.describe('UX-T01 / REL01: queue total and the count endpoint', () => {
  test.fixme('a queue longer than the 500 rows loaded shows its real total, not 500', async ({ page }) => {
    // UX-01 defect: the page asks for ?limit=500 and counts the rows it got; it ignores X-Total-Count
    // (sent by GET /review-queue) and the count endpoint. See FC-review-queue.md RQ-TOTAL.
    const many: Item[] = Array.from({ length: 500 }, (_, i) => ({ track_id: `fx-rq-${1000 + i}`, artist: `Fixture Bulk ${i}`, title: `Bulk ${i}`, reason: 'missing_bpm', energy_score: 5 }));
    await routeApi(page, { queue: many, total: 640 });
    await openRoute(page, '/library/review');
    await expect(chip(page, 'All')).toHaveText('All 640');
  });

  test('REL01: the Pipeline page shows the count endpoint\'s figure and links to the review queue', async ({ page }) => {
    await page.route('**/api/**', (route) => {
      const path = new URL(route.request().url()).pathname;
      if (/^\/api\/v1\/(attributions|target-tracks|jobs)$/.test(path)) return route.fulfill({ json: [] });
      if (path === '/api/v1/outbox/status') return route.fulfill({ json: { consumers: [], dead_letters: 0, projection: {} } });
      if (path === '/api/v1/library/review-queue/count') return route.fulfill({ json: { count: 37 } });
      if (path === '/api/v1/library/review-queue') return route.fulfill({ json: QUEUE, headers: { 'X-Total-Count': '5' } });
      if (path === '/api/v1/scrape/window') return route.fulfill({ json: { starts_on: null, ends_on: null, updated_at: null } });
      return route.fulfill({ json: {} });
    });
    await openRoute(page, '/pipeline');
    const tile = page.getByRole('list', { name: 'Pipeline at a glance' }).getByRole('listitem').filter({ hasText: 'Review queue' });
    await expect(tile.locator('.sn-figure-tile__figure')).toHaveText('37');
    await tile.getByRole('link', { name: 'Open review queue' }).click();
    await expect(page).toHaveURL(/\/library\/review$/);
    await expect(rows(page)).toHaveCount(5);
  });
});

// A failed request logs a resource error by design, so these cases use the plain test and check
// that the only console errors are that status.
plain.describe('UX-T01: failures are shown honestly', () => {
  const watch = (page: Page) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    return errors;
  };

  plain('a queue that fails to load says so and "Try again" loads it', async ({ page }) => {
    const errors = watch(page);
    await routeApi(page, { queueStatus: 500 });
    await openRoute(page, '/library/review');
    await expect(page.getByText('Failed to load review queue', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(rows(page)).toHaveCount(5);
    expect(errors.filter((e) => !/status of 500/.test(e)), 'console errors other than the 500').toEqual([]);
  });

  plain('a failed override save is marked "Save failed", rolls the value back and keeps the row', async ({ page }) => {
    const errors = watch(page);
    const api = await routeApi(page, { overrideStatus: () => 500 });
    await openQueue(page);
    const pillar = page.getByRole('combobox', { name: 'Genre pillar for Fixture Artist B – Low Tide' });
    await pillar.selectOption('House');
    await expect(cellOf(pillar).locator('[aria-label="Save failed"]')).toBeVisible();
    await expect(pillar).toHaveValue('UKG');
    expect(api.overrides).toHaveLength(1);
    const energy = page.getByRole('spinbutton', { name: 'Energy for Fixture Artist B – Low Tide' });
    await page.getByRole('button', { name: 'Increase energy for fixture artist b – low tide' }).click();
    await expect(cellOf(energy).locator('[aria-label="Save failed"]')).toBeVisible();
    await expect(energy).toHaveValue('7');
    await expect(rows(page)).toHaveCount(5);
    await expect(toast(page)).not.toContainText('Override saved');
    expect(errors.filter((e) => !/status of 500/.test(e)), 'console errors other than the 500').toEqual([]);
  });

  plain.fixme('the bulk toast counts only the tracks actually saved', async ({ page }) => {
    // UX-01 defect: handleBulkSetPillar reports selectedIds.size even when saves fail. See RQ-BULK.
    const errors = watch(page);
    await routeApi(page, { overrideStatus: (b) => (b.track_id === 'fx-rq-005' ? 500 : 200) });
    await openQueue(page);
    await table(page).getByRole('checkbox', { name: 'Select row fx-rq-001' }).check();
    await table(page).getByRole('checkbox', { name: 'Select row fx-rq-005' }).check();
    await page.getByRole('button', { name: 'Set pillar' }).click();
    await expect(toast(page)).toContainText(/1 of 2|for 1 track\b/, { timeout: 15_000 });
    expect(errors.filter((e) => !/status of 500|Bulk save failed/.test(e)), 'console errors other than the 500 and its log line').toEqual([]);
  });
});
