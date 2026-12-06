import { test as plain, type Page, type Request } from '@playwright/test';
import { test, expect, openRoute } from '../fixtures';

/**
 * Feature check (P1, PF1, PF01, HS6): the /paths route finder: page and honest states (P1), the
 * Find path request and readable errors (PF1), track search and ID resolution (PF01), and the
 * request contract the HS6 path cost reads (edge weight = transition count, key preference).
 * Briefs: plan/agents/P1_paths_page.md, PF1_paths_find_route.md, HS6_pathfinder_cost.md.
 * API responses come from the test-only fixture below (page.route); no mock data in source.
 * The path cost itself is server-side (HS6 pytest); here only the request the server costs is checked.
 * Report: tests/feature-checks/FC-pathfinder.md.
 */

const uuid = (n: number) => `0000000${n}-aaaa-4aaa-8aaa-00000000000${n}`;
const TRACKS = [
  { n: 1, a: 'Bonobo', t: 'Kerala', k: '8A', bpm: 122, e: 5, d: 300 },
  { n: 2, a: 'Aurora Vale', t: 'Northern Glow', k: '9A', bpm: 124, e: 6, d: 360 },
  { n: 3, a: 'Kerri Chandler', t: 'Aurora', k: '8B', bpm: 123, e: 7, d: 420 },
  { n: 4, a: 'Peggy Gou', t: 'Starry Night', k: '3A', bpm: 125, e: 7, d: 330 },
  { n: 5, a: 'Floating Points', t: 'Silhouettes', k: '10A', bpm: 126, e: 8, d: 390 },
  { n: 6, a: 'Aurora Keyless', t: 'No Key Yet', k: null, bpm: 120, e: 4, d: 310 },
];
/** Library rows (GET /api/v1/library/search) carry the raw id; graph nodes the song_ form (PF01 id resolution). */
const ROWS = TRACKS.map((x) => ({
  id: uuid(x.n), a: x.a, t: x.t, m: 'Original Mix', d: x.d, bpm: x.bpm, k: x.k, e: x.e, p: 'House', rot: 0, tags: [],
  src: ['fixture'], first: '2026-11-01', last: '2026-11-01', g: 'House', lbl: null, sync: 'LOCAL', tidal: null, dz: null,
  bp: null, chart: null, rev: false, ovr: false, local: true,
}));
const NODES = [
  ...TRACKS.filter((x) => x.k).map((x) => ({
    id: `song_${uuid(x.n)}`, track_id: uuid(x.n), title: x.t, artist: x.a, bpm: x.bpm, camelot_key: x.k, energy: x.e,
    duration_ms: x.d * 1000, metadata: { artist: x.a, title: x.t },
  })),
  // One graph track with no known duration: left out of the request and counted (PF1 step 3).
  { id: 'song_fx-no-duration', track_id: 'fx-no-duration', title: 'Untimed', artist: 'Fixture artist', bpm: 121,
    camelot_key: '7A', energy: 5, metadata: { artist: 'Fixture artist', title: 'Untimed' } },
];
/** weight = how many times DJs played the transition (HS6 reads it as the occurrence count). */
const EDGES = [
  { source: NODES[0].id, target: NODES[1].id, weight: 12 }, { source: NODES[1].id, target: NODES[2].id, weight: 3 },
  { source: NODES[2].id, target: NODES[3].id, weight: 1 }, { source: NODES[0].id, target: NODES[4].id, weight: 7 },
  { source: NODES[4].id, target: NODES[5].id, weight: 2 },
];
const seg = (i: number, keyCompatible: boolean, cumulative: number) => ({
  track: { id: NODES[i].id, name: NODES[i].title, artist: NODES[i].artist, duration_ms: 'duration_ms' in NODES[i] ? NODES[i].duration_ms : 0,
    camelot_key: NODES[i].camelot_key, bpm: NODES[i].bpm, energy: NODES[i].energy },
  key_compatible: keyCompatible, cumulative_duration_ms: cumulative, connection_strength: 0.8,
});
const PATH = {
  success: true, path: [seg(0, true, 300000), seg(1, true, 660000), seg(2, false, 1080000)],
  total_duration_ms: 1080000, target_duration_ms: 900000, duration_difference_ms: 180000, waypoints_visited: [], waypoints_missed: [],
};

