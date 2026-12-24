import { test, expect, openPreview, THEMES } from './fixtures';

/* A state that is drawn is also told to assistive tech: selecting a row by hand, not only on first paint (the coverage
   checks read the previews as loaded, where no row is selected). */

const wash = (el: Element) => {
  const probe = document.createElement('span'); probe.style.background = 'var(--brand-soft)'; document.body.append(probe);
  const want = getComputedStyle(probe).backgroundColor; probe.remove();
  const cell = getComputedStyle((el as HTMLTableRowElement).cells[1]).backgroundColor, row = getComputedStyle(el).backgroundColor;
  return cell === want || row === want;
};

test.describe('A drawn state carries its ARIA state', () => {
  for (const name of ['DataTable', 'LogPage']) {
    for (const width of [1440, 390]) {
      for (const theme of THEMES) {
        test(`[DATA-121] A11Y-009: ${name} at ${width} in ${theme}: ticking a row sets aria-selected and the wash, unticking clears both`, async ({ page }) => {
          await openPreview(page, name, theme, width);
          const box = page.locator('tbody input[data-id]:visible').first();
          const id = await box.getAttribute('data-id');
          const row = page.locator('tbody tr', { has: page.locator(`input[data-id="${id}"]`) });
          await expect(row).not.toHaveAttribute('aria-selected');
          await box.check();
          await expect(row).toHaveAttribute('aria-selected', 'true');
          await expect(row).toHaveAttribute('data-selected', '');
          await page.mouse.move(0, 0); // the hover wash wins while the pointer is on the row
          expect(await row.evaluate(wash)).toBe(true);
          await row.locator(`input[data-id="${id}"]`).uncheck();
          await expect(row).not.toHaveAttribute('aria-selected');
          await page.mouse.move(0, 0);
          expect(await row.evaluate(wash)).toBe(false);
        });
      }
    }
  }

  test('A11Y-009: DataTable: Select all marks every row, and a redraw keeps the mark', async ({ page }) => {
    await openPreview(page, 'DataTable', 'dark', 1440);
    await page.locator('#all').check();
    const rows = page.locator('#body tr[data-rid]'), n = await rows.count();
    expect(n).toBeGreaterThan(1);
    await expect(page.locator('#body tr[data-rid][aria-selected="true"]')).toHaveCount(n);
    await page.locator('#head button[data-sort]').first().click();
    await expect(page.locator('#body tr[data-rid][aria-selected="true"]')).toHaveCount(n);
  });

  test('A11Y-012: ArrivalHighlight: the now-playing row is aria-current', async ({ page }) => {
    await openPreview(page, 'ArrivalHighlight');
    await expect(page.locator('tr[data-now]')).toHaveAttribute('aria-current', 'true');
  });

  test('A11Y-019: SliderGroup: a group that does not add up is described by its total line', async ({ page }) => {
    await openPreview(page, 'SliderGroup');
    const bad = page.locator('.sn-slider-group[data-total][aria-invalid="true"]');
    await expect(bad).toHaveCount(1);
    await expect(bad).toHaveAccessibleDescription(/Total 100 min of 90 min/);
    await expect(page.locator('.sn-slider-group:not([aria-invalid])[aria-describedby]')).toHaveCount(0);
  });

  test('LogPage: ticking a row keeps the header columns in line with the rows', async ({ page }) => {
    await openPreview(page, 'LogPage', 'dark', 1440);
    const shown = () => page.evaluate(() => {
      const n = (row: Element | null) => row ? Array.from(row.children).filter((c) => getComputedStyle(c).display !== 'none').length : 0;
      return [n(document.querySelector('#head tr') || document.querySelector('#head')), n(document.querySelector('#dt tbody tr[data-id]'))];
    });
    const before = await shown();
    expect(before[0]).toBe(before[1]);
    await page.locator('tbody input[data-id]:visible').nth(1).check();
    expect(await shown()).toEqual(before);
  });
});
