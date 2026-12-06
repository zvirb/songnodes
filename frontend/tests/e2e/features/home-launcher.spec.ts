import { test as plain, type Page } from '@playwright/test';
import { test, expect, openRoute } from '../fixtures';

/**
 * Feature check (HOMESTATS): the eight Home launcher cards show live module state and figures,
 * and an honest unknown state (an en dash, or a summary naming the cause) when an API fails.
 * Source: merged PR #605 (39a65366; parents 06418dba, f078a00d) and its STATUS.md HOMESTATS slot;
 * AGENTS.md rule 8 (honest states). No HOMESTATS brief exists in plan/agents/.
 * API responses come from test fixtures via page.route below; no mock data in source.
 * Report: tests/feature-checks/FC-home-launcher.md.
 */

type Answer = { status: number; body: unknown };
type Answers = Record<string, Answer>;

const ok = (body: unknown): Answer => ({ status: 200, body });
const fail: Answer = { status: 500, body: { detail: 'fixture: service down' } };

/** Every request Home and its shell make, keyed by pathname. */
const ENDPOINTS = [
  '/api/v1/library/search',
  '/api/v1/library/sets',
  '/api/graph/stats',
  '/api/v1/target-tracks',
  '/api/v1/jobs',
  '/api/v1/api-keys/requirements',
  '/api/v1/api-keys',
  '/api/v1/attributions',
] as const;

/** Test data: four library rows (two in 8A, one in 5A, one without a key; one needs an energy check). */
const TRACKS = [
  { id: 'h:1', a: 'Artist A', t: 'Track A', k: '8A', e: 6, bpm: 128, rev: true },
  { id: 'h:2', a: 'Artist B', t: 'Track B', k: '8A', e: 7, bpm: 130, rev: false },
  { id: 'h:3', a: 'Artist C', t: 'Track C', k: '5A', e: 5, bpm: 126, rev: false },
  { id: 'h:4', a: 'Artist D', t: 'Track D', k: null, e: 6, bpm: null, rev: false },
];
const SETS = [
  { id: 1, name: 'Set one', minutes: 90, updated: '2026-10-25T10:00:00Z', tracks: [{ id: 'h:1', tgt: 6 }, { id: 'h:2', tgt: 7 }] },
  { id: 2, name: 'Set two', minutes: 60, updated: '2026-11-01T10:00:00Z', tracks: [{ id: 'h:1', tgt: 6 }, { id: 'h:2', tgt: 7 }, { id: 'h:3', tgt: 5 }] },
];
const GRAPH_STATS = {
  graph_stats: { nodes: { total_nodes: 1420 }, edges: { total_edges: 8903, total_occurrences: 12400 } },
  database_stats: { total_playlists: 312 },
};
const jobs = (q: number, r: number, s: number, d: number) => ({ queued: q, running: r, succeeded: s, dead: d, finished_at: '2026-11-01T00:05:00Z', last_error: d ? 'fixture: source down' : null });
const TARGETS = [
  { track_id: 'tg1', artist: 'X', title: 'Never searched', is_active: true, last_searched: null, search_jobs: null },
  { track_id: 'tg2', artist: 'X', title: 'Searched', is_active: true, last_searched: '2026-11-01T00:00:00Z', playlists_found: 4, search_jobs: jobs(0, 0, 2, 0) },
  { track_id: 'tg3', artist: 'X', title: 'Failed', is_active: true, last_searched: '2026-11-01T00:00:00Z', playlists_found: 0, search_jobs: jobs(0, 0, 0, 2) },
  { track_id: 'tg4', artist: 'X', title: 'Archived', is_active: true, archived: true, last_searched: null, search_jobs: null },
];
const JOBS = [
  { job_id: 'j1', kind: 'scrape', status: 'running' },
  { job_id: 'j2', kind: 'scrape', status: 'queued' },
  { job_id: 'j3', kind: 'scrape', status: 'succeeded' },
  { job_id: 'j4', kind: 'scrape', status: 'dead' },
  { job_id: 'j5', kind: 'projection_consume', status: 'running' },
];
const KEY_REQS = [
  { service_name: 'discogs', key_name: 'token', display_order: 1 },
  { service_name: 'beatport', key_name: 'token', display_order: 2 },
];
const KEYS = [
  { id: 'k1', service_name: 'discogs', key_name: 'token', masked_value: '***' },
  { id: 'k2', service_name: 'beatport', key_name: 'token', masked_value: '***' },
];

