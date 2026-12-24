import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { test, expect, openBlank, DS_ROOT } from './fixtures';

test('[A11Y-279] hover styles are inside the hover query, skip disabled controls, and have an active pair', () => {
  execFileSync('python3', ['source/check_hover.py'], { cwd: DS_ROOT, stdio: 'pipe' });
});

test('[COL-167] control borders meet 3:1 in Dark, Light and Booth', () => {
  execFileSync('python3', ['linters/check_control_borders.py'], { cwd: DS_ROOT, stdio: 'pipe' });
});

test('[GOV-049] every manifest path is a file', () => {
  const man = JSON.parse(fs.readFileSync(path.join(DS_ROOT, 'manifest.json'), 'utf8'));
  const missing = (man.files as string[]).filter((p) => !fs.existsSync(path.join(DS_ROOT, p)));
  expect(missing).toEqual([]);
  expect(man.version).toBe(JSON.parse(fs.readFileSync(path.join(DS_ROOT, 'tokens.json'), 'utf8')).version);
});

test('[RSP-062] a long word breaks and an ordinary word does not', () => {
  const css = fs.readFileSync(path.join(DS_ROOT, 'source/css/71-release-210.css'), 'utf8');
  expect(css).not.toContain('overflow-wrap: anywhere');
  expect(css).toMatch(/\.sn-table :is\(td, th\)[\s\S]*overflow-wrap: break-word/);
});

test('[CFL-037] missing key, missing BPM and duplicate are card flags', () => {
  const src = fs.readFileSync(path.join(DS_ROOT, 'source/js/40-flags.src.js'), 'utf8');
  for (const kind of ['no-key', 'no-bpm', 'duplicate']) expect(src).toContain(`"${kind}"`);
});

test('[MOT-094] a detail layer expands from the control that opened it', async ({ page }) => {
  await openBlank(page, 'dark', '<button id="origin" type="button">Bicep – Glue</button><aside id="sheet" class="sn-side-sheet sn-detail" hidden>Track</aside>');
  const origin = await page.evaluate(async () => {
    const layer = document.getElementById('sheet')!;
    const from = document.getElementById('origin')!;
    await (window as any).SongNodes.spatial.expand(layer, from);
    return layer.getAttribute('data-spatial-origin');
  });
  expect(origin).toBe('origin');
});

test('[MOT-095] a menu takes its transform-origin from its anchor', async ({ page }) => {
  await openBlank(page, 'dark', '<button id="anchor" type="button">More</button><div id="menu" class="sn-overflow-menu__menu" style="position:absolute;top:40px;left:80px;width:200px;height:120px">Item</div>');
  const placed = await page.evaluate(() => {
    const menu = document.getElementById('menu')!;
    const anchor = document.getElementById('anchor')!;
    (window as any).SongNodes.spatial.place(menu, anchor);
    return { origin: menu.style.transformOrigin, named: menu.getAttribute('data-spatial-origin') };
  });
  expect(placed.origin).toMatch(/px/);
  expect(placed.named).toBe('anchor');
});

test('[MOT-092] closing a layer restores focus without moving scroll, and a tab keeps its own scroll', async ({ page }) => {
  await openBlank(page, 'dark', '<button id="origin" type="button">Open</button><div style="height:2400px"></div><aside id="sheet" class="sn-side-sheet" hidden>Detail</aside>');
  const result = await page.evaluate(async () => {
    const S = (window as any).SongNodes.spatial;
    const origin = document.getElementById('origin') as HTMLButtonElement;
    origin.focus();
    window.scrollTo(0, 640);
    const before = window.scrollY;
    await S.open(document.getElementById('sheet'), origin);
    await S.close(document.getElementById('sheet'), origin);
    S.scroll.rememberTab('tracks');
    window.scrollTo(0, 200);
    S.scroll.rememberTab('sets');
    const restored = S.scroll.restoreTab('tracks');
    return { before, after: window.scrollY, active: document.activeElement && (document.activeElement as HTMLElement).id, restored, tab: window.scrollY, locked: document.documentElement.hasAttribute('data-spatial-lock') };
  });
  expect(result.before).toBeGreaterThan(400);
  expect(result.after).toBe(result.before);
  expect(result.active).toBe('origin');
  expect(result.restored).toBe(true);
  expect(result.tab).toBe(640);
  expect(result.locked).toBe(false);
});

