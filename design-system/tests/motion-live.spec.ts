import type { Page } from '@playwright/test';
import { execFileSync } from 'child_process';
import * as path from 'path';
import { test, expect, openBlank, freezeTime, readDs, DS_ROOT } from './fixtures';

const LIST = '<ul id="list" style="list-style:none;margin:0;padding:16px;width:320px">' +
  ['a', 'b', 'c', 'd'].map((k) => `<li data-key="${k}" style="height:40px;margin:0 0 8px;background:var(--surface-2)">Item ${k}</li>`).join('') + '</ul>';

test.describe('LiveChange: this device\'s move, confirmed', () => {
  test.beforeEach(async ({ page }) => { await openBlank(page, 'dark', LIST); await freezeTime(page); });
  const send = (page: Page, ms: number) => page.evaluate((d) => {
    const L = (window as any).SongNodes.live, root = document.getElementById('list')!;
    (window as any).__p = L.send(root, 'b', () => new Promise((r) => setTimeout(r, d)), () => {}, {});
  }, ms);
  const tag = (page: Page) => page.evaluate(() => {
    const t = document.querySelector('[data-key="b"] > .sn-lc-tag') as HTMLElement | null;
    return t ? { kind: t.className, text: (t.textContent || '').trim(), icon: !!t.querySelector('svg.sn-icon'), color: getComputedStyle(t).color } : null;
  });

  test('[LIV-029] a move whose wait was shown says "Saved" with a check in fg-2 for live-mark-hold', async ({ page }) => {
    await send(page, 2000);
    await page.clock.runFor(1100);
    expect(await tag(page)).toMatchObject({ text: 'Saving' });
    await page.clock.runFor(1000);
    const t = await tag(page);
    const fg2 = await page.evaluate(() => { const p = document.createElement('p'); p.style.color = 'var(--fg-2)'; document.body.appendChild(p); const c = getComputedStyle(p).color; p.remove(); return c; });
    expect(t).toMatchObject({ text: 'Saved', icon: true, color: fg2 });
    expect(t!.kind).toContain('done');
    const hold = await page.evaluate(() => (window as any).SongNodes.live.limits.DONE_MS);
    expect(hold).toBe(4000);
    await page.clock.runFor(hold + 500);
    expect(await tag(page), 'gone after live-mark-hold and its fade').toBeNull();
  });

  test('[LIV-029] a move confirmed within live-pending-after shows nothing', async ({ page }) => {
    await send(page, 300);
    for (let i = 0; i < 6; i++) { await page.clock.runFor(250); expect(await tag(page)).toBeNull(); }
  });
});

test.describe('LiveChange: glides', () => {
  test('[LIV-030] a change during a glide finishes the running glide at once; nothing queues', async ({ page }) => {
    await openBlank(page, 'dark', LIST);
    await page.mouse.move(900, 700);
    const r = await page.evaluate(async () => {
      const L = (window as any).SongNodes.live, root = document.getElementById('list')!;
      const order = (keys: string[]) => () => keys.forEach((k) => root.appendChild(root.querySelector(`[data-key="${k}"]`)!));
      const first = L.remote(root, order(['d', 'a', 'b', 'c']), [{ key: 'd', on: 'Phone' }]);
      const glides = root.querySelector('[data-key="d"]')!.getAnimations().filter((a: any) => String(a.id).indexOf('sn-lc-') === 0);
      await new Promise((res) => setTimeout(res, 100));
      const running = glides.map((a) => a.playState);
      const second = L.remote(root, order(['a', 'b', 'c', 'd']), [{ key: 'd', on: 'Phone' }]);
      return { animated: first.animated, running, after: glides.map((a) => a.playState), second: second.animated, now: root.querySelector('[data-key="d"]')!.getAnimations().filter((a: any) => a.playState === 'running').length };
    });
    expect(r.animated, JSON.stringify(r)).toBe(true);
    expect(r.running).toContain('running');
    expect(r.after.every((s: string) => s === 'finished'), 'the first glide jumped to its end ' + JSON.stringify(r)).toBe(true);
    expect(r.second).toBe(true);
    expect(r.now, 'one glide runs, from where the first ended').toBe(1);
  });
});

