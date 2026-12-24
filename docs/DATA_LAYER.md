# Data layer

How scraped tracklists and library imports become canonical, enriched, queryable catalog data.

```
target_tracks / manual trigger ──► scrape job ──► unified-scraper (Bronze only, SN-T05)
                                                        │
                                                        ▼
                                  bronze_scraped_playlists / _tracks / _artists
                                                        │  ingest_pending (sole scheduled Bronze → Silver ETL)
                                                        ▼
library_ingest / manual writes ──► silver_enriched_artists / _tracks / _playlists
                                   silver_playlist_tracks / silver_track_transitions (HS4 harmonic-1)
                                   silver_track_metadata_evidence + library.* overlay
                                                        │  outbox_events (same transaction as the write)
              ┌──────────────────────┬──────────────────┼──────────────────────┬───────────────────┐
              ▼                      ▼                  ▼                      ▼                   ▼
    enrichment_backfill       audio_analysis    projection_consume   graph_projection_consume   er_shadow
  (TIDAL → Deezer → MB local  (Deezer 30 s      (projection_tracks   (optional Memgraph Bolt    (shadow pairs;
   → MB → Discogs → Last.fm;   clip → Essentia   in Postgres for      read model; off by         merges human-
   evidence + consensus)       BPM/key evidence) library/export)      default in Compose)        approved, reversible)
```

## Real layer model (post-SN-T05)

The runtime uses **Bronze → Silver (+ evidence and `library.*` overlay) → Read projections and direct Silver reads**. There is **no active Gold layer**:

1. **Scraper stops at Bronze (`SN-T05`):** `unified-scraper` (`scrapers/pipelines/persistence_pipeline.py`) queues and flushes only `bronze_scraped_playlists`, `bronze_scraped_tracks`, and `bronze_scraped_artists`, using per-row savepoints (`BRZ1`) and marking playlists `bronze_incomplete` when any track row fails. It never writes `silver_*` or `song_adjacency`.
2. **One Silver ETL (`common.datalayer.ingest`):** `worker` runs `ingest_pending` every 60 s (and immediately after each `scrape` job) as the sole scheduled Bronze → Silver ETL. Manual tracklist uploads (`POST /api/v1/tracks/import-tracklist`) write Bronze rows first and call the same `ingest.ingest_playlist` function in one transaction; library imports (`library_ingest`) call `ingest.upsert_track` for canonical Silver track resolution alongside `library.*` overlay writes. `ingest.py` retains an adoption check so any pre-`SN-T05` Silver playlist rows are marked without double-counting transitions.
3. **Read models instead of Gold:** `rest-api` library search and transition export read `projection_tracks` (a denormalised, rebuildable Postgres table maintained from `outbox_events`). `graph-api` (`services/graph-visualization-api/catalog.py`) reads `silver_enriched_tracks`, `silver_track_transitions` (including stored `harmonic-1` compatibility columns), and `library.tracks` / `library.rotation_history` directly. `sql/migrations/medallion/003_gold_layer_up.sql` and `008_gold_track_graph_index_up.sql` are not applied in `compose.dev.yaml` or `scripts/start-dev.sh`, and the `gold_track_graph` materialized view created in `006_track_adjacency_edges_up.sql` has no refresh job and no reader.
4. **`services/data-transformer` is retired from the runtime:** `services/data-transformer/` (`bronze_to_silver_etl.py`, `silver_tracks_to_gold_etl.py`, `silver_playlists_to_gold_etl.py`, `silver_to_gold_scheduler.py`, `setlist_graph_generator.py`, `main.py`) is **retired**. It is not built by `scripts/start-dev.sh`, does not exist in `compose.dev.yaml`, and must **never** be run or scheduled alongside `worker`: `bronze_to_silver_etl.py` writes Silver without `INGEST_MARKER`, stored `harmonic-1` transition scores, or `outbox_events`, and the `silver_*_to_gold_*` scripts target unused `gold_*` tables. The directory remains on disk only as unreferenced legacy code pending archival.

