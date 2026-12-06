import { readFileSync } from 'fs';
import type { Page } from '@playwright/test';
import { test, expect, openRoute } from '../fixtures';
import { useLibraryFixture } from '../libraryApi';

/**
 * Feature check (UX-T02, UX-02): the Track detail page at /tracks/:id (and /track/:id), and the
 * ways into it from the library, the graph and the set builder.
 * Brief: TODO-ARCHITECTURAL-IMPROVEMENTS.md "UX-T02: Build the Track detail page (UX-02)" and the
 * merged PR c0f15026 (STATUS.md slot UX-T02). API responses come from test fixtures via page.route
 * (tests/e2e/data/library.fixture.json plus the small graph fixture below); no mock data in source.
 * Report: tests/feature-checks/FC-track-detail.md.
 */

const library = JSON.parse(readFileSync(new URL('../data/library.fixture.json', import.meta.url), 'utf-8'));
type Row = Record<string, unknown> & { id: string; a: string; t: string };

/** The first library row, analysed (BPM and Camelot key), so the identity row has every value. */
const BASE: Row = library.tracks[0];
const TRACK: Row = { ...BASE, bpm: 124, k: '8A', e: 7, d: 401 };
const NAME = `${TRACK.a} – ${TRACK.t}`;
/** The second library row without a TIDAL link, for the "Search on TIDAL" fallback. */
const NO_TIDAL: Row = { ...library.tracks[1], tidal: null };
const ROWS: Row[] = [TRACK, NO_TIDAL, ...library.tracks.slice(2)];

/**
 * Graph fixture in the graph API's node shape (services/graph-visualization-api/catalog.py node_from_row):
 * id song_<uuid>, track_id <uuid>, values under metadata. The library row carries the raw uuid.
 */
const uuid = (n: number) => `0000000${n}-bbbb-4bbb-8bbb-00000000000${n}`;
const G = [
  { n: 1, a: 'Fixture Artist One', t: 'Graph Track One', k: '8A', bpm: 122, e: 5 },
  { n: 2, a: 'Fixture Artist Two', t: 'Graph Track Two', k: '9A', bpm: 124, e: 6 },
];
const NODES = G.map((x) => ({
  id: `song_${uuid(x.n)}`, track_id: uuid(x.n), artist: x.a, title: x.t, in_library: true, library_rotation: null,
  position: { x: 0, y: 0 },
  metadata: { title: x.t, artist: x.a, label: `${x.a} - ${x.t}`, node_type: 'song', bpm: x.bpm, musical_key: x.k, key: x.k,
    energy: x.e, duration_ms: 300000 },
}));
const EDGES = [{ source: NODES[0].id, target: NODES[1].id, weight: 4, type: 'adjacency' }];
const GRAPH_ROWS: Row[] = G.map((x) => ({
  id: uuid(x.n), a: x.a, t: x.t, m: 'Original Mix', d: 300, bpm: x.bpm, k: x.k, e: x.e, p: 'House', rot: 0, tags: [],
  src: ['fixture'], first: '2026-11-01', last: '2026-11-01', g: 'House', lbl: null, sync: 'LOCAL', tidal: null, dz: null,
  bp: null, chart: null, rev: false, ovr: false, local: true,
}));

/** Every request the pages make: library fixture, graph fixture, shell lists (credits, targets) empty. */
async function routeApi(page: Page, rows: Row[] = ROWS) {
  await useLibraryFixture(page);
  await page.route(/\/api\/v1\/(attributions|target-tracks)(\?|$)/, (route) => route.fulfill({ json: [] }));
  await page.route('**/api/v1/library/search**', (route) => route.fulfill({ json: rows }));
  await page.route(/\/api\/graph(\/data)?(\?|$)/, (route) => route.fulfill({ json: { nodes: NODES, edges: EDGES } }));
}

const h1 = (page: Page) => page.locator('main#main h1');
const identity = (page: Page) => page.getByRole('group', { name: 'Key, tempo, energy and length' });
const aside = (page: Page) => page.getByRole('complementary', { name: 'Key, identifiers and links' });

