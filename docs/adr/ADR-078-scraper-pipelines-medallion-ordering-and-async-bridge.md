# ADR-078: Scraper Pipelines Medallion Ordering and Async Bridge

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `scrapers/pipelines/api_enrichment_pipeline.py`
  - `scrapers/pipelines/discogs_enrichment_pipeline.py`
  - `scrapers/pipelines/enrichment_pipeline.py`
  - `scrapers/pipelines/enrichment_queue_publisher.py`
  - `scrapers/pipelines/framework_integration_pipeline.py`
  - `scrapers/pipelines/persistence_pipeline.py`
  - `scrapers/pipelines/raw_data_storage_pipeline.py`
  - `scrapers/pipelines/validation_pipeline.py`

## Context

Scrapy pipelines bridge synchronous Twisted/Scrapy execution with asynchronous Postgres persistence (`asyncpg`) and strict medallion-layer FK invariants:

1. **Client & schema safety across enrichment/validation pipelines:**
   - `api_enrichment_pipeline.py`: Lazy-imports Prometheus metrics to avoid hard dependencies; treats enrichment-service JSONB fields as pre-serialized JSON strings.
   - `discogs_enrichment_pipeline.py`: Searches Discogs `releases` rather than `masters`.
   - `enrichment_pipeline.py`: Wraps optional field writes in `try/except KeyError` because Scrapy `Item` classes enforce fixed schemas; uses `token_sort_ratio` for word-order-invariant genre matching.
   - `enrichment_queue_publisher.py`: Uses synchronous `pika` to match Scrapy's sync pipeline model and declares the RabbitMQ queue passively before creating it.
   - `framework_integration_pipeline.py`: Imports Camelot helpers lazily to prevent circular dependencies.
   - `raw_data_storage_pipeline.py`: Returns items immediately without blocking on async raw storage and continues passing items through on DB errors.
   - `validation_pipeline.py` & `persistence_pipeline.py`: Check for setlist-track relationship items BEFORE generic setlist items so composite items are never misrouted.
2. **Medallion layer & FK invariants (`persistence_pipeline.py`):**
   - Keys bronze playlist tracks on `(playlist, position)` (appending position to synthetic track ID) before `title::artist` dedupe so duplicate plays or tracks appearing across multiple mixes each receive bronze rows.
   - Skips standalone tracks (no playlist FK) in both bronze and silver so no track bypasses bronze and standalone items never steal a positioned track's `title::artist` dedupe slot.
   - Enforces strict flush order: `bronze_scraped_playlists` -> `bronze_scraped_tracks` -> `artists` -> `silver_enriched_tracks` -> `silver_enriched_playlists` -> junction table -> adjacency/transitions. Flushes playlists immediately so `_playlist_id_map` populates before subsequent track items (with a savepoint-guarded DB lookup fallback on flush races).
   - Configures `search_path=musicdb,public` on asyncpg pool connections; wraps per-row bronze inserts/lookups in savepoints (`BRZ1`) so one failing row never aborts a batch.
3. **Twisted / asyncpg event-loop bridge & log parser contract (`persistence_pipeline.py`):**
   - Flushes periodically from a persistent background event-loop thread, shields flushes from task cancellation, keeps the worker loop open until `close_spider` completes its final flush (spawning a helper thread when Scrapy/Twisted already holds an active loop on the calling thread), logs `"Inserted N ... to bronze layer"` only post-commit (`BRZ1`), and keeps stats log labels aligned with `unified_scraper_api._extract_stats`.

## Decision

Preserve all medallion ordering, per-row savepoints, `(playlist, position)` keying, Twisted event-loop bridging, and log parser formats across `scrapers/pipelines`, marking each site with a one-line `# See ADR-078` pointer.

## Consequences

Reordering flushes violates foreign-key constraints; dropping savepoints aborts batches on a single invalid row; skipping the helper thread raises `RuntimeError: This event loop is already running` during Twisted shutdown; and changing stats/bronze log wording breaks scraper job telemetry parsing.