test.describe('the live region inside the topmost modal layer', () => {
  test('[A11Y-278] save, resp and live speak inside an open Dialog, and in the page region when none is open', async ({ page }) => {
    await openBlank(page, 'dark', '<p class="sn-lc-say sn-sr" aria-live="polite" id="pagesay"></p><button class="sn-btn" id="b" type="button">Save</button>' +
      '<dialog id="dlg" aria-labelledby="dt"><h2 id="dt">Edit set</h2><button class="sn-btn" id="db" type="button">Save</button></dialog>');
    const said = (sel: string) => page.evaluate((s) => (document.querySelector(s) as HTMLElement | null)?.textContent || '', sel);
    await page.evaluate(() => { (document.getElementById('dlg') as HTMLDialogElement).showModal(); const S = (window as any).SongNodes; S.save({ label: 'the set', button: document.getElementById('db'), run: () => Promise.resolve() }); });
    await expect.poll(() => said('#dlg [data-sn-say]')).toBe('Saved the set');
    expect(await page.evaluate(() => { const r = document.querySelector('#dlg [data-sn-say]')!; return r.getAttribute('aria-live') + ' ' + r.className; })).toBe('polite sn-sr sn-say');
    await page.evaluate(() => (window as any).SongNodes.live.say('Moved 1 item (Phone)'));
    await expect.poll(() => said('#dlg [data-sn-say]')).toBe('Moved 1 item (Phone).');
    expect(await said('#pagesay')).toBe('');
    await page.evaluate(() => { (document.getElementById('dlg') as HTMLDialogElement).close(); const S = (window as any).SongNodes; S.save({ label: 'the rating', button: document.getElementById('b'), run: () => Promise.resolve() }); });
    await expect.poll(() => said('#pagesay')).toBe('Saved the rating');
  });
});

const N = 30;
function longPage(skip: string[] = []): string {
  const items = Array.from({ length: N }, (_, i) => `s${i}`).filter((id) => !skip.includes(id))
    .map((id) => `<section data-focus-item="${id}" style="height:300px;margin:0 0 8px;border:1px solid var(--line)"><h2 style="margin:0">Section ${id}</h2></section>`).join('');
  return '<header class="sn-app-header" style="position:sticky;top:0;height:var(--header-h);background:var(--surface-1);z-index:var(--z-sticky)">Header</header>' +
    `<main id="m"><div id="above"></div>${items}</main>`;
}
async function startFocus(page: Page, skip: string[] = []): Promise<void> {
  await openBlank(page, 'dark', longPage(skip));
  await page.evaluate(() => { const w = window as any; w.__f = w.SongNodes.resp.focusItem({ view: 'all' }); w.__f.ready(); });
}
const line = (page: Page) => page.evaluate(() => { const h = document.querySelector('.sn-app-header')!.getBoundingClientRect().bottom; return h + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--space-2')) || 0); });
const topOf = (page: Page, id: string) => page.evaluate((i) => { const e = document.querySelector(`[data-focus-item="${i}"]`); return e ? e.getBoundingClientRect().top : null; }, id);
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('sn-focus:blank') || 'null'));
async function personScroll(page: Page, dy: number): Promise<void> {
  await page.mouse.move(480, 500);
  await page.mouse.wheel(0, dy);
  await page.waitForTimeout(600);
}

