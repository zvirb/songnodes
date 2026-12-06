#!/usr/bin/env python3
"""Coverage gate: every active rule is either checked automatically or is a judgement rule with a human review step.
A rule counts as checked when it has a `check` in rules/rules.yaml, or when a test title in a listed suite names it as [ID].
Usage: python3 coverage.py [--app DIR] [--list]. Exit 1 when an automatable rule has no check."""
import argparse, collections, glob, os, re, sys, yaml
here = os.path.dirname(os.path.abspath(__file__)); ds = os.path.dirname(here)
ap = argparse.ArgumentParser(); ap.add_argument('--app'); ap.add_argument('--list', action='store_true'); a = ap.parse_args()
rules = yaml.safe_load(open(os.path.join(ds, 'rules/rules.yaml'), encoding='utf-8'))
checks = {}
for f in sorted(glob.glob(os.path.join(here, 'checks', '*.yaml')) + glob.glob(os.path.join(ds, '..', 'tests', 'design-system', 'checks', '*.yaml'))): checks.update(yaml.safe_load(open(f, encoding='utf-8')) or {})
unknown = sorted(set(checks) - {r['id'] for r in rules})
if unknown: print('checks for ids that are not rules:', ', '.join(unknown[:20])); sys.exit(1)
for r in rules:
    if r['id'] in checks: r['check'] = checks[r['id']]
ids = {r['id'] for r in rules}
suites = glob.glob(os.path.join(here, '*.spec.ts'))
if a.app: suites += glob.glob(os.path.join(a.app, 'frontend/tests/**/*.spec.ts'), recursive=True)
titled = set()
for f in suites:
    titled |= set(re.findall(r"\[([A-Z][A-Z0-9]{1,7}-\d{3,4})\]", open(f, encoding='utf-8').read())) & ids
by = collections.Counter(); miss = []; judge = 0; nojudge = []
for r in rules:
    layer = (r.get('check') or {}).get('layer')
    if r['check_type'] == 'judgement' and not layer:
        judge += 1
        if not r.get('test'): nojudge.append(r['id'])
        continue
    if layer or r['id'] in titled: by[layer or 'titled'] += 1
    else: miss.append(r['id'])
auto = len(rules) - judge
print(f'{len(rules)} active rules: {auto} automatable, {sum(by.values())} checked ({dict(by)}), {len(miss)} without a check; {judge} judgement')
if nojudge: print('judgement rules without a review step:', ', '.join(nojudge))
if miss:
    fam = collections.Counter(i.split('-')[0] for i in miss)
    print('without a check, by family:', ', '.join(f'{k} {v}' for k, v in fam.most_common()))
    if a.list: print('\n'.join(miss))
sys.exit(1 if miss or nojudge else 0)
