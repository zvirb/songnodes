import { test, expect, openBlank, readDs, DS_ROOT, THEMES } from './fixtures';
import * as fs from 'fs';
import * as path from 'path';

const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const tokensCss = stripComments(readDs('tokens.css'));
const bundleCss = stripComments(readDs('components/bundle.css'));
const declared = (css: string) => new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));

test.describe('tokens', () => {
  test('every var(--name) used in bundle.css is declared in tokens.css or in bundle.css', () => {
    const have = new Set([...declared(tokensCss), ...declared(bundleCss)]);
    const used = new Map<string, boolean>();
    for (const m of bundleCss.matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g)) {
      used.set(m[1], (used.get(m[1]) ?? true) && !!m[2]);
    }

    const missing = [...used].filter(([n, fb]) => !have.has(n) && !fb).map(([n]) => n).sort();
    expect(missing, 'var(--…) with no declaration and no fallback').toEqual([]);
  });

  test('tokens.json "version" equals SongNodes.version', async ({ page }) => {
    const json = JSON.parse(readDs('tokens.json'));
    await openBlank(page);
    const v = await page.evaluate(() => (window as any).SongNodes.version);
    expect(json.version).toBe(v);
  });

  test('tokens.css declares every colour token that tokens.json lists, in the dark block', () => {
    const json = JSON.parse(readDs('tokens.json'));
    const names: string[] = json.color.tokens.map((t: any) => t.name);
    const dark = declared(tokensCss.slice(0, tokensCss.indexOf('[data-theme="light"]')));
    const missing = names.filter((n) => !dark.has(`--${n}`));
    expect(missing).toEqual([]);
  });

  test('the three themes: every colour token dark declares resolves to a non-empty value in dark, light and booth', async ({ page }, info) => {
    const darkBlock = tokensCss.slice(0, tokensCss.indexOf('[data-theme="light"]'));
    const lightBlock = tokensCss.slice(tokensCss.indexOf('[data-theme="light"]'), tokensCss.indexOf('[data-theme="booth"]'));
    const boothBlock = tokensCss.slice(tokensCss.indexOf('[data-theme="booth"]'));
    const colourNames = [...darkBlock.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)]
      .filter(([, , v]) => /^(#|rgba?\(|hsla?\(|var\(--(?!space|radius|font))/.test(v.trim()) && !/shadow/.test(v)).map((m) => m[1]);
    expect(colourNames.length).toBeGreaterThan(100);

    const inheritedLight = colourNames.filter((n) => !declared(lightBlock).has(n));
    const inheritedBooth = colourNames.filter((n) => !declared(boothBlock).has(n));
    info.annotations.push({ type: 'inherits dark', description: `light: ${inheritedLight.length}, booth: ${inheritedBooth.length} of ${colourNames.length}` });
    await openBlank(page, 'dark');
    for (const theme of THEMES) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      const empty = await page.evaluate((names) => {
        const cs = getComputedStyle(document.documentElement);
        return names.filter((n) => cs.getPropertyValue(n).trim() === '');
      }, colourNames);
      expect(empty, `${theme}: tokens that resolve to nothing`).toEqual([]);
    }
  });

  test('the themes differ where they must: bg, fg, brand', async ({ page }) => {
    await openBlank(page, 'dark');
    const got: Record<string, string[]> = {};
    for (const theme of THEMES) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      got[theme] = await page.evaluate(() => ['--bg', '--fg', '--surface-1'].map((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim()));
    }
    expect(got.light[0]).not.toBe(got.dark[0]);
    expect(got.booth[0]).not.toBe(got.dark[0]);
    expect(got.light[1]).not.toBe(got.dark[1]);
  });

  test('the 1.14.0 tokens exist and resolve in every theme', async ({ page }) => {
    const names = ['opacity-stale', 'skeleton-card-h', 'skeleton-chart-h', 'field-min', 'fs-body', 'lh-body', 'fw-body'];
    const json = JSON.parse(readDs('tokens.json'));
    const inJson = new Set<string>();
    (function walk(o: any) { if (o && typeof o === 'object') { if (typeof o.name === 'string') inJson.add(o.name); Object.values(o).forEach(walk); } })(json);
    for (const n of names) {
      expect(declared(tokensCss).has(`--${n}`), `--${n} in tokens.css`).toBe(true);
      expect(inJson.has(n), `${n} in tokens.json`).toBe(true);
    }
    await openBlank(page, 'dark');
    for (const theme of THEMES) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      const vals = await page.evaluate((ns) => ns.map((n) => getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim()), names);
      vals.forEach((v, i) => expect(v, `${theme}: --${names[i]}`).not.toBe(''));
    }
  });

  const hexHits = (files: string[]) => {
    const dir = path.join(DS_ROOT, 'source', 'css');
    const hits: string[] = [];
    for (const f of files) {
      const css = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
      css.split('\n').forEach((line, i) => {

        for (const m of line.matchAll(/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b(?![\w-]*\s*[{,])/g)) hits.push(`${f}:${i + 1} ${m[0]}`);
      });
    }
    return hits;
  };
  const allCss = () => fs.readdirSync(path.join(DS_ROOT, 'source', 'css')).filter((x) => x.endsWith('.css')).sort();
  const GENERATED = '02-theme-media.css';

  test('source/css has no hex colour literal outside the generated 02-theme-media.css', () => {
    expect(hexHits(allCss().filter((f) => f !== GENERATED))).toEqual([]);
  });
  test('the generated 02-theme-media.css carries exactly the light block of tokens.css (no drift)', () => {
    const gen = fs.readFileSync(path.join(DS_ROOT, 'source', 'css', GENERATED), 'utf8');
    const lightBlock = tokensCss.slice(tokensCss.indexOf('[data-theme="light"]'), tokensCss.indexOf('[data-theme="booth"]'));
    const pick = (css: string) => new Map([...css.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*;/g)].map((m) => [m[1], m[2].toLowerCase()]));
    const dark = tokensCss.slice(0, tokensCss.indexOf('[data-theme="light"]'));
    const want = new Map([...pick(dark), ...pick(lightBlock)]), got = pick(gen);
    expect(got.size).toBeGreaterThan(50);
    const drift = [...got].filter(([k, v]) => want.get(k) !== v).map(([k, v]) => `${k}: media ${v} vs light ${want.get(k)}`);
    expect(drift).toEqual([]);
  });
});