## Services in `compose.dev.yaml`

| Compose service | Endpoint | Data-layer role |
| --- | --- | --- |
| `postgres` | `postgres:5432` (internal) | Durable job queue (`ingestion_jobs`), Bronze, Silver, `library.*`, evidence, outbox, and `projection_tracks` |
| `redis` | `redis:6379` (internal) | Cache for `rest-api`, `graph-api`, and `unified-scraper` |
| `rabbitmq` | `rabbitmq:5672` (internal) | Celery broker waking `worker` beat/drain tasks (`ingestion_jobs` in Postgres is the durable queue) |
| `unified-scraper` | `127.0.0.1:8012` → `:8000` | Synchronous `POST /scrape` and live `GET /scrape/progress/{job_id}`; writes Bronze tables only |
| `worker` | internal | Celery worker + Beat (`songnodes.drain` every 5 s, `songnodes.schedule` every 30 s) executing `ingestion_jobs` |
| `audio-analysis` | `audio-analysis:8020` (internal) | Stateless Essentia clip analyser (`POST /analyze-url`) called by `worker` `audio_analysis` jobs |
| `rest-api` | `127.0.0.1:8082` | Job submission/stages, catalog reads/writes, library ingest/search, review queues, merges, pathfinder, exports |
| `graph-api` | `127.0.0.1:8084` (`graph-visualization`) | Graph nodes, directed transition edges, and neighbourhood reads from Silver + `library.*` |
| `frontend` | `127.0.0.1:3006` → `:8080` | Nginx + React/PIXI client proxying `/api` to `rest-api` and `graph-api` |
| `cloudflared` | internal | Optional Cloudflare tunnel in front of `frontend` |

## Layer contract

