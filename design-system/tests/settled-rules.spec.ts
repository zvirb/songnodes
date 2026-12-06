import { test, expect, openBlank, openPreview, THEMES } from './fixtures';

type RGB = [number, number, number];
const lin = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
const lum = (c: RGB) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a: RGB, b: RGB) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

for (const theme of THEMES) {
  test(`Heatmap (DATA-133): the count on every step fill reaches 4.5:1 in ${theme}`, async ({ page }) => {
    await openBlank(page, theme, '<div class="sn-heatmap" style="background:var(--surface-1)"><svg width="200" height="20">' +
      [1, 2, 3, 4, 5, 6].map((s) => `<rect class="sn-heatmap__cell" data-step="${s}" width="10" height="10"/><text class="sn-heatmap__count" data-step="${s}">9</text>`).join('') + '</svg></div>');
    const pairs = await page.evaluate(() => {
      const c = document.createElement('canvas').getContext('2d')!;
      const rgb = (col: string) => { c.clearRect(0, 0, 1, 1); c.fillStyle = '#000'; c.fillStyle = col; c.fillRect(0, 0, 1, 1); return Array.from(c.getImageData(0, 0, 1, 1).data).slice(0, 3); };
      return [1, 2, 3, 4, 5, 6].map((s) => ({ s, cell: rgb(getComputedStyle(document.querySelector(`rect[data-step="${s}"]`)!).fill), ink: rgb(getComputedStyle(document.querySelector(`text[data-step="${s}"]`)!).fill) }));
    });
    const low = pairs.map((p) => ({ s: p.s, r: ratio(p.cell as RGB, p.ink as RGB) })).filter((p) => p.r < 4.5).map((p) => `step ${p.s}: ${p.r.toFixed(2)}:1`);
    expect(low).toEqual([]);
  });
}

test('prefs: single-key shortcuts are on by default, can be turned off, and are read back on the next load (A11Y-079)', async ({ page }) => {
  await openBlank(page);
  const r = await page.evaluate(() => {
    const P = (window as any).SongNodes.prefs, root = document.documentElement;
    const before = { on: P.singleKeyOn(), get: P.get().singleKey };
    P.setSingleKey(false);
    const ev = (key: string, target: EventTarget = document.body, mods = {}) => { const e = new KeyboardEvent('keydown', { key, ...mods }); Object.defineProperty(e, 'target', { value: target }); return e; };
    const off = { attr: root.getAttribute('data-single-key'), stored: localStorage.getItem('sn-single-key'), blocked: P.singleKeyBlocked(ev('?')), withCtrl: P.singleKeyBlocked(ev('k', document.body, { ctrlKey: true })), get: P.get().singleKey };
    root.removeAttribute('data-single-key'); P.init();
    const reread = root.getAttribute('data-single-key');
    P.setSingleKey(true);
    const input = document.createElement('input'); document.body.appendChild(input);
    return { before, off, reread, on: { attr: root.getAttribute('data-single-key'), stored: localStorage.getItem('sn-single-key'), blocked: P.singleKeyBlocked(ev('?')), typing: P.singleKeyBlocked(ev('?', input)) } };
  });
  expect(r.before).toEqual({ on: true, get: 'on' });
  expect(r.off).toEqual({ attr: 'off', stored: 'off', blocked: true, withCtrl: false, get: 'off' });
  expect(r.reread).toBe('off');
  expect(r.on).toEqual({ attr: null, stored: null, blocked: false, typing: true });
});

test('prefs: Motion has three choices: follow the device (no attribute), reduce and full (PLT-090)', async ({ page }) => {
  await openBlank(page);
  const r = await page.evaluate(() => {
    const P = (window as any).SongNodes.prefs, root = document.documentElement, out: Record<string, [string | null, string | null, string]> = {};
    for (const m of ['reduce', 'full', 'system']) { P.setMotion(m); out[m] = [root.getAttribute('data-motion'), localStorage.getItem('sn-motion'), P.get().motion]; }
    return out;
  });
  expect(r).toEqual({ reduce: ['reduce', 'reduce', 'reduce'], full: ['full', 'full', 'full'], system: [null, null, 'system'] });
});

