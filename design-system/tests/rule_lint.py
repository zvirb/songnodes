#!/usr/bin/env python3
"""Source checks for rules whose check has layer src: each named file must (or must not) match a pattern.
Usage: python3 rule_lint.py [--ds DIR] [--app DIR] [--only ID ...]. Exit 1 when a rule fails. root ds = design-system folder,
root app = the app repo (the folder that holds frontend/). Paths and globs are relative to that root."""
import argparse, glob, os, re, sys, yaml
here = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(); ap.add_argument('--ds', default=os.path.dirname(here)); ap.add_argument('--app'); ap.add_argument('--only', nargs='*')
a = ap.parse_args()
rules = yaml.safe_load(open(os.path.join(a.ds, 'rules/rules.yaml'), encoding='utf-8'))
checks = {}
for f in sorted(glob.glob(os.path.join(a.ds, 'tests', 'checks', '*.yaml')) + glob.glob(os.path.join(a.ds, '..', 'tests', 'design-system', 'checks', '*.yaml'))): checks.update(yaml.safe_load(open(f, encoding='utf-8')) or {})
for r in rules:
    if r['id'] in checks: r['check'] = checks[r['id']]
fails = ran = skipped = 0
for r in rules:
    c = r.get('check') or {}
    if c.get('layer') != 'src' or (a.only and r['id'] not in a.only): continue
    root = a.app if c.get('root') == 'app' else a.ds
    if not root: skipped += 1; continue
    pats = c['files'] if isinstance(c['files'], list) else [c['files']]
    files = sorted({f for p in pats for f in glob.glob(os.path.join(root, p), recursive=True) if os.path.isfile(f)})
    fl = re.I if 'i' in c.get('flags', '') else 0
    bad = []
    if not files: bad.append('no file matches ' + ', '.join(pats))
    for f in files:
        t = open(f, encoding='utf-8', errors='replace').read()
        if c.get('mustNot'):
            for m in re.finditer(c['mustNot'], t, fl | re.M):
                bad.append(f'{os.path.relpath(f, root)}:{t.count(chr(10), 0, m.start()) + 1} {m.group(0)[:60]!r}')
        if c.get('must') and not re.search(c['must'], t, fl | re.M):
            bad.append(f'{os.path.relpath(f, root)}: missing /{c["must"][:60]}/')
    ran += 1
    if bad:
        fails += 1; print(f'FAIL {r["id"]}: {r["statement"][:100]}'); [print('   ', b) for b in bad[:8]]
print(f'{ran} source rules checked, {fails} failed' + (f', {skipped} skipped (no --app)' if skipped else ''))
sys.exit(1 if fails else 0)
