import { test, expect, openPreview, openBlank, readDs, THEMES } from './fixtures';

/* 2.6.0, ported from Bean Alliance 1797715794-53ee and 1797722090-c524: a short InfoTip kept inside its Card (SongNodes.tipHold 1.1.0,
   check_fit FBK-233), a long SegmentedControl taking a second row on a phone (NAV-248), and a ListEditor field's column priority (INP-521). */

test.describe('InfoTip: a short tip stays inside its card', () => {
  for (const theme of THEMES) {
    test(`[FBK-233] at 1440 in ${theme} the tip at the card's right edge is held between the card's edges`, async ({ page }) => {
      await openPreview(page, 'InfoTip', theme, 1440);
      await page.focus('#t10 .sn-infotip__btn');
      await page.waitForTimeout(250);
      const r = await page.evaluate(() => {
        const t = document.querySelector('#t10 .sn-infotip__tip') as HTMLElement, c = document.getElementById('c10') as HTMLElement;
        const a = t.getBoundingClientRect(), b = c.getBoundingClientRect();
        return { open: !t.hidden, held: t.hasAttribute('data-held'), inside: a.left >= b.left - 0.5 && a.right <= b.right + 0.5, version: (window as any).SongNodes.tipHold.version };
      });
      expect(r).toEqual({ open: true, held: true, inside: true, version: '1.1.0' });
      await page.addScriptTag({ content: readDs('linters/check_fit.js') });
      const fit = await page.evaluate(() => (window as any).__snFit() as string[]);
      expect(fit.filter((l) => l.includes('FBK-233'))).toEqual([]);
    });
  }

  test('[FBK-233] a tip that already fits its card is not held; check_fit reports one moved past its card', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openBlank(page, 'dark', '<div class="sn-card" style="margin:16px;width:900px"><p id="w1" style="margin:0;display:flex;align-items:center">Rotation</p></div>');
    await page.evaluate(() => { const S = (window as any).SongNodes; S.infoTips(); document.getElementById('w1')!.insertAdjacentHTML('beforeend', S.infoTip({ id: 'wt', about: 'About rotation', text: 'Plays over the last 12 weeks.' })); });
    await page.focus('#w1 .sn-infotip__btn');
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => { const t = document.getElementById('wt')!; return [t.hidden, t.hasAttribute('data-held')]; })).toEqual([false, false]);
    await openPreview(page, 'InfoTip', 'dark', 1440);
    await page.focus('#t10 .sn-infotip__btn');
    await page.waitForTimeout(250);
    await page.addScriptTag({ content: readDs('linters/check_fit.js') });
    const fit = await page.evaluate(() => {
      const t = document.querySelector('#t10 .sn-infotip__tip') as HTMLElement;
      t.removeAttribute('data-held'); t.style.cssText = 'position:absolute;left:0;top:100%;width:16rem';
      return (window as any).__snFit() as string[];
    });
    expect(fit.filter((l) => l.includes('FBK-233')).length).toBe(1);
  });
});

test.describe('SegmentedControl: a second row on a phone', () => {
  for (const theme of THEMES) {
    test(`[NAV-248] at 390 in ${theme} every switch fits its row, no label is cut and the long one wraps`, async ({ page }) => {
      await openPreview(page, 'SegmentedControl', theme, 390);
      const r = await page.evaluate(() => {
        const segs = Array.from(document.querySelectorAll('.sn-segmented-control')) as HTMLElement[];
        const over = segs.filter((s) => { const a = s.getBoundingClientRect(), p = s.parentElement!.getBoundingClientRect(); return a.right > p.right + 1 || a.left < p.left - 1; }).length;
        const cut = Array.from(document.querySelectorAll('.sn-segmented-control button')).filter((b) => (b as HTMLElement).scrollWidth > (b as HTMLElement).clientWidth + 1).length;
        const long = document.querySelector('#r4 .sn-segmented-control') as HTMLElement;
        const tops = new Set(Array.from(long.querySelectorAll('button')).map((b) => Math.round(b.getBoundingClientRect().top)));
        return { over, cut, rows: tops.size > 1, scrolls: document.documentElement.scrollWidth > innerWidth };
      });
      expect(r).toEqual({ over: 0, cut: 0, rows: true, scrolls: false });
    });
  }

  test('[NAV-248] at 1440 the long switch stays on one row', async ({ page }) => {
    await openPreview(page, 'SegmentedControl', 'dark', 1440);
    const rows = await page.evaluate(() => new Set(Array.from(document.querySelectorAll('#r4 button')).map((b) => Math.round(b.getBoundingClientRect().top))).size);
    expect(rows).toBe(1);
  });
});

test.describe('ListEditor: a field\'s column priority', () => {
  test('[INP-521] the Pillar column carries data-p="1" and stays at 390 while Used by and Last change step out', async ({ page }) => {
    await openPreview(page, 'ListEditor', 'dark', 390);
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const ths = Array.from(document.querySelectorAll('#genres thead th')) as HTMLElement[];
      const by = (t: string) => ths.find((h) => (h.textContent || '').trim().startsWith(t));
      const shown = (h?: HTMLElement) => !!h && h.getBoundingClientRect().width > 0 && getComputedStyle(h).display !== 'none';
      return { p: by('Pillar')?.getAttribute('data-p'), pillar: shown(by('Pillar')), last: shown(by('Last change')), version: (window as any).SongNodes.listEditor.version };
    });
    expect(r).toEqual({ p: '1', pillar: true, last: false, version: '1.1.0' });
  });
});
