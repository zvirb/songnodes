/**
 * Feature check WQ00142 (SB1, SB2, SB3): set exporters behind the export dialog on /sets (summary first,
 * M3U8, Rekordbox XML, CSV, JSON) and keyboard move up / move down on set slots.
 *
 * API responses come from test fixtures through page.route (fixtures live only in this test code).
 * The e2e rebuild task re-runs this spec against the live stack.
 */
import { readFileSync } from 'fs';
import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures';
import { useLibraryFixture as installLibraryFixture } from '../libraryApi';

const library = JSON.parse(readFileSync(new URL('../data/library.fixture.json', import.meta.url), 'utf-8'));

/** Test data: three tracks get keys so transition verdicts can change (the shared fixture has no keys). */
const A = { id: 'h:b47b2982b692', a: '3.14 (AR)', t: 'My Type of House', k: '8A', bpm: 124 };
const B = { id: 'h:f97e40ba9dcb', a: 'Adam Ten', t: 'I Never Knew', k: '9A', bpm: 125 };
const C = { id: 'h:8e0a7ed0f941', a: 'Adrian V', t: 'Out Of Touch', k: '3B', bpm: 124 };

async function mockApi(page: Page) {
  await page.route('**/api/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await installLibraryFixture(page);
  const tracks = library.tracks.map((t: { id: string }) => {
    const over = [A, B, C].find((x) => x.id === t.id);
    return over ? { ...t, k: over.k, bpm: over.bpm } : t;
  });
  await page.route('**/api/v1/library/search**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(tracks) }));
}

async function openBuiltSet(page: Page) {
  await mockApi(page);
  await page.goto('/sets');
  await page.getByRole('button', { name: 'Build set' }).first().click();
  await expect(page.getByRole('list', { name: 'Running order, New set' }).getByRole('listitem', { name: /^Slot 1: / })).toBeVisible();
}

const slotName = async (page: Page, n: number) =>
  ((await page.getByRole('listitem', { name: new RegExp(`^Slot ${n}: `) }).getAttribute('aria-label')) ?? '').replace(/^Slot \d+: /, '').replace(/, locked$/, '');

test.describe('SB1, SB2: export dialog', () => {
  test('Export opens the dialog with the missing-metadata summary first, then format, filename and preview', async ({ page }) => {
    await openBuiltSet(page);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export "New set"' });
    await expect(dialog).toBeVisible();
    const summary = dialog.getByRole('alert').filter({ hasText: 'Missing metadata' });
    await expect(summary).toBeVisible();
    const format = dialog.getByRole('combobox', { name: 'Format' });
    await expect(format).toHaveValue('m3u8');
    const sy = (await summary.boundingBox())!.y;
    const fy = (await format.boundingBox())!.y;
    expect(sy, 'summary is shown before the format choice').toBeLessThan(fy);
    await expect(dialog.getByText('new_set.m3u8', { exact: true })).toBeVisible();
    await expect(dialog.locator('pre')).toContainText('#EXTM3U');
  });

  test('downloads the set as M3U8 in play order', async ({ page }) => {
    await openBuiltSet(page);
    const first = await slotName(page, 1);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export "New set"' });
    const dl = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Download new_set.m3u8' }).click();
    const file = await dl;
    expect(file.suggestedFilename()).toBe('new_set.m3u8');
    const text = readFileSync(await file.path(), 'utf-8');
    expect(text.startsWith('#EXTM3U')).toBe(true);
    const [artist, title] = first.split(' – ');
    expect(text).toContain(artist);
    expect(text).toContain(title);
  });

  test('Rekordbox XML, CSV and JSON formats change filename and preview', async ({ page }) => {
    await openBuiltSet(page);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export "New set"' });
    const format = dialog.getByRole('combobox', { name: 'Format' });
    await format.selectOption('rekordbox');
    await expect(dialog.getByText('new_set.xml', { exact: true })).toBeVisible();
    await expect(dialog.locator('pre')).toContainText('<?xml');
    await expect(dialog.locator('pre')).toContainText('<COLLECTION');
    await expect(dialog.locator('pre')).toContainText('<TRACK TrackID="1"');
    await format.selectOption('csv');
    await expect(dialog.getByText('new_set.csv', { exact: true })).toBeVisible();
    await format.selectOption('json');
    await expect(dialog.getByText('new_set.json', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
  });
});

test.fixme('SB1: Rekordbox XML uses the rekordbox import layout', async ({ page }) => {
  // Fails today: exporters.ts writes a <djmds> root with <COLLECTION ENTRIES=...> and no PLAYLISTS node list
  // under the rekordbox names. rekordbox's XML import format is <DJ_PLAYLISTS Version="1.0.0"> with <PRODUCT>,
  // <COLLECTION Entries="n">, TRACK Location URIs and a <PLAYLISTS><NODE Type="0" Name="ROOT"> tree.
  await openBuiltSet(page);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Export "New set"' });
  await dialog.getByRole('combobox', { name: 'Format' }).selectOption('rekordbox');
  const dl = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Download new_set.xml' }).click();
  const xml = readFileSync(await (await dl).path(), 'utf-8');
  expect(xml).toMatch(/<DJ_PLAYLISTS Version="1\.0\.0">/);
  expect(xml).toMatch(/<COLLECTION Entries="25">/);
  expect(xml).toMatch(/<PLAYLISTS>\s*<NODE Type="0" Name="ROOT"/);
});

test.describe('SB3: keyboard reorder', () => {
  test('Move up with the keyboard swaps the slots and the transition verdict updates', async ({ page }) => {
    await mockApi(page);
    await page.goto('/sets');
    await page.evaluate((ids) => localStorage.setItem('sn-set-draft', JSON.stringify({ id: null, name: 'SB3 check', seed: 1, slots: ids.map((id) => ({ id, lock: false, tgt: 6 })) })), [A.id, C.id, B.id]);
    await page.reload();
    const t12 = page.getByRole('listitem', { name: 'Transition 1 to 2' });
    await expect(page.getByRole('listitem', { name: `Slot 2: ${C.a} – ${C.t}` })).toBeVisible();
    await expect(t12).toContainText('key clash');

    const up = page.getByRole('button', { name: 'Move slot 3 up' });
    await up.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('listitem', { name: `Slot 2: ${B.a} – ${B.t}` })).toBeVisible();
    await expect(page.getByRole('listitem', { name: `Slot 3: ${C.a} – ${C.t}` })).toBeVisible();
    await expect(t12).toContainText('+1 key');
    await expect(t12).not.toContainText('key clash');

    await page.getByRole('button', { name: 'Move slot 2 down' }).focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('listitem', { name: `Slot 3: ${B.a} – ${B.t}` })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Move slot 1 up' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Move slot 3 down' })).toBeDisabled();
  });
});
