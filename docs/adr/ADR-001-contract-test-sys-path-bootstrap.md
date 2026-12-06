# ADR-001: Keep repo-root `sys.path` bootstrap in contract tests

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/contracts/test_normalise.py` (line 6)
  - `tests/contracts/test_contracts.py` (line 8)

## Context

Contract tests under `tests/contracts/` import top-level packages from the repository root (`contracts.normalise` and `pipeline.djlib.normalise`). Although the root `pytest.ini` configures `pythonpath = .`, contract tests are also invoked directly or from CI/local shells without `PYTHONPATH=.` or without picking up the root `pytest.ini` (for example `pytest` run from a subdirectory, `-c /dev/null`, or direct script invocation). Removing the explicit `sys.path.insert(0, repo_root)` workaround causes `ModuleNotFoundError` for `contracts` and `pipeline` in those invocations.

## Decision

Keep the explicit `sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')))` bootstrap before root-package imports in `tests/contracts/test_normalise.py` rather than relying exclusively on `PYTHONPATH` or `pytest.ini` discovery. Do not remove or reorder it as an E402 / import-sorting cleanup without replacing it with an installed editable package layout across every CI and local test invocation.

## Consequences

- `tests/contracts/test_normalise.py` remains runnable regardless of working directory or `PYTHONPATH`.
- Imports following `sys.path.insert(...)` intentionally stay below module-level path setup rather than at the top of the file.
