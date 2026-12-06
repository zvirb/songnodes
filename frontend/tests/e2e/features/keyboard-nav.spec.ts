import { readFileSync } from 'fs';
import type { Page, Route } from '@playwright/test';
import { test, expect, openRoute } from '../fixtures';

/**
 * Feature check WQ00139 (FL1, FL5): crate table keyboard navigation on /library.
 * - FL1 useTableKeyboardNav: J/ArrowDown next, K/ArrowUp previous (clamped), Enter opens,
 *   single-letter shortcuts; ignored inside text fields and with Ctrl/Meta/Alt; a polite
 *   announcement '4 of 120: Artist – Title'.
 * - FL5 LibraryPage: the table box takes focus, the active row carries data-active and a focus
 *   outline, the live region names it, 't' and Enter press that row's target button, 'a' adds the
 *   track to the set draft.
 * Library answers come from tests/e2e/data/library.fixture.json (withLibraryApi); target-tracks
 * POST and every other API call get an empty success from this file. Nothing is mocked in source.
 */

const library = JSON.parse(readFileSync(new URL('../data/library.fixture.json', import.meta.url), 'utf-8'));
const TOTAL: number = library.tracks.length;

async function stubOtherApis(page: Page, posts: string[]) {
  await page.route('**/api/**', (route: Route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/v1/library/')) return route.fallback();
    if (route.request().method() !== 'GET') posts.push(`${route.request().method()} ${url.pathname}`);
    return route.fulfill({ status: 200, contentType: 'application/json', body: route.request().method() === 'GET' ? '[]' : '{}' });
  });
}

const box = (page: Page) => page.locator('.sn-data-table__box');
const rows = (page: Page) => page.locator('table.sn-table tbody tr[data-id]');
const live = (page: Page) => page.locator('.sn-data-table__box p.sn-sr[aria-live="polite"], p.sn-sr[aria-live="polite"]').first();

async function rowLabel(page: Page, i: number) {
  const id = await rows(page).nth(i).getAttribute('data-id');
  const t = library.tracks.find((x: { id: string }) => x.id === id);
  return t ? `${t.a} – ${t.t}` : '';
}

let posts: string[] = [];
test.beforeEach(async ({ page, withLibraryApi: _libraryApi }) => {
  posts = [];
  await stubOtherApis(page, posts);
  await openRoute(page, '/library');
  await expect(page.locator('.sn-data-table__count')).toContainText(`of ${TOTAL} tracks`);
});

test('the table box is focusable and names its shortcuts', async ({ page }) => {
  await expect(box(page)).toHaveAttribute('tabindex', '0');
  await expect(box(page)).toHaveAttribute('data-keyboard', '');
  await expect(box(page)).toHaveAttribute('aria-keyshortcuts', /J K/);
});

test('J three times marks the third row, shows the outline and announces it', async ({ page }) => {
  await box(page).focus();
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('j');
  const third = rows(page).nth(2);
  await expect(third).toHaveAttribute('data-active', '');
  await expect(page.locator('tbody tr[data-active]')).toHaveCount(1);
  const outline = await third.evaluate((el) => {
    const s = getComputedStyle(el);
    const c = getComputedStyle(el.querySelector('td') ?? el);
    return [s.outlineStyle, s.outlineWidth, s.boxShadow, c.boxShadow, c.outlineStyle].join('|');
  });
  expect(outline).not.toBe('none|0px|none|none|none');
  // N is the number of rows the table shows (the navigable rows), as in FL1's '4 of 120'.
  const shown = await rows(page).count();
  await expect(live(page)).toHaveText(`3 of ${shown}: ${await rowLabel(page, 2)}`);
});

test('K and ArrowUp move up, ArrowDown moves down, and the top row is clamped', async ({ page }) => {
  await box(page).focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(rows(page).nth(1)).toHaveAttribute('data-active', '');
  await page.keyboard.press('k');
  await expect(rows(page).nth(0)).toHaveAttribute('data-active', '');
  await page.keyboard.press('ArrowUp');
  await expect(rows(page).nth(0)).toHaveAttribute('data-active', '');
});

test('typing in the search field or holding Ctrl does not move the active row', async ({ page }) => {
  await box(page).focus();
  await page.keyboard.press('j');
  await expect(rows(page).nth(0)).toHaveAttribute('data-active', '');
  await page.keyboard.press('Control+j');
  await expect(rows(page).nth(0)).toHaveAttribute('data-active', '');
  const search = page.getByRole('combobox', { name: 'Search tracks' });
  await search.focus();
  await page.keyboard.type('jjk');
  await expect(search).toHaveValue('jjk');
  // The query filters the crate; after clearing it, J and K typed in the field moved no row down.
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.locator('.sn-data-table__count')).toContainText(`${TOTAL} of ${TOTAL}`);
  await expect(page.locator('tbody tr[data-active]:not([data-row="0"])')).toHaveCount(0);
});

test("'t' presses the active row's own target button and it shows the track was added", async ({ page }) => {
  await box(page).focus();
  await page.keyboard.press('j');
  const row = rows(page).nth(0);
  await expect(row).toHaveAttribute('data-active', '');
  const name = await rowLabel(page, 0);
  await expect(row.getByRole('button', { name: `Add ${name} to target tracks` })).toBeVisible();
  await page.keyboard.press('t');
  await expect(row.getByRole('img', { name: 'In target tracks' })).toBeVisible();
  expect(posts).toContain('POST /api/v1/target-tracks');
});

test("'a' adds the active track to the set draft and says so", async ({ page }) => {
  await box(page).focus();
  await page.keyboard.press('j');
  await page.keyboard.press('j');
  const name = await rowLabel(page, 1);
  await page.keyboard.press('a');
  await expect(page.getByText(`Added “${name}”`, { exact: false }).or(page.getByText(name).locator('xpath=ancestor::*[contains(., "Added")]').first())).toBeVisible();
});
