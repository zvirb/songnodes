/**
 * Feature check WQ00156 (ST1, AK1, SEC5): settings cards by kind, AI keys saved on the server, and how the
 * Settings page behaves when the REST API asks for its token (SONGNODES_API_TOKEN set on the server).
 *
 * API responses come from test fixtures through page.route (fixtures live only in this test code).
 * The e2e rebuild task re-runs this spec against the live stack; `SELECT service_name FROM api_keys` (AK1's
 * database half) and the server-side token check (tests/feature_checks/test_api-auth.py) are not browser checks.
 */
import type { Page } from '@playwright/test';
import { test as base, expect, openRoute } from '../fixtures';

/** Chromium logs a "Failed to load resource" line for the 401 and 500 answers these tests return on purpose. */
const EXPECTED_HTTP = /Failed to load resource: the server responded with a status of (401|500) .*\/api\/v1\/api-keys(\/requirements)?\)$/;
const test = base.extend<{ consoleErrors: string[] }>({
  // Overrides the shared auto fixture of the same name; it stays automatic.
  consoleErrors: async ({ page }, provide) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const line = `console: ${msg.text()} (${msg.location().url})`;
      if (!EXPECTED_HTTP.test(line)) errors.push(line);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    await provide(errors);
    expect(errors, 'console errors and uncaught page errors').toEqual([]);
  },
});

const REQUIREMENTS = [
  ['spotify', 'client_id', 'Spotify client ID', 1],
  ['spotify', 'client_secret', 'Spotify client secret', 2],
  ['discogs', 'token', 'Discogs token', 3],
  ['lastfm', 'api_key', 'Last.fm API key', 4],
  ['beatport', 'api_key', 'Beatport API key', 5],
  ['1001tracklists', 'username', '1001Tracklists username', 6],
  ['getsongbpm', 'api_key', 'GetSongBPM API key', 7],
].map(([service_name, key_name, display_name, display_order]) => ({
  service_name, key_name, display_name, display_order,
  description: `${display_name} for the enrichment scraper.`, required: false, documentation_url: 'https://example.org/docs',
}));

interface Api { saves: Record<string, unknown>[]; tokenHeaders: string[] }

async function mockApi(page: Page, opts: { status?: number; listStatus?: number } = {}): Promise<Api> {
  const api: Api = { saves: [], tokenHeaders: [] };
  const stored: Record<string, unknown>[] = [];
  page.on('request', (r) => {
    const h = r.headers();
    if (new URL(r.url()).pathname.startsWith('/api/') && (h['x-api-token'] || (h.authorization ?? '').startsWith('Bearer '))) api.tokenHeaders.push(r.url());
  });
  await page.route((url) => url.pathname.startsWith('/api/'), (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.route('**/api/v1/api-keys/requirements', (route) => opts.listStatus
    ? route.fulfill({ status: opts.listStatus, contentType: 'application/json', body: '{"detail":"Unauthorized"}' })
    : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(REQUIREMENTS) }));
  await page.route('**/api/v1/api-keys', (route) => {
    const req = route.request();
    if (req.method() === 'POST') {
      const body: Record<string, string> = req.postDataJSON();
      api.saves.push(body);
      if (opts.status && opts.status !== 200) {
        return route.fulfill({ status: opts.status, contentType: 'application/json', body: JSON.stringify({ detail: opts.status === 401 ? 'Unauthorized' : 'Could not store the key' }) });
      }
      const row = { id: String(stored.length + 1), service_name: body.service_name, key_name: body.key_name, masked_value: `${body.key_value.slice(0, 4)}****${body.key_value.slice(-4)}`, description: null, is_valid: null, last_tested_at: null, test_error: null, created_at: '2026-12-05T00:00:00Z', updated_at: '2026-12-05T00:00:00Z' };
      stored.push(row);
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(row) });
    }
    if (opts.listStatus) return route.fulfill({ status: opts.listStatus, contentType: 'application/json', body: '{"detail":"Unauthorized"}' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(stored) });
  });
  return api;
}

const card = (page: Page, title: string) =>
  page.locator('main#main .sn-card').filter({ has: page.getByRole('heading', { name: title, exact: true }) });

