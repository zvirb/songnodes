// See ADR-064: GOV-045 pure text-inset geometry shared with E2E design checks

export type Side = 'top' | 'right' | 'bottom' | 'left';

export interface Rect { left: number; right: number; top: number; bottom: number }

export interface BoxStyle {
  backgroundColor: string;
  backgroundImage: string;
  borderWidth: [number, number, number, number];
  borderStyle: [string, string, string, string];
  borderColor: [string, string, string, string];
  boxShadow: string;
}

export interface ChainElement {
  label: string;
  classes: string[];
  style: BoxStyle;
  paddingBox: Rect;
}

export const TOUCHING_BELOW = 4;
export const INSET_MIN = 8;
// See ADR-064: 0.5px sub-pixel layout tolerance prevents false-positive tight inset failures
const EPS = 0.5;

export const EXCLUDED_BOX_CLASSES: Record<string, string> = {
  // See ADR-064: exempt KeyPicker cells from 8px text-inset rule per design-system spec
  'sn-key-picker__key': 'KeyPicker keys are at least 24px wide with space-1 padding (KeyPicker card)',
};

const SIDES: Side[] = ['top', 'right', 'bottom', 'left'];

function alphaOf(token: string): number {
  return token.endsWith('%') ? parseFloat(token) / 100 : parseFloat(token);
}

export function colourAlpha(colour: string): number {
  const s = (colour || '').trim().toLowerCase();
  if (!s || s === 'transparent' || s === 'none') return 0;
  const slash = s.match(/\/\s*(-?[\d.]+%?)\s*\)\s*$/);
  if (slash) return alphaOf(slash[1]);
  const nums = s.match(/-?[\d.]+%?/g) ?? [];
  if (/^(rgba|hsla)/.test(s) && nums.length === 4) return alphaOf(nums[3]);
  return 1;
}

function splitTopLevel(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    else if (ch === ',' && depth === 0) {
      out.push(value.slice(start, i));
      start = i + 1;
    }
  }
  out.push(value.slice(start));
  return out.map((p) => p.trim()).filter(Boolean);
}

export function shadowSides(shadow: string): Set<Side> {
  const out = new Set<Side>();
  if (!shadow || shadow.trim() === 'none') return out;
  for (const layer of splitTopLevel(shadow)) {
    const colourPart = layer.match(/[a-z-]+\([^)]*\)|\btransparent\b/i)?.[0] ?? '';
    if (colourPart && colourAlpha(colourPart) === 0) continue;
    const rest = colourPart ? layer.replace(colourPart, ' ') : layer;
    const lengths = (rest.match(/-?[\d.]+px|\b0\b/g) ?? []).map((t) => parseFloat(t));
    const [x = 0, y = 0, blur = 0, spread = 0] = lengths;
    const inset = /\binset\b/i.test(rest);
    if (!inset || blur > 0 || spread !== 0) {
      if (x === 0 && y === 0 && blur === 0 && spread === 0) continue;
      SIDES.forEach((s) => out.add(s));
      continue;
    }
    if (x > 0) out.add('left');
    if (x < 0) out.add('right');
    if (y > 0) out.add('top');
    if (y < 0) out.add('bottom');
  }
  return out;
}

function sameColour(a: string, b: string): boolean {
  return a.replace(/\s+/g, '') === b.replace(/\s+/g, '');
}

export function drawnSides(style: BoxStyle, behind: string): Set<Side> {
  const out = new Set<Side>();
  const filled = colourAlpha(style.backgroundColor) > 0 && !(behind && sameColour(style.backgroundColor, behind));
  if (filled || (style.backgroundImage && style.backgroundImage !== 'none')) {
    SIDES.forEach((s) => out.add(s));
    return out;
  }
  SIDES.forEach((side, i) => {
    const visibleStyle = style.borderStyle[i] !== 'none' && style.borderStyle[i] !== 'hidden';
    if (style.borderWidth[i] > 0 && visibleStyle && colourAlpha(style.borderColor[i]) > 0) out.add(side);
  });
  shadowSides(style.boxShadow).forEach((s) => out.add(s));
  return out;
}

export function backgroundBehind(chain: ChainElement[], index: number): string {
  for (let j = index + 1; j < chain.length; j += 1) {
    if (colourAlpha(chain[j].style.backgroundColor) > 0) return chain[j].style.backgroundColor;
  }
  return '';
}

export interface EdgeBox { index: number; sides: Set<Side> }

export function nearestEdgeBox(chain: ChainElement[], scope: number): EdgeBox | null {
  for (let i = 0; i < Math.min(scope, chain.length); i += 1) {
    const sides = drawnSides(chain[i].style, backgroundBehind(chain, i));
    if (sides.has('left') || sides.has('right')) return { index: i, sides };
  }
  return null;
}

export function excludedClass(el: ChainElement): string | null {
  return el.classes.find((c) => c in EXCLUDED_BOX_CLASSES) ?? null;
}

export interface InlineInset { side: 'left' | 'right'; inset: number }

export function inlineInset(textRects: Rect[], box: Rect, sides: Set<Side>): InlineInset | null {
  let best: InlineInset | null = null;
  for (const r of textRects) {
    if (sides.has('left')) {
      const inset = r.left - box.left;
      if (!best || inset < best.inset) best = { side: 'left', inset };
    }
    if (sides.has('right')) {
      const inset = box.right - r.right;
      if (!best || inset < best.inset) best = { side: 'right', inset };
    }
  }
  return best;
}

export type InsetClass = 'ok' | 'tight' | 'touching';

export function classifyInset(inset: number): InsetClass {
  if (inset < TOUCHING_BELOW - EPS) return 'touching';
  if (inset < INSET_MIN - EPS) return 'tight';
  return 'ok';
}

export interface InsetFinding {
  textLabel: string;
  boxLabel: string;
  side: 'left' | 'right';
  inset: number;
  text: string;
}

export function tightTextInset(
  text: string,
  textRects: Rect[],
  chain: ChainElement[],
  scope: number,
): InsetFinding | null {
  if (!textRects.length || !chain.length) return null;
  const box = nearestEdgeBox(chain, scope);
  if (!box) return null;
  const el = chain[box.index];
  if (excludedClass(el)) return null;
  const measured = inlineInset(textRects, el.paddingBox, box.sides);
  if (!measured || classifyInset(measured.inset) !== 'tight') return null;
  return {
    textLabel: chain[0].label,
    boxLabel: el.label,
    side: measured.side,
    inset: Math.round(measured.inset * 10) / 10,
    text: text.replace(/\s+/g, ' ').trim().slice(0, 40),
  };
}

export function formatFinding(route: string, width: number, f: InsetFinding): string {
  return `${route} @${width}: ${f.textLabel} "${f.text}" sits ${f.inset}px from the ${f.side} edge of ${f.boxLabel} (needs ${INSET_MIN}px)`;
}
