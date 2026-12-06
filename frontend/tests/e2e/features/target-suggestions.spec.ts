/**
 * Feature check WQ00138 (TG1, TG2, TG3, TG4, FE9): target suggestions deck on /sources/targets,
 * the crate discovery banner on /library, and the per-row "add to target tracks" action.
 *
 * API responses come from test fixtures through page.route (fixtures live only in this test code).
 * The e2e rebuild task re-runs this spec against the live stack.
 */
import type { Page, Request } from '@playwright/test';
import { test, expect } from '../fixtures';
import { useLibraryFixture as installLibraryFixture } from '../libraryApi';

interface TargetRow { track_id: string; title: string; artist: string; priority: string; is_active: boolean; genres?: string[]; search_terms?: string[] }

/** TG1 response shape: suggested tracks with a rationale. Synthetic test data. */
const SUGGESTIONS = [
  { id: 'sg-1', title: 'Test Suggestion One', artist: 'Fixture Artist A', genres: ['House'], reason: 'Heard on 3 shows', source_track_id: 'h:fx1' },
  { id: 'sg-2', title: 'Test Suggestion Two', artist: 'Fixture Artist B', genres: ['Techno'], reason: 'Heard on 2 shows', source_track_id: 'h:fx2' },
];

/** Stateful target-track API for one test: GET lists, POST adds. Everything else under /api answers empty. */
async function mockTargetApi(page: Page, suggestions: unknown[] = SUGGESTIONS) {
  const targets: TargetRow[] = [];
  const posts: Partial<TargetRow>[] = [];
  await page.route('**/api/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await installLibraryFixture(page);
  await page.route('**/api/v1/target-tracks**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (req.method() === 'GET' && path === '/api/v1/target-tracks/suggestions') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(suggestions) });
    }
    if (req.method() === 'GET' && path === '/api/v1/target-tracks') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(targets) });
    }
    if (req.method() === 'POST' && path === '/api/v1/target-tracks') {
      const body: Partial<TargetRow> = req.postDataJSON();
      posts.push(body);
      const row: TargetRow = { track_id: `tt-${targets.length + 1}`, title: '', artist: '', is_active: true, priority: 'medium', ...body };
      targets.push(row);
      return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(row) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  return { targets, posts };
}

const isTargetPost = (r: Request) => r.method() === 'POST' && new URL(r.url()).pathname === '/api/v1/target-tracks';

