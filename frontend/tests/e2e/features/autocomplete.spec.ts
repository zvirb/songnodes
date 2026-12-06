import { readFileSync } from 'fs';
import type { Page, Route } from '@playwright/test';
import { test, expect, openRoute } from '../fixtures';

/**
 * Feature check WQ00136 (UX3, UX4, UX5, UX6): lexicon autocomplete in the search field,
 * the crate filter and the pathfinder fields (keyboard selection, no results state).
 * - UX4 AutocompleteSearchField: combobox with aria-expanded, aria-controls, aria-autocomplete
 *   and aria-activedescendant; ArrowDown/ArrowUp, Enter selects, Escape closes and keeps focus;
 *   'Recent searches' and suggestion groups.
 * - UX3 LexiconTrie: completions by prefix, exact prefix first (seen through UX5 and UX6).
 * - UX5 crate filter (/library): '/' focuses the field, artists, titles, tags and sources
 *   suggest with 'Kind · count', choosing one filters the crate.
 * - UX6 pathfinder (/paths): start and end fields suggest 'Artist – Title' and set the waypoint.
 * Library answers come from tests/e2e/data/library.fixture.json (withLibraryApi); every other
 * API call gets an empty answer from this file. Nothing is mocked in source.
 */

const library = JSON.parse(readFileSync(new URL('../data/library.fixture.json', import.meta.url), 'utf-8'));
const TOTAL: number = library.tracks.length;
type T = { a: string; t: string };
/** An artist whose first four letters are unique among artists, so the prefix has one artist completion. */
const artist: string = (() => {
  const names: string[] = [...new Set<string>(library.tracks.map((x: T) => x.a))].filter((a) => /^[A-Za-z]{4}/.test(a) && !a.includes(','));
  const unique = names.find((a) => names.filter((b) => b.slice(0, 4).toLowerCase() === a.slice(0, 4).toLowerCase()).length === 1);
  return unique ?? names[0];
})();
const prefix = artist.slice(0, 4).toLowerCase();
const artistTracks = library.tracks.filter((x: T) => x.a === artist).length;
const sample: T = library.tracks.find((x: T) => x.a === artist);

