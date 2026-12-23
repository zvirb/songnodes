import { test as plain, type Page, type Request } from '@playwright/test';
import { test, expect, openRoute } from '../fixtures';

/**
 * Feature check (UX-T04): the Buy list page at /library/buy.
 * Brief: UX-04 in documentation/data-flow-analysis/UX_RECOMMENDATIONS_PLAN.md (UX-T04 task) and the
 * merged PR 01153638 (#594, STATUS.md slot UX-T04).
 * API responses come from the test fixtures below via page.route; no mock data in source.
 * Report: tests/feature-checks/FC-buy-list.md.
 */

type Row = Record<string, unknown>;
/** One library row as GET /api/v1/library/search returns it (test data). */
const track = (o: Row): Row => ({
  m: null, d: null, bpm: null, k: null, e: null, p: 'House', rot: 2, tags: [], src: [], first: null, last: null,
  g: null, lbl: null, sync: null, tidal: null, dz: null, bp: null, chart: null, rev: false, ovr: false, local: false, ...o,
});

const BP_TRACK = 'https://www.beatport.com/track/first-light/19000001';
const BP_SEARCH = 'https://www.beatport.com/search/tracks?q=Delta+Artist+Open+Road';

const HIGH_MATCHED = track({ id: 'h:fx0001', a: 'Alpha Artist', t: 'First Light', rot: 1, p: 'Techno', bp: BP_TRACK });
const HIGH_WAITING = track({ id: 'h:fx0002', a: 'Bravo Artist', t: 'Night Bus', rot: 1 });
const STD_WAITING = track({ id: 'h:fx0003', a: 'Charlie Artist', t: 'Slow Burn', rot: 2, p: 'UK garage' });
/** Never on the list: owned, Vault (3), no rotation. */
const HIDDEN = [
  track({ id: 'h:fx0004', a: 'Echo Artist', t: 'Owned Already', rot: 2, tags: ['owned'] }),
  track({ id: 'h:fx0005', a: 'Foxtrot Artist', t: 'Vault Cut', rot: 3 }),
  track({ id: 'h:fx0006', a: 'Golf Artist', t: 'No Rotation', rot: null }),
];
const BASE = [HIGH_MATCHED, HIGH_WAITING, STD_WAITING, ...HIDDEN];

type Api = { overrides: Row[]; requests: string[] };

/**
 * Routes every request the page makes. Registered first, the catch-all answers 404 (which the
 * console-error fixture turns into a failure), so an unrouted request cannot pass silently.
 */
async function routeApi(page: Page, opts: { tracks?: Row[] | (() => Row[]); searchStatus?: number; overridesStatus?: number } = {}): Promise<Api> {
  const api: Api = { overrides: [], requests: [] };
  page.on('request', (r: Request) => { if (r.url().includes('/api/')) api.requests.push(`${r.method()} ${new URL(r.url()).pathname}`); });
  await page.route('**/api/**', (route) => route.fulfill({ status: 404, json: { detail: 'not routed in buy-list.spec.ts' } }));
  await page.route(/\/api\/v1\/(attributions|target-tracks)(\?|$)/, (route) => route.fulfill({ json: [] }));
  await page.route('**/api/v1/library/search?*', (route) => {
    if (opts.searchStatus) return route.fulfill({ status: opts.searchStatus, json: { detail: 'library unavailable' } });
    const rows = typeof opts.tracks === 'function' ? opts.tracks() : (opts.tracks ?? BASE);
    return route.fulfill({ json: rows });
  });
  await page.route('**/api/v1/library/overrides', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    const body = route.request().postDataJSON() as Row;
    if (opts.overridesStatus) return route.fulfill({ status: opts.overridesStatus, json: { detail: 'overrides file is read-only' } });
    api.overrides.push(body);
    return route.fulfill({ json: { track_id: body.track_id, saved: true } });
  });
  return api;
}

const rows = (page: Page) => page.locator('.sn-data-table table.sn-table tbody tr:not(.sn-data-table__state)');
const rowOf = (page: Page, title: string) => rows(page).filter({ hasText: title });
const chip = (page: Page, name: RegExp | string) => page.locator('button.sn-chip', { hasText: name });
const dialog = (page: Page) => page.getByRole('alertdialog');

async function openBuyList(page: Page) {
  await openRoute(page, '/library/buy');
  await expect(page.getByRole('heading', { name: 'Buy list' })).toBeVisible();
}

