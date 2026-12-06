import { readFileSync } from 'fs';
import { test as plain, type Page } from '@playwright/test';
import { test, expect, openRoute } from '../fixtures';
import { useLibraryFixture } from '../libraryApi';

/**
 * Feature check (FL4, AA2): the instant audio preview strip on /library rows, and the
 * "Have key and BPM" figure that AA2's audio analysis feeds.
 * Briefs: plan/agents/FL4_instant_audio_preview_strip.md, plan/agents/AA2_deezer_preview_analysis.md.
 * API responses come from test fixtures via page.route (the checked-in library fixture plus the
 * preview routes below); no mock data in source. Report: tests/feature-checks/FC-audio-preview.md.
 */

const library = JSON.parse(readFileSync(new URL('../data/library.fixture.json', import.meta.url), 'utf-8'));
const TOTAL: number = library.tracks.length;

/** A 4-second silent 8 kHz mono WAV, so the browser has a real clip to play. */
function silentWav(seconds = 4): Buffer {
  const rate = 8000; const samples = rate * seconds; const data = samples * 2;
  const b = Buffer.alloc(44 + data);
  b.write('RIFF', 0); b.writeUInt32LE(36 + data, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(data, 40);
  return b;
}
const WAV = silentWav();

/** Shell requests outside the library fixture (credits footer, target tracks): empty lists. */
async function routeShellApi(page: Page) {
  await page.route(/\/api\/v1\/(attributions|target-tracks)(\?|$)/, (route) => route.fulfill({ json: [] }));
}

type PreviewAnswer = { status: number; body: unknown };
/** Answers GET /api/v1/library/tracks/{id}/preview and serves the clip; counts lookups. */
async function routePreviewApi(page: Page, answer: (trackId: string) => PreviewAnswer) {
  const lookups: string[] = [];
  await routeShellApi(page);
  await page.route('**/api/v1/library/tracks/*/preview', (route) => {
    const id = decodeURIComponent(new URL(route.request().url()).pathname.split('/')[7]);
    lookups.push(id);
    const a = answer(id);
    return route.fulfill({ status: a.status, json: a.body });
  });
  await page.route('**/__fixture_audio__/**', (route) => {
    if (route.request().url().includes('missing')) return route.fulfill({ status: 200, contentType: 'audio/wav', body: Buffer.from('not audio') });
    return route.fulfill({ status: 200, contentType: 'audio/wav', body: WAV });
  });
  return lookups;
}
const clip = (id: string) => ({ status: 200, body: { url: `/__fixture_audio__/${encodeURIComponent(id)}.wav` } });

const rowButtons = (page: Page) => page.locator('table.sn-table tbody tr .sn-mini-preview__btn');
const rowPlayer = (page: Page, i: number) => page.locator('table.sn-table tbody tr .sn-mini-preview').nth(i);

async function openLibrary(page: Page) {
  await openRoute(page, '/library');
  await expect(page.locator('.sn-data-table__count')).toContainText(`of ${TOTAL} tracks`);
}

test.describe('FL4: preview strip on library rows', () => {
  test('rows show a paused 0:00 / 0:30 strip and make no preview request before play', async ({ page }) => {
    await useLibraryFixture(page);
    const lookups = await routePreviewApi(page, clip);
    await openLibrary(page);
    await expect(rowButtons(page).first()).toHaveAccessibleName(/^Play preview of /);
    await expect(rowButtons(page).first()).toHaveAttribute('aria-pressed', 'false');
    await expect(rowPlayer(page, 0).locator('.sn-mini-preview__time')).toHaveText('0:00 / 0:30');
    const box = await rowPlayer(page, 0).boundingBox();
    expect(box?.height ?? 0, 'compact strip height').toBeLessThanOrEqual(32);
    expect(lookups, 'no preview lookup before play').toEqual([]);
  });

  test('play fetches the clip and plays it; pause stops it', async ({ page }) => {
    await useLibraryFixture(page);
    const lookups = await routePreviewApi(page, clip);
    await openLibrary(page);
    const btn = rowButtons(page).first();
    await btn.click();
    await expect(rowPlayer(page, 0)).toHaveAttribute('data-state', 'playing');
    await expect(btn).toHaveAccessibleName(/^Pause preview of /);
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    expect(lookups).toHaveLength(1);
    await expect(rowPlayer(page, 0).locator('.sn-mini-preview__time')).not.toHaveText(/^0:00 \//, { timeout: 5000 });
    await btn.click();
    await expect(rowPlayer(page, 0)).toHaveAttribute('data-state', 'paused');
    await expect(btn).toHaveAccessibleName(/^Play preview of /);
  });

  test('only one preview plays at a time across the page', async ({ page }) => {
    await useLibraryFixture(page);
    await routePreviewApi(page, clip);
    await openLibrary(page);
    await rowButtons(page).nth(0).click();
    await expect(rowPlayer(page, 0)).toHaveAttribute('data-state', 'playing');
    await rowButtons(page).nth(1).click();
    await expect(rowPlayer(page, 1)).toHaveAttribute('data-state', 'playing');
    await expect(rowPlayer(page, 0)).not.toHaveAttribute('data-state', 'playing');
    await expect(rowButtons(page).nth(0)).toHaveAttribute('aria-pressed', 'false');
  });

  test('Deezer has no clip: the row says "No preview" and offers no play', async ({ page }) => {
    await useLibraryFixture(page);
    await routePreviewApi(page, () => ({ status: 200, body: { url: null } }));
    await openLibrary(page);
    await rowButtons(page).first().click();
    await expect(rowPlayer(page, 0)).toHaveAttribute('data-state', 'unavailable');
    await expect(rowPlayer(page, 0).locator('.sn-mini-preview__time')).toHaveText('No preview');
    await expect(rowButtons(page).first()).toHaveAccessibleName(/^No preview for /);
    await expect(rowButtons(page).first()).toBeDisabled();
  });

  test('a clip the browser cannot decode ends in the quiet unavailable state', async ({ page }) => {
    await useLibraryFixture(page);
    await routePreviewApi(page, () => ({ status: 200, body: { url: '/__fixture_audio__/missing.wav' } }));
    await openLibrary(page);
    await rowButtons(page).first().click();
    await expect(rowPlayer(page, 0)).toHaveAttribute('data-state', 'unavailable');
    await expect(rowPlayer(page, 0).locator('.sn-mini-preview__time')).toHaveText('No preview');
  });

  test('a playing row that leaves the list (unmount) stops its audio', async ({ page }) => {
    await useLibraryFixture(page);
    await routePreviewApi(page, clip);
    await openLibrary(page);
    // Count HTMLMediaElement.pause calls (the clip's Audio element is not in the DOM).
    await page.evaluate(() => {
      const root = document.documentElement;
      root.dataset.snPauses = '0';
      const orig: unknown = Reflect.get(HTMLMediaElement.prototype, 'pause');
      Reflect.set(HTMLMediaElement.prototype, 'pause', function pause(this: HTMLMediaElement) {
        root.dataset.snPauses = String(Number(root.dataset.snPauses) + 1);
        return Reflect.apply(orig as () => void, this, []);
      });
    });
    await rowButtons(page).first().click();
    await expect(rowPlayer(page, 0)).toHaveAttribute('data-state', 'playing');
    const other = library.tracks.find((t: { t: string }, i: number) => i > 50 && t.t && t.t.length > 6);
    await page.getByRole('combobox', { name: 'Search tracks' }).fill(other.t);
    await expect(page.locator('.sn-data-table__count')).not.toContainText(`${TOTAL} of ${TOTAL}`);
    await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.snPauses))).toBeGreaterThan(0);
  });
});

