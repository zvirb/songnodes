# ADR-085: REST API Routing, Auth, Pathfinder, and DB Pool Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/rest_api/catalog_models.py`
  - `services/rest_api/catalog_writes.py`
  - `services/rest_api/main.py`
  - `services/rest_api/router_registry.py`
  - `services/rest_api/routers/ai_proxy.py`
  - `services/rest_api/routers/api_keys.py`
  - `services/rest_api/routers/catalog_reads.py`
  - `services/rest_api/routers/catalog_writes.py`
  - `services/rest_api/routers/datalayer.py`
  - `services/rest_api/routers/jobs.py`
  - `services/rest_api/routers/music_auth.py`
  - `services/rest_api/routers/pathfinder.py`
  - `services/rest_api/routers/scrape_window.py`
  - `services/rest_api/routers/target_tracks.py`
  - `services/rest_api/routers/tidal_playlists.py`
  - `services/rest_api/routers/user_auth.py`
  - `services/rest_api/routers/youtube_api.py`
  - `services/rest_api/security/auth.py`
  - `services/rest_api/utils/tidal_user_api.py`

## Context

`services/rest_api` exposes FastAPI routes for catalog reads/writes, OAuth token management, API key verification, scrape job/window scheduling, pathfinding, and AI proxy calls. Non-obvious runtime constraints govern PgBouncer compatibility, Kubernetes container probes, OAuth secret scoping, route registration precedence, and pathfinder graph invariants.

## Decision

1. **Database pool, PgBouncer & Kubernetes constraints:**
   - `main.py`: `pydantic_models` is copied from `scrapers/` during Docker image builds with local fallbacks; strip the `+asyncpg` suffix for direct `asyncpg` connections; disable SSL for in-cluster Kubernetes Postgres when unspecified; omit `server_settings` to avoid PgBouncer `ProtocolViolationError` and recycle connections via `max_queries` and `max_inactive_connection_lifetime`; container memory probe reads cgroup v2 then v1 (`< 1 TB` bound to ignore `"unlimited"` values) before falling back to host memory.
   - `scrape_window.py` / `target_tracks.py`: the FastAPI application owns the DB pool lifecycle, resolved lazily after startup.
2. **Router registration & catalog write/read contracts:**
   - `main.py` / `router_registry.py` / `routers/catalog_writes.py`: write routers register before parameterized read routes so static paths (`/artists/dirty`, `/tracks/missing-artist`) win; request/response contracts remain in `main.py`; `register_all()` executes at the end of `main.py` and deduplicates already-mounted routes safely.
   - `catalog_models.py`: DB identity is distinct from provider `source_track_id`; `energy_canonical` implements the 1–10 `energy-1` contract (`band` only when calibrated) while legacy `energy` remains 0–1; search uses literal-match ranking.
   - `catalog_writes.py` / `catalog_reads.py`: Silver stores primary track artist as text (`silver_enriched_tracks.artist_name`), not a canonical FK or junction table; merges report colliding track titles for manual review and cannot detach artists from Silver tracks/sets.
   - `main.py`: manual edits constitute highest-priority evidence (clearing a field withdraws it); graph edge endpoints use `song_` prefixes matching graph node IDs.
   - `routers/datalayer.py`: `scrape` jobs submit exclusively via `/api/v1/scrape/trigger` for centralized payload validation.
3. **Job stages, scrape window & target track concurrency:**
   - `routers/jobs.py`: pass naive Melbourne midnights to Postgres (`python:slim` lacks `tzdata`); `JOBSTG` stage states mirror `StagedProgress` (`stalled` derived client-side); return fixed user-safe strings instead of raw `last_error` exceptions; distinguish prior-attempt progress records and no-op ingests with zero follow-up projection.
   - `routers/scrape_window.py`: accept dashed `YYYY-MM-DD` dates only; missing `scrape_window` table means no active window (matching the scheduler).
   - `routers/target_tracks.py`: advisory lock on normalized `(artist, title)` serializes concurrent library target adds; update column names come exclusively from validated model fields; latest search counts match `target_scrape.record_playlists_found`.
4. **Auth, OAuth, API keys, AI proxy & security invariants:**
   - `routers/ai_proxy.py`: pass Gemini API keys via `x-goog-api-key` header only; translate system prompts to v1beta `systemInstruction`; restrict Google Search grounding to Gemini; map provider errors generically so keys never leak.
   - `routers/api_keys.py`: enforce 5/min per-service test rate limit; accept valid MusicBrainz `User-Agent` syntax on network/non-auth errors; send GetSongBPM keys in headers mirroring the enrichment provider; redact secret strings BEFORE truncating logs.
   - `routers/music_auth.py`: store OAuth state/PKCE tokens exclusively in service-namespaced Redis entries with 10 min one-time TTL; pass Redis password directly instead of URL-encoding; keep client secrets server-side only; do not fail OAuth responses if DB persistence raises; use modern Tidal scopes (`user.read`/`user.write`, `playback` covers metadata only).
   - `routers/tidal_playlists.py`: Tidal v2 `POST /v2/playlists` rejects `folderId` so `parent_folder_id` is ignored.
   - `routers/user_auth.py`: in-memory auth state store backs fallback/test environments; reject legacy fast password hashes and require resets.
   - `routers/youtube_api.py`: track YouTube Data API quota (100 units per search, 1 per video details).
   - `security/auth.py`: apply in-memory 401 IP rate limiter; exempt health/docs while guarding write methods and `/canonical`.
   - `utils/tidal_user_api.py`: close only internally constructed clients; default Tidal v2 track availability to `True`; chunk playlist item additions in batches of 50.
5. **Pathfinder A* & fallback invariants (`routers/pathfinder.py`):**
   - Waypoint edges receive a cost discount while keeping every edge cost strictly positive (`harmonic-1` §2.6).
   - Request edges preserve occurrence counts while ANN fallback edges are inferred (`n = 0`) and weighted higher.
   - Closed-set dominance pruning and no expansion past `end_id` prevent exponential blowup.
   - Progressive tolerance relaxation and best-effort fallback preserve `success=True` with a user-facing note; internal tracebacks are never exposed in 500 responses.

## Consequences

- Critical routing order, PgBouncer, secret-redaction, and OAuth/pathfinder invariants are guarded by `See ADR-085` pointers.
- Unfinished mocks/stubs (`data_quality.py`, `music_auth.py` `default_user`, `tidal_playlists.py` stub response) are tracked in GitHub issues.
