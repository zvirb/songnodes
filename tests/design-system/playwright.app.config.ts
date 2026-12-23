import * as path from 'node:path';
import { createRequire } from 'node:module';

const APP_ROOT = path.resolve(process.env.SN_APP_ROOT || path.join(__dirname, '..', '..'));
const FRONTEND_DIR = path.join(APP_ROOT, 'frontend');
const req = createRequire(path.join(FRONTEND_DIR, 'package.json'));
const { defineConfig, devices } = req('@playwright/test');

const port = Number(process.env.SN_APP_PORT || '3167');
const baseURL = process.env.PLAYWRIGHT_BASE_URL || `http://127.0.0.1:${port}`;
const executablePath = process.env.PW_CHROMIUM || undefined;

export default defineConfig({
  testDir: __dirname,
  testMatch: 'app-rule-checks.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: 45_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  outputDir: path.join(FRONTEND_DIR, 'test-results', 'ds-app-artifacts'),
  use: {
    baseURL,
    locale: 'en-AU',
    timezoneId: 'Australia/Melbourne',
    viewport: { width: 1440, height: 900 },
    trace: 'off',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        launchOptions: executablePath ? { executablePath } : {},
      },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: `npx vite --host 127.0.0.1 --port ${port} --strictPort`,
        cwd: FRONTEND_DIR,
        url: baseURL,
        reuseExistingServer: false,
        timeout: 120_000,
      },
});
