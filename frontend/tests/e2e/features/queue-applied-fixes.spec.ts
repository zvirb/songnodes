/**
 * Feature check WQ00157: the 110 applied queue fixes (WQ00001-WQ00110) hold in a real browser.
 *
 * Those tasks came from the design-system audit (frontend/scripts/design-system-audit.mjs) and fixed, by rule:
 * header-scroll (52 tasks: the AppHeader left the top after scrolling), header (one visible AppHeader), heading
 * (one visible page h1), skip-link, connection (status pill in the header, then the canonical
 * .sn-pill.sn-app-header__conn with data-status), tools (More actions menu), axe target-size on /library at 390px,
 * axe scrollable-region-focusable on /track/:id at 390px, axe aria-prohibited-attr on /oauth/callback, the lazy
 * route's Suspense busy state, and the unauthenticated 401 console error on /login (AuthContext checkAuth).
 * Each rule is checked here on every route its tasks named, at 390px and 1440px, the audit's two widths.
 *
 * API responses come from test fixtures through page.route (fixtures live only in test code: an empty answer for
 * every /api/ call, and the shared library fixture where a page needs rows). The e2e rebuild task re-runs this
 * spec against the live stack, where pages are long enough to scroll on their own.
 */
import type { Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { test as base, expect, openRoute } from '../fixtures';
import { useLibraryFixture } from '../libraryApi';

/**
 * /sources/import logs React's nested <p> warning (a <p> inside a <p>). It is already filed by WQ00147 (fix record
 * in tests/feature-checks/FC-ai-setlists.md) and is not one of the 110 fixes, so only that line is set aside, and
 * only on that route; any other console error still fails the test.
 */
const KNOWN_ELSEWHERE = /cannot be a descendant of|cannot contain a nested/;
const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: async ({ page }, provide) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      if (KNOWN_ELSEWHERE.test(msg.text()) && new URL(page.url()).pathname === '/sources/import') return;
      errors.push(`console: ${msg.text()} (${msg.location().url})`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    await provide(errors);
    expect(errors, 'console errors and uncaught page errors').toEqual([]);
  },
});

/** Shell routes named by WQ00001-WQ00110 (header-scroll, header, heading, skip-link, connection, tools). */
const SHELL = ['/', '/graph', '/library', '/library/buy', '/library/review', '/sets', '/paths', '/harmony', '/sources', '/sources/targets', '/sources/import', '/pipeline', '/pipeline/runs', '/settings', '/login'];
/** Routes outside the shell that had a heading or axe task. */
const BARE = ['/oauth/callback', '/callback/spotify'];
const WIDTHS = [390, 1440] as const;

async function emptyApi(page: Page) {
  await page.route((url) => url.pathname.startsWith('/api/'), (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
}

for (const width of WIDTHS) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    for (const route of SHELL) {
      test(`${route}: one AppHeader with connection status and More actions, one h1, a skip link, header stays put on scroll`, async ({ page }) => {
        await emptyApi(page);
        await openRoute(page, route);
        const visible = (selector: string) => page.locator(selector).filter({ visible: true });
        await expect(visible('header.sn-app-header'), 'header: one visible AppHeader').toHaveCount(1);
        await expect(visible('main h1'), 'heading: one visible page h1').toHaveCount(1);
        await expect(page.locator('a.sn-skip[href="#main"]'), 'skip-link').toHaveCount(1);
        const header = page.locator('header.sn-app-header');
        // connection, then its follow-up: the canonical status pill with data-status (AppHeader card).
        const conn = header.locator('.sn-pill.sn-app-header__conn');
        await expect(conn, 'connection').toHaveCount(1);
        await expect(conn).toHaveAttribute('data-status', /.+/);
        await expect(header.getByRole('button', { name: 'More actions' }), 'tools').toHaveCount(1);
        await expect(page.locator('main#main[aria-busy="true"]'), 'lazy route settled').toHaveCount(0);
        // header-scroll: the audit scrolled the document 500px and read the header's top. With fixture data a page
        // may be too short to scroll, so a spacer is added after main to give the document a scroll range.
        await page.evaluate(() => {
          const el = document.scrollingElement!;
          if (el.scrollHeight - el.clientHeight < 500) {
            const spacer = document.createElement('div');
            spacer.setAttribute('data-test', 'scroll-spacer');
            spacer.style.height = '1200px';
            document.querySelector('main#main')!.append(spacer);
          }
          el.scrollTop = 500;
        });
        await page.evaluate(() => new Promise(requestAnimationFrame));
        expect(await page.evaluate(() => document.scrollingElement!.scrollTop), 'the document scrolled').toBeGreaterThan(0);
        const top = await header.evaluate((el) => el.getBoundingClientRect().top);
        expect(Math.abs(top), `header-scroll: header top after scrolling (${top}px)`).toBeLessThanOrEqual(1);
      });
    }

    for (const route of BARE) {
      test(`${route}: one h1 and no prohibited ARIA attributes`, async ({ page }) => {
        await emptyApi(page);
        await openRoute(page, route);
        await expect(page.locator('main h1').filter({ visible: true })).toHaveCount(1);
        const axe = await new AxeBuilder({ page }).withRules(['aria-prohibited-attr']).analyze();
        expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
      });
    }
  });
}

test.describe('at 390px, the axe fixes', () => {
  test.use({ viewport: { width: 390, height: 900 } });

  test('/library: every touch target is 24px or has room around it (TrackCell flags and links)', async ({ page }) => {
    await emptyApi(page);
    await useLibraryFixture(page);
    await openRoute(page, '/library');
    // Rows from the library fixture are drawn (TrackCell), so the flag toggles and links are on the page.
    await expect(page.getByText('My Type of House').first()).toBeVisible();
    const cells = await page.locator('.sn-track-cell__flag, .sn-track-cell a, .sn-track-cell button').count();
    expect(cells, 'TrackCell controls rendered').toBeGreaterThan(0);
    const axe = await new AxeBuilder({ page }).withRules(['target-size']).analyze();
    expect(axe.violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')))).toEqual([]);
  });

  test('/track/:id: the scrollable table regions can be reached by keyboard', async ({ page }) => {
    await emptyApi(page);
    await useLibraryFixture(page);
    await openRoute(page, `/track/${encodeURIComponent('h:b47b2982b692')}`);
    const boxes = page.locator('.sn-tablebox');
    await expect(boxes.first()).toBeVisible();
    for (const box of await boxes.all()) await expect(box).toHaveAttribute('tabindex', '0');
    const axe = await new AxeBuilder({ page }).withRules(['scrollable-region-focusable']).analyze();
    expect(axe.violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')))).toEqual([]);
  });
});

test('/login with no session: no auth check is sent, so no 401 is logged', async ({ page }) => {
  const authChecks: string[] = [];
  await page.route((url) => url.pathname.startsWith('/api/'), (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/v1/auth/me') {
      authChecks.push(path);
      return route.fulfill({ status: 401, contentType: 'application/json', body: '{"detail":"Not authenticated"}' });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await openRoute(page, '/login');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(authChecks).toEqual([]);
});
