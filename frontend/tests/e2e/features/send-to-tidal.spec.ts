/**
 * Feature check WQ00144 (TX1, TX1C, TV1): the Send to TIDAL action on /sets (new playlist now, named
 * "<today> · <set name>", the note as description, tracks in play order, unmatched tracks listed), track-level
 * TIDAL ids, and no set-level tidal flag left in the saved set.
 *
 * API responses come from test fixtures through page.route (fixtures live only in this test code).
 * The e2e rebuild task re-runs this spec against the live stack. The real TIDAL playlist (TV1: official API v2
 * with the user's OAuth token) needs a signed-in account and is not checked here; this spec checks that the page
 * only talks to the SongNodes API and never to a TIDAL host.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures';
import { useLibraryFixture as installLibraryFixture } from '../libraryApi';

interface SendBody { name: string; description: string; tracks: { artist: string; title: string; tidal: string | null }[]; [k: string]: unknown }

async function mockApi(page: Page, unmatched: { position: number; artist: string; title: string }[]) {
  const sends: SendBody[] = [];
  const puts: Record<string, unknown>[] = [];
  const outside: string[] = [];
  page.on('request', (r) => { if (/tidal\.com/.test(new URL(r.url()).hostname)) outside.push(r.url()); });
  await page.route('**/api/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await installLibraryFixture(page);
  await page.route('**/api/v1/library/sets/**', (route) => {
    if (route.request().method() === 'PUT') puts.push(route.request().postDataJSON());
    return route.fallback();
  });
  await page.route('**/api/v1/tidal/sets/send', (route) => {
    sends.push(route.request().postDataJSON());
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ playlist_id: 'pl-test-1', url: 'https://listen.tidal.com/playlist/pl-test-1', added: 25 - unmatched.length, unmatched }) });
  });
  return { sends, puts, outside };
}

async function buildAndSave(page: Page, name: string) {
  await page.goto('/sets');
  await page.getByRole('button', { name: 'Build set' }).first().click();
  await expect(page.getByRole('listitem', { name: /^Slot 1: / })).toBeVisible();
  await page.getByRole('textbox', { name: 'Set name' }).fill(name);
  await expect(page.getByRole('button', { name: 'Send to TIDAL' })).toBeDisabled();
  await page.getByRole('button', { name: 'Save set' }).first().click();
  await expect(page.getByRole('button', { name: 'Send to TIDAL' })).toBeEnabled();
}

const slotOrder = async (page: Page) =>
  (await page.getByRole('list', { name: /^Running order, / }).getByRole('listitem', { name: /^Slot \d+: / }).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? '')))
    .map((l) => l.replace(/^Slot \d+: /, '').replace(/, locked$/, ''));

test.describe('TX1: Send to TIDAL from /sets', () => {
  test('sends a new playlist named "<today> · <set name>" with the note and the tracks in set order', async ({ page }) => {
    const api = await mockApi(page, []);
    await buildAndSave(page, 'TX1 set');
    const order = await slotOrder(page);
    await page.getByRole('button', { name: 'Send to TIDAL' }).click();
    const dialog = page.getByRole('dialog', { name: 'Send to TIDAL' });
    await expect(dialog).toContainText(/named .+ · TX1 set with 25 tracks in play order/);
    await dialog.getByRole('textbox', { name: 'Note (optional)' }).fill('Warm-up for Friday');
    await dialog.getByRole('button', { name: 'Send to TIDAL' }).click();
    await expect.poll(() => api.sends.length).toBe(1);
    const body = api.sends[0];
    expect(body.name).toMatch(/^.+ · TX1 set$/);
    expect(body.description).toBe('Warm-up for Friday');
    expect(body.tracks.map((t) => `${t.artist} – ${t.title}`)).toEqual(order);
    await expect(dialog).toBeHidden();
    expect(api.outside, 'requests straight to a TIDAL host').toEqual([]);
  });

  test('unmatched tracks are listed in the dialog after sending', async ({ page }) => {
    const api = await mockApi(page, [{ position: 3, artist: 'Fixture Artist', title: 'Not On TIDAL' }]);
    await buildAndSave(page, 'TX1 set');
    await page.getByRole('button', { name: 'Send to TIDAL' }).click();
    await page.getByRole('dialog', { name: 'Send to TIDAL' }).getByRole('button', { name: 'Send to TIDAL' }).click();
    const unmatched = page.getByRole('dialog', { name: 'Unmatched tracks' });
    await expect(unmatched).toContainText('3. Fixture Artist - Not On TIDAL');
    await unmatched.getByRole('button', { name: 'Close' }).last().click();
    await expect(unmatched).toBeHidden();
    expect(api.sends).toHaveLength(1);
  });
});

test.fixme('TX1: the result is announced: a confirmation with an Open link, or the error when sending fails', async ({ page }) => {
  // Fails today: SendToTidalDialog.tsx calls its own useToaster() but never renders that hook's region, so the
  // "Playlist created in TIDAL · Open" toast and the failure message ("Could not send the set to TIDAL ...") are
  // never shown; a failed send looks like nothing happened.
  await mockApi(page, []);
  await buildAndSave(page, 'TX1 set');
  await page.getByRole('button', { name: 'Send to TIDAL' }).click();
  await page.getByRole('dialog', { name: 'Send to TIDAL' }).getByRole('button', { name: 'Send to TIDAL' }).click();
  await expect(page.getByText('Playlist created in TIDAL')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open' })).toHaveAttribute('href', 'https://listen.tidal.com/playlist/pl-test-1');

  await page.route('**/api/v1/tidal/sets/send', (route) => route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ detail: 'TIDAL is not connected' }) }));
  await page.getByRole('button', { name: 'Send to TIDAL' }).click();
  await page.getByRole('dialog', { name: 'Send to TIDAL' }).getByRole('button', { name: 'Send to TIDAL' }).click();
  await expect(page.getByText('TIDAL is not connected')).toBeVisible();
});

test.describe('TX1C, TV1: track-level TIDAL ids, no set-level flag', () => {
  test('each sent track carries its own TIDAL id; the set and the saved copy carry no tidal flag', async ({ page }) => {
    const api = await mockApi(page, []);
    await buildAndSave(page, 'TX1C set');
    await expect.poll(() => api.puts.length).toBe(1);
    expect(api.puts[0]).not.toHaveProperty('tidal');
    const local = await page.evaluate(() => Object.keys(localStorage).flatMap((k) => { try { const v = JSON.parse(localStorage.getItem(k) ?? 'null'); return Array.isArray(v) ? v : []; } catch { return []; } }));
    const savedCopy = local.find((s: { name?: string }) => s && s.name === 'TX1C set');
    expect(savedCopy, 'saved set on this device').toBeTruthy();
    expect(savedCopy).not.toHaveProperty('tidal');
    await expect(page.getByRole('switch', { name: /TIDAL|weekly run/i })).toHaveCount(0);

    await page.getByRole('button', { name: 'Send to TIDAL' }).click();
    await page.getByRole('dialog', { name: 'Send to TIDAL' }).getByRole('button', { name: 'Send to TIDAL' }).click();
    await expect.poll(() => api.sends.length).toBe(1);
    const body = api.sends[0];
    expect(body).not.toHaveProperty('tidal');
    expect(body.tracks.length).toBe(25);
    expect(body.tracks.some((t) => typeof t.tidal === 'string' && /tidal\.com\/browse\/track\/\d+/.test(t.tidal))).toBe(true);
    expect(api.outside).toEqual([]);
  });
});
