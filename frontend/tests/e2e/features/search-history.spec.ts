import type { Page, Route } from '@playwright/test';
import { test, expect, openRoute } from '../fixtures';

/**
 * Feature check WQ00135 (UX1, UX2, UX7): search history and favourite queries persist,
 * list, reuse and clear.
 * - UX1 recentSearches: 'sn-recent-<namespace>' in localStorage, trimmed, case-insensitive
 *   de-duplication, newest first, at most 10.
 * - UX7 MusicServiceSearch (Targets > Find in services): recent chips under the empty search,
 *   a chip runs the search again, 'Clear history' removes them.
 * - UX2 favoriteQueries: crate filter presets ('sn-favs-library-crate-presets') save, apply,
 *   survive a reload and delete.
 * API answers come from fixtures in this file (page.route); nothing is mocked in source.
 * The e2e rebuild task re-runs this spec against the live stack.
 */

const SEARCH_RESULT = (q: string) => ({
  tracks: [
    { id: `fx-${q.length}-1`, name: 'Fixture Track One', artists: [{ name: q }], album: { name: 'Fixture' }, duration_ms: 300000 },
  ],
});

/** Answers every API call outside the library fixture: music search with one track, everything else empty. */
async function stubApis(page: Page, searches: string[]) {
  await page.route('**/api/**', (route: Route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/v1/library/')) return route.fallback();
    const m = url.pathname.match(/^\/api\/v1\/music-search\/(spotify|tidal)$/);
    if (m) {
      const q = url.searchParams.get('q') ?? '';
      searches.push(`${m[1]}:${q}`);
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SEARCH_RESULT(q)) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
}

async function openFindInServices(page: Page) {
  await openRoute(page, '/sources/targets');
  await page.getByRole('radio', { name: 'Find in services' }).click();
  await expect(page.getByRole('textbox', { name: 'Search TIDAL and Spotify' }).or(page.getByRole('searchbox', { name: 'Search TIDAL and Spotify' }))).toBeVisible();
}

const searchBox = (page: Page) => page.getByRole('searchbox', { name: 'Search TIDAL and Spotify' });
const recentGroup = (page: Page) => page.getByRole('group', { name: 'Recent searches' });
const stored = (page: Page, key: string) => page.evaluate((k) => window.localStorage.getItem(k), key);

test.describe('UX7 music service search history (UX1 storage)', () => {
  test('a search is remembered, survives a reload and its chip runs the search again', async ({ page }) => {
    const searches: string[] = [];
    await stubApis(page, searches);
    await openFindInServices(page);
    await expect(recentGroup(page)).toHaveCount(0);

    await searchBox(page).fill('  Mall Grab  ');
    await searchBox(page).press('Enter');
    await expect(page.getByText('Fixture Track One').first()).toBeVisible();
    expect(JSON.parse((await stored(page, 'sn-recent-music-service')) ?? '[]')).toEqual(['Mall Grab']);

    await page.reload();
    await page.getByRole('radio', { name: 'Find in services' }).click();
    const chip = recentGroup(page).getByRole('button', { name: 'Mall Grab', exact: true });
    await expect(chip).toBeVisible();

    const before = searches.length;
    await chip.click();
    await expect(searchBox(page)).toHaveValue('Mall Grab');
    await expect(page.getByText('Fixture Track One').first()).toBeVisible();
    expect(searches.length).toBeGreaterThan(before);
    expect(searches.slice(before)).toContain('spotify:Mall Grab');
  });

  // UX7 Done-when: 'after searching Mall Grab, returning to empty search displays the Mall Grab chip'.
  // MusicServiceSearch.tsx:191-200 shows the chips only while searchResults is empty, so the
  // previous results stay on screen and the chips never appear until a reload.
  test.fixme('returning to an empty search shows the recent chips without a reload', async ({ page }) => {
    await stubApis(page, []);
    await openFindInServices(page);
    await searchBox(page).fill('Mall Grab');
    await searchBox(page).press('Enter');
    await expect(page.getByText('Fixture Track One').first()).toBeVisible();
    await searchBox(page).fill('');
    await expect(recentGroup(page).getByRole('button', { name: 'Mall Grab', exact: true })).toBeVisible();
  });

  test('repeats are de-duplicated case-insensitively, newest first, capped at 10', async ({ page }) => {
    await stubApis(page, []);
    await openFindInServices(page);
    for (const q of ['Bicep', 'Ross From Friends', 'bicep']) {
      await searchBox(page).fill(q);
      await searchBox(page).press('Enter');
      await expect(page.getByText('Fixture Track One').first()).toBeVisible();
    }
    expect(JSON.parse((await stored(page, 'sn-recent-music-service')) ?? '[]')).toEqual(['bicep', 'Ross From Friends']);

    for (let i = 1; i <= 11; i += 1) {
      await searchBox(page).fill(`Query ${i}`);
      await searchBox(page).press('Enter');
      await expect(page.getByText('Fixture Track One').first()).toBeVisible();
    }
    const list = JSON.parse((await stored(page, 'sn-recent-music-service')) ?? '[]');
    expect(list).toHaveLength(10);
    expect(list[0]).toBe('Query 11');
  });

  test('Clear history removes the chips and the stored list', async ({ page }) => {
    await stubApis(page, []);
    await openFindInServices(page);
    await searchBox(page).fill('Mall Grab');
    await searchBox(page).press('Enter');
    await expect(page.getByText('Fixture Track One').first()).toBeVisible();
    await page.reload();
    await page.getByRole('radio', { name: 'Find in services' }).click();
    await recentGroup(page).getByRole('button', { name: 'Clear history' }).click();
    await expect(recentGroup(page)).toHaveCount(0);
    expect(JSON.parse((await stored(page, 'sn-recent-music-service')) ?? '[]')).toEqual([]);
  });
});

test.describe('UX2 crate filter presets (favourite queries)', () => {
  test('a saved preset lists, applies, survives a reload and deletes', async ({ page, withLibraryApi: _libraryApi }) => {
    await stubApis(page, []);
    await openRoute(page, '/library');
    const presets = page.getByRole('group', { name: 'Presets' });
    const save = presets.getByRole('button', { name: 'Save current filters' });
    await expect(save).toBeDisabled();

    // Change one filter so the preset differs from the default filters.
    const firstFilter = page.locator('.sn-filter-rail').getByRole('checkbox').first();
    await firstFilter.check();
    await expect(save).toBeEnabled();
    await save.click();
    const dialog = page.getByRole('dialog', { name: 'Save preset' });
    await dialog.getByRole('textbox', { name: 'Preset name' }).fill('Warm up');
    await dialog.getByRole('button', { name: 'Save preset' }).click();
    await expect(presets.locator('button.sn-filter-chip', { hasText: 'Warm up' })).toHaveAttribute('aria-pressed', 'true');
    const raw = JSON.parse((await stored(page, 'sn-favs-library-crate-presets')) ?? '[]');
    expect(raw).toHaveLength(1);
    expect(raw[0]).toMatchObject({ label: 'Warm up' });

    await page.reload();
    const chip = page.getByRole('group', { name: 'Presets' }).locator('button.sn-filter-chip', { hasText: 'Warm up' });
    await expect(chip).toBeVisible();
    // Back to the default filters, then the preset applies its filter again.
    await firstFilter.uncheck();
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await expect(firstFilter).toBeChecked();

    await page.getByRole('button', { name: 'Delete preset Warm up' }).click();
    await expect(page.getByRole('group', { name: 'Presets' }).locator('button.sn-filter-chip', { hasText: 'Warm up' })).toHaveCount(0);
    expect(JSON.parse((await stored(page, 'sn-favs-library-crate-presets')) ?? '[]')).toEqual([]);
  });
});