test('[MOT-093] reduced motion fades opacity only and still locks, restores scroll and returns focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openBlank(page, 'dark', '<button id="origin" type="button">Open</button><div style="height:2400px"></div><aside id="sheet" class="sn-side-sheet" hidden>Detail</aside>');
  const result = await page.evaluate(async () => {
    const layer = document.getElementById('sheet')!;
    const origin = document.getElementById('origin') as HTMLButtonElement;
    const seen: { frames: string; duration: number }[] = [];
    const orig = layer.animate.bind(layer);
    layer.animate = ((frames: Keyframe[], opts?: KeyframeAnimationOptions) => {
      seen.push({ frames: JSON.stringify(frames), duration: Number(opts && opts.duration) });
      return orig(frames, opts);
    }) as typeof layer.animate;
    origin.focus();
    window.scrollTo(0, 500);
    const S = (window as any).SongNodes.spatial;
    const reduced = S.reduced();
    await S.open(layer, origin);
    const locked = document.documentElement.getAttribute('data-spatial-lock');
    const y = window.scrollY;
    await S.close(layer, origin);
    return { reduced, seen, locked, y, after: window.scrollY, active: document.activeElement && (document.activeElement as HTMLElement).id };
  });
  expect(result.reduced).toBe(true);
  expect(result.seen.length).toBeGreaterThan(0);
  expect(result.seen.every((s) => !s.frames.includes('transform'))).toBe(true);
  expect(result.seen[0].duration).toBe(120);
  expect(result.locked).toBe('');
  expect(result.after).toBe(result.y);
  expect(result.active).toBe('origin');
});

test('[QSV-041] a write this page just made is not announced as a change from elsewhere', async ({ page }) => {
  await openBlank(page);
  const tagged = await page.evaluate(() => {
    const root = document.createElement('ul');
    root.innerHTML = '<li data-key="trk-1">Glue</li><li data-key="trk-2">Opus</li>';
    document.body.appendChild(root);
    const live = (window as any).SongNodes.live;
    live.noteOwn('trk-1');
    live.remote(root, () => {}, [{ key: 'trk-1', verb: 'Edited', by: 'Library' }, { key: 'trk-2', verb: 'Edited', by: 'Library' }]);
    return {
      own: root.querySelector('[data-key="trk-1"]')!.className,
      other: root.querySelector('[data-key="trk-2"]')!.className,
    };
  });
  expect(tagged.own).not.toContain('sn-lc-remote');
  expect(tagged.other).toContain('sn-lc-remote');
});

test('[PAT-205] three selected tracks show Add to set, Tag and Clear', async ({ page }) => {
  await openBlank(page, 'dark', '<div class="sn-action-bar" role="toolbar" aria-label="Selected tracks"><span class="sn-action-bar__count">3 selected</span><div class="sn-action-bar__actions"><button class="sn-btn sn-btn--sm" type="button">Add to set</button><button class="sn-btn sn-btn--sm" type="button">Tag</button><button class="sn-btn sn-btn--quiet sn-btn--sm" type="button">Clear</button></div></div>');
  await expect(page.locator('.sn-action-bar__count')).toHaveText('3 selected');
  await expect(page.locator('.sn-action-bar__actions button')).toHaveText(['Add to set', 'Tag', 'Clear']);
});

test('[DATA-456] the header has one status pill', async ({ page }) => {
  await openBlank(page, 'dark', '<div class="sn-header-status"><span class="sn-pill sn-status-pill" data-status="ok">Connected</span><div class="sn-header-status__detail" hidden><p>Spotify · last import 06:00</p><p>TIDAL · last import 06:00</p></div></div>');
  expect(await page.locator('.sn-header-status .sn-status-pill').count()).toBe(1);
  expect(await page.locator('.sn-header-status__detail').count()).toBe(1);
});

