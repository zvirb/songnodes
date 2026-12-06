import { test as base, expect, type Page, type Route } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

export const DS_ROOT = path.resolve(process.env.DS_ROOT || path.join(__dirname, '..'));
export const ORIGIN = 'https://ds.test';
export type Theme = 'dark' | 'light' | 'booth';
export const THEMES: Theme[] = ['dark', 'light', 'booth'];

const TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.ico': 'image/x-icon', '.md': 'text/markdown; charset=utf-8',
};

export const SETTLE_MS: Record<string, number> = { SaveMark: 1500, Outbox: 1500, QuickSave: 1500, Diagnostics: 1500, Skeleton: 1500, LiveChange: 1500, Toast: 800 };

export const EXPECTED_DEMO_ERRORS: Record<string, RegExp[]> = { SaveMark: [/error save-queue: Refused/] };

export function componentNames(): string[] {
  const dir = path.join(DS_ROOT, 'components');
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'preview.html')))
    .map((d) => d.name).sort();
}
export function readDs(rel: string): string { return fs.readFileSync(path.join(DS_ROOT, rel), 'utf8'); }

export function hostHtml(theme: Theme, body = '', head = '', title = 'SongNodes test host'): string {
  return `<!doctype html><html lang="en-AU" data-theme="${theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<link rel="icon" href="data:,"><meta name="sn-page" content="ds-test"><meta name="sn-build" content="test"><title>${title}</title>` +
    `<link rel="stylesheet" href="/ds/tokens.css"><link rel="stylesheet" href="/ds/components/bundle.css"><script src="/ds/components/bundle.js"></script>${head}</head>` +
    `<body style="margin:0;background:var(--bg);color:var(--fg);font-family:var(--font-body)">${body}</body></html>`;
}

export function previewHost(name: string, theme: Theme): string {
  const src = readDs(`components/${name}/preview.html`);
  const headM = /<head[^>]*>([\s\S]*?)<\/head>/i.exec(src);
  const bodyM = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(src);
  const head = (headM ? headM[1] : '').replace(/<meta[^>]*>|<title>[\s\S]*?<\/title>/gi, '');
  const body = bodyM ? bodyM[1] : src.replace(/<!doctype html>|<\/?html[^>]*>|<\/?head>|<\/?body[^>]*>/gi, '');
  return hostHtml(theme, body, `<base href="/ds/components/${name}/">${head}`, `${name} preview`);
}

export async function serveDs(page: Page): Promise<void> {
  await page.route(`${ORIGIN}/**`, async (route: Route) => {
    const url = new URL(route.request().url());
    const p = decodeURIComponent(url.pathname);
    const theme = ((url.searchParams.get('theme') as Theme) || 'dark');
    if (p === '/blank.html') return route.fulfill({ status: 200, contentType: TYPES['.html'], body: hostHtml(theme) });
    const pv = /^\/preview\/([\w-]+)\.html$/.exec(p);
    if (pv) return route.fulfill({ status: 200, contentType: TYPES['.html'], body: previewHost(pv[1], theme) });
    if (p.startsWith('/ds/')) {
      const file = path.resolve(DS_ROOT, '.' + p.slice(3));
      if (file.startsWith(DS_ROOT + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
        return route.fulfill({ status: 200, contentType: TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(file) });
      }
    }
    return route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found: ' + p });
  });
}

export interface ErrorLog {

  readonly list: string[];

  allow(re: RegExp): void;
}

const LOGS = new WeakMap<Page, { list: string[]; allowed: RegExp[] }>();
export const test = base.extend<{ errors: ErrorLog }>({
  page: async ({ page }, use) => {
    const log = { list: [] as string[], allowed: [] as RegExp[] };
    LOGS.set(page, log);
    page.on('console', (m) => { if (m.type() === 'error') log.list.push(`console.error: ${m.text()}`); });
    page.on('pageerror', (e) => { log.list.push(`pageerror: ${e.message}`); });
    page.on('crash', () => log.list.push('page crashed'));
    await serveDs(page);
    await use(page);
    const unexpected = log.list.filter((l) => !log.allowed.some((re) => re.test(l)));
    expect(unexpected, 'console errors and uncaught page errors').toEqual([]);
  },
  errors: async ({ page }, use) => {
    const log = LOGS.get(page)!;
    await use({ list: log.list, allow: (re) => { log.allowed.push(re); } });
  },
});
export { expect };

export async function openBlank(page: Page, theme: Theme = 'dark', body?: string): Promise<void> {
  await page.goto(`${ORIGIN}/blank.html?theme=${theme}`);
  await page.waitForFunction(() => !!(window as any).SongNodes);
  if (body) await page.evaluate((h) => { document.body.insertAdjacentHTML('beforeend', h); }, body);
}

export async function openPreview(page: Page, name: string, theme: Theme = 'dark', width = 960): Promise<void> {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`${ORIGIN}/preview/${name}.html?theme=${theme}`);
  await page.waitForFunction(() => !!(window as any).SongNodes);
  await page.evaluate(() => document.fonts && document.fonts.ready);
  for (const re of EXPECTED_DEMO_ERRORS[name] ?? []) LOGS.get(page)?.allowed.push(re);
  await page.waitForTimeout(SETTLE_MS[name] ?? 150);
}

export async function freezeTime(page: Page): Promise<void> {
  await page.clock.install({ time: new Date('2026-11-12T10:00:00+11:00') });
  await page.clock.pauseAt(new Date('2026-11-12T10:00:01+11:00'));
  await page.evaluate(() => { Math.random = () => 0; });
}