async function stubOtherApis(page: Page) {
  await page.route('**/api/**', (route: Route) => {
    if (new URL(route.request().url()).pathname.startsWith('/api/v1/library/')) return route.fallback();
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
}

const stored = (page: Page, key: string) => page.evaluate((k) => JSON.parse(window.localStorage.getItem(k) ?? '[]'), key);

test.describe('UX5 crate filter autocomplete (UX3, UX4)', () => {
  test.beforeEach(async ({ page, withLibraryApi: _libraryApi }) => {
    await stubOtherApis(page);
    await openRoute(page, '/library');
    await expect(page.locator('.sn-data-table__count')).toContainText(`of ${TOTAL} tracks`);
  });

  test('"/" focuses the field and a prefix suggests the artist with its kind and count', async ({ page }) => {
    const box = page.getByRole('combobox', { name: 'Search tracks' });
    await expect(box).toHaveAttribute('aria-autocomplete', 'list');
    await expect(box).toHaveAttribute('aria-expanded', 'false');
    await page.locator('body').press('/');
    await expect(box).toBeFocused();

    await page.keyboard.type(prefix);
    await expect(box).toHaveAttribute('aria-expanded', 'true');
    const listId = await box.getAttribute('aria-controls');
    const list = page.locator(`[id="${listId}"]`);
    await expect(list).toHaveAttribute('role', 'listbox');
    const option = list.getByRole('option', { name: new RegExp(artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first();
    await expect(option).toBeVisible();
    await expect(option).toContainText(/Artist · \d+/);
  });

  test('ArrowDown marks the active option and Enter applies it to the crate', async ({ page }) => {
    const box = page.getByRole('combobox', { name: 'Search tracks' });
    await box.click();
    await box.fill(prefix);
    await expect(box).toHaveAttribute('aria-expanded', 'true');
    await box.press('ArrowDown');
    const activeId = await box.getAttribute('aria-activedescendant');
    expect(activeId).toBeTruthy();
    const active = page.locator(`[id="${activeId}"]`);
    await expect(active).toHaveAttribute('aria-selected', 'true');
    const chosen = (await active.innerText()).split('\n')[0].trim();
    await box.press('Enter');
    await expect(box).toHaveAttribute('aria-expanded', 'false');
    await expect(box).toHaveValue(chosen);
    await expect(page.locator('.sn-data-table__count')).not.toContainText(`${TOTAL} of ${TOTAL}`);
    expect(await stored(page, 'sn-recent-library-crate')).toContain(chosen);
  });

  test('choosing the artist filters the crate to that artist and Clear search restores it', async ({ page }) => {
    const box = page.getByRole('combobox', { name: 'Search tracks' });
    await box.fill(prefix);
    await page.getByRole('option', { name: new RegExp(artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first().click();
    await expect(box).toHaveValue(artist);
    await expect(page.locator('table.sn-table tbody')).toContainText(sample.t);
    await expect(page.locator('.sn-data-table__count')).toContainText(new RegExp(`^${artistTracks} of ${TOTAL} tracks`));
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(page.locator('.sn-data-table__count')).toContainText(`${TOTAL} of ${TOTAL}`);
  });

  test('recent searches show on focus and Escape closes the popup but keeps focus', async ({ page }) => {
    const box = page.getByRole('combobox', { name: 'Search tracks' });
    await box.fill(artist);
    await box.press('Enter');
    await page.getByRole('button', { name: 'Clear search' }).click();
    await box.click();
    await box.press('ArrowDown');
    await expect(page.getByRole('group', { name: 'Recent searches' }).getByRole('option', { name: artist })).toBeVisible();
    await box.press('Escape');
    await expect(box).toHaveAttribute('aria-expanded', 'false');
    await expect(box).toBeFocused();
  });

  test('a prefix with no match opens no popup and the crate shows its empty state', async ({ page }) => {
    const box = page.getByRole('combobox', { name: 'Search tracks' });
    await box.fill('zzqx');
    await expect(box).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByText('No tracks match these filters')).toBeVisible();
  });

  // Guards AutocompleteSearchField.tsx:276 (`recentRows.length && ... ? foot : null`): with no
  // recent searches the popup holds no stray text such as a bare "0".
  test('the popup holds only option groups when there are no recent searches', async ({ page }) => {
    const box = page.getByRole('combobox', { name: 'Search tracks' });
    await box.fill(prefix);
    await expect(box).toHaveAttribute('aria-expanded', 'true');
    const popup = page.locator('.sn-autocomplete__popup').first();
    const stray = await popup.evaluate((el) => [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()).map((n) => n.textContent));
    expect(stray).toEqual([]);
  });
});

test.describe('UX6 pathfinder waypoint autocomplete', () => {
  // The pathfinder routes only tracks with a key, and the checked-in fixture has none, so this
  // block answers library search with the same fixture plus key 8A and 124 BPM (test data only).
  test.beforeEach(async ({ page, withLibraryApi: _libraryApi }) => {
    await stubOtherApis(page);
    await page.route('**/api/v1/library/search**', (route: Route) => {
      const keyed = library.tracks.map((x: T) => ({ ...x, k: '8A', bpm: 124 }));
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(keyed) });
    });
    await openRoute(page, '/paths');
  });

  test('typing in Start track suggests library tracks and choosing one sets the start point', async ({ page }) => {
    const start = page.getByRole('combobox', { name: 'Start track' });
    await start.fill(prefix);
    await expect(page.getByRole('group', { name: 'Tracks' })).toBeVisible();
    const option = page.getByRole('option', { name: new RegExp(`${artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} – `) }).first();
    await expect(option).toBeVisible();
    await expect(option).toContainText('8A · 124');
    const label = (await option.innerText()).split('\n')[0].trim();
    await option.click();
    await expect(page.getByRole('combobox', { name: 'Start track' })).toHaveCount(0);
    await expect(page.locator('.pf__selected-name').first()).toHaveText(label);
  });

  test('End track suggests by keyboard and Enter sets the end point', async ({ page }) => {
    const end = page.getByRole('combobox', { name: 'End track (optional)' });
    await end.fill(prefix);
    await end.press('ArrowDown');
    await expect(page.locator(`[id="${await end.getAttribute('aria-activedescendant')}"]`)).toHaveAttribute('aria-selected', 'true');
    await end.press('Enter');
    await expect(page.getByRole('combobox', { name: 'End track (optional)' })).toHaveCount(0);
    await expect(page.locator('.pf__selected-name')).toContainText(artist);
  });
});
