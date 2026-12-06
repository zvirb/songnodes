/**
 * Feature check WQ00147 (P3, LY1, NV1, SEC6A, SEC6B; AK1's page part): the AI setlists import page at
 * /sources/import. Reached from Sources; the prompt is built from the catalog; a pasted or proxied answer is
 * parsed, deduplicated and imported; AI calls go only through the SongNodes proxy (no browser-held keys).
 *
 * API responses come from test fixtures through page.route (fixtures live only in this test code).
 * The e2e rebuild task re-runs this spec against the live stack; the real provider answer (SEC6A on the
 * server with a saved key) is not checked here.
 */
import type { Page, Request } from '@playwright/test';
import { test as base, expect, openRoute } from '../fixtures';

/**
 * The shared console-error fixture, with two known causes set aside so the other criteria can be checked:
 * 1. React's nested <p> warning from the import confirmation (AISetlistsPage.tsx:392 puts a <p> inside
 *    ConfirmDialog's own <p>); it has its own test.fixme below and fix record SETLISTS-NESTP.
 * 2. Chromium's "Failed to load resource" line for the 401, 429 and 500 answers these tests return on purpose.
 * Every other console error or page error still fails the test.
 */
const NESTED_P = /cannot be a descendant of <%s>|cannot contain a nested %s/;
const EXPECTED_HTTP = /Failed to load resource: the server responded with a status of (401|429|500) .*\/api\/v1\/(tracks\/import-tracklist|ai\/complete)\)$/;
const test = base.extend<{ consoleErrors: string[] }>({
  // Overrides the shared auto fixture of the same name; it stays automatic.
  consoleErrors: async ({ page }, provide) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const line = `console: ${msg.text()} (${msg.location().url})`;
      if (!NESTED_P.test(msg.text()) && !EXPECTED_HTTP.test(line)) errors.push(line);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    await provide(errors);
    expect(errors, 'console errors and uncaught page errors').toEqual([]);
  },
});

const PROVIDER_HOSTS = /(^|\.)(anthropic\.com|openai\.com|googleapis\.com|generativelanguage\.googleapis\.com)$/;

const track = (position: number, artist: string, title: string) => ({ position, artist, title, mix: null, label: null });
const tracks = (prefix: string) => [1, 2, 3, 4, 5].map((n) => track(n, `${prefix} Artist ${n}`, `${prefix} Title ${n}`));

/** Three setlists: one new, one already in the catalog, one new that the import server will refuse. */
const ANSWER = {
  schema: 'songnodes.setlists.v1',
  setlists: [
    { dj: 'Fixture DJ', event: 'Fixture Festival', date: '2026-08-01', venue: null, genre: 'Techno', source_url: 'https://example.org/set/1', tracks: tracks('New') },
    { dj: 'Catalog DJ', event: 'Catalog Club', date: '2026-07-01', venue: null, genre: 'Techno', source_url: 'https://example.org/set/2', tracks: tracks('Old') },
    { dj: 'Refused DJ', event: 'Refused Rave', date: '2026-06-01', venue: null, genre: 'Techno', source_url: 'https://example.org/set/3', tracks: tracks('Refused') },
  ],
};

interface Api {
  proxied: Record<string, unknown>[];
  imports: Record<string, unknown>[];
  outside: string[];
}

