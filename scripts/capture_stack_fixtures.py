#!/usr/bin/env python3
"""Capture trimmed API answers from a running SongNodes stack into frontend/tests/e2e/data/stack/ for the e2e stack fixture.
Usage: python3 scripts/capture_stack_fixtures.py [--base http://127.0.0.1:3006]. Read only against the stack; writes only that folder.
API keys are reduced to their service names and test state; no key value is written."""
import argparse, json, os, re, urllib.request
ap = argparse.ArgumentParser(); ap.add_argument('--base', default='http://127.0.0.1:3006'); a = ap.parse_args()
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'frontend', 'tests', 'e2e', 'data', 'stack')
os.makedirs(out, exist_ok=True)
EPS = {'graph-stats': '/api/graph/stats', 'graph-data': '/api/graph/data', 'target-tracks': '/api/v1/target-tracks',
       'target-suggestions': '/api/v1/target-tracks/suggestions', 'jobs': '/api/v1/jobs?limit=200', 'api-key-requirements': '/api/v1/api-keys/requirements',
       'api-keys': '/api/v1/api-keys', 'attributions': '/api/v1/attributions', 'setlists': '/api/v1/setlists', 'outbox-status': '/api/v1/outbox/status',
       'scrape-window': '/api/v1/scrape/window', 'review-queue-count': '/api/v1/library/review-queue/count', 'review-queue': '/api/v1/library/review-queue',
       'library-sets': '/api/v1/library/sets', 'library-search': '/api/v1/library/search?limit=400'}
KEEP = {'target-tracks': 25, 'jobs': 30, 'setlists': 12}
index = {}
for name, path in EPS.items():
    try:
        with urllib.request.urlopen(a.base + path, timeout=60) as r: data = json.loads(r.read().decode('utf-8'))
    except Exception as e:
        print(f'skip {name}: {e}'); continue
    if name == 'graph-data':
        nodes = data.get('nodes', [])[:150]; ids = {n.get('id') for n in nodes}
        edges = [e for e in (data.get('edges') or data.get('links') or []) if e.get('source') in ids and e.get('target') in ids][:300]
        data = {**{k: v for k, v in data.items() if k not in ('nodes', 'edges', 'links')}, 'nodes': nodes, 'edges': edges}
    elif isinstance(data, list) and name in KEEP: data = data[:KEEP[name]]
    if name == 'api-keys': data = [{k: v for k, v in x.items() if not re.search(r'value|secret|token|masked', k, re.I)} for x in data]
    json.dump(data, open(os.path.join(out, name + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    index[path.split('?')[0]] = name + '.json'
json.dump(index, open(os.path.join(out, 'index.json'), 'w'), indent=1)
print(f'{len(index)} endpoints captured into {os.path.normpath(out)}')
