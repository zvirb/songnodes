/**
 * Feature check WQ00143 (SB4, SV1, L3): saved sets load from and save to the per-set API
 * (/api/v1/library/sets, PUT /sets/0 creates, PUT /sets/{id} updates, DELETE removes), merge with this
 * device by id, never duplicate on reload or a second save, and fall back to this device when the API is down.
 *
 * API responses come from test fixtures through page.route (the stateful sets fixture in ../libraryApi.ts;
 * fixtures live only in test code). The e2e rebuild task re-runs this spec against the live stack.
 * L3 (outbox event with a UUID aggregate id stable per set id) is server-side only and has no browser-visible
 * effect; it is checked by tests/library_model/test_saved_sets_outbox.py, not here.
 */
import { test as plain, type Page } from '@playwright/test';
import { test, expect } from '../fixtures';
import { useLibraryFixture as installLibraryFixture } from '../libraryApi';

interface Call { method: string; path: string; body: unknown }

async function mockApi(page: Page) {
  const calls: Call[] = [];
  await page.route('**/api/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await installLibraryFixture(page);
  await page.route('**/api/v1/library/sets**', (route) => {
    const r = route.request();
    calls.push({ method: r.method(), path: new URL(r.url()).pathname, body: r.method() === 'PUT' ? r.postDataJSON() : null });
    return route.fallback();
  });
  return calls;
}

const savedCards = (page: Page, name: string) => page.getByRole('article', { name, exact: true });

async function buildAndName(page: Page, name: string) {
  await page.goto('/sets');
  await page.getByRole('button', { name: 'Build set' }).first().click();
  await expect(page.getByRole('listitem', { name: /^Slot 1: / })).toBeVisible();
  await page.getByRole('textbox', { name: 'Set name' }).fill(name);
}

test.describe('SB4, SV1: saved sets through the per-set API', () => {
  test('Save set creates the set once on the server (PUT /sets/0) with track ids only', async ({ page }) => {
    const calls = await mockApi(page);
    await buildAndName(page, 'SV1 set');
    await page.getByRole('button', { name: 'Save set' }).first().click();
    await expect(savedCards(page, 'SV1 set')).toHaveCount(1);
    await expect.poll(() => calls.filter((c) => c.method === 'PUT').length).toBe(1);
    const put = calls.find((c) => c.method === 'PUT')!;
    expect(put.path).toBe('/api/v1/library/sets/0');
    const body: { name: string; tracks: Record<string, unknown>[] } = JSON.parse(JSON.stringify(put.body));
    expect(body.name).toBe('SV1 set');
    expect(body.tracks.length).toBe(25);
    for (const t of body.tracks) expect(Object.keys(t)).toEqual(['track_id']);
  });

  test('reloading twice keeps one copy; clearing this device brings the set back from the server', async ({ page }) => {
    const calls = await mockApi(page);
    await buildAndName(page, 'SV1 set');
    await page.getByRole('button', { name: 'Save set' }).first().click();
    await expect.poll(() => calls.filter((c) => c.method === 'PUT').length).toBe(1);
    await page.reload();
    await expect(savedCards(page, 'SV1 set')).toHaveCount(1);
    await page.reload();
    await expect(savedCards(page, 'SV1 set')).toHaveCount(1);
    expect(calls.filter((c) => c.method === 'PUT' && c.path === '/api/v1/library/sets/0')).toHaveLength(1);

    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(savedCards(page, 'SV1 set')).toHaveCount(1);
    await expect(page.getByText('Saved sets are from this device; the server did not answer.')).toHaveCount(0);
  });

  test('renaming and saving again updates the same server set (PUT /sets/{id}), still one card', async ({ page }) => {
    const calls = await mockApi(page);
    await buildAndName(page, 'SV1 set');
    await page.getByRole('button', { name: 'Save set' }).first().click();
    await expect.poll(() => calls.filter((c) => c.method === 'PUT').length).toBe(1);
    await page.getByRole('textbox', { name: 'Set name' }).fill('SV1 renamed');
    await page.getByRole('button', { name: 'Save set' }).first().click();
    await expect(savedCards(page, 'SV1 renamed')).toHaveCount(1);
    await expect(savedCards(page, 'SV1 set')).toHaveCount(0);
    await expect.poll(() => calls.filter((c) => c.method === 'PUT').map((c) => c.path)).toEqual(['/api/v1/library/sets/0', '/api/v1/library/sets/1']);
    await page.reload();
    await expect(savedCards(page, 'SV1 renamed')).toHaveCount(1);
  });

  test('deleting a saved set deletes it on the server and it stays gone after a reload', async ({ page }) => {
    const calls = await mockApi(page);
    await buildAndName(page, 'SV1 set');
    await page.getByRole('button', { name: 'Save set' }).first().click();
    await expect.poll(() => calls.filter((c) => c.method === 'PUT').length).toBe(1);
    await page.reload();
    await savedCards(page, 'SV1 set').getByRole('button', { name: 'Delete SV1 set…' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Delete “SV1 set”?' });
    await confirm.getByRole('button', { name: 'Delete set' }).click();
    await expect(savedCards(page, 'SV1 set')).toHaveCount(0);
    await expect.poll(() => calls.filter((c) => c.method === 'DELETE').map((c) => c.path)).toEqual(['/api/v1/library/sets/1']);
    await page.reload();
    await expect(savedCards(page, 'SV1 set')).toHaveCount(0);
  });
});

// The API-down case uses the plain Playwright test: the browser itself logs the refused request as a console error,
// which the shared console-error fixture would count. Uncaught page errors still fail it.
plain('SV1: with the sets API down, saved sets come from this device and the page says so', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.route('**/api/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await installLibraryFixture(page);
  await page.route('**/api/v1/library/sets**', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{"detail":"down"}' }));
  await page.goto('/sets');
  await page.getByRole('button', { name: 'Build set' }).first().click();
  await page.getByRole('textbox', { name: 'Set name' }).fill('Device set');
  await page.getByRole('button', { name: 'Save set' }).first().click();
  await page.reload();
  await expect(page.getByText('Saved sets are from this device; the server did not answer.')).toBeVisible();
  await expect(page.getByRole('article', { name: 'Device set', exact: true })).toHaveCount(1);
  expect(pageErrors).toEqual([]);
});
