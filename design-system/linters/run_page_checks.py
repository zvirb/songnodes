#!/usr/bin/env python3
"""Runs the two rendered checks over component previews, framed the way the design-system page frames them:
linters/load_budget.js (window.__snLoadBudget, at 1440 x 900, dark) and linters/check_alignment.js (window.__snAlignment, at 1440 and 390).
Usage, from the project folder:  python3 linters/run_page_checks.py [Name ...] [--json out.json] [--fit]
With no names it measures every components/*Page preview plus TracklistPaste. --fit prints the limit each method gives
(maximum seen, 90th percentile, median plus one and a half times the interquartile range) so the limits in load_budget.js can be refitted by a release.
Needs Playwright for Python with Chromium. Reads only."""
import asyncio, glob, json, os, re, statistics, sys
PROJ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def frame(name, theme='dark'):
    src = open(os.path.join(PROJ, 'components', name, 'preview.html'), encoding='utf-8').read()
    inject = ('<link rel="stylesheet" href="file://%s/tokens.css"><link rel="stylesheet" href="file://%s/components/bundle.css">'
              '<script src="file://%s/components/bundle.js"></script>') % (PROJ, PROJ, PROJ)
    doc = re.sub(r'<html([^>]*)>', lambda m: '<html%s data-theme="%s">' % (m.group(1), theme), src, count=1)
    return doc.replace('<head>', '<head>' + inject, 1)
def pct(v, p):
    v = sorted(v); i = (len(v) - 1) * p; lo = int(i); hi = min(lo + 1, len(v) - 1); return v[lo] + (v[hi] - v[lo]) * (i - lo)
async def main():
    from playwright.async_api import async_playwright
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    names = args or sorted(os.path.basename(os.path.dirname(p)) for p in glob.glob(os.path.join(PROJ, 'components', '*Page', 'preview.html'))) + ['TracklistPaste']
    out = {}; tmp = os.path.join(PROJ, '.page_check_tmp.html')
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium' if os.path.exists('/opt/pw-browsers/chromium') else None)
        for name in names:
            open(tmp, 'w', encoding='utf-8').write(frame(name))
            pg = await b.new_page(viewport={'width': 1440, 'height': 900}); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
            await pg.goto('file://' + tmp); await pg.wait_for_timeout(500)
            await pg.add_script_tag(path=os.path.join(PROJ, 'linters', 'load_budget.js'))
            await pg.add_script_tag(path=os.path.join(PROJ, 'linters', 'check_alignment.js'))
            r = await pg.evaluate('window.__snLoadBudget()'); al = await pg.evaluate('window.__snAlignment()')
            await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(200)
            al390 = await pg.evaluate('window.__snAlignment()')
            out[name] = {'measures': r['measures'], 'limits': r['limits'], 'over': r['over'], 'alignment': al, 'alignment390': al390, 'errors': errs}
            await pg.close()
        await b.close()
    os.remove(tmp)
    keys = list(next(iter(out.values()))['measures'].keys())
    print('%-20s' % 'page' + ''.join('%9s' % k[:8] for k in keys))
    for n, v in out.items():
        print('%-20s' % n + ''.join('%9s' % v['measures'][k] for k in keys) + ('  OVER: ' + ', '.join('%s %s>%s' % (o['measure'], o['value'], o['limit']) for o in v['over']) if v['over'] else ''))
        for a in v['alignment'] + ['390: ' + x for x in v['alignment390']]: print('    alignment: ' + a)
        for e in v['errors']: print('    page error: ' + e)
    if '--fit' in sys.argv:
        print('\n%-20s%9s%9s%9s%9s%9s' % ('measure', 'median', 'max', 'p90', 'med+sp', 'limit'))
        lim = next(iter(out.values()))['limits']
        for k in keys:
            v = [x['measures'][k] for x in out.values()]; med = statistics.median(v); q1, q3 = pct(v, .25), pct(v, .75)
            print('%-20s%9.1f%9.1f%9.1f%9.1f%9s' % (k, med, max(v), pct(v, .9), med + 1.5 * (q3 - q1), lim.get(k, '')))
    for a in sys.argv:
        if a.startswith('--json='): json.dump(out, open(a[7:], 'w'), indent=1)
    sys.exit(1 if any(v['over'] or v['alignment'] or v['alignment390'] for v in out.values()) else 0)
asyncio.run(main())