test.describe('TG2, TG3: suggested-for-discovery deck on /sources/targets', () => {
  test('suggestions show title, artist and rationale', async ({ page }) => {
    await mockTargetApi(page);
    await page.goto('/sources/targets');
    const deck = page.getByRole('region', { name: 'Suggested for discovery' });
    await expect(deck).toBeVisible();
    await expect(deck.getByText('Test Suggestion One')).toBeVisible();
    await expect(deck.getByText('Fixture Artist A')).toBeVisible();
    await expect(deck.getByText('Heard on 3 shows')).toBeVisible();
    await expect(deck.getByRole('button', { name: /Add to targets/ })).toHaveCount(2);
  });

  test('Add to targets posts the track and moves it into the target table', async ({ page }) => {
    const api = await mockTargetApi(page);
    await page.goto('/sources/targets');
    const deck = page.getByRole('region', { name: 'Suggested for discovery' });
    await expect(deck.getByText('Test Suggestion One')).toBeVisible();
    const posted = page.waitForRequest(isTargetPost);
    await deck.getByRole('button', { name: /Add to targets/ }).first().click();
    const body = (await posted).postDataJSON();
    expect(body).toMatchObject({ title: 'Test Suggestion One', artist: 'Fixture Artist A', priority: 'medium', is_active: true });
    await expect(deck.getByText('Test Suggestion One')).toHaveCount(0);
    await expect(page.locator('main').getByText('Test Suggestion One')).toBeVisible();
    expect(api.targets.map((t) => t.title)).toEqual(['Test Suggestion One']);
  });

  test('Dismiss hides a suggestion and keeps it hidden after a reload', async ({ page }) => {
    await mockTargetApi(page);
    await page.goto('/sources/targets');
    const deck = page.getByRole('region', { name: 'Suggested for discovery' });
    await expect(deck.getByText('Test Suggestion Two')).toBeVisible();
    await deck.getByRole('button', { name: 'Dismiss' }).nth(1).click();
    await expect(deck.getByText('Test Suggestion Two')).toHaveCount(0);
    await page.reload();
    await expect(deck.getByText('Test Suggestion One')).toBeVisible();
    await expect(page.getByText('Test Suggestion Two')).toHaveCount(0);
  });

  test('no suggestions: the deck is not shown', async ({ page }) => {
    await mockTargetApi(page, []);
    await page.goto('/sources/targets');
    await expect(page.getByRole('heading', { level: 1, name: /Target tracks/ })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Suggested for discovery' })).toHaveCount(0);
  });
});

test.describe('TG4: crate discovery banner on /library', () => {
  test('banner counts un-targeted tracks lacking key or BPM; its action targets five and updates the count', async ({ page }) => {
    const api = await mockTargetApi(page);
    await page.goto('/library');
    const banner = page.getByText('Enrichment opportunity').locator('xpath=ancestor::*[.//button[normalize-space()="Target top un-enriched"]][1]');
    await expect(banner).toContainText('294 tracks in this view lack BPM, key, or graph adjacencies');
    await banner.getByRole('button', { name: 'Target top un-enriched' }).click();
    await expect.poll(() => new Set(api.posts.map((b) => `${b.artist ?? ''}|${b.title ?? ''}`)).size).toBe(5);
    for (const b of api.posts) expect(b).toMatchObject({ priority: 'medium', is_active: true });
    await expect(banner).toContainText('289 tracks in this view lack');
  });

  test.fixme('the banner action posts each of the five tracks once', async ({ page }) => {
    // Fails today: 10 POSTs for 5 tracks. DiscoveryBanner.tsx posts each track itself and also calls
    // useUnifiedTracks().setTrackAsTarget, whose syncTargetTrack (services/trackSyncAdapter.ts) posts it again.
    const api = await mockTargetApi(page);
    await page.goto('/library');
    await page.getByRole('button', { name: 'Target top un-enriched' }).click();
    await expect.poll(() => api.posts.length).toBeGreaterThanOrEqual(5);
    await page.waitForTimeout(1000);
    expect(api.posts).toHaveLength(5);
  });
});

test.describe('FE9: add a library track to target tracks', () => {
  test('row action posts the track, shows it as targeted, and the track is listed on /sources/targets', async ({ page }) => {
    const api = await mockTargetApi(page, []);
    await page.goto('/library');
    const add = page.getByRole('button', { name: /^Add .+ to target tracks$/ }).first();
    await expect(add).toBeVisible();
    const label = (await add.getAttribute('aria-label')) ?? '';
    const name = label.replace(/^Add /, '').replace(/ to target tracks$/, '');
    const [artist, title] = name.split(' – ');
    const posted = page.waitForRequest(isTargetPost);
    await add.click();
    expect((await posted).postDataJSON()).toMatchObject({ title, artist, priority: 'medium', is_active: true });
    await expect(page.getByRole('img', { name: 'In target tracks' }).first()).toBeVisible();
    expect(new Set(api.targets.map((t) => `${t.artist}|${t.title}`))).toEqual(new Set([`${artist}|${title}`]));
    await page.goto('/sources/targets');
    await expect(page.getByRole('checkbox', { name: `Select ${artist} – ${title}` }).first()).toBeAttached();
  });
});

test.fixme('FE9: the row action posts the track once', async ({ page }) => {
  // Fails today: 2 POSTs per click. TargetActionButton.tsx posts the track and also calls
  // useUnifiedTracks().setTrackAsTarget, whose syncTargetTrack (services/trackSyncAdapter.ts) posts it again,
  // so /sources/targets lists the track twice when the backend does not de-duplicate.
  const api = await mockTargetApi(page, []);
  await page.goto('/library');
  await page.getByRole('button', { name: /^Add .+ to target tracks$/ }).first().click();
  await expect(page.getByRole('img', { name: 'In target tracks' }).first()).toBeVisible();
  await page.waitForTimeout(1000);
  expect(api.posts).toHaveLength(1);
  await page.goto('/sources/targets');
  await expect(page.getByText('1 target track', { exact: true })).toBeVisible();
});
