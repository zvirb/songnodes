# ADR-066: REST API Test Import Ordering and Fixture Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/rest_api/test_access_log_redaction.py`
  - `tests/rest_api/test_api_keys_ai_services.py`
  - `tests/rest_api/test_job_stages.py`
  - `tests/rest_api/test_jobs_date_span.py`
  - `tests/rest_api/test_pathfinder_cost.py`
  - `tests/rest_api/test_router_registry.py`
  - `tests/rest_api/test_target_tracks_search_jobs.py`

## Context

`tests/rest_api/` contains several import-ordering and fixture invariants that appear redundant or removable without context:

1. **Side-effect `import main` ordering (`test_access_log_redaction.py`, `test_job_stages.py`, `test_jobs_date_span.py`, `test_router_registry.py`):**
   - `import main` is kept (even where `main` is unreferenced) and must execute before importing `routers.jobs` or `routers.catalog_writes` because importing `main` invokes `register_all`, installs the access-log redaction filter, and prevents circular-import failures in `routers.catalog_writes`.
2. **Secret-scanner-safe dummy key construction (`test_api_keys_ai_services.py`):**
   - The synthetic `KEY` constant is built via `"-".join([...])` rather than a literal token string so secret scanners do not raise false positives on test fixtures.
3. **Optional `annoy` import guard (`test_pathfinder_cost.py`):**
   - Uses `pytest.importorskip('annoy')` before importing the pathfinder router because the router constructs its fallback ANN index with `annoy` at import time.
4. **`LEFT JOIN LATERAL` mock row contract (`test_target_tracks_search_jobs.py`):**
   - The row fixture populates every key in `SEARCH_JOB_COLUMNS` with `0` or `None` when unmatched because the SQL `LEFT JOIN LATERAL` aggregate always yields one row per track.

## Decision

Preserve side-effect `import main` ordering with bare `# noqa: E402,F401` / `# noqa: F401` pragmas accompanied by `# See ADR-066` pointers on the preceding line, along with split test key construction, `pytest.importorskip('annoy')`, and `LEFT JOIN LATERAL` row defaults, each linked via a one-line `# See ADR-066` pointer.

## Consequences

Removing unused-looking `import main` statements or reordering router imports causes circular import failures or missing log filters/router registration in tests; inline literals trigger secret-scanner alerts; removing `importorskip('annoy')` breaks collection in environments without `annoy`; and omitting unmatched `search_*` columns violates the SQL row contract.