type FindAnswer = { status: number; body: unknown };
async function routePathsApi(page: Page, find: FindAnswer = { status: 200, body: PATH }) {
  const posts: Request[] = [];
  await page.route('**/api/**', (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path === '/api/v1/library/search') return route.fulfill({ json: ROWS });
    if (path === '/api/graph/data' || path === '/api/graph') return route.fulfill({ json: { nodes: NODES, edges: EDGES } });
    if (path === '/api/v1/pathfinder/find-path') { posts.push(req); return route.fulfill({ status: find.status, json: find.body }); }
    if (path === '/api/v1/target-tracks' || path === '/api/v1/attributions') return route.fulfill({ json: [] });
    return route.fulfill({ json: {} });
  });
  return posts;
}

/** Error-path cases log the failed request by design; they collect errors and allow only that one. */
function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const startBox = (page: Page) => page.getByRole('combobox', { name: 'Start track' });
const endBox = (page: Page) => page.getByRole('combobox', { name: 'End track (optional)' });
async function pick(page: Page, box: ReturnType<typeof startBox>, query: string, option: RegExp) {
  await box.fill(query);
  await page.getByRole('option', { name: option }).first().click();
}
async function findPath(page: Page) {
  await pick(page, startBox(page), 'Kerala', /Bonobo – Kerala/);
  await pick(page, endBox(page), 'Kerri', /Kerri Chandler – Aurora/);
  await page.getByRole('button', { name: 'Find path' }).click();
}

