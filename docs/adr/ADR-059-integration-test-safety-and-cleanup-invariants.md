# ADR-059: Integration Test Safety Guards, Outbox Regression, and LIFO Cleanup

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/integration/conftest.py`
  - `tests/integration/scenarios/outbox_restore.py`
  - `tests/integration/scenarios/projection.py`
  - `tests/integration/scenarios/worker.py`
  - `tests/integration/test_dev_catalog_reads.py`
  - `tests/integration/test_dev_catalog_writes.py`
  - `tests/integration/test_dev_datalayer_api.py`
  - `tests/integration/test_dev_jobs.py`
  - `tests/integration/test_dev_worker.py`
  - `tests/integration/test_dev_workflows.py`

## Context

`tests/integration/` exercises live PostgreSQL, worker, projection, and REST API state and depends on strict safety and ordering invariants:

1. **Sibling import path (`conftest.py`):** Adds `tests/integration` to `sys.path` so bare sibling imports (`hygiene`, `scenario_runner`, `test_dev_workflows`) work identically under `pytest` and `unittest discover -s tests/integration`.
2. **Non-empty catalog safety skip (`scenarios/projection.py`, `scenarios/worker.py`):** `projection.rebuild()`, `projection.reconcile()`, backfill, and consumer runs act catalog-wide and MUST abort with `SCENARIO-SKIP` when `silver_enriched_tracks` or `projection_tracks` already contains data.
3. **Dump/restore txid regression (`scenarios/outbox_restore.py`):** Reproduces the 2 Nov 2026 failure where restoring outbox history and consumer offsets into a fresh cluster resets PostgreSQL's `txid` counter below saved offsets, stalling all new events unless handled.
4. **Catalog read contracts (`test_dev_catalog_reads.py`):** Explicit silver `NULL` beats stale JSON payloads; valid silver BPM `240` outside the scraper's `60–200` rule is preserved; multi-provider tracks expose `data_source = None`.
5. **LIFO orphan cleanup & worker deletion order (`test_dev_{catalog_writes,datalayer_api,jobs,worker,workflows}.py`):** `remove_orphans` is registered FIRST via `addCleanup`/`addClassCleanup` (before test inserts and `self.cleanup`) so unittest's LIFO cleanup runs it LAST after asynchronous workers settle. In `test_dev_worker.py`, teardown emits deletion events, drains the outbox, and deletes source rows before derived rows so any late worker pass only deletes rather than recreating projection rows.

## Decision

Keep the `sys.path` bootstrap, non-empty catalog `SCENARIO-SKIP` guards, dump/restore txid regression test, catalog read contract assertions, LIFO `remove_orphans` registration order, and source-before-derived teardown sequence intact.

## Consequences

Removing empty-catalog guards risks wiping real catalog tables; reordering `addCleanup` leaves orphan synthetic rows or triggers worker recreation races during teardown.
