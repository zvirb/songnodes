# ADR-031: Load 1001tracklists spider dynamically with import_module

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/unit/scrapers/test_1001tracklists_spider.py` (lines 26–27, 243–245, 266–268)

## Context

The 1001tracklists spider module is named `1001tracklists_spider.py`, starting with a digit (`1`). Python's grammar rejects leading digits in standard `import spiders.1001tracklists_spider` or `from spiders.1001tracklists_spider import ...` statements with `SyntaxError`.

## Decision

Import `spiders.1001tracklists_spider` via `importlib.import_module` rather than renaming the spider file and breaking external entrypoint references.

## Consequences

- Tests and callers can import `OneThousandOneTracklistsSpider` cleanly without `SyntaxError` and without renaming `scrapers/spiders/1001tracklists_spider.py`.