test.describe('the focus item (SongNodes.resp.focusItem)', () => {
  test('[MOT-085][MOT-086] a reload puts the focus item back within 1 px; back at the top, the page opens at the top', async ({ page }) => {
    await startFocus(page);
    await personScroll(page, 1000);
    const rec = await stored(page);
    expect(rec && rec.all && rec.all.id, 'remembered when the person\'s scroll came to rest').toBeTruthy();
    const id = rec.all.id as string, before = await topOf(page, id);
    await page.reload(); await page.waitForFunction(() => !!(window as any).SongNodes);
    await page.evaluate((h) => document.body.insertAdjacentHTML('beforeend', h), longPage());
    await page.evaluate(() => { const w = window as any; w.__f = w.SongNodes.resp.focusItem({ view: 'all' }); w.__f.ready(); });
    await page.waitForTimeout(100);
    const after = await topOf(page, id);
    expect(Math.abs((after as number) - (before as number)), `${id}: ${before} then ${after}`).toBeLessThanOrEqual(1);
    expect(Number.isInteger(await page.evaluate(() => window.scrollY)), 'scrolled to whole pixels').toBe(true);
    await personScroll(page, -100000);
    expect((await stored(page)).all, 'cleared at the top').toBeUndefined();
    await page.reload(); await page.waitForFunction(() => !!(window as any).SongNodes);
    await page.evaluate((h) => document.body.insertAdjacentHTML('beforeend', h), longPage());
    await page.evaluate(() => { const w = window as any; w.__f = w.SongNodes.resp.focusItem({ view: 'all' }); w.__f.ready(); });
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('[MOT-085] a programmatic scroll writes nothing', async ({ page }) => {
    await startFocus(page);
    await page.evaluate(() => window.scrollTo(0, 2400));
    await page.waitForTimeout(600);
    expect(await stored(page)).toBeNull();
  });

  test('[MOT-086] a section built above the focus item leaves it where it was', async ({ page }) => {
    await startFocus(page);
    await personScroll(page, 1500);
    const id = (await stored(page)).all.id as string, before = await topOf(page, id);
    await page.evaluate(() => { document.getElementById('above')!.style.height = '640px'; document.getElementById('above')!.textContent = 'Lazy section'; });
    await page.waitForTimeout(150);
    expect(Math.abs((await topOf(page, id)) as number - (before as number))).toBeLessThanOrEqual(1);
  });

  test('[MOT-087] when the remembered item is gone the next one takes its place; with none left the page opens at the top', async ({ page }) => {
    await startFocus(page);
    await personScroll(page, 1000);
    const rec = (await stored(page)).all, id = rec.id as string, next = rec.next[0] as string;
    await page.reload(); await page.waitForFunction(() => !!(window as any).SongNodes);
    await page.evaluate((h) => document.body.insertAdjacentHTML('beforeend', h), longPage([id]));
    await page.evaluate(() => { const w = window as any; w.__f = w.SongNodes.resp.focusItem({ view: 'all' }); w.__f.ready(); });
    await page.waitForTimeout(100);
    expect(Math.abs(((await topOf(page, next)) as number) - (await line(page)))).toBeLessThanOrEqual(1);
    await page.reload(); await page.waitForFunction(() => !!(window as any).SongNodes);
    const gone = Array.from({ length: N }, (_, i) => `s${i}`).filter((x) => x === id || rec.next.includes(x));
    await page.evaluate((h) => document.body.insertAdjacentHTML('beforeend', h), longPage(gone));
    await page.evaluate(() => { const w = window as any; w.__f = w.SongNodes.resp.focusItem({ view: 'all' }); w.__f.ready(); });
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('[MOT-084][MOT-089] the focus item never moves keyboard focus, sets no tabindex, aria-current or aria-selected and says nothing', async ({ page }) => {
    await startFocus(page);
    await personScroll(page, 1200);
    await page.evaluate(() => (window as any).__f.restore());
    const r = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('[data-focus-item]'));
      return { ids: items.map((e) => e.getAttribute('data-focus-item')), attrs: items.filter((e) => e.hasAttribute('tabindex') || e.hasAttribute('aria-current') || e.hasAttribute('aria-selected')).length,
        active: document.activeElement === document.body, said: Array.from(document.querySelectorAll('[aria-live]')).map((e) => e.textContent).join('') };
    });
    expect(new Set(r.ids).size, 'every id unique').toBe(r.ids.length);
    expect(r.attrs).toBe(0);
    expect(r.active).toBe(true);
    expect(r.said).toBe('');
  });

  test('[MOT-088] the snap is proximity, only on a page long enough and only while motion is on', async ({ page }) => {
    await startFocus(page);
    const on = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('sn-fci-snap'), type: getComputedStyle(document.documentElement).scrollSnapType, align: getComputedStyle(document.querySelector('[data-focus-item]')!).scrollSnapAlign }));
    expect(on).toMatchObject({ cls: true, align: 'start' });
    expect(on.type, 'proximity (the default keyword computes to "y")').toMatch(/^y( proximity)?$/);
    await page.evaluate(() => { document.documentElement.setAttribute('data-motion', 'reduce'); (window as any).__f.restore(); });
    expect(await page.evaluate(() => document.documentElement.classList.contains('sn-fci-snap'))).toBe(false);
    await page.evaluate(() => { document.documentElement.removeAttribute('data-motion'); (window as any).__f.restore(); });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await page.evaluate(() => { document.documentElement.classList.add('sn-fci-snap'); return getComputedStyle(document.documentElement).scrollSnapType; }), 'the CSS is off under the system setting too').toBe('none');
    await openBlank(page, 'dark', '<header class="sn-app-header" style="position:sticky;top:0;height:var(--header-h)">H</header><section data-focus-item="only" style="height:100px">One</section>');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => (window as any).SongNodes.resp.focusItem({ view: 'x' }).ready());
    expect(await page.evaluate(() => document.documentElement.classList.contains('sn-fci-snap')), 'a short page has no snap').toBe(false);
  });
});