const LIVE: Answers = {
  '/api/v1/library/search': ok(TRACKS),
  '/api/v1/library/sets': ok(SETS),
  '/api/graph/stats': ok(GRAPH_STATS),
  '/api/v1/target-tracks': ok(TARGETS),
  '/api/v1/jobs': ok(JOBS),
  '/api/v1/api-keys/requirements': ok(KEY_REQS),
  '/api/v1/api-keys': ok(KEYS),
  '/api/v1/attributions': ok([]),
};
const ALL_FAIL: Answers = Object.fromEntries(ENDPOINTS.map((p) => [p, p === '/api/v1/attributions' ? ok([]) : fail]));
const ALL_EMPTY: Answers = { ...Object.fromEntries(ENDPOINTS.map((p) => [p, ok([])])), '/api/graph/stats': ok({}) };

/** Routes every /api request; anything not in `answers` is recorded and answered 404 so the test names it. */
async function routeHomeApi(page: Page, answers: Answers) {
  const unrouted: string[] = [];
  await page.route((url) => url.pathname.startsWith('/api/'), (route) => {
    const path = new URL(route.request().url()).pathname;
    const a = answers[path];
    if (!a) { unrouted.push(path); return route.fulfill({ status: 404, json: { detail: 'not routed' } }); }
    return route.fulfill({ status: a.status, json: a.body });
  });
  return unrouted;
}

const card = (page: Page, mod: string) => page.locator(`.sn-launcher-card.sn-m-${mod}`);
const heading = (page: Page, mod: string) => card(page, mod).locator('h3');
const summary = (page: Page, mod: string) => card(page, mod).locator('.sn-launcher-card__summary');
const figure = (page: Page, mod: string, label: string | RegExp) =>
  card(page, mod).locator('.sn-launcher-card__figure').filter({ has: page.locator('dt', { hasText: label }) }).locator('dd');
const pill = (page: Page, mod: string) => card(page, mod).locator('.sn-pill');

const DASH = '–';
const exact = (s: string) => new RegExp(`^${s}$`);

/** Collects console errors, allowing only the expected failed-resource lines (status 500). */
function allowOnly500(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  return () => expect(errors.filter((e) => !/status of 500/.test(e)), 'console errors other than the expected 500s').toEqual([]);
}