| Layer | Table / store | Sole writer(s) | Readers |
| --- | --- | --- | --- |
| Queue & control | `ingestion_jobs` | `rest-api` (enqueue/retry), `worker` (`jobs.py` claim/complete/fail/follow-ups/prune), `scripts/start-dev.sh` (`transition_scoring` seed) | `worker` (`runner.py`), `rest-api` (`/api/v1/jobs*`, `/api/v1/target-tracks`) |
| Queue & control | `target_tracks` | `rest-api` (`/api/v1/target-tracks*`), `worker` (`scrape_targets` stamps `last_searched`; `scrape` updates `playlists_found`) | `worker` (`scrape_targets`), `rest-api` (`/api/v1/target-tracks*`) |
| Queue & control | `scrape_window` | `rest-api` (`PUT /api/v1/scrape/window`) | `worker` (`scrape_targets`), `rest-api` (`GET /api/v1/scrape/window`) |
| Bronze | `bronze_scraped_playlists` | `unified-scraper` (`PersistencePipeline`), `rest-api` (`POST /api/v1/tracks/import-tracklist`) | `worker` (`ingest_pending`), `rest-api` (`catalog_reads`, `/api/v1/jobs/{id}/stages`) |
| Bronze | `bronze_scraped_tracks` | `unified-scraper` (`PersistencePipeline`), `rest-api` (`POST /api/v1/tracks/import-tracklist`) | `worker` (`ingest_pending`), `rest-api` (`catalog_reads`) |
| Bronze | `bronze_scraped_artists` | `unified-scraper` (`PersistencePipeline`) | `rest-api` (`catalog_reads` artist provenance) |
| Bronze (unused) | `bronze_api_enrichments` | None in active pipeline (created by `001_bronze_layer_up.sql`) | None (`web_call_log` logs provider HTTP calls; `silver_track_metadata_evidence` stores measurements) |
| Silver | `silver_enriched_artists` | `common.datalayer.ingest` (`worker`, `rest-api` `import-tracklist`), `rest-api` (`catalog_writes`), `common.datalayer.identity` | `common.datalayer.ingest`, `rest-api` (`catalog_reads`, `catalog_writes`, `library_search`) |
| Silver | `silver_enriched_tracks` | `common.datalayer.ingest`, `common.datalayer.evidence` (consensus updates), `rest-api` (`catalog_writes`), `common.datalayer.identity` | `graph-api` (`catalog.py`), `rest-api`, `worker` (`projection`, `graph_projection`, `enrichment`, `audio`, `er`, `transition_scores`) |
| Silver | `silver_enriched_playlists` | `common.datalayer.ingest` (`worker`, `rest-api` `import-tracklist`), `rest-api` (`catalog_writes` artist retarget) | `worker` (`ingest_pending`), `rest-api` (`catalog_reads`, `/api/v1/jobs/{id}/stages`) |
| Silver | `silver_playlist_tracks` | `common.datalayer.ingest`, `common.datalayer.identity` (merge/unmerge retarget) | `rest-api` (`catalog_reads`, `catalog_writes`) |
| Silver | `silver_track_transitions` | `common.datalayer.ingest` (`N → N+1` + HS4 scores), `common.datalayer.transition_scores` (`transition_scoring`), `common.datalayer.identity` | `graph-api` (`catalog.py`), `rest-api` (`/api/v1/transitions/export`), `worker` (`graph_projection`, `transition_scoring`) |
| Evidence & ER | `silver_track_metadata_evidence` (`v_metadata_conflicts`) | `common.datalayer.evidence` (via `ingest`, `library_ingest`, `enrichment_backfill`, `enrich_track`, `audio_analysis`, `catalog_writes`, `identity`) | `common.datalayer.evidence` (consensus), `rest-api` (`/api/v1/metadata/review`, `library_search`) |
| Evidence & ER | `silver_camelot_corrections` | `worker` (`camelot_repair` via `evidence.repair_camelot`) | `common.datalayer.evidence` |
| Evidence & ER | `entity_merge_history`, `entity_redirects` | `common.datalayer.identity` (track/ER merges & reverts), `rest-api` (`catalog_writes.merge_artist`) | `rest-api` (`/api/v1/merges*`, `/api/v1/tracks/{id}/canonical`), `common.datalayer.identity` |
| Evidence & ER | `er_decisions`, `backfill_checkpoints` | `worker` (`er_shadow`, `enrichment_backfill`), `rest-api` (`POST /api/v1/resolution/{id}/review`) | `worker` (`er_shadow`, `enrichment_backfill`), `rest-api` (`GET /api/v1/resolution/review`) |
| Outbox | `outbox_events`, `outbox_consumers`, `outbox_dead_letters` | Transactional Silver/library/identity writers append `outbox_events`; `worker` (`outbox.py`) updates consumer cursors and dead letters | `worker` (`projection_consume`, `graph_projection_consume`), `rest-api` (`/api/v1/outbox/status`, `/api/v1/jobs/{id}/stages`) |
| Library overlay | `library.*` (`tracks`, `track_xref`, `appearances`, `rotation_history`, `track_tags`, `sets`, `set_tracks`, `runs`, `sources`, `v_*`, …) | `worker` (`library_ingest` via `library.importer.import_library`), `rest-api` (`PUT`/`DELETE /api/v1/library/sets/{id}`) | `rest-api` (`/api/v1/library/*`), `graph-api` (`in_library`, `library_rotation`), `worker` (`ingest.upsert_track`, `audio_analysis`, `graph_projection`) |
| Reference (optional) | `ref_mb.*` (external/local MusicBrainz DB when `MB_LOCAL_ENABLED=true`) | Offline MusicBrainz dump loader (read-only to SongNodes) | `worker` (`musicbrainz_local` provider, `graph_projection`), `rest-api` |
| Read projection | `projection_tracks` (Postgres) | `worker` (`projection_consume`, `projection_rebuild`, `projection_reconcile`) and `rest-api` (`POST /api/v1/projections/tracks/reconcile`) | `rest-api` (`GET /api/v1/library/search`, `GET /api/v1/transitions/export`, `GET /api/v1/outbox/status`) |
| Read projection (optional) | Memgraph (`Track`, `TRANSITIONS_TO`, `REF_MB`, overlay nodes) | `worker` (`graph_projection_consume`, `graph_projection_rebuild`, `graph_projection_reconcile` when `MEMGRAPH_ENABLED` / `MEMGRAPH_URI` is set) | `worker` (`graph_projection_reconcile`) |
| Retired Gold | `gold_track_graph`, `gold_*` | None (`services/data-transformer` retired; `003` and `008` migrations unapplied) | None |

