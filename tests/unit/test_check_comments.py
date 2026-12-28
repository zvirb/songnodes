"""Unit tests for scripts/check_comments.py."""

import importlib.util
from pathlib import Path

SCRIPT_PATH = Path(__file__).resolve().parents[2] / "scripts" / "check_comments.py"
SPEC = importlib.util.spec_from_file_location("check_comments", SCRIPT_PATH)
cc = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(cc)


def _write(root: Path, rel: str, text: str) -> Path:
    path = root / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


def test_clean_ts_and_python_pass(tmp_path: Path) -> None:
    """Modules with zero comments pass."""
    _write(tmp_path, "mod/a.ts", "export const x = 1;\n")
    _write(tmp_path, "mod/b.py", '"""Docstring."""\ndef f() -> int:\n    return 1\n')
    mods = _write(tmp_path, "modules.txt", "mod\n")
    assert cc.check_ratcheted_modules(tmp_path, mods) == []


def test_adr_pointers_allowed_and_malformed_rejected(tmp_path: Path) -> None:
    """Valid one-line ADR pointers pass; malformed or multiline pointers fail."""
    ok_ts = _write(
        tmp_path,
        "ok/a.tsx",
        "// See ADR-014: keep this check\n"
        "export const C = () => <div>{/* See ADR-002: portal order */}</div>;\n",
    )
    ok_py = _write(
        tmp_path,
        "ok/b.py",
        "# See ADR-003: preserve legacy alias\nx = 1\n",
    )
    assert cc.check_file_comments(ok_ts, "ok/a.tsx") == []
    assert cc.check_file_comments(ok_py, "ok/b.py") == []

    bad_ts = _write(
        tmp_path,
        "bad/a.ts",
        "// ADR-014 missing See\n"
        "// See ADR: missing number\n"
        "/* See ADR-014:\nmultiline prose */\n",
    )
    bad_py = _write(
        tmp_path,
        "bad/b.py",
        "# TODO See ADR-001\n",
    )
    assert len(cc.check_file_comments(bad_ts, "bad/a.ts")) == 3
    assert len(cc.check_file_comments(bad_py, "bad/b.py")) == 1


def test_directives_allowlist(tmp_path: Path) -> None:
    """Bare runner/compiler directives pass, while directives with prose fail."""
    ok_ts = _write(
        tmp_path,
        "ok/a.test.tsx",
        "/**\n * @vitest-environment jsdom\n */\n"
        "// @vitest-environment node\n"
        "/* eslint-disable jsx-a11y/prefer-tag-over-role, @typescript-eslint/no-unsafe-type-assertion */\n"
        "// oxlint-disable-next-line no-unused-vars\n"
        "// @ts-ignore\n"
        "// @ts-expect-error\n"
        '/// <reference types="vite/client" />\n'
        "export const x = 1;\n",
    )
    ok_py = _write(
        tmp_path,
        "ok/b.py",
        "#!/usr/bin/env python3\n"
        "import x  # noqa: E402\n"
        "y = 1  # type: ignore[assignment]\n",
    )
    assert cc.check_file_comments(ok_ts, "ok/a.test.tsx") == []
    assert cc.check_file_comments(ok_py, "ok/b.py") == []

    bad_ts = _write(
        tmp_path,
        "bad/a.test.tsx",
        "/** @vitest-environment jsdom because window */\n"
        "// @vitest-environment jsdom needed here\n"
        "/* eslint-disable no-unused-vars because lazy */\n"
        "// @ts-ignore legacy prop mismatch\n",
    )
    bad_py = _write(
        tmp_path,
        "bad/b.py",
        "import x  # noqa: E402 circular hack\n",
    )
    assert len(cc.check_file_comments(bad_ts, "bad/a.test.tsx")) == 4
    assert len(cc.check_file_comments(bad_py, "bad/b.py")) == 1


def test_ds_bundle_header_allowlist(tmp_path: Path) -> None:
    """Line-1 @ds-bundle metadata JSON comment passes; non-line-1 or invalid prose fails."""
    ok_js = _write(
        tmp_path,
        "ok/bundle.js",
        '/* @ds-bundle: {"format":4,"namespace":"SongNodes","components":[]} */\n'
        "window.SongNodes = {};\n",
    )
    assert cc.check_file_comments(ok_js, "ok/bundle.js") == []

    bad_line2 = _write(
        tmp_path,
        "bad/bundle.js",
        'window.SongNodes = {};\n'
        '/* @ds-bundle: {"format":4,"namespace":"SongNodes","components":[]} */\n',
    )
    bad_prose = _write(
        tmp_path,
        "bad/prose.js",
        "/* @ds-bundle: some freeform prose */\n",
    )
    assert len(cc.check_file_comments(bad_line2, "bad/bundle.js")) == 1
    assert len(cc.check_file_comments(bad_prose, "bad/prose.js")) == 1