async function mockApi(page: Page, opts: { keys?: { service_name: string }[]; proxy?: (body: Record<string, unknown>) => { status: number; body: unknown } } = {}): Promise<Api> {
  const api: Api = { proxied: [], imports: [], outside: [] };
  page.on('request', (r: Request) => {
    const host = new URL(r.url()).hostname;
    if (PROVIDER_HOSTS.test(host)) api.outside.push(r.url());
  });
  await page.route((url) => url.pathname.startsWith('/api/'), (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.route('**/api/v1/setlists', (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify([{ dj_artist_name: 'Catalog DJ', event_name: 'Catalog Club', set_date: '2026-07-01', setlist_name: 'Catalog DJ @ Catalog Club' }]),
  }));
  await page.route('**/api/v1/api-keys', (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify((opts.keys ?? []).map((k) => ({ ...k, key_name: 'api_key', masked_value: '****abcd', is_valid: true }))),
  }));
  await page.route('**/api/v1/ai/complete', (route) => {
    const body: Record<string, unknown> = route.request().postDataJSON();
    api.proxied.push(body);
    const res = opts.proxy ? opts.proxy(body) : { status: 200, body: { text: JSON.stringify(ANSWER), provider: body.provider, model: body.model } };
    return route.fulfill({ status: res.status, contentType: 'application/json', body: JSON.stringify(res.body) });
  });
  await page.route('**/api/v1/tracks/import-tracklist', (route) => {
    const body: Record<string, unknown> = route.request().postDataJSON();
    api.imports.push(body);
    if (body.dj_artist === 'Refused DJ') return route.fulfill({ status: 500, contentType: 'application/json', body: '{"detail":"database unavailable"}' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"replayed":false}' });
  });
  return api;
}

const setAIConfig = (page: Page, preferredProvider: string) =>
  page.addInitScript((p) => {
    localStorage.setItem('songnodes_ai_key_config', JSON.stringify({ preferredProvider: p, claudeStatus: 'valid', openaiStatus: 'unconfigured', geminiStatus: 'valid' }));
    localStorage.setItem('songnodes_ai_keys_server_v1', '1');
  }, preferredProvider);

test.describe('P3, NV1: the page is reachable', () => {
  test('Sources links to the import page, which opens with Sources current in the drawer', async ({ page }) => {
    await mockApi(page);
    await openRoute(page, '/sources/targets');
    const link = page.getByRole('link', { name: 'Import a tracklist with AI' });
    await expect(link).toHaveAttribute('href', '/sources/import');
    await link.click();
    await expect(page).toHaveURL(/\/sources\/import$/);
    await expect(page.getByRole('heading', { name: 'Import tracklist', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', /^\/sources/);
  });

  test('Home: the Sources card names imports and AI setlists, the Pipeline card no longer says not connected', async ({ page }) => {
    await mockApi(page);
    await openRoute(page, '/');
    const main = page.locator('main#main');
    await expect(main).toContainText('Target tracks, tracklist imports and AI setlists.');
    await expect(main).toContainText('Queue scrapes and watch jobs, workers and the medallion stages live.');
    await expect(main).not.toContainText(/not connected/i);
  });
});

test.describe('Copy prompt, paste, review and import', () => {
  test('the prompt carries the parameters and excludes catalog setlists', async ({ page }) => {
    await mockApi(page);
    await openRoute(page, '/sources/import');
    await page.getByRole('textbox', { name: 'Genre / style' }).fill('Melodic techno');
    await page.getByRole('textbox', { name: 'DJs or events' }).fill('Dekmantel');
    const prompt = page.getByRole('region', { name: 'Generated prompt' });
    await expect(prompt).toContainText('Melodic techno');
    await expect(prompt).toContainText('Dekmantel');
    await expect(prompt).toContainText('Catalog DJ @ Catalog Club (2026-07-01)');
    await expect(prompt).toContainText('songnodes.setlists.v1');
  });

  test('a pasted answer is reviewed, the catalog setlist excluded, and only accepted imports enter the ledger', async ({ page }) => {
    const api = await mockApi(page);
    await openRoute(page, '/sources/import');
    await page.getByRole('textbox', { name: '2. Paste result' }).fill(`Here you go:\n${JSON.stringify(ANSWER)}`);
    await page.getByRole('button', { name: 'Review data' }).click();

    const summary = page.locator('.sn-card').filter({ has: page.getByRole('heading', { name: 'Review Summary' }) });
    await expect(summary.locator('.sn-figure-tile').filter({ hasText: 'New setlists' })).toContainText('2');
    await expect(summary.locator('.sn-figure-tile').filter({ hasText: 'Excluded' })).toContainText('1');
    await expect(summary).toContainText('Catalog DJ @ Catalog Club (2026-07-01) — Already in catalog.');
    await expect(summary.getByRole('table', { name: /Tracks for Fixture DJ @ Fixture Festival/ })).toBeVisible();

    await summary.getByRole('button', { name: 'Load 2 new setlists' }).click();
    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toContainText('Import 2 setlist(s)?');
    await confirm.getByRole('button', { name: 'Import setlists' }).click();

    await expect(summary.getByRole('status').filter({ hasText: 'Import complete' })).toContainText('1 created, 0 replayed, 1 failed.');
    expect(api.imports.map((b) => b.dj_artist)).toEqual(['Fixture DJ', 'Refused DJ']);
    expect(api.imports[0].tracks).toHaveLength(5);
    const ledger = await page.evaluate(() => JSON.parse(localStorage.getItem('songnodes_ai_setlists_ledger') || '[]'));
    expect(ledger).toEqual(['Fixture DJ @ Fixture Festival (2026-08-01)']);

    await summary.getByRole('button', { name: 'Retry Failed Imports' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Retry imports' }).click();
    await expect.poll(() => api.imports.length).toBe(3);
    expect(api.imports[2].dj_artist).toBe('Refused DJ');
  });

  test('a malformed answer shows the validation errors and no review', async ({ page }) => {
    await mockApi(page);
    await openRoute(page, '/sources/import');
    await page.getByRole('textbox', { name: '2. Paste result' }).fill('{"schema":"something-else","setlists":[]}');
    await page.getByRole('button', { name: 'Review data' }).click();
    await expect(page.locator('main#main')).toContainText('Missing or invalid schema version. Expected songnodes.setlists.v1.');
    await expect(page.getByRole('heading', { name: 'Review Summary' })).toHaveCount(0);
  });
});

test.describe('SEC6A, SEC6B, AK1: AI calls go through the SongNodes proxy', () => {
  test('Use API starts with the preferred provider, sends web search for Gemini, and never calls a provider host', async ({ page }) => {
    await setAIConfig(page, 'gemini');
    const api = await mockApi(page, { keys: [{ service_name: 'anthropic' }, { service_name: 'google' }] });
    await openRoute(page, '/sources/import');
    await page.getByRole('tab', { name: 'Use API' }).click();
    const provider = page.getByRole('combobox', { name: 'Provider' });
    await expect(provider).toHaveValue('gemini');
    await expect(provider.locator('option')).toHaveText(['Claude', 'Gemini']);
    await expect(page.getByRole('checkbox', { name: 'Enable Web Search' })).toBeChecked();
    await page.getByRole('button', { name: 'Run Search' }).click();

    await expect(page.getByRole('heading', { name: 'Review Summary' })).toBeVisible();
    expect(api.proxied).toHaveLength(1);
    expect(api.proxied[0]).toMatchObject({ provider: 'gemini', web_search: true });
    expect(String(api.proxied[0].prompt)).toContain('songnodes.setlists.v1');
    expect(JSON.stringify(api.proxied[0])).not.toMatch(/api[_-]?key|AIza|sk-ant-/i);

    await provider.selectOption('claude');
    await expect(page.getByRole('checkbox', { name: 'Enable Web Search' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Run Search' }).click();
    await expect.poll(() => api.proxied.length).toBe(2);
    expect(api.proxied[1]).toMatchObject({ provider: 'claude', web_search: false });
    expect(api.outside, 'requests straight to a provider host').toEqual([]);
  });

  test('proxy errors become plain messages that point to Settings', async ({ page }) => {
    await setAIConfig(page, 'claude');
    let status = 401;
    await mockApi(page, { keys: [{ service_name: 'anthropic' }], proxy: () => ({ status, body: { detail: 'Upstream authentication failed' } }) });
    await openRoute(page, '/sources/import');
    await page.getByRole('tab', { name: 'Use API' }).click();
    await page.getByRole('button', { name: 'Run Search' }).click();
    await expect(page.locator('main#main')).toContainText('No working Claude key is saved. Add or check it in Settings.');
    status = 429;
    await page.getByRole('button', { name: 'Run Search' }).click();
    await expect(page.locator('main#main')).toContainText('Claude is limiting requests right now. Wait a minute and try again.');
  });

  test('with no provider key saved, the page says so and links to Settings', async ({ page }) => {
    await mockApi(page, { keys: [] });
    await openRoute(page, '/sources/import');
    await page.getByRole('tab', { name: 'Use API' }).click();
    await expect(page.locator('main#main')).toContainText('No AI providers configured.');
    await expect(page.getByRole('link', { name: 'Add keys in Settings' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Run Search' })).toHaveCount(0);
  });

  test.fixme('AK1: "Add keys in Settings" opens a page where an AI key can be saved', async ({ page }) => {
    // AISetlistsPage.tsx:255 links to /settings/api-keys, which is not a setting id (SettingsPage.tsx SETTINGS_LIST):
    // the link lands on "Setting not found". Fix record AK1-LINK in tests/feature-checks/FC-ai-setlists.md.
    await mockApi(page, { keys: [] });
    await openRoute(page, '/sources/import');
    await page.getByRole('tab', { name: 'Use API' }).click();
    // The link opens Settings in a new tab (design-system sourceLink for another module); follow its address here.
    const href = await page.getByRole('link', { name: 'Add keys in Settings' }).getAttribute('href');
    await openRoute(page, href ?? '/missing-href');
    await expect(page.getByRole('heading', { level: 1 })).not.toContainText('Setting not found');
    await expect(page.getByRole('textbox', { name: /API key/ }).first()).toBeVisible();
  });
});

test.fixme('the page loads without console errors (no <p> inside the confirmation <p>)', async ({ page }) => {
  // AISetlistsPage.tsx:392 passes <p className="body"> as ConfirmDialog children, and ConfirmDialog wraps
  // children in <p className="sn-confirm-dialog__text"> (components/ds/index.tsx:1313), so React logs a nesting
  // error on every visit. Fix record SETLISTS-NESTP in tests/feature-checks/FC-ai-setlists.md.
  const nested: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error' && NESTED_P.test(msg.text())) nested.push(msg.text()); });
  await mockApi(page);
  await openRoute(page, '/sources/import');
  expect(nested).toEqual([]);
});

test.describe('LY1: layout uses only design-system classes', () => {
  test('every sn-* class on the reviewed page is defined by the design-system stylesheets', async ({ page }) => {
    await mockApi(page);
    await openRoute(page, '/sources/import');
    await page.getByRole('textbox', { name: '2. Paste result' }).fill(JSON.stringify(ANSWER));
    await page.getByRole('button', { name: 'Review data' }).click();
    await expect(page.getByRole('heading', { name: 'Review Summary' })).toBeVisible();
    const undefinedClasses = await page.evaluate(() => {
      const defined = new Set<string>();
      const walk = (rules: CSSRuleList) => {
        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSStyleRule) for (const m of rule.selectorText.matchAll(/\.(sn-[\w-]+)/g)) defined.add(m[1]);
          if (rule instanceof CSSGroupingRule) walk(rule.cssRules);
        }
      };
      for (const sheet of Array.from(document.styleSheets)) { try { walk(sheet.cssRules); } catch { /* cross-origin sheet */ } }
      const used = new Set<string>();
      document.querySelectorAll('main#main [class]').forEach((el) => el.classList.forEach((c) => { if (c.startsWith('sn-')) used.add(c); }));
      return [...used].filter((c) => !defined.has(c));
    });
    expect(undefinedClasses).toEqual([]);
  });
});