## Rules the code enforces

| Rule | Where |
| --- | --- |
| Scraper stops at Bronze; `silver_*` and `song_adjacency` batches are rejected, per-row savepoints (`BRZ1`) isolate bad rows, and lost track rows flag `bronze_incomplete` | `scrapers/pipelines/persistence_pipeline.py`, `test_scraper_bronze_only.py` |
| Valid artist on **both** ends of every transition; placeholders (`Unknown Artist`, `VA`, `ID`, …) never become Silver nodes | `common/metadata/names.py`, `ingest.py`, `graph-visualization-api/catalog.py` |
| Complete playlists only: positions `1..N` with no gap, declared size honoured, not `bronze_incomplete`; otherwise recorded as `validation_status = 'failed'` and no tracks/edges created | `ingest.completeness_errors`, `ingest.ingest_playlist` |
| An invalid entry breaks the chain; transitions never bridge a gap or self-loop (`from_track != to_track`) | `ingest.ingest_playlist` |
| Bronze keeps every submitted row at its original position | `persistence_pipeline.py`, `catalog_writes.import_tracklist` |
| Replaying an ingest changes nothing (`INGEST_MARKER = 'datalayer-ingest-v1'`); the same transition from another set increments `occurrence_count` | `ingest.py` |
| Stored transition scoring (`harmonic-1`, migration `270`) is computed at ingest and via `transition_scoring`; unknown inputs stay `NULL` / `'unknown'`, never clashes | `common/metadata/transition_scoring.py`, `transition_scores.py` |
| Unknown stays unknown: no invented BPM, key, energy or duration; BPM `0` is unknown | `consensus.py`, `providers/*` |
| Audio preview analysis (`audio_analysis`) records evidence only for missing BPM or key and never overwrites existing values | `common/datalayer/audio.py` |
| A radio edit is never substituted for an extended mix (version match + ±10 s duration guard; ISRC first) | `common/metadata/matching.py` |
| A person's correction is final; provider disagreement is kept as evidence but raises no review | `consensus.py`, `evidence.py` |
| Providers that publish the same upstream value count once (`PROVIDER_GROUPS`) | `consensus.py`, `providers/registry.py` |
| Nothing is overwritten without a trace: prior values are kept as `legacy` evidence | `evidence.snapshot_legacy` |
| Merges are reversible and old ids keep resolving | `identity.py`, `entity_redirects` |
| Spotify audio features are not used anywhere | `test_no_spotify_audio_features.py` |
| No committed password/secret defaults | `test_no_hardcoded_secrets.py` |

## Job kinds and worker schedule

Everything runs as durable rows in `ingestion_jobs`, executed by `worker` (`services/worker/celery_app.py`). Jobs are deduplicated by `(kind, idempotency_key)`, claimed with `FOR UPDATE SKIP LOCKED` under per-kind leases (`1800` s for `scrape`, `300` s default), retried with exponential backoff up to `max_attempts`, and dead-lettered (`status = 'dead'`, revivable) when attempts are exhausted.

Celery Beat runs two tasks in `worker`:
* `songnodes.drain` (every `JOB_POLL_SECONDS`, default `5` s): claims and runs up to `MAX_JOBS_PER_DRAIN` (`25`) runnable `ingestion_jobs`.
* `songnodes.schedule` (every `SCHEDULE_SECONDS`, default `30` s): enqueues the five recurring job kinds with time-bucketed idempotency keys (`tick:<kind>:<epoch // interval>`) and prunes succeeded jobs older than `JOB_RETENTION_DAYS` (default `14` days; dead and in-flight jobs are never pruned).

