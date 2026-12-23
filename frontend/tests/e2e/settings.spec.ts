import { readFileSync } from 'fs';
import { test, expect, openRoute } from './fixtures';

const DS_VERSION = readFileSync(new URL('../../src/styles/design-system/VERSION', import.meta.url), 'utf-8').trim();


test.beforeEach(async ({ page }) => {
  await openRoute(page, '/settings');
});

test('choosing a theme applies it and survives a reload', async ({ page }) => {
  const themes = page.getByRole('radiogroup', { name: 'Theme' });
  for (const [label, value] of [['Light', 'light'], ['Booth', 'booth'], ['Dark', 'dark']]) {
    await themes.getByRole('radio', { name: label }).click();
    await expect(themes.getByRole('radio', { name: label })).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-theme', value);
    await expect(page.getByRole('status', { name: 'Notifications' })).toContainText(`Theme set to ${label}`);
  }

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(themes.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
});

test('text size and density apply to the document', async ({ page }) => {
  await page.getByRole('radiogroup', { name: 'Text size' }).getByRole('radio', { name: 'Extra large' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-text-size', 'xl');

  await page.getByRole('radiogroup', { name: 'Row density' }).getByRole('radio', { name: 'Compact' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
});

test('arrow keys move through a segmented control', async ({ page }) => {
  const size = page.getByRole('radiogroup', { name: 'Text size' });
  await size.getByRole('radio', { name: 'Medium' }).click();
  await page.keyboard.press('ArrowRight');
  await expect(size.getByRole('radio', { name: 'Large', exact: true })).toHaveAttribute('aria-checked', 'true');
  await expect(size.getByRole('radio', { name: 'Large', exact: true })).toBeFocused();
});

test('motion offers three choices: reduce, full and follow this device', async ({ page }) => {
  await page.getByRole('radio', { name: 'Reduce motion' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
  await page.getByRole('radio', { name: 'Full motion' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
  await page.getByRole('radio', { name: 'Follow this device’s setting' }).check();
  await expect(page.locator('html')).not.toHaveAttribute('data-motion', /.+/);
});

test('single-key shortcuts can be turned off', async ({ page }) => {
  const sw = page.getByRole('switch', { name: 'Single-key shortcuts' });
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('html')).toHaveAttribute('data-single-key', 'off');
});

test('reset restores the defaults', async ({ page }) => {
  await page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: 'Light' }).click();
  await page.getByRole('radiogroup', { name: 'Text size' }).getByRole('radio', { name: 'Extra large' }).click();
  await page.getByRole('button', { name: 'Reset preferences to defaults' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Reset preferences', exact: true }).click();

  await expect(page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: 'System' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radiogroup', { name: 'Text size' }).getByRole('radio', { name: 'Medium' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('html')).not.toHaveAttribute('data-text-size', /./);
  await expect(page.locator('html')).toHaveAttribute('data-density', 'comfortable');
});

test('the About page shows the design-system version and locale', async ({ page }) => {
  await openRoute(page, '/settings/about-system');
  const about = page.locator('main#main');
  await expect(about).toContainText(DS_VERSION);
  await expect(about).toContainText('en-AU');
  await expect(about).toContainText('Australia/Melbourne');
});
