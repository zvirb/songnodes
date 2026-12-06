import type { Page, Route } from '@playwright/test';
import { test, expect, openRoute } from '../fixtures';

/**
 * Feature check WQ00137 (UX8): the quick search palette on /graph opens by shortcut, searches,
 * navigates and closes with Escape; recently opened items ('sn-recent-quick-search') come first.
 * Library answers come from tests/e2e/data/library.fixture.json (withLibraryApi); every other API
 * call gets an empty answer from this file. Nothing is mocked in source.
 */

async function stubOtherApis(page: Page) {
  await page.route('**/api/**', (route: Route) => {
    if (new URL(route.request().url()).pathname.startsWith('/api/v1/library/')) return route.fallback();
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
}

const palette = (page: Page) => page.getByRole('searchbox', { name: 'Quick search' });
const openPalette = async (page: Page) => {
  await page.keyboard.press('Control+k');
  await expect(palette(page)).toBeVisible();
  await expect(palette(page)).toBeFocused();
};

test.beforeEach(async ({ page, withLibraryApi: _libraryApi }) => {
  await stubOtherApis(page);
  await openRoute(page, '/graph');
});

// Root cause for every test below: shell/AppShell.tsx:185-196 handles Ctrl/Cmd+K and '/' on the
// whole document and navigates to /library?focus=search, so on /graph the palette opens and the
// page leaves for /library within 100 ms (probe, 5 Dec 2026: URL /library?focus=search at 100 ms,
// palette gone at 400 ms, focus in the library search field). QuickSearch has no other way in.
test.fixme(true, 'AppShell Ctrl/Cmd+K and "/" navigate to /library and pre-empt the /graph quick search palette');

test('Ctrl+K keeps /graph and opens the palette with focus in Quick search', async ({ page }) => {
  await openPalette(page);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/graph/);
  await expect(palette(page)).toBeFocused();
});

test('Ctrl+K opens the palette and typing "set" then Enter opens /sets', async ({ page }) => {
  await openPalette(page);
  await palette(page).fill('set');
  await expect(page.getByRole('button', { name: 'Sets', exact: true })).toBeVisible();
  await palette(page).press('Enter');
  await expect(page).toHaveURL(/\/sets(\?|$)/);
  await expect(palette(page)).toHaveCount(0);
});

for (const [typed, title, path] of [['lib', 'Library', '/library'], ['har', 'Harmony', '/harmony']] as const) {
  test(`keyword prefix "${typed}" offers ${title} and choosing it opens ${path}`, async ({ page }) => {
    await openPalette(page);
    await palette(page).fill(typed);
    await expect(page.getByRole('button', { name: title, exact: true })).toBeVisible();
    await palette(page).press('Enter');
    await expect(page).toHaveURL(new RegExp(`${path}(\\?|$)`));
  });
}

test('a route opened from the palette is listed first as a recent item next time', async ({ page }) => {
  await openPalette(page);
  await palette(page).fill('har');
  await palette(page).press('Enter');
  await expect(page).toHaveURL(/\/harmony/);
  const stored = await page.evaluate(() => JSON.parse(window.localStorage.getItem('sn-recent-quick-search') ?? '[]'));
  expect(stored.map((s: string) => JSON.parse(s).id)).toContain('route-/harmony');

  await openRoute(page, '/graph');
  await openPalette(page);
  const first = page.locator('li button').filter({ hasText: /\S/ }).first();
  await expect(first).toHaveText('Harmony');
});

test('ArrowDown and ArrowUp move the highlighted result and Enter opens it', async ({ page }) => {
  await openPalette(page);
  await palette(page).fill('s');
  const buttons = page.locator('li button');
  await expect(buttons.first()).toBeVisible();
  const second = (await buttons.nth(1).innerText()).trim();
  await palette(page).press('ArrowDown');
  await palette(page).press('ArrowDown');
  await palette(page).press('ArrowUp');
  const routes: Record<string, string> = { Library: '/library', Sets: '/sets', Harmony: '/harmony', Graph: '/graph', Paths: '/paths', Targets: '/sources/targets', Pipeline: '/pipeline', Settings: '/settings' };
  await palette(page).press('Enter');
  if (routes[second]) await expect(page).toHaveURL(new RegExp(`${routes[second].replace(/\//g, '\\/')}(\\?|$)`));
  else await expect(palette(page)).toHaveCount(0);
});

test('Escape closes the palette and focus returns to where it was', async ({ page }) => {
  const filters = page.getByRole('toolbar', { name: 'Graph tools' }).getByRole('button', { name: 'Filters' });
  await filters.focus();
  await page.keyboard.press('Control+k');
  await expect(palette(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(palette(page)).toHaveCount(0);
  await expect(filters).toBeFocused();
});

// QuickSearch.tsx:383-470 draws the palette with plain divs and buttons: no role="dialog" with
// aria-modal and a name, and the highlighted result is only a background colour (no listbox,
// aria-activedescendant or aria-selected), so screen readers do not hear which result Enter opens.
test.fixme('the palette is a named modal dialog and exposes the highlighted result', async ({ page }) => {
  await openPalette(page);
  await expect(page.getByRole('dialog', { name: /search/i })).toHaveAttribute('aria-modal', 'true');
  await palette(page).fill('set');
  await expect(page.getByRole('option', { name: 'Sets' })).toHaveAttribute('aria-selected', 'true');
});