def test_strings_globs_templates_and_regex_no_false_positives(tmp_path: Path) -> None:
    """Slashes and comment tokens inside literals or regexes are ignored."""
    f = _write(
        tmp_path,
        "mod/literals.ts",
        "const glob = import.meta.glob('../features/*/route.tsx');\n"
        'const url = "https://example.com//a/*b*/";\n'
        "const host = 'localhost';\n"
        "const tpl = `http://${host}//path/*not-comment*/`;\n"
        "const re = /https?:\\/\\/[^/]+/;\n"
        "export { glob, url, tpl, re };\n",
    )
    assert cc.check_file_comments(f, "mod/literals.ts") == []

    with_nested = _write(
        tmp_path,
        "mod/nested.ts",
        "const tpl = `prefix ${/* disallowed */ 1}`;\n",
    )
    errs = cc.check_file_comments(with_nested, "mod/nested.ts")
    assert len(errs) == 1
    assert "mod/nested.ts:1:" in errs[0]


def test_disallowed_comments_report_exact_lines(tmp_path: Path) -> None:
    """Line numbers and remediation hints appear for TS and Python comments."""
    ts_file = _write(
        tmp_path,
        "mod/x.ts",
        "const a = 1;\n// Vite specific\n/* old note */\nexport { a };\n",
    )
    py_file = _write(
        tmp_path,
        "mod/y.py",
        "a = 1\n# Strip chars\nb = 2\n",
    )
    ts_errs = cc.check_file_comments(ts_file, "mod/x.ts")
    py_errs = cc.check_file_comments(py_file, "mod/y.py")
    assert len(ts_errs) == 2
    assert ts_errs[0].startswith("mod/x.ts:2:")
    assert ts_errs[1].startswith("mod/x.ts:3:")
    assert len(py_errs) == 1
    assert py_errs[0].startswith("mod/y.py:2:")


def test_diff_hunk_parser_and_targeted_check(tmp_path: Path) -> None:
    """Diff mode flags comments on added lines while ignoring untouched lines."""
    _write(
        tmp_path,
        "unratcheted/demo.ts",
        "// pre-existing untouched comment\n"
        "export const a = 1;\n"
        "// newly added comment\n"
        "export const b = 2;\n",
    )
    diff_text = (
        "diff --git a/unratcheted/demo.ts b/unratcheted/demo.ts\n"
        "--- a/unratcheted/demo.ts\n"
        "+++ b/unratcheted/demo.ts\n"
        "@@ -2,0 +3,2 @@\n"
        "+// newly added comment\n"
        "+export const b = 2;\n"
    )
    added = cc.parse_diff_added_lines(diff_text)
    assert added == {"unratcheted/demo.ts": {3, 4}}
    errs = cc.check_diff_files(tmp_path, added)
    assert len(errs) == 1
    assert errs[0].startswith("unratcheted/demo.ts:3:")


def test_queue_archive_is_skipped_but_the_live_queue_tool_is_not(tmp_path: Path) -> None:
    """Rollback copies are left as archived; the same comment in the live tool still fails."""
    for rel in ("plan/agent-queue/_archive/run-1/queue.py", "plan/agent-queue/tools/queue.py"):
        _write(tmp_path, rel, "# plain comment\nX = 1\n")
    modules = _write(tmp_path, "modules.txt", "plan\n")

    errors = cc.check_ratcheted_modules(tmp_path, modules)

    assert len(errors) == 1
    assert errors[0].startswith("plan/agent-queue/tools/queue.py:1:")


def test_repo_ratcheted_modules_pass() -> None:
    """The repository's own ratcheted modules pass with zero disallowed comments."""
    repo_root = Path(__file__).resolve().parents[2]
    modules_file = repo_root / "scripts" / "comment-ratchet-modules.txt"
    assert cc.check_ratcheted_modules(repo_root, modules_file) == []