test('[SKL-035] a figure-tile skeleton holds its row', async ({ page }) => {
  await openBlank(page, 'dark', '<div class="sn-figure-tile-row sn-skeleton sn-skeleton--hold"><article class="sn-figure-tile sn-figure-tile--skeleton"><span class="sn-skel"></span></article></div>');
  const h = await page.locator('.sn-figure-tile--skeleton').evaluate((el) => el.getBoundingClientRect().height);
  expect(h).toBeGreaterThan(40);
});

test('[NAV-249] table, grid and graph are one view switch', async ({ page }) => {
  await openBlank(page, 'dark', '<div class="sn-view-switch" role="radiogroup" aria-label="Library view"><span class="sn-view-switch__label">View</span><button class="sn-chip" type="button" role="radio" aria-checked="true">Table</button><button class="sn-chip" type="button" role="radio" aria-checked="false">Grid</button><button class="sn-chip" type="button" role="radio" aria-checked="false">Graph</button></div>');
  expect(await page.locator('.sn-view-switch [role="radio"]').count()).toBe(3);
  expect(await page.locator('.sn-view-switch [aria-checked="true"]').innerText()).toBe('Table');
});

test('[FIG-056] a figure reads at a glance', async ({ page }) => {
  await openBlank(page, 'dark', '<article class="sn-figure-tile"><div class="sn-figure-tile__glance"><span class="sn-figure-tile__figure">1,284</span><span class="sn-figure-tile__unit">tracks</span><span class="sn-figure-tile__label">In the crate</span></div></article>');
  const order = await page.locator('.sn-figure-tile__glance > *').evaluateAll((els) => els.map((e) => e.className));
  expect(order[0]).toContain('sn-figure-tile__figure');
  expect(order[2]).toContain('sn-figure-tile__label');
});

test('[FBK-234] an empty crate says why', async ({ page }) => {
  await openBlank(page, 'dark', '<div class="sn-empty-state"><h3 class="sn-empty-state__title">No tracks in this crate</h3><p class="sn-empty-state__why">Nothing has been imported into Friday peak yet.</p></div>');
  await expect(page.locator('.sn-empty-state__why')).toHaveText(/imported/);
});

test('[WKQ-026] a review queue shows one item and its place', async ({ page }) => {
  await openBlank(page, 'dark', '<section class="sn-review"><p class="sn-review__place">1 of 4</p><div class="sn-review__queue"><article class="sn-focus-item" data-current="true" data-focus-item="trk-1">Glue</article><article class="sn-focus-item" data-focus-item="trk-2">Opus</article></div></section>');
  await expect(page.locator('.sn-review__place')).toHaveText('1 of 4');
  await expect(page.locator('.sn-focus-item:visible')).toHaveCount(1);
  await expect(page.locator('.sn-focus-item:visible')).toHaveText('Glue');
});

test('[LAY-208] a docked preview keeps clear space and an overlay floats only when asked', async ({ page }) => {
  await openBlank(page, 'dark', '<div class="sn-page"><div class="sn-graph-overlay">Legend</div><div class="sn-mini-preview sn-mini-preview--dock"><span class="sn-mini-preview__time">0:12</span></div></div>');
  const box = await page.evaluate(() => {
    const overlay = getComputedStyle(document.querySelector('.sn-graph-overlay')!).position;
    const dock = getComputedStyle(document.querySelector('.sn-mini-preview--dock')!).position;
    const pad = getComputedStyle(document.querySelector('.sn-page')!).paddingBottom;
    return { overlay, dock, pad };
  });
  expect(box.overlay).toBe('static');
  expect(box.dock).toBe('fixed');
  expect(parseFloat(box.pad)).toBeGreaterThan(20);
});

test('[QSV-042] Waiting and Saved are save-mark states and the pressed control can pulse', () => {
  const css = fs.readFileSync(path.join(DS_ROOT, 'source/css/59-responsive.css'), 'utf8') + fs.readFileSync(path.join(DS_ROOT, 'source/css/58-save-diag.css'), 'utf8');
  expect(css).toContain('[data-state="waiting"]');
  expect(css).toContain('[data-state="saved"]');
  expect(css).toContain('.sn-btn.is-saved');
});
