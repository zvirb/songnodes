# ADR-055: Agent Queue and Feature Import Test Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/test_agent_queue.py`
  - `tests/test_check_feature_imports.py`

## Context

Two core repository test suites encode non-obvious invariants to prevent regressions in tooling and architecture gates:

1. **Dual-store and atomic governance invariants (`tests/test_agent_queue.py`):**
   - Every queue test is parametrized across both `shadow` and `authoritative` (`qdb/queue.db`) storage modes (`WQ00203`).
   - Database ownership belongs strictly to `main` so branch-local copies maintain separate `qdb/queue-db.json` metadata (`Q011`, `Q026`).
   - Assertions verify the `meta`, `tasks`, and `status` SQLite tables remain current because Queue Monitor's `qdb.py` reads them directly.
   - `test_rule_adds_row_migrates_status_and_regenerates_views_in_one_write` verifies that the `rule` command updates `GOVERNANCE.md` and generated views atomically (`WQ00210`, `WQ00220`).
2. **Relative intra-feature import disambiguation (`tests/test_check_feature_imports.py`):**
   - Verifies that a relative import like `../sub/setBuilder` from `alpha/sub/x.ts` resolves inside feature `alpha` rather than triggering a false-positive cross-feature violation if another feature shares the name `setBuilder`.

## Decision

Preserve dual-store parametrization, `main`-vs-branch store separation, Queue Monitor SQLite table checks, atomic `rule` write assertions, and relative-import feature resolution coverage across test edits.

## Consequences

Dropping dual-store parametrization, relaxing branch isolation, or simplifying the feature-import collision fixture would weaken automated regression coverage for queue integrity and architectural module boundaries.