| `kind` | Trigger / schedule | Payload | What it does |
| --- | --- | --- | --- |
| `scrape` | `POST /api/v1/scrape/trigger`, `POST /api/v1/target-tracks/{id}/search`, or `scrape_targets` | `source`, `search_query` (artist **and** title) or `url`, `limit`, `target_track_id` | Calls `POST {UNIFIED_SCRAPER_URL}/scrape`, updates `target_tracks.playlists_found`, queues `ingest_pending` |
| `scrape_targets` | Recurring every `3600` s (`SCRAPE_TARGETS_INTERVAL_SECONDS`) | – | If `SCRAPE_TARGETS_ENABLED=true` and today (`Australia/Melbourne`) is inside `scrape_window`, picks up to `SCRAPE_TARGETS_PER_RUN` (`2`) due `target_tracks` and queues `scrape` per source in `SCRAPE_TARGET_SOURCES` |
| `ingest_pending` | Recurring every `60` s (`INGEST_INTERVAL_SECONDS`), after `scrape`, or `POST /api/v1/jobs` | `limit` (default `25`) | Ingests pending Bronze playlists and standalone tracks into Silver; queues `projection_consume`, `graph_projection_consume`, and `enrichment_backfill` when rows change |
| `library_ingest` | `POST /api/v1/library/ingest` (`Idempotency-Key` required) | `musicLibrary` export or library payload | Upserts Silver tracks/evidence and `library.*` tables in one transaction; queues `projection_consume`, `graph_projection_consume`, and `enrichment_backfill` |
| `enrichment_backfill` | After `ingest_pending` / `library_ingest`, or `POST /api/v1/jobs` | `batch_size`, `restart`, `name` | Enriches tracks missing BPM/key/ISRC/TIDAL/Deezer id (`7`-day cooldown, resumable via `backfill_checkpoints`); queues `projection_consume` and `graph_projection_consume` |
| `enrich_track` | `POST /api/v1/jobs` | `track_id` | Enriches one Silver track immediately across enabled `ENRICHMENT_PROVIDERS` |
| `audio_analysis` | Recurring every `600` s (`AUDIO_ANALYSIS_INTERVAL_SECONDS`) | – | If `AUDIO_ANALYSIS_ENABLED=true`, analyses Deezer 30 s previews via `audio-analysis` (`POST /analyze-url`) for up to `AUDIO_ANALYSIS_PER_RUN` (`10`) tracks missing BPM or key (`30`-day cooldown, library tracks first) |
| `camelot_repair` | `POST /api/v1/jobs` | `limit`, `after` | Recomputes `camelot_key` from `key` in chained keyset batches; logs reversible rows in `silver_camelot_corrections` |
| `transition_scoring` | Seeded by `scripts/start-dev.sh` (`backfill:harmonic-1`) | `limit`, `after` | Backfills stored `harmonic-1` HS4 columns on `silver_track_transitions` in chained keyset batches |
| `projection_consume` | Recurring every `15` s (`PROJECTION_INTERVAL_SECONDS`), after ingest/backfill, or `POST /api/v1/jobs` | `batch`, `max_batches` | Drains `outbox_events` for consumer `projection_tracks` into Postgres `projection_tracks` |
| `projection_rebuild` | `POST /api/v1/jobs` | – | Truncates and rebuilds `projection_tracks` from `silver_enriched_tracks` and advances outbox consumer to head |
| `projection_reconcile` | `POST /api/v1/jobs` or `POST /api/v1/projections/tracks/reconcile` | `repair` | Compares `silver_enriched_tracks` with `projection_tracks` and optionally repairs drift |
| `graph_projection_consume` | Recurring every `15` s (`PROJECTION_INTERVAL_SECONDS`), or after ingest/backfill | `batch`, `max_batches` | Drains `outbox_events` for consumer `graph_projection` into Memgraph (no-op when Memgraph is disabled) |
| `graph_projection_rebuild` / `graph_projection_reconcile` | Internal / SQL `ingestion_jobs` | `repair` (reconcile) | Rebuilds or reconciles Memgraph `Track`, `TRANSITIONS_TO`, and `REF_MB` edges against Silver |
| `er_shadow` | `POST /api/v1/jobs` | `max_artists`, `restart` | Scores same-artist track pairs in shadow mode into `er_decisions`; merges nothing |

