import type { Page } from '@playwright/test';
import { test, expect, openPreview, componentNames, readDs, THEMES, type Theme } from './fixtures';
import * as fs from 'fs';
import * as path from 'path';

const WIDTHS = [1440, 960, 390];
const components = componentNames();

function definedClasses(): Set<string> {
  const css = readDs('components/bundle.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""');
  const set = new Set<string>();
  for (const m of css.matchAll(/\.(sn-[A-Za-z0-9_-]+)/g)) set.add(m[1]);
  return set;
}

function usedClasses(html: string): Set<string> {
  const set = new Set<string>();
  const body = html.replace(/<!--[\s\S]*?-->/g, '');
  for (const m of body.matchAll(/class(?:Name)?\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    for (const c of (m[1] ?? m[2] ?? '').split(/\s+/)) if (/^sn-[A-Za-z0-9_-]*[A-Za-z0-9_]$/.test(c)) set.add(c);
  }
  for (const m of body.matchAll(/classList\.(?:add|toggle|remove|contains)\(([^)]*)\)/g)) {
    for (const c of m[1].matchAll(/["'](sn-[A-Za-z0-9_-]+)["']/g)) set.add(c[1]);
  }
  return set;
}
function allowlist(): Set<string> {
  const f = path.join(__dirname, 'known-undefined-classes.txt');
  if (!fs.existsSync(f)) return new Set();
  return new Set(fs.readFileSync(f, 'utf8').split('\n').map((l) => l.replace(/#.*$/, '').trim()).filter(Boolean));
}

test.describe('static preview checks', () => {
  const defined = definedClasses();
  const known = allowlist();
  for (const name of components) {
    const src = readDs(`components/${name}/preview.html`);
    test(`${name}: first line is a valid @dsCard comment`, () => {
      const first = src.replace(/^﻿/, '').split(/\r?\n/, 1)[0];
      expect(first, 'first line').toMatch(/^<!-- @dsCard\b[^>]*-->$/);
      const attrs = first.replace(/^<!-- @dsCard/, '').replace(/-->$/, '');

      const rest = attrs.replace(/\s+[A-Za-z][\w-]*=(?:"[^"]*"|'[^']*'|[^\s"'=]+)/g, '').trim();
      expect(rest, 'unparsed text in the @dsCard comment').toBe('');
      const h = /height=("?)(\d+)\1/.exec(attrs);
      if (h) expect(Number(h[2])).toBeGreaterThan(0);
    });
    test(`${name}: every sn- class used in the preview is defined in bundle.css`, () => {
      const undef = [...usedClasses(src)].filter((c) => !defined.has(c)).sort();
      const fresh = undef.filter((c) => !known.has(`${name}:${c}`) && !known.has(c));
      expect(fresh, `undefined sn- classes (new; the allowlist tests/known-undefined-classes.txt holds the old ones)`).toEqual([]);
    });
  }
  test('known-undefined-classes.txt has no stale entries', () => {
    const stale: string[] = [];
    for (const e of known) {
      const [comp, cls] = e.includes(':') ? e.split(':') : [null, e];
      const names = comp ? [comp] : components;
      const still = names.some((n) => fs.existsSync(path.join(__dirname, '..', 'components', n, 'preview.html')) && usedClasses(readDs(`components/${n}/preview.html`)).has(cls) && !defined.has(cls));
      if (!still) stale.push(e);
    }
    expect(stale, 'entries that are now defined or no longer used: remove them').toEqual([]);
  });
});

const SCROLL_EXEMPT: Record<string, number[]> = { Cover: [390]  };

for (const width of WIDTHS) {
  test.describe(`previews at ${width}px`, () => {
    for (const name of components) {
      const exempt = SCROLL_EXEMPT[name]?.includes(width);
      test(`${name}: renders in dark, light and booth${exempt ? ' (page scroll not asserted here)' : ' with no horizontal page scroll'}`, async ({ page }) => {
        await openPreview(page, name, 'dark', width);
        for (const theme of THEMES) {
          const m = await measure(page, theme);
          expect.soft(m.theme, `${theme}: data-theme`).toBe(theme);
          expect.soft(m.nodes, `${theme}: preview rendered markup`).toBeGreaterThan(0);
          if (!exempt) expect.soft(m.scrollW, `${theme}: scrollWidth ${m.scrollW} vs viewport ${m.clientW}`).toBeLessThanOrEqual(m.clientW);
        }
      });
    }
  });
}

async function measure(page: Page, theme: Theme) {
  await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
  return page.evaluate(() => ({
    theme: document.documentElement.getAttribute('data-theme'),
    scrollW: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    clientW: document.documentElement.clientWidth,
    nodes: document.body.querySelectorAll('*').length,
  }));
}
