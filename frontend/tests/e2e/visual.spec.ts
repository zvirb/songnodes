import { fileURLToPath } from 'url';
import type { Page } from '@playwright/test';
import { test, expect, openRoute } from './fixtures';
import { useLibraryFixture } from './libraryApi';

const stylePath = fileURLToPath(new URL('./visual.css', import.meta.url));

// See ADR-073: Linux baselines, visual.css stamp hiding, and 8192px SwiftShader viewport fallback
const PAGES: [string, string, boolean][] = [
  ['home', '/', true],
  ['library', '/library', false],
  ['sets', '/sets', true],
  ['settings', '/settings', true],
  ['pipeline', '/pipeline', true],
  ['not-found', '/no-such-page', true],
];
// See ADR-073: stub empty pipeline endpoints so local and CI captures match
const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
async function stubEmptyPipeline(page: Page) {
  await page.route((url) => url.pathname === '/api/v1/jobs', (route) => route.fulfill(json([])));
  await page.route((url) => url.pathname === '/api/v1/outbox/status',
    (route) => route.fulfill(json({ consumers: [], dead_letters: 0, projection: {} })));
  await page.route((url) => url.pathname === '/api/v1/target-tracks', (route) => route.fulfill(json([])));
  await page.route((url) => url.pathname === '/api/v1/scrape/window',
    (route) => route.fulfill(json({ starts_on: null, ends_on: null, updated_at: null })));
}

// See ADR-073: pin clock after fixture last play so heard-this-week counts stay deterministic
const FIXED_NOW = new Date('2026-10-25T12:00:00+11:00');

const WIDTHS: [string, number, number][] = [['desktop', 1440, 900], ['phone', 390, 844]];

for (const theme of ['dark', 'light'] as const) {
  for (const [wName, width, height] of WIDTHS) {
    for (const [name, route, fullPage] of PAGES) {
      test(`${name} ${theme} ${wName}`, async ({ page }) => {
        await page.addInitScript((t) => {
          try { localStorage.setItem('sn-theme', t); } catch {}
        }, theme);
        await page.clock.setFixedTime(FIXED_NOW);
        await page.setViewportSize({ width, height });
        await useLibraryFixture(page);
        if (name === 'pipeline') await stubEmptyPipeline(page);
        await openRoute(page, route);
        await page.evaluate(() => document.fonts.ready);
        const captureFullPage = fullPage && await page.evaluate(() => document.documentElement.scrollHeight <= 8192);
        await expect(page).toHaveScreenshot(`${name}-${theme}-${wName}.png`, {
          fullPage: captureFullPage,
          animations: 'disabled',
          caret: 'hide',
          stylePath,
        });
      });
    }

    test(`nav drawer ${theme} ${wName}`, async ({ page }) => {
      await page.addInitScript((t) => {
        try { localStorage.setItem('sn-theme', t); } catch {}
      }, theme);
      await page.clock.setFixedTime(FIXED_NOW);
      await page.setViewportSize({ width, height });
      await useLibraryFixture(page);
      await openRoute(page, '/');
      await page.getByRole('button', { name: 'Open navigation' }).click();
      await expect(page.getByRole('dialog', { name: 'Site navigation' })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`nav-drawer-${theme}-${wName}.png`, {
        animations: 'disabled',
        caret: 'hide',
        stylePath,
      });
    });
  }
}
