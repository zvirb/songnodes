# ADR-087: Metadata Enrichment Pipeline, Providers, and Queue Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/metadata-enrichment/abbreviation_expander.py`
  - `services/metadata-enrichment/api_clients.py`
  - `services/metadata-enrichment/artist_populator.py`
  - `services/metadata-enrichment/config_driven_enrichment.py`
  - `services/metadata-enrichment/cooccurrence_analyzer.py`
  - `services/metadata-enrichment/cooldown_queue.py`
  - `services/metadata-enrichment/enrichment_pipeline.py`
  - `services/metadata-enrichment/external_scraper_clients.py`
  - `services/metadata-enrichment/fuzzy_matcher.py`
  - `services/metadata-enrichment/label_hunter.py`
  - `services/metadata-enrichment/main.py`
  - `services/metadata-enrichment/multi_tier_artist_resolver.py`
  - `services/metadata-enrichment/music_search.py`
  - `services/metadata-enrichment/musicbrainz_client.py`
  - `services/metadata-enrichment/queue_consumer.py`
  - `services/metadata-enrichment/queue_init.py`
  - `services/metadata-enrichment/retry_handler.py`
  - `services/metadata-enrichment/scripts/reprocess_failed_enrichments.py`
  - `services/metadata-enrichment/title_normalizer.py`
  - `services/metadata-enrichment/worker_bootstrap.py`

## Context

`services/metadata-enrichment` orchestrates multi-provider track enrichment (Spotify, Tidal, MusicBrainz, Discogs, Last.fm, AcousticBrainz, GetSongBPM, Serato), fuzzy matching, label resolution, cooldown queues, and RabbitMQ workers. Subtle invariants protect OAuth token refreshes, rate limits, PgBouncer pooling, and database update syntax.

## Decision

1. **Provider client quirks, caching & rate limits:**
   - `api_clients.py` / `musicbrainz_client.py` / `config_driven_enrichment.py`:
     - Spotify proactively refreshes user OAuth tokens within 24 hours (comparing timezone-aware timestamps), falls back to client credentials with a 60 s expiry buffer, returns album images largest-first with single-image fallback, and provides genres at the artist level rather than track level.
     - MusicBrainz stays under 1 req/s, requires an application/version/contact `User-Agent`, and skips search results missing `id`.
     - Tidal refreshes user OAuth tokens with a 5-min buffer before client-credential fallback, requires `countryCode` on search/ISRC requests, returns duration in seconds, and emits artwork across `imageCover`, `resource.images`, and URL templates.
     - Discogs enforces 60 req/min (`1 req/s`).
   - `music_search.py`: accepts both flat `items` (fake services) and nested `tracks.items` (real Tidal payloads).
   - `external_scraper_clients.py`: queries cached scraper endpoints only and never triggers live scrapes, with direct DB fallback.
2. **Database pool, PgBouncer & PostgreSQL SQL constraints:**
   - `main.py` / `worker_bootstrap.py` / `scripts/reprocess_failed_enrichments.py`: SQLAlchemy async engine requires `postgresql+asyncpg://` (`pool_recycle=1800` matches PgBouncer), whereas direct `asyncpg` clients (`db_api_keys`, `reprocess_failed_enrichments`) require stripping `+asyncpg` back to `postgresql://`.
   - `main.py`: closes the query session before spawning batch enrichment tasks so pool connections return immediately; exposes the pipeline through app state to avoid circular imports; prioritizes `retriable circuit-breaker failures > pending > failed (<3 retries)`.
   - `label_hunter.py`: nests `jsonb_set` calls because PostgreSQL forbids assigning the same column twice in a single `UPDATE`.
3. **Matching, attribution, cooldown & RabbitMQ queue invariants:**
   - `abbreviation_expander.py` / `label_hunter.py`: use word boundaries so company suffixes (`Kft.`) never match `ft.`; scrape retail stores only as a last resort after title parsing and MusicBrainz (`>1 s` delay).
   - `artist_populator.py`: disambiguates common artist names via MBID, Spotify popularity, and fuzzy score; never inserts generic placeholder artist rows; retries unique-constraint races in priority order (`MBID > Spotify ID > name`).
   - `cooccurrence_analyzer.py`: registers inputs with Splink 5's database API before Expectation-Maximization parameter estimation.
   - `cooldown_queue.py`: applies ±10% random jitter to adaptive cooldown intervals to avoid thundering-herd retries.
   - `enrichment_pipeline.py`: derives Camelot key via shared spec (`None` if unparseable); populates artist relationships from Spotify ID before metadata fallback; handles both `spotify_id` and `id` across provider responses.
   - `fuzzy_matcher.py`: accepts typos with reduced confidence thresholds while hard-rejecting low label or title similarity; appends bracketed label hints to Spotify queries to lift matching results.
   - `multi_tier_artist_resolver.py`: invalidates the cached artist-label map after persisting Tier 3 attributions so subsequent tracks see the feedback loop.
   - `queue_consumer.py` / `queue_init.py`: uses `prefetch_count=1` for fair dispatch and routes malformed/exhausted messages to `x-dead-letter-exchange` via manual nack/reject.
   - `retry_handler.py`: retries `429` (honoring capped `Retry-After`), `5xx`, and transient network errors while failing fast on other `4xx` responses.
   - `title_normalizer.py`: extracts bracketed labels before remix/search normalization and checks slash mashups only outside parentheses/brackets.

## Consequences

- Provider-specific quotas, Postgres SQL quirks, and queue routing invariants stay documented via `ADR-087` pointers.
- Five placeholder/unimplemented spots (`BeatportClient.search`, simplified `dj_profiler` key check, Discogs TODO in `fuzzy_matcher`, unverified selectors in `label_hunter`, `SongstatsClient.get_surrounding_tracks`) are tracked in GitHub issues.