// The failed lookup logs a 502 resource error by design, so this case uses the plain test and
// checks that the only console error is that 502.
plain('FL4: a failed preview lookup is "No preview" with the cause in the tooltip', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await useLibraryFixture(page);
  await routePreviewApi(page, () => ({ status: 502, body: { detail: 'Deezer could not be reached' } }));
  await openLibrary(page);
  await rowButtons(page).first().click();
  await expect(page.locator('table.sn-table tbody tr span[title="Deezer could not be reached"] .sn-mini-preview')).toHaveCount(1);
  await expect(rowPlayer(page, 0).locator('.sn-mini-preview__time')).toHaveText('No preview');
  expect(errors.filter((e) => !/status of 502/.test(e)), 'console errors other than the 502').toEqual([]);
});

test.describe('AA2: key and BPM coverage on /library', () => {
  test('"Have key and BPM" counts the tracks that carry both, from the library data', async ({ page }) => {
    await useLibraryFixture(page);
    await routeShellApi(page);
    // Three tracks analysed (bpm and Camelot key present), one with BPM only.
    const rows = library.tracks.map((t: Record<string, unknown>, i: number) => (
      i < 3 ? { ...t, bpm: 124 + i, k: '8A' } : i === 3 ? { ...t, bpm: 126, k: null } : t));
    await page.route('**/api/v1/library/search**', (route) => route.fulfill({ json: rows }));
    await openLibrary(page);
    const tile = page.getByRole('list', { name: 'Library at a glance' }).getByRole('listitem').filter({ hasText: 'Have key and BPM' });
    await expect(tile).toContainText(`3 of ${TOTAL}`);
    await expect(tile.locator('.sn-figure-tile__figure')).toHaveText('1%');
  });

  test('with no analysed tracks the figure is an honest 0%', async ({ page }) => {
    await useLibraryFixture(page);
    await routeShellApi(page);
    await openLibrary(page);
    const tile = page.getByRole('list', { name: 'Library at a glance' }).getByRole('listitem').filter({ hasText: 'Have key and BPM' });
    await expect(tile).toContainText(`0 of ${TOTAL}`);
    await expect(tile.locator('.sn-figure-tile__figure')).toHaveText('0%');
  });
});
