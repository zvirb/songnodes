#!/usr/bin/env python3
"""Check the design system before a commit: rule schema, ids and aliases, rule wording, page ownership, generated pages
up to date, the linter fixture, and rule coverage by tests. Usage: python3 source/validate.py   (exit 1 on any failure)."""
import json, os, re, subprocess, sys, collections, yaml

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
os.chdir(ROOT)
fail = []
KEYS = {'id', 'statement', 'scope', 'check_type', 'test', 'owner', 'section', 'aliases', 'check'}
CHECK_TYPES = {'lint', 'ast', 'dom', 'visual', 'judgement'}
ID = re.compile(r'^[A-Z][A-Z0-9]{1,7}-\d{3,4}$')
HISTORY = re.compile(r'\bDR-\d|\bADR-\d|\bv\d+\.\d+\.\d+\b|\bdesign system \d+\.\d+|\b(previously|formerly|was added|added in \d|changed in \d|until \d)', re.I)

man = json.load(open('manifest.json', encoding='utf-8'))
missing = [p for p in man.get('files', []) if not os.path.exists(p)]
if missing:
    fail.append('manifest paths missing: ' + ', '.join(missing[:12]))
ver = json.load(open('tokens.json', encoding='utf-8')).get('version')
if man.get('version') != ver:
    fail.append(f'manifest version {man.get("version")} != tokens.json {ver}')
ds = json.load(open('design-system.json', encoding='utf-8'))
if ds.get('version', ver) != ver:   # the claude.ai artifact's file has no version key
    fail.append(f'design-system.json version {ds.get("version")} != tokens.json {ver}')

rules = yaml.safe_load(open('rules/rules.yaml', encoding='utf-8'))
pages = {p['path'] for p in yaml.safe_load(open('rules/pages.yaml', encoding='utf-8'))}
seen = collections.Counter()
for r in rules:
    rid = r.get('id', '?')
    extra = set(r) - KEYS
    if extra: fail.append(f'{rid}: unknown keys {sorted(extra)}')
    for k in ('id', 'statement', 'check_type', 'owner'):
        if not r.get(k): fail.append(f'{rid}: missing {k}')
    if not ID.match(rid): fail.append(f'{rid}: bad id')
    if r.get('check_type') not in CHECK_TYPES: fail.append(f'{rid}: check_type {r.get("check_type")}')
    if r.get('check_type') == 'judgement' and not r.get('test'): fail.append(f'{rid}: judgement rule without a test')
    st = r.get('statement', '')
    if not re.search(r'\bshall\b', st): fail.append(f'{rid}: statement has no "shall"')
    if HISTORY.search(st): fail.append(f'{rid}: history, date or version in statement: {HISTORY.search(st).group(0)}')
    if r.get('owner') not in pages: fail.append(f'{rid}: owner {r.get("owner")} is not in pages.yaml')
    seen[rid] += 1
    for a in r.get('aliases') or []: seen[a] += 1
for k, n in seen.items():
    if n > 1: fail.append(f'{k}: used {n} times as an id or alias')

for cmd, ok in [([sys.executable, 'source/build_docs.py', '--check'], None),
                ([sys.executable, 'source/check_hover.py'], None),
                ([sys.executable, 'linters/check_control_borders.py'], None),
                ([sys.executable, 'tests/coverage.py'], None)]:
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode: fail.append(' '.join(cmd[1:]) + ': ' + (p.stdout + p.stderr).strip()[-600:])

exp = json.load(open('fixtures/violations.expected.json', encoding='utf-8'))
got = {x['check'] for x in json.loads(subprocess.run([sys.executable, 'linters/check.py', 'fixtures/violations.html', '--json'], capture_output=True, text=True).stdout)}
if got != set(exp['expected_checks']): fail.append(f'linter fixture: missing {sorted(set(exp["expected_checks"]) - got)}, extra {sorted(got - set(exp["expected_checks"]))}')

print(f'PASS: {len(rules)} rules, {len(pages)} pages' if not fail else 'FAIL\n' + '\n'.join(fail[:80]))
sys.exit(1 if fail else 0)
