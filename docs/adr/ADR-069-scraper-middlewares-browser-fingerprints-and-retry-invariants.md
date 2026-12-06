# ADR-069: Scraper Middlewares Browser Fingerprints and Retry Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `scrapers/middlewares/captcha_middleware.py`
  - `scrapers/middlewares/headers_middleware.py`
  - `scrapers/middlewares/ollama_captcha_solver.py`
  - `scrapers/middlewares/proxy_integration.py`
  - `scrapers/middlewares/retry_middleware.py`

## Context

Scrapy spider middlewares implement anti-bot, proxy, and retry mechanisms with specific constraints that must be preserved:

1. **Dupefilter bypass & dev-only mock (`captcha_middleware.py`, `retry_middleware.py`):**
   - Retried requests after CAPTCHA solving or failure set `dont_filter=True` so Scrapy's dupefilter middleware does not drop re-submitted URLs.
   - `MockCaptchaBackend` in `captcha_middleware.py` raises unless constrained to development/testing environments.
2. **Browser-accurate header exclusions (`headers_middleware.py`):**
   - Firefox does not send `sec-ch-ua*` headers and Safari sends neither `sec-ch-ua*` nor `Sec-Fetch-*` headers. Browser profiles encode excluded headers as `None` and `process_request` skips `None` values so Scrapy does not emit empty/inconsistent fingerprint headers.
3. **Deterministic Ollama CAPTCHA temperature (`ollama_captcha_solver.py`):**
   - Text/vision inference uses low temperature so CAPTCHA answer tokens remain deterministic rather than creative.
4. **Bounded proxy event log (`proxy_integration.py`):**
   - Proxy lifecycle events stored in Scrapy stats are sliced to the latest 100 entries to bound memory growth over long-running crawls.
5. **Doubled backoff on rate limits (`retry_middleware.py`):**
   - Exponential retry backoff is doubled for HTTP rate-limit responses (`429`) before clamping to `max_delay`.

## Decision

Keep `dont_filter=True` on CAPTCHA and retry re-submissions, `MockCaptchaBackend` environment restriction, `None`-skipped browser header exclusions for Firefox/Safari, low Ollama inference temperature, the 100-entry proxy event history cap, and doubled rate-limit backoff, marking each in code with a one-line `# See ADR-069` pointer.

## Consequences

Removing `dont_filter=True` causes Scrapy to silently drop retried/solved requests; emitting `sec-ch-ua` or `Sec-Fetch-*` headers on Firefox/Safari user agents creates detectable header/UA mismatches; removing the event cap leaks memory on long scrapes; and removing rate-limit backoff doubling triggers bans faster.