test.describe('UX-04: Buy list page', () => {
  test('lists High and Standard rotation tracks not yet owned, with rotation and Beatport check pills', async ({ page }) => {
    await routeApi(page);
    await openBuyList(page);
    await expect(rows(page)).toHaveCount(3);
    for (const t of ['First Light', 'Night Bus', 'Slow Burn']) await expect(rowOf(page, t)).toHaveCount(1);
    for (const t of ['Owned Already', 'Vault Cut', 'No Rotation']) await expect(rowOf(page, t)).toHaveCount(0);
    await expect(rowOf(page, 'First Light').locator('.sn-pill', { hasText: 'High' })).toBeVisible();
    await expect(rowOf(page, 'Slow Burn').locator('.sn-pill', { hasText: 'Standard' })).toBeVisible();
    await expect(rowOf(page, 'First Light')).toContainText('Matched');
    await expect(rowOf(page, 'Night Bus')).toContainText('Waiting check');
    await expect(page.locator('.sn-data-table__count')).toHaveText('3 records');
  });

  test('rotation chips count and filter High and Standard', async ({ page }) => {
    await routeApi(page);
    await openBuyList(page);
    await expect(chip(page, /^All \(3\)$/)).toHaveClass(/sn-chip--active/);
    await chip(page, /^High \(2\)$/).click();
    await expect(chip(page, /^High/)).toHaveClass(/sn-chip--active/);
    await expect(rows(page)).toHaveCount(2);
    await expect(rowOf(page, 'Slow Burn')).toHaveCount(0);
    await chip(page, /^Standard \(1\)$/).click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rowOf(page, 'Slow Burn')).toHaveCount(1);
  });

  test('store chip "Beatport" keeps only tracks with a Beatport link', async ({ page }) => {
    await routeApi(page);
    await openBuyList(page);
    await chip(page, /^Beatport$/).click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rowOf(page, 'First Light')).toContainText('Beatport');
  });

  test('rows link to the track page and show Mark bought and Search on Beatport as icon actions (RAC-050, SUG-001)', async ({ page }) => {
    await routeApi(page);
    await openBuyList(page);
    const row = rowOf(page, 'Night Bus');
    await expect(row.getByRole('link', { name: /Night Bus/ }).first()).toHaveAttribute('href', '/tracks/h:fx0002');
    await expect(row.getByRole('button', { name: 'Mark bought: Bravo Artist – Night Bus' })).toBeVisible();
    const bp = row.getByRole('button', { name: 'Search on Beatport: Bravo Artist – Night Bus' });
    await expect(bp).toBeVisible();
    await page.evaluate(() => {
      const w = window as unknown as { snOpened: string[][]; open: (...a: string[]) => null };
      w.snOpened = [];
      w.open = (...a: string[]) => { w.snOpened.push(a); return null; };
    });
    await bp.click();
    expect(await page.evaluate(() => (window as unknown as { snOpened: string[][] }).snOpened)).toEqual([
      ['https://www.beatport.com/search?q=Bravo%20Artist%20Night%20Bus', '_blank', 'noopener,noreferrer'],
    ]);
    await expect(page.getByRole('link', { name: 'Back to library' })).toHaveAttribute('href', '/library');
  });

  test('selecting rows offers the bulk "Mark N bought" action', async ({ page }) => {
    await routeApi(page);
    await openBuyList(page);
    await page.getByRole('checkbox', { name: 'Select row h:fx0001' }).check();
    await page.getByRole('checkbox', { name: 'Select row h:fx0003' }).check();
    await expect(page.getByRole('button', { name: 'Mark 2 bought' })).toBeVisible();
  });

  test('Sync with Beatport starts a StagedProgress job on the page', async ({ page }) => {
    await routeApi(page);
    await openBuyList(page);
    await page.getByRole('button', { name: 'Sync with Beatport' }).click();
    await expect(page.getByRole('button', { name: 'Sync with Beatport' })).toBeDisabled();
    const job = page.locator('section.sn-card', { hasText: 'Beatport sync' });
    await expect(job).toBeVisible();
    await expect(job).toContainText('Match pending tracks');
  });

  test('no qualifying tracks: the honest empty state', async ({ page }) => {
    await routeApi(page, { tracks: HIDDEN });
    await openBuyList(page);
    await expect(page.getByText('No tracks to buy')).toBeVisible();
    await expect(chip(page, /^All \(0\)$/)).toBeVisible();
  });

  // ---- Criteria the app does not meet (see the report's Findings) ----

  test('opening the Mark bought dialog logs no console error', async ({ page }) => {
    test.fixme(true, 'BUY-DIALOG-NEST: BuyListPage.tsx:380-406 passes a <div> and a <p> as ConfirmDialog children, which components/ds/index.tsx:1313 wraps in <p class="sn-confirm-dialog__text">; React logs "<p> cannot be a descendant of <p>" on every open');
    await routeApi(page);
    await openBuyList(page);
    await rowOf(page, 'Night Bus').getByRole('button', { name: 'Mark bought' }).click();
    await expect(dialog(page)).toBeVisible();
  });

  test('a track with a local file (owned) is not on the list, so a bought track stays off it after reload', async ({ page }) => {
    test.fixme(true, 'BUY-OWNED: BuyListPage.tsx:56 filters only on an "owned" tag, which nothing sets; the library row\'s local flag ("Has a local file") is ignored, so a bought track returns on the next load');
    let bought = false;
    await routeApi(page, { tracks: () => BASE.map((t) => (bought && t.id === 'h:fx0002' ? { ...t, local: true } : t)) });
    await openBuyList(page);
    await rowOf(page, 'Night Bus').getByRole('button', { name: 'Mark bought' }).click();
    await dialog(page).getByRole('button', { name: 'Save local path' }).click();
    bought = true;
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Buy list' })).toBeVisible();
    await expect(rows(page)).toHaveCount(2);
    await expect(rowOf(page, 'Night Bus')).toHaveCount(0);
  });

  test('a failed save keeps the row and says the path was not saved', async ({ page }) => {
    test.fixme(true, 'BUY-SAVE-ERR: BuyListPage.tsx:130-132 swallows the POST error and 135-137 still hides the row as bought; the user is told nothing');
    await routeApi(page, { overridesStatus: 500 });
    await openBuyList(page);
    await rowOf(page, 'Night Bus').getByRole('button', { name: 'Mark bought' }).click();
    await dialog(page).getByRole('button', { name: 'Save local path' }).click();
    await expect(rowOf(page, 'Night Bus')).toHaveCount(1);
    await expect(page.getByRole('alert')).toContainText(/not saved|could not|failed/i);
  });

  test('bulk Mark bought records every selected track through the API', async ({ page }) => {
    test.fixme(true, 'BUY-BULK: handleBulkMarkBought (BuyListPage.tsx:146-151) only hides the rows in React state; no local path or bought state reaches the API, so they return on reload');
    const api = await routeApi(page);
    await openBuyList(page);
    await page.getByRole('checkbox', { name: 'Select row h:fx0001' }).check();
    await page.getByRole('checkbox', { name: 'Select row h:fx0003' }).check();
    await page.getByRole('button', { name: 'Mark 2 bought' }).click();
    await expect(rows(page)).toHaveCount(1);
    await expect.poll(() => api.overrides.map((o) => o.track_id).sort()).toEqual(['h:fx0001', 'h:fx0003']);
  });

  test('Beatport sync is a server job: no track turns Matched without a server answer', async ({ page }) => {
    test.fixme(true, 'BUY-SYNC: handleStartBeatportSync (BuyListPage.tsx:98-122) is a setTimeout simulation that makes no request and stamps invented ids (bp-<id>) on every waiting row');
    const api = await routeApi(page);
    await openBuyList(page);
    const before = api.requests.length;
    await page.getByRole('button', { name: 'Sync with Beatport' }).click();
    await page.waitForTimeout(4000);
    await expect(rowOf(page, 'Night Bus')).toContainText('Waiting check');
    expect(api.requests.slice(before).some((r) => r.startsWith('POST ')), 'sync starts a job on the server').toBe(true);
  });

  test('store and price come from data; nothing is invented in source', async ({ page }) => {
    test.fixme(true, 'BUY-FAKE: BuyListPage.tsx:68 sets every price to the constant "$2.49" and :65 labels every track without a Beatport link "Bandcamp"; neither comes from the API');
    await routeApi(page);
    await openBuyList(page);
    await expect(rows(page).getByText('$2.49')).toHaveCount(0);
    await expect(rowOf(page, 'Night Bus')).not.toContainText('Bandcamp');
  });

  test('a Beatport search link is not a match: only a track link shows Matched', async ({ page }) => {
    test.fixme(true, 'BUY-MATCH: BuyListPage.tsx:66 marks any bp value "Matched"; library rows carry Beatport search URLs (see tests/e2e/data/library.fixture.json), so unmatched tracks show as matched');
    await routeApi(page, { tracks: [HIGH_MATCHED, track({ id: 'h:fx0007', a: 'Delta Artist', t: 'Open Road', rot: 2, bp: BP_SEARCH })] });
    await openBuyList(page);
    await expect(rowOf(page, 'First Light')).toContainText('Matched');
    await expect(rowOf(page, 'Open Road')).toContainText('Waiting check');
  });
});