Note: `POST /api/v1/jobs` (`services/rest_api/routers/datalayer.py`) accepts `ingest_pending`, `enrichment_backfill`, `enrich_track`, `camelot_repair`, `projection_consume`, `projection_rebuild`, `projection_reconcile`, and `er_shadow` (with optional `Idempotency-Key`). Submit `scrape` via `POST /api/v1/scrape/trigger` and `library_ingest` via `POST /api/v1/library/ingest`.

## Operating it

* **Job state and stages:** `GET /api/v1/jobs` (filters: `status`, `kind`, `created_from`, `created_to` as `Australia/Melbourne` `YYYY-MM-DD`), `GET /api/v1/jobs/{id}`, `GET /api/v1/jobs/{id}/stages` (scrape → ingest → projection progress), revive dead jobs with `POST /api/v1/jobs/{id}/retry`.
* **Targets and scrape window:** `GET` / `POST` / `PUT` / `DELETE /api/v1/target-tracks`, `POST /api/v1/target-tracks/{id}/search`, and `GET` / `PUT /api/v1/scrape/window` (inclusive `Australia/Melbourne` dates governing scheduled `scrape_targets` runs; manual triggers are exempt).
* **Library and transition feed:** `POST /api/v1/library/ingest`, `GET /api/v1/library/search`, `GET /api/v1/transitions/export`.
* **Review queue and merges:** `GET /api/v1/metadata/review` (competing evidence from `v_metadata_conflicts`), `GET /api/v1/resolution/review`, `POST /api/v1/resolution/{id}/review {"outcome":"same"|"different"}`, `POST /api/v1/tracks/{id}/merge`, `GET /api/v1/merges`, `POST /api/v1/merges/{id}/revert`, `GET /api/v1/tracks/{id}/canonical`.
* **Pipeline health and schema:** `GET /api/v1/outbox/status` (consumer lag, dead letters, `projection_tracks` reconciliation), `POST /api/v1/projections/tracks/reconcile?repair=true`, and `python migrate.py --check` inside the `worker` image (full dev migrations run via `bash scripts/start-dev.sh`).