const localStorageText = (page: Page) => page.evaluate(() => Object.keys(localStorage).map((k) => `${k}=${localStorage.getItem(k)}`).join('\n'));

test.describe('ST1: settings cards by kind', () => {
  test('one card per service, coloured by kind, in group order; Beatport and the API status claim are gone', async ({ page }) => {
    await mockApi(page);
    await openRoute(page, '/settings');
    for (const title of ['Spotify API keys', 'Discogs API keys', 'Last.fm API keys', 'GetSongBPM API keys', '1001Tracklists API keys']) {
      await expect(card(page, title), title).toHaveCount(1);
    }
    await expect(page.locator('main#main')).not.toContainText('Beatport');
    await expect(page.locator('main#main')).not.toContainText('API status');

    await expect(card(page, 'Anthropic (Claude) API key')).toHaveClass(/sn-card--tonal/);
    await expect(card(page, 'Anthropic (Claude) API key')).toHaveClass(/sn-m-paths/);
    await expect(card(page, 'Discogs API keys')).toHaveClass(/sn-m-paths/);
    await expect(card(page, 'Theme')).toHaveClass(/sn-m-harmony/);
    await expect(card(page, 'Motion')).toHaveClass(/sn-m-harmony/);
    await expect(card(page, 'Single-key shortcuts')).toHaveClass(/sn-m-harmony/);
    await expect(card(page, '1001Tracklists API keys')).toHaveClass(/sn-m-library/);
    await expect(card(page, 'TIDAL connection')).toHaveClass(/sn-m-library/);
    await expect(card(page, 'Saved data and credentials')).toHaveClass(/sn-m-library/);
    const about = card(page, 'About SongNodes');
    await expect(about).not.toHaveClass(/sn-card--tonal|sn-m-/);
    await expect(about).toContainText('Design system version, locale, time zone and API address.');

    // Group rank of each card in page order: API keys (paths) 1, colour and size (harmony) 2, logins (library) 3, About 4
    const ranks = await page.locator('main#main .sn-card').evaluateAll((els) => els.map((el) =>
      el.classList.contains('sn-m-paths') ? 1 : el.classList.contains('sn-m-harmony') ? 2 : el.classList.contains('sn-m-library') ? 3 : 4));
    expect(ranks.every((r, i) => i === 0 || ranks[i - 1] <= r), `card order by group: ${ranks.join(' ')}`).toBe(true);
  });

  test('card leads are the sentence-case group names', async ({ page }) => {
    await mockApi(page);
    await openRoute(page, '/settings');
    const leads = new Set(await page.locator('main#main .sn-card__eyebrow').allTextContents());
    expect(leads).toEqual(new Set(['AI assistants', 'Accessibility', 'Appearance', 'Music services', 'Pipeline services', 'Storage and reset', 'System information']));
  });

  test('a service card opens a page for that service alone; the combined page still lists every visible service', async ({ page }) => {
    await mockApi(page);
    await openRoute(page, '/settings');
    await card(page, 'Discogs API keys').getByRole('link', { name: 'Open setting page →' }).click();
    await expect(page).toHaveURL(/\/settings\/service-discogs$/);
    const main = page.locator('main#main');
    await expect(main.getByRole('textbox', { name: 'Discogs token' })).toBeVisible();
    await expect(main.getByRole('textbox')).toHaveCount(1);

    await openRoute(page, '/settings/scraper-keys');
    for (const label of ['Spotify client ID', 'Discogs token', 'Last.fm API key', '1001Tracklists username', 'GetSongBPM API key']) {
      await expect(main.getByRole('textbox', { name: label })).toBeVisible();
    }
    await expect(main).not.toContainText('Beatport');
    await openRoute(page, '/settings/service-beatport');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Setting not found');
  });

  test('search finds a service card by its name', async ({ page }) => {
    await mockApi(page);
    await openRoute(page, '/settings');
    await page.getByRole('searchbox', { name: 'Search settings and preferences' }).fill('discogs');
    await expect(page.locator('main#main .sn-card')).toHaveCount(1);
    await expect(card(page, 'Discogs API keys')).toBeVisible();
  });
});

