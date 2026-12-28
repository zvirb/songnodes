#!/usr/bin/env python3
"""Comment-ratchet checker for SongNodes.

Enforces zero non-ADR prose comments inside cleaned modules listed in
`scripts/comment-ratchet-modules.txt`, and optionally rejects newly added
non-ADR comments in a `git diff` range while ensuring the ratchet list
never shrinks.
"""

from __future__ import annotations

import argparse
import io
import os
import re
import subprocess
import sys
import tokenize
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Set, Tuple

JS_TS_EXTS = (".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts")
CODE_EXTS = (".py",) + JS_TS_EXTS
EXCLUDED_PREFIXES = (
    "node_modules/",
    "frontend/node_modules/",
    "frontend/dist/",
    "frontend/coverage/",
    "frontend/src/styles/design-system/",
    # See ADR-094: queue rollback copies stay byte for byte as archived
    "plan/agent-queue/_archive/",
    ".git/",
)

ADR_JS_LINE_RE = re.compile(r"^//\s*See ADR-\d+(?::\s*\S.*)?$")
ADR_JS_BLOCK_RE = re.compile(r"^/\*\s*See ADR-\d+(?::\s*\S.*)?\s*\*/$")
ADR_PY_RE = re.compile(r"^#\s*See ADR-\d+(?::\s*\S.*)?$")

TS_REF_RE = re.compile(r"^///\s*<reference\s+[^>]+\/>$")
DS_BUNDLE_HEADER_RE = re.compile(r"^/\*\s*@ds-bundle:\s*\{.+\}\s*\*/$")
TS_DIRECTIVE_LINE_RE = re.compile(r"^//\s*@ts-(?:ignore|expect-error|nocheck|check)\s*$")
VITEST_ENV_RE = re.compile(r"^@vitest-environment\s+[A-Za-z0-9_-]+$")
VITEST_ENV_LINE_RE = re.compile(r"^//\s*@vitest-environment\s+[A-Za-z0-9_-]+$")
JS_LINT_DISABLE_BLOCK_RE = re.compile(
    r"^/\*\s*(?:eslint|oxlint)-disable(?:-next-line|-line)?\s+[A-Za-z0-9_@/-]+(?:,\s*[A-Za-z0-9_@/-]+)*\s*\*/$"
)
JS_LINT_DISABLE_LINE_RE = re.compile(
    r"^//\s*(?:eslint|oxlint)-disable(?:-next-line|-line)?\s+[A-Za-z0-9_@/-]+(?:,\s*[A-Za-z0-9_@/-]+)*$"
)
PY_DIRECTIVE_RE = re.compile(
    r"^#\s*(?:noqa(?::\s*[A-Z0-9,\s]+)?|type:\s*ignore(?:\[[A-Za-z0-9_,\s-]+\])?|pragma:\s*no cover)\s*$"
)