test.describe('P1: /paths page and honest states', () => {
  test('the route finder renders with its data source and the key-less count', async ({ page }) => {
    await routePathsApi(page);
    await openRoute(page, '/paths');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Route finder');
    await expect(page.getByRole('status').filter({ hasText: 'Using data from' })).toContainText('1 tracks excluded due to missing keys.');
    await expect(startBox(page)).toBeVisible();
    await expect(page.getByText('Ready to find a path')).toBeVisible();
  });

  test('an empty library is an empty state pointing to the library, not a blank page', async ({ page }) => {
    await page.route('**/api/**', (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/graph/data' || path === '/api/graph') return route.fulfill({ json: { nodes: [], edges: [] } });
      return route.fulfill({ json: [] });
    });
    await openRoute(page, '/paths');
    await expect(page.getByText('No tracks found')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open library' })).toHaveAttribute('href', '/library');
  });
});

// The backend-down case logs 502 resource errors by design: plain test, and only those errors allowed.
plain('P1: with the backend down the page names the cause instead of an empty result', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/**', (route) => route.fulfill({ status: 502, json: { detail: 'Bad gateway' } }));
  await page.goto('/paths');
  await expect(page.getByText('Cannot load tracks')).toBeVisible();
  await expect(page.locator('main')).toContainText(/status 502|502/);
  await expect(page.getByText('No tracks found')).toHaveCount(0);
  // Allowed: the browser's 502 resource lines and the graph loader's own report of the 502.
  expect(errors.filter((e) => !/status of 502|answered 502|fallback failed: 502/.test(e)), 'console errors other than the 502s').toEqual([]);
});

test.describe('PF01: track search and ID resolution', () => {
  test('search matches title or artist, prefix matches first, with key and BPM, and never offers a key-less track', async ({ page }) => {
    await routePathsApi(page);
    await openRoute(page, '/paths');
    await startBox(page).fill('aur');
    const options = page.getByRole('option');
    await expect(options).toHaveCount(2);
    await expect(options.nth(0)).toContainText('Aurora Vale – Northern Glow'); // artist prefix
    await expect(options.nth(1)).toContainText('Kerri Chandler – Aurora'); // title prefix
    await expect(options.nth(0)).toContainText('9A');
    await expect(options.nth(0)).toContainText('124');
    await expect(page.getByRole('option', { name: /No Key Yet/ })).toHaveCount(0);
  });

  test('picked library tracks resolve to the graph ids the server knows', async ({ page }) => {
    const posts = await routePathsApi(page);
    await openRoute(page, '/paths');
    await findPath(page);
    await expect(page.getByRole('heading', { name: 'Found path' })).toBeVisible();
    const body = posts[0].postDataJSON();
    const ids = body.tracks.map((t: { id: string }) => t.id);
    expect(body.start_track_id).toBe(NODES[0].id);
    expect(body.end_track_id).toBe(NODES[2].id);
    expect(ids).toContain(body.start_track_id);
    expect(ids).toContain(body.end_track_id);
  });
});

test.describe('PF1 and HS6: Find path request and results', () => {
  test('Find path posts the timed graph tracks and edges and shows the route', async ({ page }) => {
    const posts = await routePathsApi(page);
    await openRoute(page, '/paths');
    await findPath(page);
    await expect(page.getByRole('heading', { name: 'Found path' })).toBeVisible();
    expect(posts).toHaveLength(1);
    const body = posts[0].postDataJSON();
    expect(body.tracks).toHaveLength(NODES.length - 1);
    expect(body.edges.length).toBeGreaterThan(0);
    for (const k of ['min_bpm', 'max_bpm', 'allowed_keys', 'max_energy_change']) expect(body, `no ${k} in the body`).not.toHaveProperty(k);
    await expect(page.getByRole('status').filter({ hasText: 'Using data from' })).toContainText('1 tracks left out: no duration.');
    const facts = page.locator('.pf__result dl.pf__facts');
    await expect(facts).toContainText('18:00');
    await expect(facts).toContainText('3');
    await expect(page.locator('ol.pf__path > li')).toHaveCount(3);
    await expect(page.locator('ol.pf__path')).toContainText('Key fits');
    await expect(page.locator('ol.pf__path')).toContainText('Key clash');
  });

  test('HS6: edge weight goes to the server as the transition count, and the key preference follows the checkbox', async ({ page }) => {
    const posts = await routePathsApi(page);
    await openRoute(page, '/paths');
    await page.getByRole('checkbox', { name: 'Prefer harmonic key matches' }).uncheck();
    await findPath(page);
    await expect(page.getByRole('heading', { name: 'Found path' })).toBeVisible();
    const body = posts[0].postDataJSON();
    expect(body.prefer_key_matching).toBe(false);
    const sent = Object.fromEntries(body.edges.map((e: { from_id: string; to_id: string; weight: number }) => [`${e.from_id}>${e.to_id}`, e.weight]));
    for (const e of EDGES) expect(sent[`${e.source}>${e.target}`], `weight of ${e.source} > ${e.target}`).toBe(e.weight);
  });

  plain('a 422 with an array detail reads as text, never [object Object]', async ({ page }) => {
    const errors = collectErrors(page);
    await routePathsApi(page, { status: 422, body: { detail: [{ loc: ['body', 'tracks'], msg: 'Field required' }, { loc: ['body', 'edges'], msg: 'Input should be a valid list' }] } });
    await openRoute(page, '/paths');
    await findPath(page);
    const panel = page.locator('.pf__result');
    await expect(panel).toContainText('Pathfinding failed');
    await expect(panel).toContainText('Field required; Input should be a valid list');
    await expect(panel).not.toContainText('[object Object]');
    expect(errors.filter((e) => !/status of 422/.test(e)), 'console errors other than the 422').toEqual([]);
  });

  plain('a server sentence such as "No path found" is shown as written', async ({ page }) => {
    const errors = collectErrors(page);
    await routePathsApi(page, { status: 404, body: { detail: 'No path found between the start and end tracks within 3 hops.' } });
    await openRoute(page, '/paths');
    await findPath(page);
    await expect(page.locator('.pf__result')).toContainText('No path found between the start and end tracks within 3 hops.');
    expect(errors.filter((e) => !/status of 404/.test(e)), 'console errors other than the 404').toEqual([]);
  });
});