## Configuration

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL` (or `POSTGRES_*` / `DATABASE_*`) | Postgres DSN (`postgresql://` or `postgresql+asyncpg://`) |
| `CELERY_BROKER_URL` (or `RABBITMQ_HOST/PORT/USER/PASS`) | RabbitMQ broker for `worker` |
| `UNIFIED_SCRAPER_URL` | Internal scraper base URL; default `http://unified-scraper:8000` (published on host `127.0.0.1:8012`) |
| `ENRICHMENT_PROVIDERS` | Comma-separated allow-list (`tidal,deezer,musicbrainz_local,musicbrainz,discogs,lastfm,getsongbpm`); `compose.dev.yaml` defaults to `none` |
| `MB_LOCAL_ENABLED`, `MB_LOCAL_HOST/PORT/DATABASE/SCHEMA/USER/PASSWORD*` | Local MusicBrainz Postgres (`ref_mb`, default `false` in `compose.dev.yaml`) |
| `TIDAL_CLIENT_ID`, `TIDAL_CLIENT_SECRET`, `TIDAL_COUNTRY_CODE` (default `AU`) | TIDAL v2 |
| `DISCOGS_TOKEN` (or `DISCOGS_API_TOKEN`), `LASTFM_API_KEY`, `MUSICBRAINZ_CONTACT` | Discogs, Last.fm, MusicBrainz API credentials |
| `GETSONGBPM_API_KEY` + `GETSONGBPM_ENABLED=true` | Off by default (`false` in `compose.dev.yaml`); required attribution is served at `/api/v1/attributions` |
| `PROVIDER_GROUPS` | `a=b` marks provider `a` as republishing `b`'s upstream measurement |
| `AUDIO_ANALYSIS_ENABLED`, `AUDIO_ANALYSIS_URL`, `AUDIO_ANALYSIS_INTERVAL_SECONDS`, `AUDIO_ANALYSIS_PER_RUN` | Deezer 30 s preview BPM/key analysis via `http://audio-analysis:8020` (default `true`, `600` s, `10` tracks/run; governed independently of `ENRICHMENT_PROVIDERS`) |
| `SCRAPE_TARGETS_ENABLED`, `SCRAPE_TARGETS_INTERVAL_SECONDS`, `SCRAPE_TARGETS_PER_RUN`, `SCRAPE_TARGET_SOURCES`, `TARGET_RESEARCH_DAYS` | Scheduled target-track scraping (defaults: `true`, `3600` s, `2` targets/run, `mixesdb,1001tracklists`, `7` days) |
| `INGEST_INTERVAL_SECONDS`, `PROJECTION_INTERVAL_SECONDS`, `JOB_RETENTION_DAYS` | Worker recurring intervals and succeeded-job retention (defaults: `60` s, `15` s, `14` days) |
| `MEMGRAPH_ENABLED`, `MEMGRAPH_URI` | Optional Memgraph Bolt sink for `graph_projection` (unset/disabled in `compose.dev.yaml`) |
| `SONGNODES_API_TOKEN`, `API_KEY_ENCRYPTION_SECRET` | Write/admin API token and encryption key for DB-stored provider keys (`saved_keys.py`) |

Credentials equal to a `CHANGE_ME…` placeholder count as **not configured**.

## Energy contract (provisional)

`energy-1`: canonical scale 1–10, one decimal, bands **Warm 1.0–3.9**, **Building 4.0–6.9**, **Peak 7.0–10.0**.
These names and boundaries are proposals awaiting ratification; changing them means a new contract version and a
`projection_rebuild`. Legacy 0–1 `energy` is converted for display but flagged uncalibrated and never receives a band.
Only manual ratings and calibrated extractors do. Audio energy calibration is not implemented (`audio-analysis` extracts BPM and key only).

## Live provider verification

Provider client unit tests validate contract parsing against recorded fixtures. Before relying on a live external provider
with real credentials, run the credential-gated contract suite:

```
RUN_LIVE_PROVIDER_TESTS=1 TIDAL_CLIENT_ID=… TIDAL_CLIENT_SECRET=… LASTFM_API_KEY=… \
  python -m unittest discover -s tests/live -v
```

It checks live response shapes and prints `LIVE-REPORT …` lines (observed durations, BPM/key population, and TIDAL filter encoding).
`GETSONGBPM_ENABLED` stays `false` until its terms and live responses are verified.

## Known gaps

* Unreferenced legacy code remains on disk for separate cleanup: `services/data-transformer/` (retired from runtime) and private `_insert_*` silver helper methods in `scrapers/pipelines/persistence_pipeline.py` (unreachable since `SN-T05`).
* `graph-api` reads Postgres (`silver_enriched_tracks` and `silver_track_transitions`) directly; the Memgraph `graph_projection` consumer is off by default in `compose.dev.yaml`, and Memgraph edge reconciliation / overlay rebuild parity are tracked separately (`ADR-083`).
* Entity-resolution thresholds were calibrated on synthetic pairs only; automatic merging stays off until labelled real pairs meet `er.meets_precision`, and Splink is not wired beside `rules/v1`.
* Audio energy extraction and calibration (Milestone 8) are not implemented.