const MOVERS = '<div class="sn-progress-bar sn-progress-bar--indeterminate"><div class="sn-progress-bar__track"><div class="sn-progress-bar__fill" id="pb"></div></div></div>' +
  '<svg><circle class="sn-graph-styles__pulse" id="gp" r="5" cx="10" cy="10"></circle></svg>' +
  '<div class="sn-loading-state" aria-busy="true"><div class="sn-loading-state__frame"><div class="sn-loading-state__bar" id="lb"></div></div></div>' +
  '<button class="sn-btn sn-confirm-dialog__armed" data-armed id="cd" type="button">Delete</button>' +
  '<span class="sn-spinner" id="sp"></span><span class="sn-skel" id="sk" style="display:block;height:10px"></span>';
const names = (page: Page) => page.evaluate(() => ({
  pb: getComputedStyle(document.getElementById('pb')!).animationName, gp: getComputedStyle(document.getElementById('gp')!).animationName,
  lb: getComputedStyle(document.getElementById('lb')!, '::after').animationName, cd: getComputedStyle(document.getElementById('cd')!, '::after').animationName,
  loops: document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations === Infinity).length,
}));

test.describe('reduced motion: both triggers (MOT-080)', () => {
  test('[MOT-080] Preferences › Reduce motion stops every fixed block and every loop', async ({ page }) => {
    await openBlank(page, 'dark', MOVERS);
    expect((await names(page)).loops, 'they loop with motion on').toBeGreaterThan(0);
    await page.evaluate(() => document.documentElement.setAttribute('data-motion', 'reduce'));
    expect(await names(page)).toEqual({ pb: 'none', gp: 'none', lb: 'none', cd: 'none', loops: 0 });
  });

  test('[MOT-080] the system setting stops them too, and Full motion overrides it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openBlank(page, 'dark', MOVERS);
    expect(await names(page)).toEqual({ pb: 'none', gp: 'none', lb: 'none', cd: 'none', loops: 0 });
    await page.evaluate(() => document.documentElement.setAttribute('data-motion', 'full'));
    const n = await names(page);
    expect(n.pb).not.toBe('none'); expect(n.gp).not.toBe('none'); expect(n.lb).not.toBe('none'); expect(n.cd).not.toBe('none');
  });

  test('[MOT-080] the linter finds no reduced-motion block in source/css that misses a trigger, and flags the fixture\'s', async () => {
    const run = (target: string) => JSON.parse(execFileSync('python3', [path.join(DS_ROOT, 'linters', 'check.py'), path.join(DS_ROOT, target), '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).toString() || '[]');
    const lint = (target: string) => { try { return run(target); } catch (e: any) { return JSON.parse(e.stdout || '[]'); } };
    expect(lint('source/css').filter((f: any) => f.check === 'MOT-SCOPE')).toEqual([]);
    const fx = lint('fixtures/violations.html').filter((f: any) => f.check === 'MOT-SCOPE');
    expect(fx).toHaveLength(1);
    expect(fx[0].message).toContain('MOT-080');
    expect(JSON.parse(readDs('fixtures/violations.expected.json')).expected_checks).toContain('MOT-SCOPE');
  });
});
