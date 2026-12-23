#!/usr/bin/env python3
"""Read-only emitter for queue.py amend and Split commands to regroup WQ00268..WQ03090.

Queries plan/agent-queue/qdb/queue.db via qdb.py (read-only) and prints the exact
queue.py amend and queue.py transition --state Split commands for <=40-rule batches.
Never executes queue.py itself; run only after Markus approves in chat.
"""

from __future__ import annotations

import argparse
import collections
import csv
import io
import math
import shlex
import subprocess
import sys
from typing import Dict, List

DEFAULT_QDB_PY = r"D:\beanAlliance\beanAllianceOne\build\queue-monitor\docker\standalone\qdb.py"
DEFAULT_QDB_DB = r"E:\songnodes\plan\agent-queue\qdb\queue.db"
RESEARCH_TASK = "WQ00267-63bf150c18334001ac1d1f2f2c5e22e8"


def fetch_coverage_rows(qdb_py: str, qdb_db: str) -> List[Dict[str, str]]:
    sql = (
        "SELECT id, seq, origin, folders, state FROM tasks "
        "WHERE origin LIKE 'chat:2026-12-06-ds-coverage:%' "
        f"AND id != '{RESEARCH_TASK}' AND state = 'Ready' ORDER BY seq"
    )
    proc = subprocess.run(
        [sys.executable, "-X", "utf8", qdb_py, "sql", qdb_db, sql],
        capture_output=True,
        text=True,
        check=True,
    )
    return list(csv.DictReader(io.StringIO(proc.stdout)))


def emit_commands(rows: List[Dict[str, str]], agent: str, layout: str, max_rules: int) -> List[str]:
    by_family: Dict[str, List[Dict[str, str]]] = collections.defaultdict(list)
    for row in rows:
        rule_id = row["origin"].split(":")[-1]
        row["rule_id"] = rule_id
        by_family[rule_id.split("-")[0]].append(row)

    commands: List[str] = []
    for fam in sorted(by_family):
        frows = by_family[fam]
        parts = math.ceil(len(frows) / max_rules)
        chunk_size = math.ceil(len(frows) / parts)
        prev_survivor = RESEARCH_TASK
        for idx in range(parts):
            chunk = frows[idx * chunk_size : (idx + 1) * chunk_size]
            survivor = chunk[0]["id"]
            merged = [r["id"] for r in chunk[1:]]
            rule_list = ", ".join(r["rule_id"] for r in chunk)
            part_tag = f" (part {idx + 1} of {parts})" if parts > 1 else ""
            if layout == "sharded" and parts > 1:
                res_file = f"tests/design-system/checks/{fam}-{idx + 1:02d}.yaml"
                dep = RESEARCH_TASK
            else:
                res_file = f"tests/design-system/checks/{fam}.yaml"
                dep = prev_survivor
            desc = (
                f"Design-system rule coverage for {fam}{part_tag}: add executable checks "
                f"({chunk[0]['rule_id']}..{chunk[-1]['rule_id']}, {len(chunk)} rules) in {res_file}"
            )
            c1 = f"Add executable checks for {len(chunk)} {fam} rules ({rule_list}) in {res_file} (or tests/design-system/linter_checks.py for general lint rules)"
            c2 = "Verify every added check passes on the current system and fails on an isolated broken mutation"
            c3 = "Precheck (check_design_system.py --strict and tsc --noEmit) and coverage.py validation pass before stage"
            note = f"{agent}: regroup {len(chunk)} {fam} coverage rules{part_tag} per WQ00267"

            amend_argv = [
                "python",
                "-X",
                "utf8",
                "plan/agent-queue/tools/queue.py",
                "amend",
                "--agent",
                agent,
                "--tasks",
                survivor,
                "--description",
                desc,
                "--resources",
                f"file:{res_file}",
                "--dependencies",
                dep,
                "--set-criteria",
                c1,
                c2,
                c3,
                "--note",
                note,
            ]
            commands.append(" ".join(shlex.quote(x) for x in amend_argv))

            if merged:
                split_note = (
                    f"{agent}: merged into {survivor} ({fam}{part_tag}: "
                    f"{chunk[0]['rule_id']}..{chunk[-1]['rule_id']}) per WQ00267 and Q040"
                )
                split_argv = [
                    "python",
                    "-X",
                    "utf8",
                    "plan/agent-queue/tools/queue.py",
                    "transition",
                    "--agent",
                    agent,
                    "--tasks",
                    *merged,
                    "--state",
                    "Split",
                    "--children",
                    survivor,
                    "--note",
                    split_note,
                ]
                commands.append(" ".join(shlex.quote(x) for x in split_argv))
            prev_survivor = survivor
    return commands


def main() -> int:
    ap = argparse.ArgumentParser(description="Emit read-only queue.py regrouping commands.")
    ap.add_argument("--qdb-py", default=DEFAULT_QDB_PY)
    ap.add_argument("--qdb-db", default=DEFAULT_QDB_DB)
    ap.add_argument("--agent", default="planner-regroup")
    ap.add_argument("--layout", choices=["sharded", "chained"], default="sharded")
    ap.add_argument("--max-rules", type=int, default=40)
    args = ap.parse_args()

    rows = fetch_coverage_rows(args.qdb_py, args.qdb_db)
    cmds = emit_commands(rows, args.agent, args.layout, args.max_rules)
    for cmd in cmds:
        print(cmd)
    return 0


if __name__ == "__main__":
    sys.exit(main())
