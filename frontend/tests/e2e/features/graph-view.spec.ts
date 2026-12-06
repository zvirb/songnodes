/**
 * Feature check WQ00154 (GV1, GV2, GR1 node spacing, GR1 anchor and edge bands, GR2 controls dock) on /graph.
 *
 * The graph data comes from a test fixture through page.route (fixtures live only in this test code; no source
 * file changes). Tracks and links are drawn by PIXI on a canvas, so seats, visibility and link widths are read
 * from the PIXI scene the page exposes as window.__PIXI_APP__ (containers labelled "nodes" and "edges").
 * The e2e rebuild task re-runs this spec against the live stack and its real library.
 *
 * Sources: plan/agents/GV1_design_system_graph_view.md, GV2_graph_view_control.md, GR1_graph_node_spacing.md,
 * GR1_anchor_edge_bands.md, GR2_graph_controls_dock.md; design-system GraphControls and GraphStyles cards.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures';

interface FixtureNode { id: string; title: string; name: string; artist: string; metadata: { artist: string } }
interface FixtureEdge { id: string; source: string; target: string; weight: number; type: 'adjacency' }
interface Graph { nodes: FixtureNode[]; edges: FixtureEdge[] }

/**
 * TEST DATA. Hub library: h0 links to a1..a12 (weight 8), each a_i links to 20 leaves (weights 1, 2, 4, 6 in turn),
 * plus a 47-track chain c1..c47. 300 tracks, 298 links; the most-linked track is a1 (21 links), so a1 is the anchor
 * with nothing playing or selected; 253 tracks sit within 3 links of it, so the neighbourhood is cut at 200.
 */
function hubLibrary(): Graph {
  const nodes: FixtureNode[] = [];
  const edges: FixtureEdge[] = [];
  const add = (id: string) => nodes.push({ id, title: `Test track ${id}`, name: `Test track ${id}`, artist: `Test artist ${id}`, metadata: { artist: `Test artist ${id}` } });
  const link = (source: string, target: string, weight: number) => edges.push({ id: `e${edges.length}`, source, target, weight, type: 'adjacency' });
  add('h0');
  for (let i = 1; i <= 12; i++) {
    add(`a${i}`);
    link('h0', `a${i}`, 8);
    for (let j = 1; j <= 20; j++) {
      add(`a${i}l${j}`);
      link(`a${i}`, `a${i}l${j}`, [1, 2, 4, 6][j % 4]);
    }
  }
  for (let k = 1; k <= 47; k++) {
    add(`c${k}`);
    if (k > 1) link(`c${k - 1}`, `c${k}`, 1);
  }
  return { nodes, edges };
}

/** TEST DATA. A large library (1,500 tracks in 300 five-track chains) whose whole-library fit is below 25%. */
function largeLibrary(): Graph {
  const nodes: FixtureNode[] = [];
  const edges: FixtureEdge[] = [];
  for (let c = 0; c < 300; c++) {
    for (let k = 0; k < 5; k++) {
      const id = `g${c}t${k}`;
      nodes.push({ id, title: `Test track ${id}`, name: `Test track ${id}`, artist: `Test artist ${id}`, metadata: { artist: `Test artist ${id}` } });
      if (k > 0) edges.push({ id: `e${edges.length}`, source: `g${c}t${k - 1}`, target: id, weight: 1 + (k % 3), type: 'adjacency' });
    }
  }
  return { nodes, edges };
}

async function openGraph(page: Page, graph: Graph, init?: () => void) {
  if (init) await page.addInitScript(init);
  await page.route((url) => url.pathname.startsWith('/api/'), (route) => {
    const path = new URL(route.request().url()).pathname;
    return path === '/api/graph/data'
      ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(graph) })
      : route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const response = await page.goto('/graph');
  expect(response?.status()).toBe(200);
  await expect(page.locator('main#main')).toBeVisible();
  await expect(page.locator('.sn-graph-controls__count')).toContainText(/nodes/, { timeout: 30000 });
  // Seats settle and the opening fit runs (duration-slow) once the data is in.
  await expect.poll(() => scene(page).then((s) => s.nodes.length), { timeout: 30000 }).toBeGreaterThan(0);
  await page.waitForTimeout(1000);
}

interface Seat { title: string; x: number; y: number; sx: number; sy: number }
interface Scene { nodes: Seat[]; widths: number[]; scale: number; canvas: { left: number; top: number; right: number; bottom: number } }

