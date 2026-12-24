import * as fs from 'node:fs';
import * as path from 'node:path';
import { createRequire } from 'node:module';
import { runExpects, runStep, variants, type Check } from '../../design-system/tests/rule-engine';

const APP_ROOT = path.resolve(process.env.SN_APP_ROOT || path.join(__dirname, '..', '..'));
const DS_ROOT = path.resolve(process.env.DS_ROOT || path.join(APP_ROOT, 'design-system'));
const FRONTEND_DIR = path.join(APP_ROOT, 'frontend');
const req = createRequire(path.join(FRONTEND_DIR, 'package.json'));
const { test: base, expect } = req('@playwright/test');
const { parse } = req('yaml');

type Rule = { id: string; statement: string; check?: Check };

const THEMES = ['dark', 'light', 'booth'];
const SHELL_ROUTES = ['/', '/graph', '/library', '/sets', '/paths', '/harmony', '/sources/targets', '/pipeline', '/settings'];
const FIXTURE_PATH = path.join(FRONTEND_DIR, 'tests', 'e2e', 'data', 'library.fixture.json');
const LIBRARY_FIXTURE = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));

function loadChecks(dirs: string[]): Record<string, Check> {
  const only = (process.env.CHECKS || '').split(',').filter(Boolean);
  const onlyIds = (process.env.RULE_IDS || '').split(',').filter(Boolean);
  const out: Record<string, Check> = {};
  for (const dir of dirs.filter((d) => fs.existsSync(d))) {
    for (const file of fs.readdirSync(dir).filter((x) => x.endsWith('.yaml')).sort()) {
      if (only.length && !only.some((prefix) => file.startsWith(prefix))) continue;
      const parsed = (parse(fs.readFileSync(path.join(dir, file), 'utf8')) || {}) as Record<string, Check>;
      for (const [id, check] of Object.entries(parsed)) {
        if (onlyIds.length && !onlyIds.includes(id)) continue;
        out[id] = check;
      }
    }
  }
  return out;
}

async function attachStackFixture(page: any): Promise<void> {
  if (process.env.SN_APP_MODE === 'live') return;

  await page.route('**/library.json*', (route: any) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(LIBRARY_FIXTURE) })
  );

  await page.route('**/api/**', (route: any) => {
    const url = new URL(route.request().url());
    const pathname = url.pathname;
    if (pathname === '/api/v1/auth/me') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ authenticated: false, user: null }),
      });
    }
    if (pathname === '/api/v1/library/search') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(LIBRARY_FIXTURE.tracks.slice(0, 50)),
      });
    }
    if (pathname === '/api/v1/library/sets') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    if (pathname === '/api/v1/library/review-queue/count') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ count: 0 }) });
    }
    if (pathname === '/api/v1/library/review-queue') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'X-Total-Count': '0' },
        body: '[]',
      });
    }
    if (pathname === '/api/graph/stats' || pathname === '/api/v1/graph/stats') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          graph_stats: { nodes: { total_nodes: LIBRARY_FIXTURE.tracks.length }, edges: { total_edges: 42, total_occurrences: 84 } },
          database_stats: { total_playlists: 6 },
        }),
      });
    }
    if (pathname === '/api/v1/target-tracks' || pathname === '/api/v1/jobs' || pathname === '/api/v1/api-keys' || pathname === '/api/v1/api-keys/requirements') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
}

const test = base.extend({
  page: async ({ page }: { page: any }, use: (p: any) => Promise<void>) => {
    const errors: string[] = [];
    page.on('console', (msg: any) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err: Error) => errors.push(`pageerror: ${err.message}`));
    await attachStackFixture(page);
    await use(page);
    expect(errors, 'console errors and uncaught page errors').toEqual([]);
  },
});

const checks = loadChecks([path.join(DS_ROOT, 'tests', 'checks'), path.join(APP_ROOT, 'tests', 'design-system', 'checks')]);
const rules: Rule[] = (parse(fs.readFileSync(path.join(DS_ROOT, 'rules', 'rules.yaml'), 'utf8')) as Rule[]).map((r) => ({
  ...r,
  check: checks[r.id],
}));

for (const r of rules.filter((x) => x.check?.layer === 'app')) {
  const c = r.check!;
  const routeList = c.routes === 'all' ? SHELL_ROUTES : c.routes || ['/'];
  for (const route of routeList) {
    for (const v of variants(c, THEMES)) {
      test(`[${r.id}] ${route} ${v.theme} ${v.width}: ${r.statement.slice(0, 80)}`, async ({ page }: { page: any }) => {
        await page.addInitScript((theme: string) => {
          try {
            localStorage.setItem('sn-theme', theme);
          } catch {}
        }, v.theme);
        if (c.reducedMotion) await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.setViewportSize({ width: v.width, height: 900 });
        const response = await page.goto(route);
        expect(response?.status(), `HTTP status of ${route}`).toBe(200);
        await expect(page.locator('main#main')).toBeVisible();
        await expect(page.locator('main#main[aria-busy="true"]')).toHaveCount(0);
        await page.waitForLoadState('networkidle');
        for (const step of c.do || []) await runStep(page, step);
        expect(await runExpects(page, c.expect || []), `${r.id} on ${route}: ${r.statement}`).toEqual([]);
      });
    }
  }
}
