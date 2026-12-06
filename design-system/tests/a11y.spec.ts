import AxeBuilder from '@axe-core/playwright';
import { test, expect, openPreview, type Theme } from './fixtures';

import * as fs from 'fs';
import * as path from 'path';
import { DS_ROOT } from './fixtures';

const COMPONENTS = fs.readdirSync(path.join(DS_ROOT, 'components')).filter((n) => fs.existsSync(path.join(DS_ROOT, 'components', n, 'preview.html'))).sort();
const THEMES_A11Y: Theme[] = ['dark', 'light'];

for (const name of COMPONENTS) {
  for (const theme of THEMES_A11Y) {
    const run = async ({ page }: { page: import('@playwright/test').Page }) => {
      await openPreview(page, name, theme, 960);
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const bad = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      const summary = bad.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}${v.nodes.length > 3 ? ` +${v.nodes.length - 3} more` : ''}`);
      expect(summary, `axe serious/critical violations in ${name} (${theme})`).toEqual([]);
    };
    test(`${name} / ${theme}: no serious or critical axe violations (WCAG 2 A, AA)`, run);
  }
}
