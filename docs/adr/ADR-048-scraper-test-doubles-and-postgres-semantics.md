# ADR-048: Scraper Test Doubles and PostgreSQL Transaction Semantics

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `scrapers/tests/test_1001tracklists_spider.py`
  - `scrapers/tests/test_bronze_batch_bad_row.py`
  - `scrapers/tests/test_bronze_playlist_identity.py`
  - `scrapers/tests/test_persistence_silver_bronze_id.py`

## Context

The offline unit tests under `scrapers/tests/` simulate PostgreSQL, Scrapy Items, and Playwright dependencies without live databases or browsers:

1. **`scrapy_playwright` stubbing (`test_1001tracklists_spider.py`):** Test environments without Playwright installed still verify spider `start()`/`start_requests` contracts when `sys.modules["scrapy_playwright"]` is populated with a `MagicMock`.
2. **PostgreSQL savepoint/transaction semantics (`test_bronze_batch_bad_row.py`):** In PostgreSQL, committing an aborted transaction silently degrades to `ROLLBACK`, whereas `RELEASE SAVEPOINT` inside an aborted transaction raises an error. `PostgresLikeConn` replicates this state machine and wraps non-dict `raw_json` string payloads in `{"raw": raw}` just like the SQL persistence query.
3. **SQL `NULL` uniqueness (`test_bronze_playlist_identity.py`):** In SQL unique constraints, `NULL` is distinct from every other value including `NULL`; mapping any tuple containing `None` to a fresh `object()` key reproduces that behavior in in-memory dict fakes.
4. **Forced mid-run flush ordering (`test_persistence_silver_bronze_id.py`):** `batch_size=3` intentionally triggers mid-run silver flushes while bronze items remain queued to exercise the flush-ordering race guard.

## Decision

Keep the `scrapy_playwright` `sys.modules` stub, PostgreSQL savepoint abort semantics and `raw_json` wrapping in `PostgresLikeConn`, fresh sentinel keys for `None` in fake unique indexes, and `batch_size=3` in `test_silver_flush_mid_run_never_outruns_bronze`.

## Consequences

Simplifying these doubles or increasing `batch_size` would mask real PostgreSQL failure modes and mid-run ordering bugs.
