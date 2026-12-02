import { test as base, expect, type Page } from '@playwright/test';
import { useLibraryFixture } from './libraryApi';

// See ADR-073: fail every E2E test on any console error or uncaught page error
export const test = base.extend<{ consoleErrors: string[], withLibraryApi: void }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`console: ${msg.text()} (${msg.location().url})`);
      });
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      await use(errors);
      expect(errors, 'console errors and uncaught page errors').toEqual([]);
    },
    { auto: true },
  ],
  withLibraryApi: async ({ page }, use) => {
    await useLibraryFixture(page);
    await use();
  },
});

export { expect };

export const SHELL_ROUTES = ['/', '/graph', '/library', '/sets', '/paths', '/harmony', '/sources/targets', '/pipeline', '/settings'];

export async function openRoute(page: Page, route: string) {
  const response = await page.goto(route);
  expect(response?.status(), `HTTP status of ${route}`).toBe(200);
  await expect(page.locator('main#main')).toBeVisible();
  await expect(page.locator('main#main[aria-busy="true"]')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
}
