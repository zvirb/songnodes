/**
 * Feature check WQ03096 (SR5b; SUG-001, RAC-069, RAC-071): set slots show Remove from the set as an icon action
 * with a Tooltip and Replace…, Find similar tracks and Copy artist and title in a kebab; removing a slot acts at once
 * with Undo.
 *
 * API responses come from test fixtures through page.route (fixtures live only in this test code).
 * The e2e rebuild task re-runs this spec against the live stack.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures';
import { useLibraryFixture as installLibraryFixture } from '../libraryApi';

async function openBuiltSet(page: Page) {
  await page.route('**/api/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await installLibraryFixture(page);
  await page.goto('/sets');
  await page.getByRole('button', { name: 'Build set' }).first().click();
  await expect(page.getByRole('list', { name: 'Running order, New set' }).getByRole('listitem', { name: /^Slot 1: / })).toBeVisible();
}

const slotLabel = async (page: Page, n: number) =>
  (await page.getByRole('listitem', { name: new RegExp(`^Slot ${n}: `) }).getAttribute('aria-label')) ?? '';

test.describe('SR5b: set slot row actions', () => {
  test('Remove from the set acts at once and Undo puts the track back', async ({ page }) => {
    await openBuiltSet(page);
    const first = (await slotLabel(page, 1)).replace(/^Slot 1: /, '');
    const slot = page.getByRole('listitem', { name: /^Slot 1: / });
    await slot.getByRole('button', { name: `Remove from the set: ${first}` }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await slotLabel(page, 1)).not.toBe(`Slot 1: ${first}`);
    await page.getByRole('button', { name: 'Undo' }).click();
    expect(await slotLabel(page, 1)).toBe(`Slot 1: ${first}`);
  });

  test('the slot kebab holds Replace…, Find similar tracks and Copy artist and title', async ({ page }) => {
    await openBuiltSet(page);
    const first = (await slotLabel(page, 1)).replace(/^Slot 1: /, '');
    const slot = page.getByRole('listitem', { name: /^Slot 1: / });
    await slot.getByRole('button', { name: `More actions for ${first}` }).click();
    const menu = page.getByRole('menu').filter({ visible: true });
    await expect(menu.getByRole('menuitem')).toHaveText(['Replace…', 'Find similar tracks', 'Copy artist and title']);
    await menu.getByRole('menuitem', { name: 'Find similar tracks' }).click();
    await expect(page.locator('.sn-set-slot__spares-label')).toHaveText(new RegExp(`^(Tracks similar to|No tracks in this pool mix well with) `));
    await expect(page.locator('.sn-set-slot__spares-label')).toContainText(first);
  });

  test('a locked slot cannot be removed', async ({ page }) => {
    await openBuiltSet(page);
    const first = (await slotLabel(page, 1)).replace(/^Slot 1: /, '');
    const slot = page.getByRole('listitem', { name: /^Slot 1: / });
    await slot.getByRole('button', { name: 'Lock slot 1' }).click();
    const rm = page.getByRole('listitem', { name: /^Slot 1: / }).getByRole('button', { name: `Remove from the set: ${first}` });
    await expect(rm).toHaveAttribute('aria-disabled', 'true');
    await rm.click({ force: true });
    expect(await slotLabel(page, 1)).toBe(`Slot 1: ${first}, locked`);
  });
});
