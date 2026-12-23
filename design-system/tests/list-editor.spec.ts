import { test, expect, openPreview, openBlank, readDs, THEMES } from './fixtures';

/* ListEditor (SongNodes.listEditor) and the InfoTip held in a scrolling box (SongNodes.tipHold), 2.4.0. */

test.describe('ListEditor', () => {
  test('[INP-495] each editor is a div.sn-list-editor holding a fitted table and nothing of the page', async ({ page }) => {
    await openPreview(page, 'ListEditor', 'dark', 1440);
    const r = await page.evaluate(() => [...document.querySelectorAll('#genres, #settings')].map((h) => ({
      cls: h.classList.contains('sn-list-editor'), tag: h.tagName,
      table: !!h.querySelector(':scope .sn-tablebox > table.sn-table.sn-table--fit'),
      foreign: [...h.querySelectorAll('*')].filter((e) => [...e.classList].some((c) => !c.startsWith('sn-') && c !== 'num')).length,
    })));
    for (const x of r) expect(x).toEqual({ cls: true, tag: 'DIV', table: true, foreign: 0 });
  });

  test('[INP-496] the bar holds one primary Add button, then Show retired (n)', async ({ page }) => {
    await openPreview(page, 'ListEditor', 'dark', 1440);
    const r = await page.evaluate(() => [...document.querySelectorAll('#genres .sn-list-editor__bar > button')].map((b) => ({ t: b.textContent!.trim(), p: b.classList.contains('sn-btn--primary') })));
    expect(r).toEqual([{ t: 'Add a genre…', p: true }, { t: 'Show retired (1)', p: false }]);
  });

  test('[INP-497] header cells and row headers', async ({ page }) => {
    await openPreview(page, 'ListEditor', 'dark', 1440);
    const r = await page.evaluate(() => ({
      head: [...document.querySelectorAll('#genres thead th')].map((t) => (t.cloneNode(true) as HTMLElement)).map((c) => { c.querySelectorAll('.sn-infotip, .sn-sr').forEach((x) => x.remove()); return c.textContent!.trim(); }),
      rowHeads: [...document.querySelectorAll('#genres tbody tr[data-id]')].every((tr) => (tr as HTMLTableRowElement).cells[0].tagName === 'TH' && (tr as HTMLTableRowElement).cells[0].getAttribute('scope') === 'row'),
    }));
    expect(r.head).toEqual(['Name', 'Pillar', 'Used by', 'Last change', '']);
    expect(r.rowHeads).toBe(true);
  });

  test('[INP-498] [INP-499] Move buttons, the Change icon action and the kebab; disabled ones keep a reason', async ({ page }) => {
    await openPreview(page, 'ListEditor', 'dark', 1440);
    const r = await page.evaluate(() => {
      const row = (id: string) => document.querySelector(`#genres tr[data-id="${id}"]`)!;
      const first = row('deep-house'), locked = row('not-placed-yet');
      return {
        move: [...first.querySelectorAll('.sn-list-editor__move > button')].map((b) => [b.getAttribute('data-le'), b.getAttribute('aria-disabled')]),
        icon: [...first.querySelectorAll('.sn-sugact__btn')].map((b) => b.getAttribute('data-act')),
        menu: [...first.querySelectorAll('.sn-ract-panel [role="menuitem"]')].map((b) => b.textContent!.trim()),
        moveBeforeActs: !!first.querySelector('.sn-list-editor__acts > .sn-list-editor__move + .sn-ract-zone'),
        lockedOff: [...locked.querySelectorAll('.sn-ract-panel [role="menuitem"]')].map((b) => [b.getAttribute('aria-disabled'), !!document.getElementById(b.getAttribute('aria-describedby') || '')]),
      };
    });
    expect(r.move).toEqual([['up', 'true'], ['down', null]]);
    expect(r.icon).toEqual(['le:edit']);
    expect(r.menu[0]).toContain('Merge into another…');
    expect(r.menu[1]).toContain('Retire…');
    expect(r.moveBeforeActs).toBe(true);
    expect(r.lockedOff).toEqual([['true', true], ['true', true]]);
  });

  test('[INP-500] retired rows come last with their tag once shown', async ({ page }) => {
    await openPreview(page, 'ListEditor', 'dark', 1440);
    expect(await page.locator('#genres tr.sn-list-editor__old').count()).toBe(0);
    await page.click('#genres [data-le="old"]');
    const r = await page.evaluate(() => [...document.querySelectorAll('#genres tbody tr')].map((tr) => [tr.classList.contains('sn-list-editor__old'), (tr.querySelector('.sn-list-editor__tag') || { textContent: '' }).textContent]));
    expect(r[r.length - 1]).toEqual([true, 'Merged into UK garage']);
    expect(r.slice(0, -1).every((x) => !x[0])).toBe(true);
  });

  test('[INP-502] [INP-510] [INP-511] empty, read-only and signed-out editors', async ({ page }) => {
    await openBlank(page, 'dark', '<div id="a"></div><div id="b"></div><div id="c"></div>');
    const r = await page.evaluate(() => {
      const L = (window as any).SongNodes.listEditor, save = (e: any) => e;
      const f = L.seed(['Deep house', 'Techno']);
      L.mount(document.getElementById('a'), { noun: 'mood word', file: L.seed([]), person: () => 'Sam', onSave: save });
      L.mount(document.getElementById('b'), { noun: 'genre', file: f, person: () => 'Sam', canEdit: false, onSave: save });
      L.mount(document.getElementById('c'), { noun: 'genre', file: f, person: () => '', onSave: save });
      const a = document.getElementById('a')!, b = document.getElementById('b')!, c = document.getElementById('c')!;
      return {
        empty: !!a.querySelector('.sn-empty-state'), emptyTitle: a.querySelector('.sn-empty-state__title')!.textContent,
        roButtons: b.querySelectorAll('button').length, roRows: b.querySelectorAll('tbody tr').length,
        outAdd: (c.querySelector('[data-le="add"]') as HTMLButtonElement).disabled, outNote: (c.querySelector('.sn-list-editor__note') || { textContent: '' }).textContent,
        outActs: c.querySelectorAll('.sn-list-editor__acts').length,
      };
    });
    expect(r).toEqual({ empty: true, emptyTitle: 'No mood words yet', roButtons: 0, roRows: 2, outAdd: true, outNote: 'Sign in to change the list.', outActs: 0 });
  });

  test('[INP-504] [INP-505] a reason is needed to retire; Change ends with the history', async ({ page }) => {
    await openPreview(page, 'ListEditor', 'dark', 1440);
    await page.click('#genres tr[data-id="garage"] [data-act="le:edit"]');
    const hist = await page.evaluate(() => { const d = document.querySelector('dialog[open]')!; const f = d.querySelector('form')!; return { last: f.lastElementChild!.className, items: d.querySelectorAll('.sn-list-editor__history > li').length, why: (d.querySelector('textarea[name="why"]') as HTMLTextAreaElement).required }; });
    expect(hist).toEqual({ last: 'sn-list-editor__history', items: 1, why: true });
    await page.keyboard.press('Escape');
    await page.click('#genres [data-le="add"]');
    expect(await page.evaluate(() => (document.querySelector('dialog[open] textarea[name="why"]') as HTMLTextAreaElement).required)).toBe(false);
    await page.keyboard.press('Escape');
    await page.click('#genres tr[data-id="tech-house"] .sn-ract-kebab');
    await page.click('#genres tr[data-id="tech-house"] [data-act="le:retire"]');
    await page.click('dialog[open] [data-go]');
    const err = await page.evaluate(() => ({ open: !!document.querySelector('dialog[open]'), err: (document.querySelector('dialog[open] .sn-field__error') || { textContent: '' }).textContent, focus: (document.activeElement as HTMLInputElement).name }));
    expect(err).toEqual({ open: true, err: 'Say why, so the next person knows.', focus: 'why' });
  });

  test('[INP-512] a settings table has no Add, no Move and no kebab', async ({ page }) => {
    await openPreview(page, 'ListEditor', 'dark', 1440);
    const r = await page.evaluate(() => { const h = document.getElementById('settings')!; return [h.querySelectorAll('[data-le="add"]').length, h.querySelectorAll('.sn-list-editor__move').length, h.querySelectorAll('.sn-ract-kebab').length, h.querySelectorAll('[data-act="le:default"]').length]; });
    expect(r).toEqual([0, 0, 0, 3]);
  });

  test('[INP-518] no page rule on .sn-list-editor in the preview', () => {
    const src = readDs('components/ListEditor/preview.html');
    const css = [...src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
    expect(css).not.toMatch(/\.sn-list-editor/);
  });

  test('the file functions keep records whole: rename, merge, retire, refused names', async ({ page }) => {
    await openBlank(page);
    const r = await page.evaluate(() => {
      const L = (window as any).SongNodes.listEditor, by = { by: 'Sam', at: '2026-12-19T00:00:00Z' };
      let f = L.seed(['Garage', 'UKG', 'Bassline']);
      f = L.apply(f, { type: 'edit', id: 'garage', values: { name: 'UK garage' }, why: 'x', ...by });
      f = L.apply(f, { type: 'merge', id: 'ukg', into: 'garage', why: 'x', ...by });
      let dup = '', last = '';
      try { L.apply(f, { type: 'add', values: { name: ' garage ' }, ...by }); } catch (e: any) { dup = e.code; }
      const g = L.apply(f, { type: 'retire', id: 'bassline', why: 'x', ...by });
      try { L.apply(g, { type: 'retire', id: 'garage', why: 'x', ...by }); } catch (e: any) { last = e.code; }
      return { old: L.label(f, 'Garage'), merged: L.label(f, 'ukg'), unknown: L.label(f, 'Dubstep'), choices: L.choices(g, 'bassline').map((x: any) => x.id), dup, last, log: f.log.length };
    });
    expect(r).toEqual({ old: 'UK garage', merged: 'UK garage', unknown: 'Dubstep', choices: ['garage', 'bassline'], dup: 'duplicate', last: 'last', log: 2 });
  });

  for (const theme of THEMES) {
    test(`preview renders in ${theme} at 1440 and 390 without errors`, async ({ page }) => {
      for (const w of [1440, 390]) {
        await openPreview(page, 'ListEditor', theme, w);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      }
    });
  }
});

test.describe('InfoTip in a scrolling box', () => {
  const TABLE = '<div style="padding:16px;max-width:520px"><div class="sn-tablebox sn-data-table__box"><table class="sn-table"><caption class="sn-sr">Tracks</caption><thead><tr><th scope="col">Track</th><th scope="col">BPM</th><th scope="col">Heard on</th><th scope="col">Label</th><th scope="col" id="hc">Rotation</th></tr></thead><tbody><tr><th scope="row">Overmono – So U Kno</th><td>130</td><td>PBS Soul Time</td><td>XL Recordings</td><td>High</td></tr></tbody></table></div></div>';
  test('[FBK-232] the tip is held by the window, inside the box\'s sides, and the box does not scroll', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openBlank(page, 'dark', TABLE);
    await page.evaluate(() => { const S = (window as any).SongNodes; S.infoTips(); document.getElementById('hc')!.insertAdjacentHTML('beforeend', S.infoTip({ id: 'rt', about: 'About rotation', text: 'High: heard on two or more shows in the run window. The cut is learned from the library on each weekly run.' })); });
    await page.focus('#hc .sn-infotip__btn');
    await page.waitForTimeout(100);
    const r = await page.evaluate(() => { const t = document.getElementById('rt')!, box = t.closest('.sn-tablebox')!, a = t.getBoundingClientRect(), b = box.getBoundingClientRect();
      return { held: t.hasAttribute('data-held'), fixed: getComputedStyle(t).position, inside: a.left >= b.left - 0.5 && a.right <= b.right + 0.5, scroll: [box.scrollWidth - box.clientWidth, box.scrollHeight - box.clientHeight] }; });
    expect(r).toEqual({ held: true, fixed: 'fixed', inside: true, scroll: [0, 0] });
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => document.getElementById('rt')!.hasAttribute('data-held'))).toBe(false);
  });
});
