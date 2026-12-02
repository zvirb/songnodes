# ADR-061: Common API Gateway and Artist Cleaner Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `common/api_gateway/base_client.py`
  - `common/api_gateway/musicbrainz_client.py`
  - `common/api_gateway/rate_limiter.py`
  - `common/artist_name_cleaner.py`

## Context

`common/` provides shared HTTP API gateway clients, token-bucket rate limiting, and artist-name normalization utilities relied on across SongNodes services:

1. **HTTP retry response passthrough (`common/api_gateway/base_client.py`):**
   - `BaseAPIClient._create_session` sets `raise_on_status=False` on `urllib3.Retry` so exhausted retries return the raw HTTP response (including `429`) back to `_make_request`, allowing dynamic rate-limiter adjustment before raising.
   - `BaseAPIClient._make_request` guards `api_gateway_requests_total.inc()` with `if status != 'cache_hit'` because cache hits are already incremented when served from cache.
2. **Duplicate ISRC resolution (`common/api_gateway/musicbrainz_client.py`):**
   - `MusicBrainzClient.lookup_by_isrc` deterministically selects the first recording returned because MusicBrainz can contain multiple duplicate recordings sharing an ISRC.
3. **Token-bucket concurrency and hysteresis (`common/api_gateway/rate_limiter.py`):**
   - `TokenBucket.acquire` releases `self.lock` around `time.sleep(wait_time)` inside `try`/`finally: self.lock.acquire()` so sleeping callers do not block concurrent threads waiting on bucket state.
   - `TokenBucket.adjust_rate` calls `self._refill()` before mutating `self.rate` so elapsed time prior to the adjustment is credited at the prior rate.
   - `RateLimiterManager.adjust_from_headers` applies a 20% hysteresis threshold (`rate_change > 0.2`) to prevent rate-limiter thrashing from minor header jitter.
4. **Non-empty artist cleaning fallback (`common/artist_name_cleaner.py`):**
   - `clean_artist_name` returns the original uncleaned string when artifact stripping removes all characters, preventing blank artist names downstream.

## Decision

Preserve `raise_on_status=False` and cache-hit metric deduplication in `BaseAPIClient`, deterministic first-recording selection in `MusicBrainzClient`, lock-release sleep, pre-mutation `_refill()`, and 20% hysteresis in `rate_limiter.py`, and the empty-result fallback in `clean_artist_name`, leaving one-line `# See ADR-061` pointers at each site.

## Consequences

Enabling `raise_on_status=True` prevents dynamic `429` throttling; removing `if status != 'cache_hit'` double-counts cache hits in Prometheus; holding `self.lock` during sleep serializes all threads on wait; mutating `self.rate` before `_refill()` miscredits tokens; and removing the empty-string fallback produces empty artist names for punctuation-only or bracketed stage names.