/** Client-side navigation inside the open app (keeps the in-memory graph store, as an in-app link would). */
async function goInApp(page: Page, path: string) {
  await page.evaluate((p) => { window.history.pushState({}, '', p); window.dispatchEvent(new PopStateEvent('popstate')); }, path);
}

/** Opens /graph with the graph fixture and opens the graph's track sheet the way "View track info" does. */
async function openGraphSheet(page: Page, node: (typeof NODES)[number]) {
  await openRoute(page, '/graph');
  await page.evaluate((n) => window.dispatchEvent(new CustomEvent('openTrackDetails', { detail: { nodeId: n.id, track: n } })), node);
  return page.getByRole('link', { name: 'Open full track page' });
}

test.describe('UX-02: the track detail page', () => {
  test('a library track opens at /tracks/:id with title, breadcrumb and the identity row', async ({ page }) => {
    await routeApi(page);
    await openRoute(page, `/tracks/${TRACK.id}`);
    await expect(h1(page)).toHaveText(`Track: ${NAME}`);
    const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(crumbs.getByRole('link', { name: 'Library' })).toHaveAttribute('href', '/library');
    await expect(crumbs.locator('[aria-current="page"]')).toHaveText(String(TRACK.t));
    await expect(identity(page)).toContainText('8A');
    await expect(identity(page)).toContainText('124');
    await expect(identity(page)).toContainText('7 / 10');
    await expect(identity(page)).toContainText('6:41');
  });

  test('/track/:id is an alias of /tracks/:id', async ({ page }) => {
    await routeApi(page);
    await openRoute(page, `/track/${TRACK.id}`);
    await expect(h1(page)).toHaveText(`Track: ${NAME}`);
  });

  test('the key card lists the Camelot neighbours (8A: 7A, 9A, 8B)', async ({ page }) => {
    await routeApi(page);
    await openRoute(page, `/tracks/${TRACK.id}`);
    const keyCard = aside(page).locator('section').filter({ hasText: 'Compatible keys' });
    await expect(keyCard.getByRole('heading', { level: 2 })).toContainText('8A');
    for (const k of ['7A', '9A', '8B']) await expect(keyCard).toContainText(k);
  });

  test('identifiers show the SongNodes and TIDAL ids, and Copy puts the id on the clipboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await routeApi(page);
    await openRoute(page, `/tracks/${TRACK.id}`);
    const ids = aside(page).locator('section').filter({ has: page.getByRole('heading', { name: 'Identifiers' }) });
    const tidalId = String(TRACK.tidal).split('/').pop() as string;
    await expect(ids).toContainText(TRACK.id);
    await expect(ids).toContainText(tidalId);
    const copy = ids.getByRole('button', { name: `Copy ID ${TRACK.id}` });
    await copy.click();
    await expect(copy).toHaveAttribute('title', 'Copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(TRACK.id);
  });

  test('Listen and buy opens TIDAL and Beatport in a new tab', async ({ page }) => {
    await routeApi(page);
    await openRoute(page, `/tracks/${TRACK.id}`);
    const tidal = aside(page).getByRole('link', { name: 'Open on TIDAL' });
    await expect(tidal).toHaveAttribute('href', String(TRACK.tidal));
    await expect(tidal).toHaveAttribute('target', '_blank');
    await expect(tidal).toHaveAttribute('rel', /noopener/);
    const beatport = aside(page).getByRole('link', { name: 'Search on Beatport' });
    await expect(beatport).toHaveAttribute('href', `https://www.beatport.com/search?q=${encodeURIComponent(`${TRACK.a} ${TRACK.t}`)}`);
  });

  test('without a TIDAL link the page offers a TIDAL search instead', async ({ page }) => {
    await routeApi(page);
    await openRoute(page, `/tracks/${NO_TIDAL.id}`);
    await expect(aside(page).getByRole('link', { name: 'Open on TIDAL' })).toHaveCount(0);
    await expect(aside(page).getByRole('link', { name: 'Search on TIDAL' }))
      .toHaveAttribute('href', `https://listen.tidal.com/search?q=${encodeURIComponent(`${NO_TIDAL.a} ${NO_TIDAL.t}`)}`);
  });

  test('Raw stored data is closed by default and opens to the stored fields', async ({ page }) => {
    await routeApi(page);
    await openRoute(page, `/tracks/${TRACK.id}`);
    const raw = page.locator('details.sn-disclosure').filter({ hasText: 'Raw stored data' });
    await expect(raw).not.toHaveAttribute('open', '');
    await raw.locator('summary').click();
    await expect(raw).toHaveAttribute('open', '');
    await expect(raw.locator('dl')).toContainText(String(TRACK.t));
    await expect(raw.getByRole('link', { name: String(TRACK.tidal) })).toBeVisible();
  });

  test('opened directly, with no graph loaded, connections are an empty panel, not a blank', async ({ page }) => {
    await routeApi(page);
    await openRoute(page, `/tracks/${TRACK.id}`);
    await expect(page.getByText('No proven connections yet')).toBeVisible();
    await expect(page.getByText('0 connections')).toBeVisible();
  });

  test('an unknown id is "Track not found" with a way back to the library', async ({ page }) => {
    await routeApi(page);
    await openRoute(page, '/tracks/no-such-track');
    await expect(h1(page)).toHaveText('Track: Track not found');
    await expect(page.locator('main#main')).toContainText('no-such-track');
    await expect(page.getByRole('link', { name: 'Return to Library' })).toHaveAttribute('href', '/library');
  });

  test.fixme('the Source pill names where the track came from, never the test-fixture tag', async ({ page }) => {
    // unifiedTrackService.fromLibraryRow hardcodes source 'library-fixture' for every library row,
    // including live backend rows (src/services/unifiedTrackService.ts:62), and the page shows it.
    await routeApi(page);
    await openRoute(page, `/tracks/${TRACK.id}`);
    await expect(identity(page)).not.toContainText('fixture');
  });

  test.fixme('Heard on lists the sources the library recorded for the track', async ({ page }) => {
    // The Heard on table is one hardcoded row, "Melbourne DJ Library ledger" / "Active", whatever the
    // track (TrackDetailPage.tsx:371-373); the row's src list (e.g. Balance_Selections) never reaches the page.
    await routeApi(page);
    await openRoute(page, `/tracks/${TRACK.id}`);
    const heard = page.getByRole('region', { name: `Sources and plays for ${NAME}` });
    for (const s of TRACK.src as string[]) await expect(heard).toContainText(s);
    await expect(heard).not.toContainText('Melbourne DJ Library ledger');
  });
});

