import { test, expect, openBlank, THEMES, type Theme } from './fixtures';

type RGB = [number, number, number];
const lin = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
const lum = (c: RGB) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a: RGB, b: RGB) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const blend = (fg: RGB, bg: RGB, a: number): RGB => [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a)) as RGB;

async function resolve(page: import('@playwright/test').Page, theme: Theme, names: string[]): Promise<Record<string, { rgb: RGB; a: number }>> {
  await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
  return page.evaluate((ns) => {
    const out: Record<string, { rgb: number[]; a: number }> = {};
    const c = document.createElement('canvas').getContext('2d')!;
    for (const n of ns) {
      const p = document.createElement('span'); p.style.color = `var(--${n})`; document.body.appendChild(p);
      c.clearRect(0, 0, 1, 1); c.fillStyle = '#000'; c.fillStyle = getComputedStyle(p).color; c.fillRect(0, 0, 1, 1);
      const d = c.getImageData(0, 0, 1, 1).data; p.remove();
      out[n] = { rgb: [d[0], d[1], d[2]], a: d[3] / 255 };
    }
    return out;
  }, names) as Promise<Record<string, { rgb: RGB; a: number }>>;
}

const STATUS = ['ok', 'fair', 'warn', 'bad', 'info'];
const NAMES = ['bg', 'surface-1', 'fg', 'fg-2', 'link', ...STATUS.flatMap((s) => [`status-${s}`, `status-${s}-bg`]), 'opacity-stale'];
const MIN = 4.5;

for (const theme of THEMES) {
  test.describe(`contrast in ${theme}`, () => {
    test(`body text pairs reach ${MIN}:1`, async ({ page }) => {
      await openBlank(page, theme);
      const t = await resolve(page, theme, NAMES);
      const pairs: [string, string, string][] = [
        ['fg', 'bg', 'fg on bg'], ['fg', 'surface-1', 'fg on surface-1'], ['fg-2', 'bg', 'fg-2 on bg'], ['link', 'bg', 'link on bg'],
        ...STATUS.map((s) => [`status-${s}`, `status-${s}-bg`, `status-${s} on status-${s}-bg`] as [string, string, string]),
      ];
      const failures = pairs.map(([f, b, label]) => ({ label, r: ratio(t[f].rgb, t[b].rgb) })).filter((x) => x.r < MIN)
        .map((x) => `${x.label}: ${x.r.toFixed(2)}:1`);
      expect(failures).toEqual([]);
    });

    test('stale content (RSP-004): text keeps full contrast, icons fade to opacity-stale, and a "Stale" mark shows', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openBlank(page, theme, '<div id="slot" style="background:var(--bg);padding:8px"><span id="txt" style="color:var(--fg-3)">Stale text</span><svg id="ic" class="sn-icon" width="16" height="16"></svg></div>');
      const r = await page.evaluate(() => {
        const S = (window as any).SongNodes, slot = document.getElementById('slot')!;
        S.resp.stale(slot, true);
        return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
        const op = (el: Element) => { let o = 1; for (let e: Element | null = el; e; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; };
        const mark = slot.querySelector('.sn-stale__mark');
        const out = { text: op(document.getElementById('txt')!), icon: op(document.getElementById('ic')!), token: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--opacity-stale')),
          mark: mark ? mark.textContent : null, markVisible: mark ? (mark as HTMLElement).offsetWidth > 0 : false, busy: slot.getAttribute('aria-busy') };
        S.resp.stale(slot, false);
        done({ ...out, after: slot.querySelector('.sn-stale__mark') === null && !slot.classList.contains('sn-stale') });
        })));
      }) as any;
      expect(r.text, 'text is not faded').toBe(1);
      expect(r.icon, 'icons fade to opacity-stale').toBeCloseTo(r.token, 3);
      expect(r.mark).toBe('Stale');
      expect(r.markVisible).toBe(true);
      expect(r.busy).toBe('true');
      expect(r.after, 'stale(slot, false) removes the class and the mark').toBe(true);
    });
  });
}
