import type { Page } from '@playwright/test';
import { test, expect, openRoute } from '../fixtures';

/**
 * Feature check (P2, HM1): one Camelot page at /harmony, and the "Where can I move next" cards.
 * Briefs: plan/agents/P2_harmony_page.md, plan/agents/HM1_key_mood_move_next.md.
 * API responses come from the test-only fixture below (page.route); no mock data in source.
 * Report: tests/feature-checks/FC-harmony.md.
 */

/** Library rows in the shape GET /api/v1/library/search returns (a, t, k, bpm, e, d). */
const KEYS: (string | null)[] = ['8A', '8A', '8A', '9A', '9A', '7A', '8B', '8B', '10A', '10A', '3A', null, null];
const ROWS = KEYS.map((k, i) => ({
  id: `fx-harmony-${i + 1}`, a: `Fixture artist ${i + 1}`, t: `Fixture track ${i + 1}`, m: 'Original Mix', d: 300 + i,
  bpm: 120 + i, k, e: (i % 9) + 1, p: 'House', rot: 0, tags: [], src: ['fixture'], first: '2026-11-01', last: '2026-11-01',
  g: 'House', lbl: null, sync: 'LOCAL', tidal: null, dz: null, bp: null, chart: null, rev: false, ovr: false, local: true,
}));
const count = (key: string) => KEYS.filter((k) => k === key).length;

async function routeHarmonyApi(page: Page) {
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/v1/library/search') return route.fulfill({ json: ROWS });
    if (path === '/api/v1/target-tracks' || path === '/api/v1/attributions') return route.fulfill({ json: [] });
    if (path === '/api/v1/library/review-queue/count') return route.fulfill({ json: { count: 0 } });
    return route.fulfill({ json: {} });
  });
}

const wheelKey = (page: Page, code: string) =>
  page.locator('.sn-camelot-page__wheel-card').getByRole('group', { name: /^Camelot wheel/ }).getByRole('button', { name: new RegExp(`^${code}, `) });
const moves = (page: Page) => page.locator('.sn-camelot-page__move-btn');

test.beforeEach(async ({ page }) => {
  await routeHarmonyApi(page);
  await openRoute(page, '/harmony');
});

test('P2: /harmony renders exactly one Camelot page with one wheel', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Camelot wheel');
  await expect(page.locator('.sn-camelot-page__wheel-card .sn-camelot-wheel')).toHaveCount(1);
  await expect(page.getByText('2 tracks without key')).toBeVisible();
  await expect(page.getByText(`${ROWS.length} tracks total`)).toBeVisible();
});

test('P2: the wheel counts the library tracks in each key', async ({ page }) => {
  for (const code of ['8A', '9A', '10A', '1B']) {
    await expect(wheelKey(page, code)).toHaveAccessibleName(new RegExp(`^${code}, .*, ${count(code)} tracks`));
  }
});

test('HM1: with no key picked the move cards are an honest empty panel', async ({ page }) => {
  await expect(page.getByText('Pick a key on the wheel to see where you can move next.')).toBeVisible();
  await expect(moves(page)).toHaveCount(0);
});

test('HM1: picking 8A shows six move cards 8A, 9A, 7A, 8B, 10A, 3A with name, verdict and count', async ({ page }) => {
  await wheelKey(page, '8A').click();
  await expect(page.getByRole('heading', { name: 'Where can I move next' })).toBeVisible();
  await expect(moves(page)).toHaveCount(6);
  const expected = [
    ['Same key', '8A'], ['Up one', '9A'], ['Down one', '7A'], ['Relative major', '8B'], ['Energy boost +2', '10A'], ['Energy lift +7', '3A'],
  ];
  for (const [i, [label, key]] of expected.entries()) {
    const card = moves(page).nth(i);
    await expect(card.locator('.sn-key').first()).toContainText(key);
    await expect(card).toContainText(label);
    await expect(card).toContainText(`${count(key)} tracks`);
    await expect(card.locator('.sn-compatibility-badge[data-compat]').first()).toBeVisible();
  }
});

test('HM1: clicking the 10A card moves the wheel and the "Tracks in" section to 10A', async ({ page }) => {
  await wheelKey(page, '8A').click();
  await moves(page).filter({ hasText: 'Energy boost +2' }).click();
  await expect(wheelKey(page, '10A')).toHaveAccessibleName(/Active Key/);
  await expect(page.getByText(/Tracks in/)).toContainText('10A');
  await expect(moves(page).first()).toContainText('10A');
});

test('HM1: Tab reaches each move card and Enter activates it', async ({ page }) => {
  await wheelKey(page, '8A').click();
  const up = moves(page).filter({ hasText: 'Up one' });
  await up.focus();
  await expect(up).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(moves(page).filter({ hasText: 'Down one' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(wheelKey(page, '9A')).toHaveAccessibleName(/Active Key/);
  await expect(moves(page).first()).toContainText('9A');
});

// Fails today: MoveNext.tsx names each card `Move to ${SN.keyName(key)}` ("Move to E minor"), without the
// Camelot code the brief asks for ("Move to 9A, E minor"); a screen-reader user hears no key code.
// Fix record: tests/feature-checks/FC-harmony.md, HM1-NAME.
test.fixme('HM1: each move card is named "Move to <code>, <key name>"', async ({ page }) => {
  await wheelKey(page, '8A').click();
  for (const [i, key] of ['8A', '9A', '7A', '8B', '10A', '3A'].entries()) {
    await expect(moves(page).nth(i)).toHaveAccessibleName(new RegExp(`^Move to ${key}, [A-G]`));
  }
});
