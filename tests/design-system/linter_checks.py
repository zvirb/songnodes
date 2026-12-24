#!/usr/bin/env python3
"""App-repository extension wrapper for design-system/linters/check.py.

Runs canonical rule-ID linter checks over HTML, CSS, JS and TSX sources without
modifying design-system/linters/check.py from a queue worker run.
Usage: python -X utf8 tests/design-system/linter_checks.py <file|dir>... [--only ID ...] [--json]
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import os
import re
import sys
from typing import Dict, Iterable, List, Optional, Sequence, Set, Tuple

HERE = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))

REPO_CHECKS: Sequence[Tuple[str, str, str, Tuple[str, ...], str]] = (
    (
        "WRT",
        "WRT-006",
        r"""(?:>[^<>{}]*|\b(?:title|desc|summary|label|aria-label|alt|placeholder)\s*=\s*["'][^"']*|["'`](?:[^"'`\\]|\\.)*)\b(?:sorry|oops|apolog\w*)\b""",
        (".html", ".tsx"),
        "apology in UI copy; state cause and next action directly (WRT-006)",
    ),
)

SKIP_SUFFIXES = (".test.ts", ".test.tsx", ".spec.ts", ".spec.tsx")
SKIP_DIRS = {"node_modules", "dist", "coverage", ".git", "__pycache__", "test-results", "playwright-report"}


def strip_code_comments(content: str, ext: str) -> List[str]:
    """Blank comments while preserving line count so line numbers stay accurate."""
    if ext == ".html":
        blanked = re.sub(
            r"<!--[\s\S]*?-->",
            lambda m: re.sub(r"[^\n]", " ", m.group(0)),
            content,
        )
        return blanked.splitlines()

    lines = content.splitlines()
    cleaned: List[str] = []
    in_block = False
    for line in lines:
        buf: List[str] = []
        idx = 0
        length = len(line)
        while idx < length:
            if in_block:
                end_idx = line.find("*/", idx)
                if end_idx != -1:
                    in_block = False
                    buf.append(" " * (end_idx + 2 - idx))
                    idx = end_idx + 2
                else:
                    buf.append(" " * (length - idx))
                    idx = length
            else:
                sl_idx = line.find("//", idx)
                bl_idx = line.find("/*", idx)
                if sl_idx != -1 and (bl_idx == -1 or sl_idx < bl_idx):
                    buf.append(" " * (length - sl_idx))
                    idx = length
                elif bl_idx != -1:
                    buf.append(line[idx:bl_idx])
                    end_idx = line.find("*/", bl_idx + 2)
                    if end_idx != -1:
                        buf.append(" " * (end_idx + 2 - bl_idx))
                        idx = end_idx + 2
                    else:
                        in_block = True
                        buf.append(" " * (length - bl_idx))
                        idx = length
                else:
                    buf.append(line[idx:])
                    idx = length
        cleaned.append("".join(buf))
    return cleaned


def load_ds_linter(ds_root: str):
    """Load design-system/linters/check.py dynamically when running full scans."""
    check_path = os.path.join(ds_root, "linters", "check.py")
    if not os.path.isfile(check_path):
        return None
    spec = importlib.util.spec_from_file_location("sn_ds_linter", check_path)
    if spec is None or spec.loader is None:
        return None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def lint_repo_checks(path: str, only: Optional[Set[str]] = None) -> List[Dict[str, object]]:
    """Run canonical rule-ID checks in REPO_CHECKS against a single file."""
    ext = os.path.splitext(path)[1].lower()
    active = [c for c in REPO_CHECKS if ext in c[3] and (not only or c[1] in only)]
    if not active:
        return []
    raw = open(path, encoding="utf-8", errors="ignore").read()
    lines = strip_code_comments(raw, ext)
    findings: List[Dict[str, object]] = []
    for fam, cid, pattern, _, message in active:
        rx = re.compile(pattern, re.IGNORECASE)
        for line_no, line in enumerate(lines, 1):
            if rx.search(line):
                findings.append(
                    {
                        "file": path,
                        "line": line_no,
                        "check": cid,
                        "rule_family": fam,
                        "message": message,
                    }
                )
    return findings


def iter_target_files(targets: Iterable[str]) -> Iterable[str]:
    """Yield candidate source files under the given file or directory paths."""
    valid_exts = {".css", ".html", ".js", ".tsx", ".ts"}
    for target in targets:
        if os.path.isfile(target):
            yield target
            continue
        for root, dirs, files in os.walk(target):
            dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
            for name in sorted(files):
                if name.endswith(SKIP_SUFFIXES):
                    continue
                if os.path.splitext(name)[1].lower() in valid_exts:
                    yield os.path.join(root, name)


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Run SongNodes design-system linter checks.")
    parser.add_argument("targets", nargs="+", help="Files or directories to lint.")
    parser.add_argument("--ds", default=os.path.join(REPO_ROOT, "design-system"), help="Path to design-system root.")
    parser.add_argument("--only", nargs="*", help="Filter to specific check/rule IDs.")
    parser.add_argument("--include-base", action="store_true", help="Also run design-system/linters/check.py.")
    parser.add_argument("--json", action="store_true", help="Emit JSON findings.")
    args = parser.parse_args(argv)

    only_set = set(args.only) if args.only else None
    ds_mod = load_ds_linter(args.ds) if args.include_base else None

    findings: List[Dict[str, object]] = []
    for filepath in iter_target_files(args.targets):
        findings.extend(lint_repo_checks(filepath, only_set))
        if ds_mod is not None and filepath.endswith((".css", ".html", ".js")):
            base_hits = ds_mod.lint(filepath)
            if only_set:
                base_hits = [h for h in base_hits if h.get("check") in only_set]
            findings.extend(base_hits)

    if args.json:
        print(json.dumps(findings, indent=2))
    else:
        for item in findings:
            print(f"{item['file']}:{item['line']}  {item['check']}  {item['message']}")
        print(f"{len(findings)} findings")
    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main())