test.describe('UX-02: links into and out of the page', () => {
  test.fixme('library: a row\'s track name links to its detail page', async ({ page }) => {
    // LibraryPage rows render TrackCell's name as a plain span (components/ui.tsx:404); no row links to /tracks/:id.
    await routeApi(page);
    await openRoute(page, '/library');
    const link = page.locator(`tr[data-id="${TRACK.id}"]`).getByRole('link', { name: NAME, exact: true });
    await expect(link).toHaveAttribute('href', `/tracks/${TRACK.id}`);
    await link.click();
    await expect(h1(page)).toHaveText(`Track: ${NAME}`);
  });

  test.fixme('sets: a filled slot in the running order links to the track\'s detail page', async ({ page }) => {
    // SetBuilderPage renders slots with TrackCell links={false} and a span name (SetBuilderPage.tsx:365); no link to /tracks/:id.
    await routeApi(page);
    await openRoute(page, '/sets');
    await page.locator('.sn-btn--primary').filter({ hasText: 'Build set' }).click();
    const slot = page.getByRole('list', { name: /^Running order/ }).locator('li.sn-set-slot:not(.sn-set-slot--empty)').first();
    const link = slot.getByRole('link').filter({ has: page.locator('.sn-track-cell__artist') });
    await expect(link).toHaveAttribute('href', /^\/tracks\//);
    await link.click();
    await expect(page).toHaveURL(/\/tracks\//);
    await expect(h1(page)).not.toHaveText('Track: Track not found');
  });

  test('graph: the track sheet offers "Open full track page" at /tracks/<graph id>', async ({ page }) => {
    await routeApi(page, [...ROWS, ...GRAPH_ROWS]);
    const link = await openGraphSheet(page, NODES[0]);
    await expect(link).toHaveAttribute('href', `/tracks/${NODES[0].id}`);
  });

  test.fixme('graph: "Open full track page" opens the track, not "Track not found"', async ({ page }) => {
    // The sheet's link is a plain <a href> (TrackDetailsModal.tsx:218), so the browser reloads and the
    // graph store is empty; the page then looks the graph id (song_<uuid>) up in the library, whose ids
    // are the raw uuid (TrackDetailPage.tsx:68), and shows "Track not found".
    await routeApi(page, [...ROWS, ...GRAPH_ROWS]);
    const link = await openGraphSheet(page, NODES[0]);
    await link.click();
    await expect(page).toHaveURL(`/tracks/${NODES[0].id}`);
    await expect(h1(page)).toHaveText(`Track: ${G[0].a} – ${G[0].t}`);
  });

  test('in-app from the graph: connected tracks list the proven neighbour with its key and link', async ({ page }) => {
    await routeApi(page, [...ROWS, ...GRAPH_ROWS]);
    await openRoute(page, '/graph');
    await goInApp(page, `/tracks/${NODES[0].id}`);
    await expect(h1(page)).toHaveText(`Track: ${G[0].a} – ${G[0].t}`);
    const table = page.getByRole('region', { name: `Tracks connected to ${G[0].a} – ${G[0].t}` });
    await expect(page.getByText('1 connection', { exact: true })).toBeVisible();
    const neighbour = table.getByRole('link', { name: `${G[1].a} – ${G[1].t}` });
    await expect(neighbour).toHaveAttribute('href', `/tracks/${NODES[1].id}`);
    await expect(table).toContainText('9A');
    await expect(table).toContainText('4.0');
  });

  test('"Open in graph" and "Open in the graph" point at /graph?select=<id>', async ({ page }) => {
    await routeApi(page);
    await openRoute(page, `/tracks/${TRACK.id}`);
    await expect(page.getByRole('link', { name: 'Open in graph', exact: true })).toHaveAttribute('href', `/graph?select=${TRACK.id}`);
    await expect(page.getByRole('link', { name: 'Open in the graph' })).toHaveAttribute('href', `/graph?select=${TRACK.id}`);
  });

  test.fixme('"Open in graph" selects the track in the graph', async ({ page }) => {
    // DJInterface reads only ?mode and ?tab (DJInterface.tsx:118-119); ?select=<id> is ignored, so the graph
    // opens with nothing selected.
    await routeApi(page, [...ROWS, ...GRAPH_ROWS]);
    await openRoute(page, '/graph');
    await goInApp(page, `/tracks/${NODES[0].id}`);
    await page.getByRole('link', { name: 'Open in graph', exact: true }).click();
    await expect(page).toHaveURL(`/graph?select=${NODES[0].id}`);
    await expect(page.locator('main#main.sn-page-track')).toHaveCount(0);
    await expect(page.locator('main#main')).toContainText(G[0].t);
  });

  test.fixme('"Add to set" puts the track into the set builder', async ({ page }) => {
    // The button navigates to /sets?add=<id> (TrackDetailPage.tsx:194), but the set builder's link intake
    // reads only ?open and ?pool (SetBuilderPage.tsx:120); the track is not added.
    await routeApi(page);
    await openRoute(page, `/tracks/${TRACK.id}`);
    await page.getByRole('button', { name: 'Add to set' }).click();
    await expect(page).toHaveURL(/\/sets/);
    await expect(page.locator('main#main.sn-page-track')).toHaveCount(0);
    await expect(page.locator('main#main')).toContainText(String(TRACK.t));
  });
});
