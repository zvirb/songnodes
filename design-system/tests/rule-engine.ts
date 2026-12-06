
export type Num = { eq?: number; min?: number; max?: number };
export type Str = { eq?: string; match?: string; notMatch?: string; oneOf?: string[] };
export type Expect =
  | { css: { selector: string; prop: string; pseudo?: string; any?: boolean } & Str & Num }
  | { count: { selector: string } & Num }
  | { attr: { selector: string; name: string; present?: boolean; absent?: boolean; any?: boolean } & Str }
  | { box: { selector: string; prop: 'width' | 'height' | 'left' | 'right' | 'top' | 'bottom'; any?: boolean } & Num }
  | { text: { selector: string; any?: boolean } & Str }
  | { contrast: { selector: string; min: number; any?: boolean } }
  | { overflow: { axis?: 'x' | 'y'; max?: number } }
  | { js: string };
export type Step =
  | { click: string } | { hover: string } | { focus: string } | { press: string }
  | { fill: [string, string] } | { wait: number } | { js: string } | { width: number };
export interface Check {
  layer: 'ds' | 'app' | 'src';
  preview?: string; html?: string; routes?: string[] | 'all';
  themes?: string[] | 'all'; widths?: number[]; touch?: boolean; reducedMotion?: boolean;
  do?: Step[]; expect?: Expect[];
  files?: string | string[]; must?: string; mustNot?: string; flags?: string; root?: 'ds' | 'app';
}

export async function runStep(page: any, s: Step): Promise<void> {
  if ('click' in s) await page.locator(s.click).first().click();
  else if ('hover' in s) await page.locator(s.hover).first().hover();
  else if ('focus' in s) await page.locator(s.focus).first().focus();
  else if ('press' in s) await page.keyboard.press(s.press);
  else if ('fill' in s) await page.locator(s.fill[0]).first().fill(s.fill[1]);
  else if ('wait' in s) await page.waitForTimeout(s.wait);
  else if ('width' in s) await page.setViewportSize({ width: s.width, height: 900 });
  else if ('js' in s) await page.evaluate(s.js);
}

export async function runExpects(page: any, list: Expect[]): Promise<string[]> {
  return page.evaluate((items: Expect[]) => {
    const out: string[] = [];
    const els = (sel: string) => Array.from(document.querySelectorAll(sel)) as HTMLElement[];
    const vis = (e: Element) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const num = (v: number, o: any) => (o.eq === undefined || Math.abs(v - o.eq) < 0.51) && (o.min === undefined || v >= o.min - 0.01) && (o.max === undefined || v <= o.max + 0.01);
    const str = (v: string, o: any) => (o.eq === undefined || v === o.eq) && (o.match === undefined || new RegExp(o.match, 'i').test(v)) &&
      (o.notMatch === undefined || !new RegExp(o.notMatch, 'i').test(v)) && (o.oneOf === undefined || o.oneOf.includes(v));
    const want = (o: any) => JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k]) => !['selector', 'prop', 'name', 'any', 'pseudo'].includes(k))));
    const each = (sel: string, any: boolean | undefined, test: (e: HTMLElement) => [boolean, string], label: string) => {
      const list = els(sel).filter(vis);
      if (!list.length) { out.push(`${label}: no visible element matches ${sel}`); return; }
      const res = list.map(test);
      const ok = any ? res.some((r) => r[0]) : res.every((r) => r[0]);
      if (!ok) out.push(`${label}: ${res.filter((r) => !r[0]).slice(0, 3).map((r) => r[1]).join('; ')}`);
    };
    const lum = (c: string) => { const m = c.match(/[\d.]+/g); if (!m) return 0; const a = m.slice(0, 3).map((x) => { const v = +x / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
    const bg = (e: Element | null): string => { while (e) { const c = getComputedStyle(e).backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m.length < 4 || +m[3] > 0.95)) return c; e = e.parentElement; } return 'rgb(255,255,255)'; };
    for (const x of items) {
      try {
        if ('css' in x) { const o = x.css; each(o.selector, o.any, (e) => { const v = getComputedStyle(e, o.pseudo || null).getPropertyValue(o.prop).trim(); const n = parseFloat(v); const ok = (o.eq !== undefined && typeof o.eq === 'number') || o.min !== undefined || o.max !== undefined ? num(n, o) && str(v, { ...o, eq: typeof o.eq === 'string' ? o.eq : undefined }) : str(v, o); return [ok, `${o.prop}=${v}`]; }, `css ${o.selector} ${o.prop} ${want(o)}`); }
        else if ('count' in x) { const o = x.count; const n = els(o.selector).filter(vis).length; if (!num(n, o)) out.push(`count ${o.selector} = ${n}, want ${want(o)}`); }
        else if ('attr' in x) { const o = x.attr; each(o.selector, o.any, (e) => { const has = e.hasAttribute(o.name); const v = e.getAttribute(o.name) || ''; const ok = o.present ? has : o.absent ? !has : has && str(v, o); return [ok, `${o.name}=${has ? v : '(absent)'}`]; }, `attr ${o.selector} ${o.name} ${want(o)}`); }
        else if ('box' in x) { const o = x.box; each(o.selector, o.any, (e) => { const r = e.getBoundingClientRect() as any; return [num(r[o.prop], o), `${o.prop}=${Math.round(r[o.prop] * 10) / 10}`]; }, `box ${o.selector} ${o.prop} ${want(o)}`); }
        else if ('text' in x) { const o = x.text; each(o.selector, o.any, (e) => { const v = (e.innerText || e.getAttribute('aria-label') || '').trim(); return [str(v, o), JSON.stringify(v.slice(0, 60))]; }, `text ${o.selector} ${want(o)}`); }
        else if ('contrast' in x) { const o = x.contrast; each(o.selector, o.any, (e) => { const a = lum(getComputedStyle(e).color), b = lum(bg(e)); const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); return [r >= o.min - 0.01, `${r.toFixed(2)}:1`]; }, `contrast ${o.selector} >= ${o.min}`); }
        else if ('overflow' in x) { const o = x.overflow; const d = document.documentElement; const v = o.axis === 'y' ? d.scrollHeight - d.clientHeight : d.scrollWidth - d.clientWidth; if (v > (o.max ?? 0)) out.push(`overflow ${o.axis || 'x'} = ${v}px`); }
        else if ('js' in x) { const r = (0, eval)(x.js); if (r === true || (Array.isArray(r) && r.length === 0)) {  } else out.push(`js: ${Array.isArray(r) ? r.slice(0, 3).join('; ') : String(r)} <- ${x.js.slice(0, 80)}`); }
      } catch (err) { out.push(`error in ${JSON.stringify(x).slice(0, 80)}: ${(err as Error).message}`); }
    }
    return out;
  }, list);
}

export function variants(c: Check, allThemes: string[]): { theme: string; width: number }[] {
  const themes = c.themes === 'all' ? allThemes : c.themes || ['dark'];
  const widths = c.widths || [c.layer === 'app' ? 1440 : 960];
  return themes.flatMap((theme) => widths.map((width) => ({ theme, width })));
}
