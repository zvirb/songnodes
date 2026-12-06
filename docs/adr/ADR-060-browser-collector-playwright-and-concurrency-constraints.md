# ADR-060: Browser Collector Playwright, Concurrency, and Extraction Constraints

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/browser-collector/human_browser_navigator.py`
  - `services/browser-collector/main.py`
  - `services/browser-collector/ollama_extractor.py`

## Context

`services/browser-collector` runs headless/headful Playwright browsers alongside SQLAlchemy and Ollama extraction under strict memory and extraction-determinism limits:

1. **Stealth flag & Chrome 141+ headless split (`human_browser_navigator.py`):**
   - `--disable-blink-features=AutomationControlled` is passed in both headless and headful Chrome args to hide automation flags.
   - Real Chrome binaries are launched only for headful (`not headless`) sessions because Chrome 141+ removed legacy headless mode; headless sessions use Playwright's bundled Chromium.
   - `page.goto(..., wait_until="networkidle", timeout=60000)` waits for async network requests on JS-heavy target sites to settle before DOM capture.
2. **Browser concurrency semaphore & memory-only monitoring (`main.py`):**
   - `browser_semaphore = asyncio.Semaphore(MAX_CONCURRENT_BROWSERS)` (default 3) bounds active Chromium instances to prevent container OOM crashes.
   - `ResourceMonitor` is initialized without a `db_pool` (`memory-only`) because `browser-collector` uses SQLAlchemy rather than raw `asyncpg` pooling.
3. **Deterministic Ollama temperature (`ollama_extractor.py`):** Default `temperature = 0.1` prioritizes consistent JSON structure over creative variation.

## Decision

Keep the stealth flag in both modes, headful-only real Chrome routing, `networkidle` waiting, `browser_semaphore` concurrency capping during `/collect`, memory-only `ResourceMonitor` initialization, and low extraction temperature (`0.1`).

## Consequences

Removing `browser_semaphore` causes OOM kills under concurrent scraping; launching system Chrome in headless mode fails on Chrome 141+; switching away from `networkidle` or raising temperature degrades JS extraction reliability.