test.describe('AK1: AI keys are saved on the server, never in the browser', () => {
  for (const [settingId, label, service, key] of [
    ['anthropic-api-key', 'Anthropic (Claude) API key', 'anthropic', 'sk-ant-fixture-key-0001-wxyz'],
    ['openai-api-key', 'OpenAI API key', 'openai', 'sk-fixture-openai-key-0002-wxyz'],
    ['gemini-api-key', 'Google (Gemini) API key', 'google', 'AIzaFixtureGeminiKey0003wxyz'],
  ] as const) {
    test(`${label}: saved under ${service}/api_key; only the mask stays on this device`, async ({ page }) => {
      const api = await mockApi(page);
      await openRoute(page, `/settings/${settingId}`);
      await page.getByRole('textbox', { name: label }).fill(key);
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await expect.poll(() => api.saves.length).toBe(1);
      expect(api.saves[0]).toEqual({ service_name: service, key_name: 'api_key', key_value: key });
      const main = page.locator('main#main');
      await expect(main.locator('.sn-secret-field__saved code')).toContainText('wxyz');
      await expect(main).not.toContainText(key);
      expect(await localStorageText(page)).not.toContain(key.slice(4, -4));
      await page.reload();
      await expect(page.locator('main#main .sn-secret-field__saved code')).toContainText('wxyz');
    });
  }

  test('raw keys kept by older builds are removed on first read', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.removeItem('songnodes_ai_keys_server_v1');
      localStorage.setItem('songnodes_ai_key_config', JSON.stringify({ preferredProvider: 'claude', claudeApiKey: 'sk-ant-legacy-raw-key-9999', claudeStatus: 'valid' }));
      localStorage.setItem('ai_key_claude', 'sk-ant-legacy-raw-key-9999');
      localStorage.setItem('songnodes_key_openai', 'sk-legacy-raw-openai-9999');
      localStorage.setItem('apiKey_gemini', 'AIzaLegacyRawGemini9999');
    });
    await mockApi(page);
    await openRoute(page, '/settings/anthropic-api-key');
    const stored = await localStorageText(page);
    expect(stored).not.toMatch(/legacy-raw|LegacyRaw/);
    await expect(page.locator('main#main')).not.toContainText('legacy');
  });

  test('a failed server save shows the error and keeps nothing on this device', async ({ page }) => {
    const api = await mockApi(page, { status: 500 });
    await openRoute(page, '/settings/anthropic-api-key');
    await page.getByRole('textbox', { name: 'Anthropic (Claude) API key' }).fill('sk-ant-fixture-key-0001-wxyz');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('main#main .sn-field__error')).toHaveText('Could not store the key');
    expect(api.saves).toHaveLength(1);
    await expect(page.locator('main#main .sn-secret-field__saved')).toHaveCount(0);
    expect(await localStorageText(page)).not.toContain('fixture-key');
  });
});

test.describe('SEC5 from the UI: the server asks for its API token', () => {
  test('a save refused with 401 shows the refusal, stores nothing, and the page never sends a token header', async ({ page }) => {
    const api = await mockApi(page, { status: 401 });
    await openRoute(page, '/settings/openai-api-key');
    await page.getByRole('textbox', { name: 'OpenAI API key' }).fill('sk-fixture-openai-key-0002-wxyz');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('main#main .sn-field__error')).toHaveText('Unauthorized');
    expect(await localStorageText(page)).not.toContain('fixture-openai');
    expect(api.tokenHeaders, 'requests carrying X-API-Token or a Bearer token').toEqual([]);
  });

  test.fixme('when the key list is refused (401), the service keys page says so instead of "no requirements"', async ({ page }) => {
    // SettingsPage.tsx:311-318 ignores a non-OK answer from /api/v1/api-keys/requirements and /api/v1/api-keys,
    // so with SONGNODES_API_TOKEN set the page claims "No scraper API key requirements configured."
    // (SettingsPage.tsx:487), an empty state that is not true (AGENTS.md rule 8). Fix record SEC5-UI401.
    await mockApi(page, { listStatus: 401 });
    await openRoute(page, '/settings/scraper-keys');
    const main = page.locator('main#main');
    await expect(main).not.toContainText('No scraper API key requirements configured.');
    await expect(main).toContainText(/token|not authori[sz]ed|refused/i);
  });
});