test('PreferencesPanel and the AppHeader More menu offer the same three Motion choices, and the panel has Single-key shortcuts', async ({ page }) => {
  await openPreview(page, 'PreferencesPanel');
  const panel = await page.evaluate(() => ({
    legend: document.querySelector('.sn-preferences-panel fieldset legend')?.textContent,
    radios: Array.from(document.querySelectorAll('input[name="motion"]')).map((i) => (i as HTMLInputElement).value + ':' + i.parentElement!.textContent!.trim().replace(/\s*\(.*\)$/, '')),
    sw: document.querySelector('#singlekey')?.getAttribute('role'),
  }));
  expect(panel.legend).toBe('Motion');
  expect(panel.radios).toEqual(['system:Follow this device’s setting', 'reduce:Reduce motion', 'full:Full motion']);
  expect(panel.sw).toBe('switch');
  await page.click('#singlekey');
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-single-key'))).toBe('off');
  await page.check('input[name="motion"][value="full"]');
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-motion'))).toBe('full');

  await openPreview(page, 'AppHeader', 'dark', 1440);
  await page.click('#more1-btn');
  const items = await page.locator('#more1 [role="menuitemradio"]').allTextContents();
  expect(items.map((t) => t.trim())).toEqual(['Follow this device’s setting', 'Reduce motion', 'Full motion']);
  await page.click('#more1 [data-id="motion-reduce"]');
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-motion'))).toBe('reduce');
  expect(await page.getAttribute('#more1 [data-id="motion-reduce"]', 'aria-checked')).toBe('true');
});

test('tracklistText (PRT-067): slot, cumulative time, Artist – Title and [key · BPM]; no IDs, energy or emoji', async ({ page }) => {
  await openBlank(page);
  const txt: string = await page.evaluate(() => (window as any).SongNodes.tracklistText('Peak time Friday', [
    { artist: 'Josh Baker', title: 'Lost In Muzik 🔥', dur: 372, key: '8A', bpm: 126, energy: 7, id: 991 },
    { artist: 'Bicep', title: 'Glue', dur: 3400, key: '8a', bpm: 128.4 },
    { artist: 'Overmono', title: 'So U Kno', dur: 300, key: '9A', bpm: 130 },
  ]));
  const lines = txt.trimEnd().split('\n');
  expect(lines[0]).toBe('Peak time Friday · 1 h 8 min · 3 tracks');
  expect(lines.slice(1)).toEqual(['01  0:00  Josh Baker – Lost In Muzik  [8A · 126]', '02  6:12  Bicep – Glue  [8A · 128]', '03  62:52  Overmono – So U Kno  [9A · 130]']);
  for (const l of lines.slice(1)) expect(l).toMatch(/^\d{2}  \d+:\d{2}  .+ – .+  \[\w+ · \d+\]$/);
  expect(txt).not.toMatch(/991|energy|🔥/);
});

test('DecisionViews (COG-117, COG-118): named views, Everything last, Choose columns beside them; parts hide in place; the view is remembered', async ({ page }) => {
  const body = '<div id="host"></div><table id="t"><thead><tr><th>Track</th><th data-part="bpm">BPM</th><th data-part="last">Last heard</th></tr></thead>' +
    '<tbody><tr><td>Bicep – Glue</td><td data-part="bpm">128</td><td data-part="last">22 Oct</td></tr></tbody></table>';
  const make = () => page.evaluate(() => { (window as any).dv = (window as any).SongNodes.decisionViews(document.getElementById('host'), { page: 'test-dv', scope: document.getElementById('t'),
    views: [{ id: 'mix', label: 'Mix the next track', hide: ['last'] }, { id: 'dig', label: 'Dig for new tracks', hide: ['bpm'] }],
    parts: [{ id: 'bpm', label: 'BPM' }, { id: 'last', label: 'Last heard', optional: true }] }); });
  await openBlank(page, 'dark', body);
  await page.evaluate(() => localStorage.removeItem('sn-view:test-dv'));
  await make();
  const chips = await page.locator('.sn-decision-views__chip').allTextContents();
  expect(chips).toEqual(['Mix the next track', 'Dig for new tracks', 'Everything']);
  expect(await page.locator('.sn-decision-views__choose-btn').textContent()).toContain('Choose columns');
  expect(await page.locator('#t [data-part="last"][hidden]').count()).toBe(2);
  await page.click('.sn-decision-views__chip[data-view="dig"]');
  const after = await page.evaluate(() => ({ bpm: document.querySelectorAll('#t [data-part="bpm"]').length, bpmHidden: document.querySelectorAll('#t [data-part="bpm"][hidden]').length,
    lastHidden: document.querySelectorAll('#t [data-part="last"][hidden]').length, checked: document.querySelector('[aria-checked="true"]')!.textContent }));
  expect(after).toEqual({ bpm: 2, bpmHidden: 2, lastHidden: 0, checked: 'Dig for new tracks' });
  await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => document.activeElement!.textContent)).toBe('Everything');
  expect(await page.locator('#t [hidden]').count()).toBe(0);
  await page.click('.sn-decision-views__choose-btn');
  await page.uncheck('input[data-part-toggle="last"]');
  expect(await page.locator('.sn-decision-views__chip[aria-checked="true"]').textContent()).toBe('Mix the next track');
  await page.reload(); await page.waitForFunction(() => !!(window as any).SongNodes);
  await page.evaluate((h) => { document.body.insertAdjacentHTML('beforeend', h); }, body);
  await make();
  expect(await page.locator('.sn-decision-views__chip[aria-checked="true"]').textContent()).toBe('Mix the next track');
});