/**
 * The dialog checks use the plain test: opening the Mark bought dialog logs a React DOM-nesting
 * error (finding BUY-DIALOG-NEST, kept as test.fixme above). They allow exactly that one error and
 * fail on any other, so the Mark bought behaviour is still checked.
 */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}
function expectOnlyNestingWarning(errors: string[]) {
  expect(errors.filter((e) => !/cannot be a descendant of|cannot contain a nested/.test(e)), 'console errors other than BUY-DIALOG-NEST').toEqual([]);
}

plain.describe('UX-04: Mark bought dialog', () => {
  plain('Mark bought records the local path through the overrides API and takes the row off the list', async ({ page }) => {
    const errors = collectErrors(page);
    const api = await routeApi(page);
    await openBuyList(page);
    await rowOf(page, 'Night Bus').getByRole('button', { name: 'Mark bought' }).click();
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByRole('heading')).toHaveText('Mark bought: Bravo Artist – Night Bus');
    const path = dialog(page).getByLabel('Local file path');
    await expect(path).toHaveValue('/Music/DJ/Bravo Artist - Night Bus.mp3');
    await path.fill('/Music/DJ/bought/Night Bus.aiff');
    await dialog(page).getByRole('button', { name: 'Save local path' }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(rowOf(page, 'Night Bus')).toHaveCount(0);
    await expect(chip(page, /^All \(2\)$/)).toBeVisible();
    expect(api.overrides).toHaveLength(1);
    expect(api.overrides[0]).toMatchObject({ track_id: 'h:fx0002', local_path: '/Music/DJ/bought/Night Bus.aiff' });
    expectOnlyNestingWarning(errors);
  });

  plain('Cancel closes the dialog and changes nothing', async ({ page }) => {
    const errors = collectErrors(page);
    const api = await routeApi(page);
    await openBuyList(page);
    await rowOf(page, 'Slow Burn').getByRole('button', { name: 'Mark bought' }).click();
    await dialog(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(rows(page)).toHaveCount(3);
    expect(api.overrides).toEqual([]);
    expectOnlyNestingWarning(errors);
  });

  plain('390 px: no horizontal page overflow, with the list and with the Mark bought dialog open', async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await routeApi(page);
    await openBuyList(page);
    const overflow = () => page.evaluate(() => ({
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      body: document.body.scrollWidth - document.body.clientWidth,
    }));
    expect(await overflow(), 'list at 390 px').toEqual({ doc: 0, body: 0 });
    await rowOf(page, 'Night Bus').getByRole('button', { name: 'Mark bought' }).click();
    await expect(dialog(page)).toBeVisible();
    expect(await overflow(), 'dialog at 390 px').toEqual({ doc: 0, body: 0 });
    const box = await dialog(page).boundingBox();
    expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 999) <= 390, 'dialog inside the viewport').toBe(true);
    expectOnlyNestingWarning(errors);
  });

  plain('a failed library load shows an error, not "No tracks to buy"', async ({ page }) => {
    plain.fixme(true, 'BUY-LOAD-ERR: BuyListPage.tsx:74-76 logs the failure with console.error and the table falls through to the empty state, claiming everything is owned');
    const errors = collectErrors(page);
    await routeApi(page, { searchStatus: 503 });
    await openRoute(page, '/library/buy');
    await expect(page.getByText('No tracks to buy')).toHaveCount(0);
    await expect(page.getByRole('alert')).toBeVisible();
    // The 503 resource line is expected by design; any other console error fails.
    expect(errors.filter((e) => !/status of 503/.test(e)), 'console errors other than the 503').toEqual([]);
  });
});
