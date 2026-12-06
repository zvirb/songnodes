# ADR-086: Scrapers Root Models, Normalization, and Unified API Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `scrapers/artist_name_cleaner.py`
  - `scrapers/compat.py`
  - `scrapers/import_setlist_data.py`
  - `scrapers/nlp_spider_mixin.py`
  - `scrapers/pydantic_models.py`
  - `scrapers/raw_data_processor.py`
  - `scrapers/real_data_scraper.py`
  - `scrapers/recover_raw_data.py`
  - `scrapers/settings.py`
  - `scrapers/text_normalizer.py`
  - `scrapers/track_id_generator.py`
  - `scrapers/unified_scraper_api.py`

## Context

The root modules under `scrapers/` house shared data models (`items.py`, `pydantic_models.py`), text/artist/ID normalizers, Scrapy settings, recovery/backfill utilities, and the FastAPI orchestrator endpoint (`unified_scraper_api.py`). Non-obvious constraints govern event-loop isolation, placeholder-artist validation, deterministic ID generation, recovery DB invariants, and live scrape progress accounting.

## Decision

1. **Artist cleaner & text/track-ID normalization:**
   - `artist_name_cleaner.py`: pre-compile artifact regexes and memoize cleaning/normalization functions; preserve the original artist string if cleaning strips every character.
   - `text_normalizer.py`: extract remix/version info BEFORE splitting artist and title; strip `Mn` combining marks after NFD decomposition; keep intra-word hyphens (`drum-n-bass`) while stripping standalone punctuation.
   - `track_id_generator.py`: sort featured artists and remixers before hashing so deterministic 16-char SHA-256 track IDs stay stable across sources.
2. **Scrapy/Playwright settings & Twisted/asyncio boundary constraints:**
   - `settings.py`: `TWISTED_REACTOR = AsyncioSelectorReactor` is required for `scrapy-playwright`; `TRACKLISTS_1001_HEADLESS=False` permits GUI CAPTCHA solving while `--no-sandbox` supports containerized execution.
   - `nlp_spider_mixin.py`: run async NLP calls on a dedicated thread pool to avoid Twisted/asyncio event-loop conflicts.
   - `raw_data_processor.py`: use direct DB writes instead of `persistence_pipeline` to avoid event-loop conflicts, and reject generic placeholder artists before writing Bronze/Silver rows.
   - `recover_raw_data.py`: connect directly to `postgres` rather than PgBouncer; handle dict or stringified JSONB defensively; insert rows in FK dependency order (`artists -> tracks -> playlists -> relationships`); enforce `song_id_1 < song_id_2` for the adjacency `CHECK` constraint.
3. **Pydantic validation & item compatibility contracts:**
   - `pydantic_models.py`: reject placeholder artist names (`VA`, `Unknown Artist`) on `ArtistCreate` and `TrackCreate`, while storing generic playlist DJ names as `NULL` on `SetlistCreate` for downstream enrichment; record remixes whose type could not be identified as `RemixType.UNKNOWN` rather than dropping the track.
   - `compat.py`: instantiate fresh list/dict defaults per item so items never share mutable default containers.
4. **Unified Scraper API & live progress contracts (`unified_scraper_api.py`):**
   - Keep in-memory live progress keyed by `job_id` for `GET /scrape/progress/{job_id}` while `POST /scrape` runs (resets on service restart).
   - 10 s Scrapy `LOGSTATS_INTERVAL` drives live progress freshness; skip oversized log lines above line-length bounds that cannot carry counters.
   - `mixesdb` reads `MIXESDB_MAX_RESULTS_PER_SEARCH` from env rather than taking a `limit` parameter; omit `mode` only when `search_query` or `start_urls` is supplied (otherwise targeted mode runs).
   - Data-loss metrics compare Bronze rows queued vs written per table (`bronze_playlists`, `bronze_tracks`), never raw spider yields (which mix item kinds and standalone tracks).
   - Enforce a 900 s subprocess timeout matching spider `CLOSESPIDER_TIMEOUT` and worker job lease.
5. **Orchestrator-only execution guards:**
   - `import_setlist_data.py`: emit consecutive adjacencies for all consecutive track pairs (including same-artist pairs); intended for orchestrator execution.
   - `real_data_scraper.py`: disable direct standalone execution so scrapes flow through the orchestrator.

## Consequences

- Critical Scrapy/asyncio bridges, Pydantic placeholder rules, and progress/data-loss invariants stay protected by single-line `ADR-086` pointers.
- Placeholder health checks (`enhanced_healthcheck.py`) and simulated playlists (`real_data_scraper.py`) are tracked in GitHub issues.
