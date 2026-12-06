/**
 * Feature check WQ00140 (FL2, FL3): "Suggest next" transition suggestions on /sets and saved crate
 * filter presets on /library (save, apply, delete).
 *
 * API responses come from test fixtures through page.route (fixtures live only in this test code).
 * The e2e rebuild task re-runs this spec against the live stack.
 */
import { readFileSync } from 'fs';
import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures';
import { useLibraryFixture as installLibraryFixture } from '../libraryApi';

const library = JSON.parse(readFileSync(new URL('../data/library.fixture.json', import.meta.url), 'utf-8'));

/** Test data: three library tracks get a key and BPM (the shared fixture has none). */
const A = { id: 'h:b47b2982b692', a: '3.14 (AR)', t: 'My Type of House', k: '8A', bpm: 124, e: 6 };
const B = { id: 'h:f97e40ba9dcb', a: 'Adam Ten', t: 'I Never Knew', k: '9A', bpm: 125, e: 6 }; // +1 key, +0.8% BPM
const C = { id: 'h:8e0a7ed0f941', a: 'Adrian V', t: 'Out Of Touch', k: '3B', bpm: 124, e: 6 }; // key clash with 8A

async function mockKeyedLibrary(page: Page) {
  await page.route('**/api/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await installLibraryFixture(page);
  const keyed = { ...library, tracks: library.tracks.map((t: { id: string }) => {
    const over = [A, B, C].find((x) => x.id === t.id);
    return over ? { ...t, k: over.k, bpm: over.bpm, e: over.e } : t;
  }) };
  await page.route('**/api/v1/library/search**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(keyed.tracks) }));
}

/** Start /sets with track A alone in slot 1 (the draft autosave the page reads, sn-set-draft). */
async function openSetWithA(page: Page) {
  await page.goto('/sets');
  await page.evaluate((id) => localStorage.setItem('sn-set-draft', JSON.stringify({ id: null, name: 'FL2 check', slots: [{ id, lock: false, tgt: 6 }], seed: 1 })), A.id);
  await page.reload();
  await expect(page.getByRole('listitem', { name: `Slot 1: ${A.a} – ${A.t}` })).toBeVisible();
}

test.describe('FL2: Suggest next on /sets', () => {
  test('lists a harmonically compatible crate track and leaves out a key clash', async ({ page }) => {
    await mockKeyedLibrary(page);
    await openSetWithA(page);
    await page.getByRole('button', { name: 'Suggest next' }).click();
    await expect(page.getByText(`Suggestions to follow ${A.a} – ${A.t}:`)).toBeVisible();
    await expect(page.getByRole('button', { name: `Append ${B.a} – ${B.t}` })).toBeVisible();
    await expect(page.getByRole('button', { name: `Append ${B.a} – ${B.t}` })).toContainText('Key match 9A');
    await expect(page.getByRole('button', { name: `Append ${C.a} – ${C.t}` })).toHaveCount(0);
  });

  test('clicking a suggestion adds it to slot 2', async ({ page }) => {
    await mockKeyedLibrary(page);
    await openSetWithA(page);
    await page.getByRole('button', { name: 'Suggest next' }).click();
    await page.getByRole('button', { name: `Append ${B.a} – ${B.t}` }).click();
    await expect(page.getByRole('listitem', { name: `Slot 2: ${B.a} – ${B.t}` })).toBeVisible();
    await expect(page.getByText(`Suggestions to follow ${A.a} – ${A.t}:`)).toHaveCount(0);
  });

  test.fixme('lists only tracks with a known compatible key', async ({ page }) => {
    // Fails today: findCompatibleTracks (features/setBuilder/transitions.ts) accepts keyMove's "key ?" score 0.3 for a
    // track with no key, so keyless tracks are listed with the badge "Key match null".
    await mockKeyedLibrary(page);
    await openSetWithA(page);
    await page.getByRole('button', { name: 'Suggest next' }).click();
    await expect(page.getByRole('button', { name: /^Append / })).toHaveCount(1);
    await expect(page.getByText('Key match null')).toHaveCount(0);
  });
});

const rail = (page: Page) => page.getByRole('complementary', { name: 'Filters' });
const count = (page: Page) => rail(page).getByRole('status');

test.describe('FL3: crate filter presets on /library', () => {
  test('save a preset, reset the filters, apply the preset, then delete it', async ({ page }) => {
    await page.route('**/api/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await installLibraryFixture(page);
    await page.goto('/library');
    const presets = rail(page).getByRole('group', { name: 'Presets' });
    await expect(count(page)).toHaveText('294 of 294 tracks');
    await expect(presets.getByRole('button', { name: 'Save current filters' })).toBeDisabled();

    await rail(page).getByRole('button', { name: /^(✓ )?House , \d+ tracks$/ }).click();
    await expect(count(page)).toHaveText('94 of 294 tracks');
    await presets.getByRole('button', { name: 'Save current filters' }).click();
    const dialog = page.getByRole('dialog', { name: 'Save preset' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Save preset' })).toBeDisabled();
    await dialog.getByRole('textbox', { name: 'Preset name' }).fill('Warmup');
    await dialog.getByRole('button', { name: 'Save preset' }).click();
    await expect(dialog).toBeHidden();
    const chip = presets.getByRole('button', { name: /^(✓ )?Warmup$/ });
    await expect(chip).toBeVisible();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');

    await rail(page).getByRole('button', { name: /^(✓ )?House , \d+ tracks$/ }).click();
    await expect(count(page)).toHaveText('294 of 294 tracks');
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
    await chip.click();
    await expect(count(page)).toHaveText('94 of 294 tracks');
    await expect(chip).toHaveAttribute('aria-pressed', 'true');

    await page.reload();
    await expect(presets.getByRole('button', { name: /^(✓ )?Warmup$/ })).toBeVisible();
    await presets.getByRole('button', { name: 'Delete preset Warmup' }).click();
    await expect(presets.getByRole('button', { name: /^(✓ )?Warmup$/ })).toHaveCount(0);
  });
});