test.describe('HOMESTATS: figures shown when the APIs answer', () => {
  test('eight module cards in drawer order, each a link to its module', async ({ page }) => {
    const unrouted = await routeHomeApi(page, LIVE);
    await openRoute(page, '/');
    const links = page.locator('.sn-launcher-card .sn-launcher-card__link');
    await expect(links).toHaveCount(8);
    const hrefs = await links.evaluateAll((els) => els.map((e) => e.getAttribute('href')));
    expect(hrefs).toEqual(['/sets', '/paths', '/graph', '/library', '/harmony', '/sources', '/pipeline', '/settings']);
    expect(unrouted, 'requests not routed by the spec').toEqual([]);
  });

  test('graph card: connections, nodes, edges and set count from /api/graph/stats', async ({ page }) => {
    await routeHomeApi(page, LIVE);
    await openRoute(page, '/');
    await expect(heading(page, 'graph')).toContainText('8,903 connections');
    await expect(figure(page, 'graph', exact('nodes'))).toHaveText('1,420');
    await expect(figure(page, 'graph', exact('edges'))).toHaveText('8,903');
    await expect(summary(page, 'graph')).toHaveText('1,420 tracks and 8,903 adjacency edges across 312 sets.');
  });

  test('library, pathfinder and key & mood cards: counts from the library rows', async ({ page }) => {
    await routeHomeApi(page, LIVE);
    await openRoute(page, '/');
    await expect(heading(page, 'library')).toContainText('4 tracks');
    await expect(figure(page, 'library', exact('tracks'))).toHaveText('4');
    await expect(figure(page, 'library', exact('need an energy check'))).toHaveText('1');
    await expect(pill(page, 'library')).toHaveText('1 need an energy check');
    await expect(pill(page, 'library')).toHaveAttribute('data-status', 'warn');

    await expect(heading(page, 'paths')).toContainText('3 routeable tracks');
    await expect(figure(page, 'paths', exact('routeable tracks'))).toHaveText('3');
    await expect(figure(page, 'paths', exact('edges'))).toHaveText('8,903');

    await expect(heading(page, 'harmony')).toContainText('2 keys in use');
    await expect(figure(page, 'harmony', exact('tracks in 8A'))).toHaveText('2');
    await expect(figure(page, 'harmony', exact('missing key'))).toHaveText('1');
  });

  test('set builder card: saved sets, longest set and tracks in the latest', async ({ page }) => {
    await routeHomeApi(page, LIVE);
    await openRoute(page, '/');
    await expect(heading(page, 'sets')).toContainText('2 saved sets');
    await expect(figure(page, 'sets', exact('longest set'))).toHaveText('1 h 30 min');
    await expect(figure(page, 'sets', exact('tracks in the latest'))).toHaveText('3');
  });

  test('sources card: active targets, pending search and a failed-search pill', async ({ page }) => {
    await routeHomeApi(page, LIVE);
    await openRoute(page, '/');
    await expect(heading(page, 'sources')).toContainText('3 target tracks');
    await expect(figure(page, 'sources', exact('active targets'))).toHaveText('3');
    await expect(figure(page, 'sources', exact('pending search'))).toHaveText('2');
    await expect(pill(page, 'sources')).toHaveText('1 search failed');
    await expect(pill(page, 'sources')).toHaveAttribute('data-status', 'bad');
  });

  test('pipeline card: active jobs, failed jobs and pill, housekeeping jobs left out', async ({ page }) => {
    await routeHomeApi(page, LIVE);
    await openRoute(page, '/');
    await expect(heading(page, 'pipeline')).toContainText('2 active jobs');
    await expect(figure(page, 'pipeline', exact('running or queued'))).toHaveText('2');
    await expect(figure(page, 'pipeline', exact('failed'))).toHaveText('1');
    await expect(pill(page, 'pipeline')).toHaveText('1 failed');
    await expect(pill(page, 'pipeline')).toHaveAttribute('data-status', 'bad');
  });

  test('services card: saved keys (hidden Beatport not counted), streaming state and expired-token pill', async ({ page }) => {
    await page.addInitScript(() => {
      const now = Date.now();
      localStorage.setItem('songnodes-store', JSON.stringify({
        state: { musicCredentials: {
          tidal: { accessToken: 'fixture', isConnected: true, expiresAt: now + 3_600_000 },
          spotify: { accessToken: 'fixture', isConnected: true, expiresAt: now - 3_600_000 },
        } },
        version: 6,
      }));
    });
    await routeHomeApi(page, LIVE);
    await openRoute(page, '/');
    await expect(heading(page, 'services')).toContainText('1 of 2 streaming connected');
    await expect(figure(page, 'services', exact('streaming connected'))).toHaveText('1');
    await expect(figure(page, 'services', exact('API keys saved'))).toHaveText('1');
    await expect(pill(page, 'services')).toHaveText('Spotify expired');
    await expect(pill(page, 'services')).toHaveAttribute('data-status', 'warn');
  });
});

test.describe('HOMESTATS: honest states when the APIs answer empty', () => {
  test('empty lists are honest zeros; graph stats without counts are an en dash', async ({ page }) => {
    await routeHomeApi(page, ALL_EMPTY);
    await openRoute(page, '/');
    await expect(heading(page, 'library')).toContainText('0 tracks');
    await expect(figure(page, 'library', exact('tracks'))).toHaveText('0');
    await expect(pill(page, 'library')).toHaveCount(0);
    await expect(heading(page, 'sets')).toContainText('0 saved sets');
    await expect(figure(page, 'sets', exact('longest set'))).toHaveText(DASH);
    await expect(heading(page, 'sources')).toContainText('0 target tracks');
    await expect(figure(page, 'sources', exact('active targets'))).toHaveText('0');
    await expect(heading(page, 'pipeline')).toContainText('0 recent jobs');
    await expect(figure(page, 'pipeline', exact('running or queued'))).toHaveText('0');
    await expect(pill(page, 'pipeline')).toHaveCount(0);
    // {} carries no counts: unknown, not zero.
    await expect(heading(page, 'graph')).toContainText('Adjacency');
    await expect(figure(page, 'graph', exact('nodes'))).toHaveText(DASH);
    await expect(figure(page, 'graph', exact('edges'))).toHaveText(DASH);
    await expect(summary(page, 'graph')).toHaveText('Explore which tracks DJs play next to each other.');
  });
});