HUNK_RE = re.compile(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@")

REGEX_PREV_WORDS = frozenset(
    {
        "return",
        "throw",
        "case",
        "typeof",
        "void",
        "delete",
        "in",
        "instanceof",
        "new",
        "yield",
        "await",
        "of",
        "else",
        "do",
    }
)
REGEX_PREV_CHARS = frozenset("({[=:;,!&|?+-*%~^<>")


def is_excluded_relpath(rel_path: str) -> bool:
    """Return True if a repository-relative POSIX path should be skipped."""
    norm = rel_path.replace("\\", "/").lstrip("./")
    if any(norm.startswith(prefix) for prefix in EXCLUDED_PREFIXES):
        return True
    return "__pycache__" in norm.split("/")


def is_allowed_comment(text: str, start_line: int, ext: str) -> bool:
    """Return True if a comment is an ADR pointer or an allowlisted bare pragma."""
    stripped = text.strip()
    is_single_line = "\n" not in stripped and "\r" not in stripped

    if ext == ".py":
        if start_line == 1 and stripped.startswith("#!"):
            return True
        if is_single_line and ADR_PY_RE.match(stripped):
            return True
        if is_single_line and PY_DIRECTIVE_RE.match(stripped):
            return True
        return False

    if ext in JS_TS_EXTS:
        if is_single_line and (ADR_JS_LINE_RE.match(stripped) or ADR_JS_BLOCK_RE.match(stripped)):
            return True
        if start_line == 1 and is_single_line and DS_BUNDLE_HEADER_RE.match(stripped):
            return True
        if is_single_line and (
            TS_REF_RE.match(stripped)
            or TS_DIRECTIVE_LINE_RE.match(stripped)
            or VITEST_ENV_LINE_RE.match(stripped)
            or JS_LINT_DISABLE_BLOCK_RE.match(stripped)
            or JS_LINT_DISABLE_LINE_RE.match(stripped)
        ):
            return True
        if stripped.startswith("/*") and stripped.endswith("*/"):
            inner = stripped[2:-2]
            non_empty = [
                line.strip().lstrip("*").strip()
                for line in inner.splitlines()
                if line.strip().lstrip("*").strip()
            ]
            if len(non_empty) == 1 and VITEST_ENV_RE.match(non_empty[0]):
                return True
        return False

    return True


def extract_python_comments(text: str) -> List[Tuple[int, int, str]]:
    """Extract Python comments as (start_line, end_line, raw_comment)."""
    comments: List[Tuple[int, int, str]] = []
    try:
        for tok in tokenize.generate_tokens(io.StringIO(text).readline):
            if tok.type == tokenize.COMMENT:
                comments.append((tok.start[0], tok.end[0], tok.string))
    except tokenize.TokenError:
        pass
    return comments


def _can_start_regex(prev_sig_char: str, prev_word: str, prev_two_chars: str) -> bool:
    """Return True when '/' is in expression-start position for a regex literal."""
    if not prev_sig_char and not prev_word:
        return True
    if prev_word in REGEX_PREV_WORDS:
        return True
    if prev_two_chars in ("++", "--"):
        return False
    if prev_sig_char in REGEX_PREV_CHARS:
        return True
    return False


def extract_js_ts_comments(text: str) -> List[Tuple[int, int, str]]:
    """Extract JS/TS comments as (start_line, end_line, raw_comment)."""
    comments: List[Tuple[int, int, str]] = []
    n = len(text)
    i = 0
    line = 1
    mode = "code"
    template_brace_depths: List[int] = []
    in_regex_class = False
    comment_start_idx = 0
    comment_start_line = 1
    prev_sig_char = ""
    prev_two_chars = ""
    prev_word = ""

    while i < n:
        ch = text[i]

        if mode == "code":
            if ch == "\n":
                line += 1
                i += 1
                continue
            if ch in (" ", "\t", "\r"):
                i += 1
                continue
            if ch == "/" and i + 1 < n and text[i + 1] == "/":
                mode = "line_comment"
                comment_start_idx = i
                comment_start_line = line
                i += 2
                continue
            if ch == "/" and i + 1 < n and text[i + 1] == "*":
                mode = "block_comment"
                comment_start_idx = i
                comment_start_line = line
                i += 2
                continue
            if ch == "'":
                mode = "single_quote"
                prev_sig_char = "'"
                prev_two_chars = prev_sig_char
                prev_word = ""
                i += 1
                continue
            if ch == '"':
                mode = "double_quote"
                prev_sig_char = '"'
                prev_two_chars = prev_sig_char
                prev_word = ""
                i += 1
                continue
            if ch == "`":
                mode = "template"
                prev_sig_char = "`"
                prev_two_chars = prev_sig_char
                prev_word = ""
                i += 1
                continue
            if ch == "/" and _can_start_regex(prev_sig_char, prev_word, prev_two_chars) and prev_two_chars != "</":
                mode = "regex"
                in_regex_class = False
                i += 1
                continue
            if ch == "{" and template_brace_depths:
                template_brace_depths[-1] += 1
            elif ch == "}" and template_brace_depths:
                template_brace_depths[-1] -= 1
                if template_brace_depths[-1] == 0:
                    template_brace_depths.pop()
                    mode = "template"
                    prev_sig_char = "}"
                    prev_two_chars = prev_sig_char
                    prev_word = ""
                    i += 1
                    continue

            if ch.isalnum() or ch in ("_", "$"):
                j = i
                while j < n and (text[j].isalnum() or text[j] in ("_", "$")):
                    j += 1
                prev_word = text[i:j]
                prev_sig_char = text[j - 1]
                prev_two_chars = text[max(i, j - 2) : j]
                i = j
                continue

            prev_two_chars = (prev_sig_char + ch)[-2:]
            prev_sig_char = ch
            prev_word = ""
            i += 1
            continue

        if mode == "line_comment":
            if ch == "\n":
                comments.append((comment_start_line, comment_start_line, text[comment_start_idx:i].rstrip("\r")))
                mode = "code"
                line += 1
            i += 1
            continue

        if mode == "block_comment":
            if ch == "\n":
                line += 1
                i += 1
                continue
            if ch == "*" and i + 1 < n and text[i + 1] == "/":
                comments.append((comment_start_line, line, text[comment_start_idx : i + 2]))
                mode = "code"
                i += 2
                continue
            i += 1
            continue

        if mode == "single_quote":
            if ch == "\\":
                i += 2
                continue
            if ch == "\n":
                line += 1
                mode = "code"
            elif ch == "'":
                mode = "code"
            i += 1
            continue

        if mode == "double_quote":
            if ch == "\\":
                i += 2
                continue
            if ch == "\n":
                line += 1
                mode = "code"
            elif ch == '"':
                mode = "code"
            i += 1
            continue

        if mode == "template":
            if ch == "\\":
                if i + 1 < n and text[i + 1] == "\n":
                    line += 1
                i += 2
                continue
            if ch == "\n":
                line += 1
                i += 1
                continue
            if ch == "$" and i + 1 < n and text[i + 1] == "{":
                template_brace_depths.append(1)
                mode = "code"
                prev_sig_char = "{"
                prev_two_chars = "${"
                prev_word = ""
                i += 2
                continue
            if ch == "`":
                mode = "code"
            i += 1
            continue

        if mode == "regex":
            if ch == "\\":
                i += 2
                continue
            if ch == "\n":
                line += 1
                mode = "code"
                i += 1
                continue
            if ch == "[" and not in_regex_class:
                in_regex_class = True
                i += 1
                continue
            if ch == "]" and in_regex_class:
                in_regex_class = False
                i += 1
                continue
            if ch == "/" and not in_regex_class:
                mode = "code"
                prev_sig_char = "/"
                prev_two_chars = "/"
                prev_word = ""
            i += 1
            continue

    if mode == "line_comment":
        comments.append((comment_start_line, comment_start_line, text[comment_start_idx:].rstrip("\r")))

    return comments


def extract_comments(text: str, ext: str) -> List[Tuple[int, int, str]]:
    """Extract all comments for the given file extension."""
    if ext == ".py":
        return extract_python_comments(text)
    if ext in JS_TS_EXTS:
        return extract_js_ts_comments(text)
    return []


def format_violation(rel_path: str, start_line: int, raw_comment: str, ext: str) -> str:
    """Format a disallowed comment error message."""
    preview = " ".join(raw_comment.split())
    if len(preview) > 60:
        preview = preview[:57] + "..."
    pointer = "# See ADR-NNN: <reason>" if ext == ".py" else "// See ADR-NNN: <reason>"
    return (
        f"{rel_path}:{start_line}: disallowed comment ({preview}); "
        f"move decisions to docs/adr/ADR-NNN-<slug>.md and leave only '{pointer}', or delete."
    )


def check_file_comments(
    path: Path,
    rel_path: str,
    target_lines: Optional[Set[int]] = None,
) -> List[str]:
    """Return comment-ratchet violation messages for a single file."""
    ext = path.suffix.lower()
    if ext not in CODE_EXTS or is_excluded_relpath(rel_path):
        return []
    text = path.read_text(encoding="utf-8", errors="replace")
    errors: List[str] = []
    for start_line, end_line, raw_comment in extract_comments(text, ext):
        if target_lines is not None:
            if not any(ln in target_lines for ln in range(start_line, end_line + 1)):
                continue
        if not is_allowed_comment(raw_comment, start_line, ext):
            errors.append(format_violation(rel_path, start_line, raw_comment, ext))
    return errors


def load_ratchet_modules_text(content: str) -> List[str]:
    """Parse non-empty, non-comment module paths from ratchet file contents."""
    modules: List[str] = []
    for raw in content.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        modules.append(line.replace("\\", "/").strip("/"))
    return modules


def load_ratchet_modules(modules_file: Path) -> List[str]:
    """Read module paths from the ratchet allowlist file."""
    if not modules_file.exists():
        return []
    return load_ratchet_modules_text(modules_file.read_text(encoding="utf-8"))


def check_ratcheted_modules(root: Path, modules_file: Path) -> List[str]:
    """Check every code file inside every module listed in `modules_file`."""
    errors: List[str] = []
    for mod in load_ratchet_modules(modules_file):
        target = root / mod
        if not target.exists():
            errors.append(f"{modules_file.name}: ratcheted path '{mod}' does not exist")
            continue
        if target.is_file():
            errors.extend(check_file_comments(target, mod))
            continue
        for dirpath, dirnames, filenames in os.walk(target):
            dirnames[:] = sorted(d for d in dirnames if d not in ("node_modules", "__pycache__", ".git", "dist", "coverage"))
            for name in sorted(filenames):
                full = Path(dirpath) / name
                rel = full.relative_to(root).as_posix()
                errors.extend(check_file_comments(full, rel))
    return errors


def parse_diff_added_lines(diff_text: str) -> Dict[str, Set[int]]:
    """Parse `git diff -U0` output into `{rel_path: {added_line_numbers}}`."""
    added: Dict[str, Set[int]] = {}
    current_path: Optional[str] = None
    for raw in diff_text.splitlines():
        if raw.startswith("+++ "):
            target = raw[4:].strip()
            if target == "/dev/null":
                current_path = None
            elif target.startswith("b/"):
                current_path = target[2:]
            else:
                current_path = target
            continue
        if current_path is None:
            continue
        match = HUNK_RE.match(raw)
        if match:
            start = int(match.group(1))
            count = int(match.group(2)) if match.group(2) is not None else 1
            if count > 0:
                added.setdefault(current_path, set()).update(range(start, start + count))
    return added


def check_diff_files(root: Path, added_lines_by_file: Dict[str, Set[int]]) -> List[str]:
    """Check newly added/modified lines in diffed files for disallowed comments."""
    errors: List[str] = []
    for rel_path, lines in sorted(added_lines_by_file.items()):
        full = root / rel_path
        if not full.is_file():
            continue
        errors.extend(check_file_comments(full, rel_path, target_lines=lines))
    return errors


def check_ratchet_monotonicity(
    root: Path,
    modules_file: Path,
    diff_spec: str,
) -> List[str]:
    """Ensure no module entry was removed from the ratchet list compared to diff base."""
    if "..." in diff_spec:
        base_rev = diff_spec.split("...", 1)[0]
    elif ".." in diff_spec:
        base_rev = diff_spec.split("..", 1)[0]
    else:
        return []
    try:
        rel_modules = modules_file.resolve().relative_to(root.resolve()).as_posix()
    except ValueError:
        return []
    proc = subprocess.run(
        ["git", "-C", str(root), "show", f"{base_rev}:{rel_modules}"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    if proc.returncode != 0:
        return []
    old_modules = set(load_ratchet_modules_text(proc.stdout))
    new_modules = set(load_ratchet_modules(modules_file))
    removed = sorted(old_modules - new_modules)
    return [
        f"{rel_modules}: ratcheted module '{mod}' cannot be removed from the comment ratchet"
        for mod in removed
    ]


def check_diff(root: Path, modules_file: Path, diff_spec: str) -> List[str]:
    """Run monotonicity and added-line comment checks for `git diff` range `diff_spec`."""
    errors = check_ratchet_monotonicity(root, modules_file, diff_spec)
    proc = subprocess.run(
        ["git", "-C", str(root), "-c", "core.quotepath=false", "diff", "-U0", "--diff-filter=AM", diff_spec],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if proc.returncode != 0:
        errors.append(f"git diff {diff_spec} failed: {proc.stderr.strip()}")
        return errors
    added = parse_diff_added_lines(proc.stdout)
    errors.extend(check_diff_files(root, added))
    return errors


def main(argv: Optional[Sequence[str]] = None) -> int:
    """CLI entrypoint for the comment-ratchet checker."""
    repo_root = Path(__file__).resolve().parents[1]
    default_modules = Path(__file__).resolve().parent / "comment-ratchet-modules.txt"

    parser = argparse.ArgumentParser(description="Enforce the SongNodes ADR comment ratchet.")
    parser.add_argument("--check", action="store_true", help="Exit 1 if any disallowed comment is found.")
    parser.add_argument("--root", type=Path, default=repo_root, help="Repository root directory.")
    parser.add_argument("--modules-file", type=Path, default=default_modules, help="Ratcheted modules list.")
    parser.add_argument("--diff", default=None, help="Git diff spec (e.g. BASE...HEAD) to check new lines.")
    args = parser.parse_args(argv)

    errors = check_ratcheted_modules(args.root, args.modules_file)
    if args.diff:
        errors.extend(check_diff(args.root, args.modules_file, args.diff))

    for err in errors:
        print(err)

    if errors and args.check:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
