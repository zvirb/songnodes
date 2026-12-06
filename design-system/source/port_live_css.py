#!/usr/bin/env python3
"""Port the LedgerSchedule LiveChange block of bundle.css to a target. Usage: port_live_css.py BUNDLE OUT PREFIX MAPJSON HEADER
MAPJSON maps source custom properties and literals to the target's tokens; any unmapped var() fails the build."""
import re, sys, json
src, out, pre, mp, header = sys.argv[1:6]
b = open(src, encoding='utf-8').read()
i = b.index('/* ---------- LiveChange ('); j = b.find('/* ----------', i + 20); blk = b[i:j if j > 0 else None]
blk = blk[blk.index('*/') + 2:]
M = json.loads(open(mp).read())
lines = [l for l in blk.split('\n') if not l.startswith(':root[data-motion="reduce"] *') and '.loading::after' not in l]
blk = '\n'.join(lines)
blk = re.sub(r"(?<![\w-])lc-", pre + "lc-", blk)
for k, v in sorted(M.get("literal", {}).items(), key=lambda kv: -len(kv[0])): blk = blk.replace(k, v)
def var(m):
    n = m.group(1)
    if any(n.startswith(x) for x in M.get("pass", [])): return m.group(0)
    if n in M["vars"]: return "var(--" + M["vars"][n] + (m.group(2) or "") + ")"
    raise SystemExit("unmapped token --" + n)
blk = re.sub(r"var\(--([a-z0-9-]+)(,[^)]*)?\)", var, blk)
open(out, 'w', encoding='utf-8').write(header.rstrip() + "\n" + blk.strip() + "\n")
print("css", len(blk), "->", out)
