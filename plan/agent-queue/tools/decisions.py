#!/usr/bin/env python3
"""Print only the decisions in plan/agent-queue/DECISIONS.md that bear on one task (WQ03330).

Why: DECISIONS.md is about 24,500 words (Dec 2026). Reading it whole before every claim costs a run
tens of thousands of tokens and buries the few entries that matter. Rules in force are already in
CURRENT-RULES.md; this tool gives the decision records behind a task.

Usage (from the repo root, read only):
  python3 -X utf8 plan/agent-queue/tools/decisions.py --task WQ00167
  python3 -X utf8 plan/agent-queue/tools/decisions.py --terms frontend/src/features/trackDetail D046 Q031
  python3 -X utf8 plan/agent-queue/tools/decisions.py --id D046 D108

A decision matches when it names one of the task's resource paths (or that path's parent folder or
file name), a D-id or Q rule id named in the task, or a --terms string. The last line gives the
words printed against the whole file so the saving is visible.
"""
import argparse, json, os, re, subprocess, sys

REPO = os.getcwd()  # run from the repo root, like queue.py
QUEUE_DIR = os.path.join(REPO, 'plan', 'agent-queue')
DECISIONS = os.path.join(QUEUE_DIR, 'DECISIONS.md')
QUEUE_PY = os.path.join(QUEUE_DIR, 'tools', 'queue.py')
ENTRY = re.compile(r'^- (D\d+)\b')
IDS = re.compile(r'\b([DQ]\d{3})\b')


def entries(text):
    out, cur = [], None
    for line in text.splitlines():
        m = ENTRY.match(line)
        if m:
            cur = [m.group(1), [line]]
            out.append(cur)
        elif cur is not None and (line.startswith('  ') or not line.strip()):
            cur[1].append(line)
        else:
            cur = None
    return [(d, '\n'.join(lines).rstrip()) for d, lines in out]


def task_terms(task_id):
    raw = subprocess.run([sys.executable, '-X', 'utf8', QUEUE_PY, 'status', '--json'],
                         cwd=REPO, capture_output=True, text=True, check=True).stdout
    tasks = [t for t in json.loads(raw).get('tasks', []) if t['id'].startswith(task_id)]
    if len(tasks) != 1:
        sys.exit(f'{task_id}: matched {len(tasks)} tasks; give a longer id')
    t = tasks[0]
    terms = set()
    for r in t.get('resources') or []:
        path = r.split(':', 1)[-1].strip('/')
        if not path:
            continue
        terms.add(path)
        terms.add(os.path.basename(path))
        parent = os.path.dirname(path)
        if parent.count('/') >= 2:  # skip very broad parents such as 'frontend/src'
            terms.add(parent)
    blob = ' '.join([t.get('description') or ''] + list(t.get('criteria') or []))
    terms |= set(IDS.findall(blob))
    terms.add(t['id'].split('-')[0])  # decisions often name the task itself (WQ00172 in D019, D026)
    return t['id'], sorted(x for x in terms if len(x) >= 4)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--task', help='WQ id (a unique prefix is enough)')
    ap.add_argument('--terms', nargs='*', default=[], help='extra paths, ids or words to match')
    ap.add_argument('--id', nargs='*', default=[], help='print these D-ids in full')
    a = ap.parse_args()
    if not os.path.isfile(DECISIONS):
        sys.exit('Run from the repository root (plan/agent-queue/DECISIONS.md not found here).')
    text = open(DECISIONS, encoding='utf-8').read()
    ents = entries(text)
    terms, label = list(a.terms), 'terms'
    if a.task:
        label, found = task_terms(a.task)
        terms += found
    want_ids = set(a.id) | {x for x in terms if re.fullmatch(r'D\d{3}', x)}
    hits = []
    for did, body in ents:
        low = body.lower()
        why = [x for x in terms if x.lower() in low]
        if did in want_ids or why:
            hits.append((did, body, why))
    print(f'# Decisions for {label} ({len(hits)} of {len(ents)}); matched on: {", ".join(terms) or "-"}\n')
    for did, body, why in hits:
        print(body)
        if why:
            print(f'  [matched: {", ".join(why[:6])}]')
        print()
    shown = sum(len(b.split()) for _, b, _ in hits)
    print(f'# {shown} words shown of {len(text.split())} in DECISIONS.md')


if __name__ == '__main__':
    main()