/** Visible tracks (world seat and screen point), the stroke widths of visible links, and the camera scale. */
function scene(page: Page): Promise<Scene> {
  return page.evaluate(() => {
    type Node = { label?: string; text?: string; visible: boolean; children?: Node[]; position: { x: number; y: number }; getGlobalPosition(): { x: number; y: number }; context?: { instructions?: Array<{ action: string; data: { style: { width: number } } }> } };
    const app: { stage: Node & { scale: { x: number } }; canvas: HTMLCanvasElement } | undefined = Reflect.get(window, '__PIXI_APP__');
    if (!app) return { nodes: [], widths: [], scale: 0, canvas: { left: 0, top: 0, right: 0, bottom: 0 } };
    const byLabel = (label: string) => (app.stage.children ?? []).find((c) => c.label === label);
    const title = (c: Node): string => {
      let t = '';
      const walk = (x: Node) => { if (x.label === 'label-title') t = String(x.text); (x.children ?? []).forEach(walk); };
      walk(c);
      return t;
    };
    const canvas = app.canvas;
    const rect = canvas.getBoundingClientRect();
    const sx = rect.width / canvas.width, sy = rect.height / canvas.height, dpr = window.devicePixelRatio || 1;
    const nodes = (byLabel('nodes')?.children ?? []).filter((c) => c.visible).map((c) => {
      const g = c.getGlobalPosition();
      return { title: title(c), x: c.position.x, y: c.position.y, sx: rect.left + g.x * sx * dpr, sy: rect.top + g.y * sy * dpr };
    });
    const widths: number[] = [];
    (byLabel('edges')?.children ?? []).filter((c) => c.visible).forEach((e) => {
      (e.context?.instructions ?? []).forEach((i) => { if (i.action === 'stroke') widths.push(i.data.style.width); });
    });
    return { nodes, widths, scale: app.stage.scale.x, canvas: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom } };
  });
}

const zoomLabel = (page: Page) => page.locator('.sn-graph-controls__zoom');
const liveLine = (page: Page) => page.getByRole('region', { name: 'Track graph' }).locator('p.sn-sr[aria-live="polite"]');
const percent = async (page: Page) => Number((await zoomLabel(page).textContent())?.replace('%', ''));
/** Keys act only when no control or field has focus (GR2). */
const blur = (page: Page) => page.evaluate(() => {
  const focused = document.activeElement;
  if (focused instanceof HTMLElement) focused.blur();
});