// Failed APIs log a 500 resource line each by design, so these cases use the plain test and
// allow only those lines.
plain.describe('HOMESTATS: honest unknown state when an API fails', () => {
  plain('graph, library, pathfinder, key & mood, sources and pipeline show an en dash, never a zero', async ({ page }) => {
    const check = allowOnly500(page);
    const unrouted = await routeHomeApi(page, ALL_FAIL);
    await openRoute(page, '/');
    await expect(heading(page, 'graph')).toContainText('Adjacency');
    await expect(figure(page, 'graph', exact('nodes'))).toHaveText(DASH);
    await expect(figure(page, 'graph', exact('edges'))).toHaveText(DASH);
    await expect(summary(page, 'graph')).toContainText('The graph service did not answer.');

    await expect(heading(page, 'library')).toContainText('Melbourne crate');
    await expect(figure(page, 'library', exact('tracks'))).toHaveText(DASH);
    await expect(figure(page, 'library', exact('need an energy check'))).toHaveText(DASH);
    await expect(summary(page, 'library')).toContainText('The library file did not load.');

    await expect(heading(page, 'paths')).toContainText('Route finder');
    await expect(figure(page, 'paths', exact('routeable tracks'))).toHaveText(DASH);
    await expect(figure(page, 'paths', exact('edges'))).toHaveText(DASH);

    await expect(heading(page, 'harmony')).toContainText('Camelot wheel');
    await expect(figure(page, 'harmony', exact('keyed tracks'))).toHaveText(DASH);
    await expect(figure(page, 'harmony', exact('missing key'))).toHaveText(DASH);

    await expect(heading(page, 'sources')).toContainText('Target tracks');
    await expect(figure(page, 'sources', exact('active targets'))).toHaveText(DASH);
    await expect(figure(page, 'sources', exact('pending search'))).toHaveText(DASH);
    await expect(pill(page, 'sources')).toHaveCount(0);

    await expect(heading(page, 'pipeline')).toContainText('Scrapers and jobs');
    await expect(figure(page, 'pipeline', exact('running or queued'))).toHaveText(DASH);
    await expect(figure(page, 'pipeline', exact('completed'))).toHaveText(DASH);
    await expect(pill(page, 'pipeline')).toHaveCount(0);

    expect(unrouted, 'requests not routed by the spec').toEqual([]);
    check();
  });

  plain('set builder: a failed sets API is not shown as "0 saved sets"', async ({ page }) => {
    plain.fixme(true, 'HOMESTATS-SETS: HomePage.tsx:276 titles the card `${sets.length} saved sets` from the localStorage fallback (line 38), so a failed /api/v1/library/sets with no local copy reads "0 saved sets" (a claim, not an unknown state)');
    const check = allowOnly500(page);
    await routeHomeApi(page, { ...LIVE, '/api/v1/library/sets': fail });
    await openRoute(page, '/');
    await expect(figure(page, 'sets', exact('longest set'))).toHaveText(DASH);
    await expect(heading(page, 'sets')).not.toContainText(/\b0 saved sets/);
    check();
  });

  plain('services: failed API-key endpoints show "API keys saved" as an en dash, not 0', async ({ page }) => {
    plain.fixme(true, 'HOMESTATS-KEYS: HomePage.tsx:238-241 and 248 count scraper keys as 0 when /api/v1/api-keys or /requirements fails (configuredScraperServices falls back to 0), so the figure reads "0" instead of an unknown state');
    const check = allowOnly500(page);
    await routeHomeApi(page, { ...LIVE, '/api/v1/api-keys': fail, '/api/v1/api-keys/requirements': fail });
    await openRoute(page, '/');
    await expect(figure(page, 'services', exact('API keys saved'))).toHaveText(DASH);
    check();
  });
});