test('rowActions (SUG-001): at most four icon actions with Tooltips that lead with the name; the rest in a kebab that returns focus', async ({ page }) => {
  await openBlank(page, 'dark', '<table><tbody><tr><td id="cell"></td></tr></tbody></table>');
  await page.evaluate(() => {
    const S = (window as any).SongNodes;
    document.getElementById('cell')!.innerHTML = S.rowActions([
      { id: 'add', name: 'Add to set', icon: 'plus', tip: 'puts it in slot 5.' }, { id: 'play', name: 'Preview', icon: 'play', tip: 'Preview: plays 30 s.' },
      { id: 'graph', name: 'Find in graph', icon: 'locate-fixed' }, { id: 'edit', name: 'Edit key and energy…', icon: 'pencil' },
      { id: 'remove', name: 'Remove from the library…', danger: true }, { id: 'copy', name: 'Copy artist and title', icon: 'copy' },
    ], { row: 'Bicep – Glue', id: 'r1' });
    S.suggestionTips(); S.rowMenus((act: string) => { (window as any).lastAct = act; });
  });
  const r = await page.evaluate(() => ({
    icons: document.querySelectorAll('.sn-sugact .sn-sugact__btn').length,
    tips: Array.from(document.querySelectorAll('.sn-sugact__tip')).map((t) => t.textContent),
    labelled: Array.from(document.querySelectorAll('.sn-sugact__btn')).every((b) => /: Bicep – Glue$/.test(b.getAttribute('aria-label') || '') && !b.hasAttribute('title')),
    menu: Array.from(document.querySelectorAll('.sn-ract-panel [role="menuitem"]')).map((m) => m.textContent!.trim()),
    lastIsDanger: !!document.querySelector('.sn-ract-panel > .sn-overflow-menu__sep + .sn-overflow-menu__item--danger:last-child'),
  }));
  expect(r.icons).toBe(4);
  expect(r.tips).toEqual(['Add to set. puts it in slot 5.', 'Preview: plays 30 s.', 'Find in graph', 'Edit key and energy…']);
  expect(r.labelled).toBe(true);
  expect(r.menu).toEqual(['Copy artist and title', 'Remove from the library…']);
  expect(r.lastIsDanger).toBe(true);
  await page.click('.sn-ract-kebab');
  expect(await page.getAttribute('.sn-ract-kebab', 'aria-expanded')).toBe('true');
  await page.keyboard.press('ArrowDown');
  expect(await page.evaluate(() => document.activeElement!.textContent!.trim())).toBe('Remove from the library…');
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => document.activeElement!.classList.contains('sn-ract-kebab'))).toBe(true);
  await page.click('.sn-ract-kebab'); await page.click('.sn-ract-panel [data-act="copy"]');
  expect(await page.evaluate(() => [(window as any).lastAct, document.activeElement!.classList.contains('sn-ract-kebab')])).toEqual(['copy', true]);
});

test('ChartFrame loading is the Skeleton chart form: one empty .sn-skeleton__chart, no bars (SKL-010)', async ({ page }) => {
  await openPreview(page, 'ChartFrame');
  const r = await page.evaluate(() => ({ charts: document.querySelectorAll('#skel .sn-skeleton__chart').length, kids: document.querySelector('#skel .sn-skeleton__chart')!.children.length, old: document.querySelectorAll('.sn-chart-frame__skel').length }));
  expect(r).toEqual({ charts: 1, kids: 0, old: 0 });
});

test('Settings overview (PAT-163, PAT-165, PAT-166): search at most 560px, an auto-fill card grid, a no-match panel, detail cards at most 720px', async ({ page }) => {
  await openPreview(page, 'SettingsPage', 'dark', 1440);
  const r = await page.evaluate(() => ({
    search: document.querySelector('.sn-page-settings__search')!.getBoundingClientRect().width,
    cols: getComputedStyle(document.querySelector('.sn-page-settings__grid')!).gridTemplateColumns.split(' ').length,
    details: Array.from(document.querySelectorAll('.sn-page-settings__detail')).map((d) => d.getBoundingClientRect().width),
    foot: Array.from(document.querySelectorAll('.sn-page-settings__card .sn-card__foot a')).every((a) => a.textContent === 'Open setting page →'),
  }));
  expect(r.search).toBeLessThanOrEqual(560);
  expect(r.cols).toBeGreaterThanOrEqual(3);
  expect(r.details.length).toBeGreaterThan(0);
  for (const w of r.details) expect(w).toBeLessThanOrEqual(720);
  expect(r.foot).toBe(true);
  await page.fill('#setq', 'zzzz');
  expect(await page.isVisible('#noMatch')).toBe(true);
  await page.click('#clearq');
  expect(await page.evaluate(() => document.activeElement!.id)).toBe('setq');
  expect(await page.isVisible('#noMatch')).toBe(false);
});
