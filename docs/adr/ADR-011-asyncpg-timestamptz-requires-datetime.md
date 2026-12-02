# ADR-011: Convert ISO date strings to `datetime` for `asyncpg` `timestamptz` parameters

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/library_importer/test_import_library.py` (line 135)
  - `services/library/importer/import_library.py`

## Context

`asyncpg` rejects text strings for `timestamptz` query parameters (`expected a datetime.date or datetime.datetime instance`). Library export payloads supply run timestamps as ISO date strings (e.g. `'2026-10-24'`), so `_ts()` converts payload dates into Melbourne timezone-aware `datetime` instances before passing them to database queries.

## Decision

Keep `_ts()` converting payload dates to timezone-aware `datetime` objects rather than passing ISO strings to `asyncpg`, and keep `test_ts_turns_payload_dates_into_datetimes` guarding that invariant.

## Consequences

- Importer queries against `timestamptz` columns remain compatible with `asyncpg`'s strict parameter typing.