test.describe('GV2: the View choice, Neighbourhood (default) or Whole library', () => {
  test('the View control sits in the top-right panel with Neighbourhood pressed and the cut count has an InfoTip', async ({ page }) => {
    await openGraph(page, hubLibrary());
    const view = page.getByRole('group', { name: 'View' });
    await expect(view.getByRole('button', { name: 'Neighbourhood' })).toHaveAttribute('aria-pressed', 'true');
    await expect(view.getByRole('button', { name: 'Whole library' })).toHaveAttribute('aria-pressed', 'false');
    // GraphControls anatomy: View sits above Colour by in the top-right panel.
    const panel = page.locator('.sn-graph-controls__colour');
    const [viewBox, colourBox, panelBox, canvas] = await Promise.all([
      view.boundingBox(), page.getByRole('group', { name: 'Colour by' }).boundingBox(), panel.boundingBox(), page.locator('canvas').first().boundingBox(),
    ]);
    expect(viewBox!.y).toBeLessThan(colourBox!.y);
    expect(panelBox!.x + panelBox!.width).toBeGreaterThan(canvas!.x + canvas!.width * 0.6);
    expect(panelBox!.y).toBeLessThan(canvas!.y + canvas!.height * 0.4);
    // 253 tracks within 3 links of the anchor, at most graph-hood-max (200): the count says it was cut.
    await expect(page.locator('.sn-graph-controls__count')).toContainText('200 of 300 nodes');
    await expect(page.locator('.sn-graph-controls__count').getByRole('button')).toHaveCount(1);
    expect((await scene(page)).nodes).toHaveLength(200);
  });

  test('the neighbourhood is the anchor and its strongest links, within 3 links, fitted at 25% or more', async ({ page }) => {
    await openGraph(page, hubLibrary());
    const titles = new Set((await scene(page)).nodes.map((n) => n.title));
    // Anchor a1 (most links), its 20 leaves and h0 through the strongest link (8), then h0's other hubs.
    expect(titles.has('Test track a1')).toBe(true);
    expect(titles.has('Test track h0')).toBe(true);
    for (let i = 2; i <= 12; i++) expect(titles.has(`Test track a${i}`), `a${i} (one weight-8 link from h0)`).toBe(true);
    // The chain c1..c47 is not linked to the anchor, so none of it is drawn.
    expect([...titles].some((t) => /Test track c\d+$/.test(t))).toBe(false);
    expect(await percent(page)).toBeGreaterThanOrEqual(25);
  });

  test('Whole library draws every track, is announced and is kept after a reload', async ({ page }) => {
    await openGraph(page, hubLibrary());
    await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Whole library' }).click();
    await expect(page.locator('.sn-graph-controls__count')).toContainText('300 nodes · 298 links');
    await expect(liveLine(page)).toHaveText(/whole library/i);
    await expect.poll(() => scene(page).then((s) => s.nodes.length)).toBe(300);
    await page.reload();
    await expect(page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Whole library' })).toHaveAttribute('aria-pressed', 'true', { timeout: 30000 });
    await expect.poll(() => scene(page).then((s) => s.nodes.length), { timeout: 30000 }).toBe(300);
  });

  test('in Whole library Fit may go below 25% and zoom out stops at the fitted zoom', async ({ page }) => {
    await openGraph(page, largeLibrary(), () => { try { localStorage.setItem('sn-graph-view', 'library'); } catch { /* storage off */ } });
    await expect(page.locator('.sn-graph-controls__count')).toContainText('1,500 nodes');
    const fitted = await percent(page);
    expect(fitted, 'whole-library fit of 1,500 tracks').toBeLessThan(25);
    const out = page.getByRole('button', { name: 'Zoom out' });
    await expect(out).toBeDisabled();
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect.poll(() => percent(page)).toBeGreaterThan(fitted);
    await out.click();
    await expect.poll(() => percent(page)).toBe(fitted);
    await expect(out).toBeDisabled();
  });
});

test.describe('GR1: ring layout, anchor, fit on load and link-strength bands', () => {
  test('every drawn track is in view on load, only the anchor sits at 0,0 and tracks sit about a ring step apart', async ({ page }) => {
    await openGraph(page, hubLibrary());
    const s = await scene(page);
    const atOrigin = s.nodes.filter((n) => Math.abs(n.x) < 0.5 && Math.abs(n.y) < 0.5).map((n) => n.title);
    expect(atOrigin).toEqual(['Test track a1']);
    for (const n of s.nodes) {
      expect(n.sx, `${n.title} x on screen`).toBeGreaterThanOrEqual(s.canvas.left);
      expect(n.sx, `${n.title} x on screen`).toBeLessThanOrEqual(s.canvas.right);
      expect(n.sy, `${n.title} y on screen`).toBeGreaterThanOrEqual(s.canvas.top);
      expect(n.sy, `${n.title} y on screen`).toBeLessThanOrEqual(s.canvas.bottom);
    }
    // GR1 check: median nearest-neighbour distance 30-90 px (graph-ring-step 40px, graph-seat-gap 30px).
    const nearest = s.nodes.map((a) => Math.min(...s.nodes.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
    // The median lies in 30-90 px exactly when fewer than half the tracks are closer than 30 and fewer than half
    // are further than 90 from their nearest neighbour.
    expect(nearest.filter((d) => d < 30).length, 'tracks nearer than 30px to another').toBeLessThan(nearest.length / 2);
    expect(nearest.filter((d) => d > 90).length, 'tracks further than 90px from any other').toBeLessThan(nearest.length / 2);
  });

  test('links are drawn in at most four width bands from the graph-edge-w tokens, wider for stronger links', async ({ page }) => {
    await openGraph(page, hubLibrary());
    const tokens = await page.evaluate(() => [1, 2, 3, 4].map((i) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--graph-edge-w-${i}`))));
    const widths = [...new Set((await scene(page)).widths.map((w) => +w.toFixed(2)))];
    expect(widths.length).toBeGreaterThanOrEqual(3);
    expect(widths.length).toBeLessThanOrEqual(4);
    for (const w of widths) expect(tokens, `width ${w}px is a graph-edge-w token`).toContain(w);
  });

  test('a camera stored by an older version is dropped without the extreme-viewport warning', async ({ page }) => {
    const warnings: string[] = [];
    page.on('console', (msg) => { if (msg.type() === 'warning') warnings.push(msg.text()); });
    await openGraph(page, hubLibrary(), () => {
      try {
        localStorage.setItem('songnodes-store', JSON.stringify({ state: { viewState: { pan: { x: -56522, y: 45250 }, zoom: 0.1, selectedNodes: [], hiddenEdgeTypes: [] } }, version: 6 }));
      } catch { /* storage off */ }
    });
    expect(warnings.filter((w) => /extreme viewport/i.test(w))).toEqual([]);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('songnodes-store') ?? '{}'));
    expect(stored.state?.viewState?.pan).toEqual({ x: 0, y: 0 });
    // The opening fit, not the stored 10%, sets the camera.
    expect(await percent(page)).toBeGreaterThanOrEqual(25);
  });

  test('clicking a track selects it: every track re-seats around it and the view fits', async ({ page }) => {
    await openGraph(page, hubLibrary());
    const before = await scene(page);
    const target = before.nodes.find((n) => n.title === 'Test track a5')!;
    expect(target, 'a5 is drawn').toBeTruthy();
    await page.mouse.click(target.sx, target.sy);
    await expect.poll(async () => {
      const seat = (await scene(page)).nodes.find((n) => n.title === 'Test track a5');
      return seat ? Math.round(Math.hypot(seat.x, seat.y)) : -1;
    }, { timeout: 10000 }).toBe(0);
    const after = await scene(page);
    expect(after.nodes.filter((n) => Math.abs(n.x) < 0.5 && Math.abs(n.y) < 0.5).map((n) => n.title)).toEqual(['Test track a5']);
    for (const n of after.nodes) {
      expect(n.sx).toBeGreaterThanOrEqual(after.canvas.left);
      expect(n.sx).toBeLessThanOrEqual(after.canvas.right);
    }
  });
});

test.describe('GR2: the GraphControls dock', () => {
  test('the dock sits bottom-right with labelled 40px buttons', async ({ page }) => {
    await openGraph(page, hubLibrary());
    const dock = page.getByRole('group', { name: 'Graph controls' });
    const [box, canvas] = await Promise.all([dock.boundingBox(), page.locator('canvas').first().boundingBox()]);
    expect(box!.x + box!.width).toBeGreaterThan(canvas!.x + canvas!.width * 0.8);
    expect(box!.y + box!.height).toBeGreaterThan(canvas!.y + canvas!.height * 0.7);
    for (const name of ['Zoom in', 'Zoom out', 'Fit graph to screen', 'Reset view', 'Pause layout']) {
      const button = dock.getByRole('button', { name });
      await expect(button).toHaveAttribute('title', name);
      const b = await button.boundingBox();
      expect(Math.round(b!.width), `${name} width`).toBe(40);
      expect(Math.round(b!.height), `${name} height`).toBe(40);
    }
  });

  test('Reset returns to 100%, zoom in steps to 125% and announces it, and 0 fits', async ({ page }) => {
    await openGraph(page, hubLibrary());
    const fitted = await percent(page);
    await page.getByRole('button', { name: 'Reset view' }).click();
    await expect(zoomLabel(page)).toHaveText('100%');
    await expect(liveLine(page)).toContainText('100%');
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect(zoomLabel(page)).toHaveText('125%');
    await expect(liveLine(page)).toHaveText('Zoom 125%');
    await blur(page);
    await page.keyboard.press('0');
    await expect.poll(() => percent(page)).toBe(fitted);
    await blur(page);
    await page.keyboard.press('+');
    await expect.poll(() => percent(page)).toBe(Math.round(fitted * 1.25));
  });

  test('Space pauses the layout: the idle pill shows and the button reads Resume layout', async ({ page }) => {
    await openGraph(page, hubLibrary());
    await blur(page);
    await page.keyboard.press('Space');
    await expect(page.locator('.sn-pill[data-status="idle"]', { hasText: 'Layout paused' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Resume layout' })).toBeVisible();
    await expect(liveLine(page)).toHaveText(/Layout paused/);
    await page.getByRole('button', { name: 'Resume layout' }).click();
    await expect(page.locator('.sn-pill', { hasText: 'Layout paused' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Pause layout' })).toBeVisible();
  });

  test('zoom out stops at 25% in the neighbourhood view and the button disables', async ({ page }) => {
    await openGraph(page, hubLibrary());
    const out = page.getByRole('button', { name: 'Zoom out' });
    // Step down until the button disables (the label and the disabled state follow the camera within a frame or two).
    for (let i = 0; i < 8 && !(await out.isDisabled()); i++) {
      await out.click({ timeout: 2000 }).catch(() => undefined);
      await page.waitForTimeout(500);
    }
    await expect(zoomLabel(page)).toHaveText('25%');
    await expect(out).toBeDisabled();
  });
});
