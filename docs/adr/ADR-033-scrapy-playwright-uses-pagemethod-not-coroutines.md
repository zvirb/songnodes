# ADR-033: Assert playwright_page_methods with callable PageMethod instead of playwright_page_coroutines

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/unit/scrapers/test_1001tracklists_spider.py` (lines 257–262)

## Context

`scrapy-playwright` ignores legacy `playwright_page_coroutines` keys on `Request.meta` and executes async Playwright interactions strictly via `PageMethod` entries inside `playwright_page_methods`.

## Decision

Keep explicit regression assertions ensuring `'playwright_page_coroutines' not in req.meta` and validating a coroutine-function `PageMethod` inside `req.meta['playwright_page_methods']`.

## Consequences

- Prevents regressions back to the silently ignored `playwright_page_coroutines` meta key during spider search-form submission.
