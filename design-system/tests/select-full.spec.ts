import { test, expect, openPreview, openBlank, readDs, THEMES } from './fixtures';

/* A SelectField's chosen option shown in full under a select narrower than it (SongNodes.selectFull, check_fit INP-519), 2.5.0. */

const CRATE = 'Late-night deep house, vinyl rips and white-label edits';

test.describe('SelectField: a long chosen option in full', () => {
  for (const width of [1440, 390]) {
    for (const theme of THEMES) {
      test(`[INP-519] [INP-520] at ${width} in ${theme} the narrow crate select shows its full name under it, hidden from a screen reader`, async ({ page }) => {
        await openPreview(page, 'SelectField', theme, width);
        const r = await page.evaluate(() => {
          const s = document.getElementById('sf-crate') as HTMLSelectElement, n = s.nextElementSibling as HTMLElement | null;
          return { line: n && n.classList.contains('sn-select-field__full') ? n.textContent : null, hidden: n?.getAttribute('aria-hidden'),
            below: n ? n.getBoundingClientRect().top >= s.getBoundingClientRect().bottom - 1 : false,
            others: document.querySelectorAll('.sn-select-field__full').length, version: (window as any).SongNodes.selectFull.version };
        });
        expect(r).toEqual({ line: CRATE, hidden: 'true', below: true, others: 1, version: '1.0.0' });
        await page.addScriptTag({ content: readDs('linters/check_fit.js') });
        const fit = await page.evaluate(() => (window as any).__snFit() as string[]);
        expect(fit.filter((l) => l.includes('INP-519'))).toEqual([]);
      });
    }
  }

  test('[INP-519] the line goes when a short option is chosen and comes back for a long one; measure() after a scripted value', async ({ page }) => {
    await openPreview(page, 'SelectField', 'dark', 390);
    await page.selectOption('#sf-crate', { label: 'Peak time' });
    await page.waitForTimeout(100);
    expect(await page.locator('#sf-crate + .sn-select-field__full').count()).toBe(0);
    await page.evaluate((t) => { const s = document.getElementById('sf-crate') as HTMLSelectElement; s.value = t; (window as any).SongNodes.selectFull.measure(); }, CRATE);
    expect(await page.locator('#sf-crate + .sn-select-field__full').textContent()).toBe(CRATE);
  });

  test('[INP-519] check_fit reports a narrow select whose full line is missing; a select that fits gets no line', async ({ page }) => {
    await openBlank(page, 'dark', `<div class="sn-field sn-select-field" style="width:160px"><label for="a">Crate</label><select class="sn-select" id="a"><option>${CRATE}</option></select></div>` +
      `<div class="sn-field sn-select-field" style="width:320px"><label for="b">Sort</label><select class="sn-select" id="b"><option>Energy</option></select></div>`);
    await page.waitForTimeout(100);
    expect(await page.locator('#a + .sn-select-field__full').textContent()).toBe(CRATE);
    expect(await page.locator('#b + .sn-select-field__full').count()).toBe(0);
    await page.addScriptTag({ content: readDs('linters/check_fit.js') });
    const fit = await page.evaluate(() => { document.querySelector('#a + .sn-select-field__full')!.remove(); return (window as any).__snFit() as string[]; });
    expect(fit.filter((l) => l.includes('INP-519')).length).toBe(1);
    await page.waitForTimeout(100);
    expect(await page.locator('#a + .sn-select-field__full').textContent()).toBe(CRATE);
  });
});
