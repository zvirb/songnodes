# ADR-077: Data Transformer ETL and Redis Worker Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/data-transformer/bronze_to_silver_etl.py`
  - `services/data-transformer/main.py`
  - `services/data-transformer/setlist_graph_generator.py`
  - `services/data-transformer/silver_playlists_to_gold_etl.py`
  - `services/data-transformer/silver_to_gold_scheduler.py`
  - `services/data-transformer/silver_tracks_to_gold_etl.py`

## Context

`services/data-transformer` executes medallion ETL jobs and background transformation workers with specific PostgreSQL, Redis, and graph invariants:

1. **JSONB codec & self-loop exclusion (`bronze_to_silver_etl.py`):**
   - Registers an asyncpg JSONB codec on connection setup so `raw_json` arrives as parsed Python dicts/lists rather than JSON strings.
   - Skips self-loop track transitions (`prev_id == curr_id`) when building adjacency edges.
2. **Redis compatibility, verified pool options, and queue timeout semantics (`main.py`):**
   - Retains the synchronous Redis client for backwards compatibility alongside the async Redis client required by async background workers.
   - Preserves the original track record if enrichment fails inside the batch transformer.
   - Restricts async Redis connection pool arguments to parameters verified compatible with `redis-py` in the WebSocket API, and omits custom `server_settings` on `asyncpg.create_pool` (managed by asyncpg).
   - Treats `5s` async `blpop` timeouts on an empty Redis queue as normal idle behavior, never logging them as errors.
3. **Bidirectional edges & separate visualization tables (`setlist_graph_generator.py`):**
   - Aggregates edge pairs canonically (`A-B == B-A`) for frequency strength calculations.
   - Stores D3 visualization nodes/edges in dedicated visualization tables separate from canonical scraped tables.
4. **FK ETL ordering, missing gold junction table, and per-row savepoints (`silver_playlists_to_gold_etl.py`, `silver_tracks_to_gold_etl.py`, `silver_to_gold_scheduler.py`):**
   - Scheduler executes track ETL before playlist ETL so target tracks exist in the gold layer before playlists reference them.
   - Gold layer omits a `playlist_tracks` table; playlist-track associations live in `silver_playlist_tracks` and transitions in `silver_track_transitions`.
   - Each silver row transformation runs inside a savepoint so a single failing row rolls back alone without aborting the entire batch transaction.

## Decision

Preserve the asyncpg JSONB codec, self-loop filtering, dual sync/async Redis clients, verified pool args, empty-queue timeout handling, bidirectional visualization tables, track-before-playlist ETL order, and per-row savepoints, marking each with a one-line `# See ADR-077` pointer.

## Consequences

Removing savepoints aborts full ETL batches on one malformed record; treating `blpop` empty-queue timeouts as errors floods logs and trips circuit/error counters; running playlist ETL before track ETL breaks track FK lookups; and storing visualization state in canonical tables pollutes scraped records.
