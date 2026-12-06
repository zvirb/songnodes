import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'yaml';
import { test, expect, openBlank, openPreview, serveDs, DS_ROOT, THEMES, type Theme } from './fixtures';
import { runExpects, runStep, variants, type Check } from './rule-engine';

type Rule = { id: string; statement: string; check?: Check };

export function loadChecks(dirs: string[]): Record<string, Check> {
  const only = (process.env.CHECKS || '').split(',').filter(Boolean);
  const out: Record<string, Check> = {};
  for (const dir of dirs.filter((d) => fs.existsSync(d))) {
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.yaml')).sort()) {
      if (only.length && !only.some((o) => f.startsWith(o))) continue;
      Object.assign(out, parse(fs.readFileSync(path.join(dir, f), 'utf8')) || {});
    }
  }
  return out;
}
const checks = loadChecks([path.join(DS_ROOT, 'tests', 'checks'), path.join(DS_ROOT, '..', 'tests', 'design-system', 'checks')]);
const rules: Rule[] = (parse(fs.readFileSync(path.join(DS_ROOT, 'rules/rules.yaml'), 'utf8')) as Rule[]).map((r) => ({ ...r, check: checks[r.id] }));

for (const r of rules.filter((x) => x.check?.layer === 'ds')) {
  const c = r.check!;
  for (const v of variants(c, THEMES)) {
    test(`[${r.id}] ${v.theme} ${v.width}: ${r.statement.slice(0, 90)}`, async ({ page, browser }) => {
      let p = page;
      if (c.touch) { const ctx = await browser.newContext({ hasTouch: true, isMobile: true, locale: 'en-AU', timezoneId: 'Australia/Melbourne' }); p = await ctx.newPage(); await serveDs(p); }
      if (c.reducedMotion) await p.emulateMedia({ reducedMotion: 'reduce' });
      if (c.preview) await openPreview(p, c.preview, v.theme as Theme, v.width);
      else { await p.setViewportSize({ width: v.width, height: 800 }); await openBlank(p, v.theme as Theme, c.html || ''); }
      for (const s of c.do || []) await runStep(p, s);
      expect(await runExpects(p, c.expect || []), `${r.id}: ${r.statement}`).toEqual([]);
      if (p !== page) await p.context().close();
    });
  }
}
