#!/usr/bin/env python3
"""Row effectiveness check (rule Q036, Markus chat Tue 1 Dec 2026; modelled on Bean Alliance tools/row_effectiveness.py): counts wasted runs from qdb/queue.db (claims and tasks), opened read only. Never writes."""
import sqlite3, json, re, os, argparse, collections
from datetime import datetime, timedelta, timezone
ap = argparse.ArgumentParser(); ap.add_argument('--days', type=int, default=7); ap.add_argument('--out'); a = ap.parse_args()
Q = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
db = sqlite3.connect(f"file:{os.path.join(Q, 'qdb', 'queue.db')}?mode=ro", uri=True)
T = {r[0]: dict(id=r[0], title=r[1], state=r[2], parent=r[3], added=r[4], notes=r[5] or '')
     for r in db.execute('select id,title,state,parent,added,run_notes from tasks')}
since = datetime.now(timezone.utc) - timedelta(days=a.days)
def ts(x):
    try: d = datetime.fromisoformat(str(x).replace('Z', '+00:00')); return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
    except Exception: return None
C = []
for (raw,) in db.execute('select raw from claims'):
    try: c = json.loads(raw)
    except Exception: continue
    st = ts(c.get('started'))
    if st and st >= since: C.append(c)
def is_open(i): return T.get(i, {}).get('state') not in ('Done', 'Retired', 'Split', None)
short = lambda i: i.split('-')[0]
claims = collections.Counter(); hand = collections.Counter(); by_agent = collections.defaultdict(set); pkg = []
for c in C:
    done = set(c.get('completed_tasks') or [])
    for i in c.get('tasks') or []:
        claims[i] += 1; by_agent[c.get('agent')].add(i)
        if i not in done and c.get('released'):
            hand[i] += 1
            if re.search(r"No module named|ModuleNotFoundError|command not found|not installed|npm ERR!|Cannot find module", str(c.get('reason', ''))):
                pkg.append(f"- {short(i)} by {c.get('agent')}: {str(c.get('reason'))[:120]}")
out = [f'# SongNodes row effectiveness, last {a.days} days ({len(C)} claims)', '']
def sec(title, rows): out.extend([f'## {title} ({len(rows)})'] + (rows or ['- none']) + [''])
sec('A. Tasks claimed 3 or more times', [f'- {short(i)}: {n} claims; now {T.get(i,{}).get("state","?")}' for i, n in claims.most_common() if n >= 3])
sec('B. Open tasks with 2 or more hand-backs', [f'- {short(i)}: {n} hand-backs; {T[i]["state"]}' for i, n in hand.most_common() if n >= 2 and is_open(i)])
rem = [f'- {short(i)} (parent {short(str(t["parent"]))}): {str(t["title"])[:80]}' for i, t in T.items()
       if ts(t['added']) and ts(t['added']) >= since and (re.search(r'remainder|follow-?up|part 2|another run', str(t['title']), re.I)
       or any(str(t['parent']) in s for s in by_agent.values()))]
sec('C. Remainder or follow-up tasks added in the window (check the run that claimed the parent)', rem)
sec('D. Hand-backs blamed on an installable package', pkg)
txt = '\n'.join(out); print(txt)
if a.out: open(a.out, 'w', encoding='utf-8').write(txt)
