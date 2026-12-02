# ADR-083: Services Common Datalayer, Metadata, Provider, and Local MusicBrainz Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/common/artist_name_cleaner.py`
  - `services/common/datalayer/audio.py`
  - `services/common/datalayer/backfill.py`
  - `services/common/datalayer/enrichment.py`
  - `services/common/datalayer/er.py`
  - `services/common/datalayer/evidence.py`
  - `services/common/datalayer/graph_projection.py`
  - `services/common/datalayer/handlers.py`
  - `services/common/datalayer/ingest.py`
  - `services/common/datalayer/jobs.py`
  - `services/common/datalayer/outbox.py`
  - `services/common/datalayer/runner.py`
  - `services/common/datalayer/target_scrape.py`
  - `services/common/datalayer/transition_scores.py`
  - `services/common/metadata/camelot.py`
  - `services/common/metadata/consensus.py`
  - `services/common/metadata/energy.py`
  - `services/common/metadata/field_resolution.py`
  - `services/common/metadata/matching.py`
  - `services/common/metadata/parsing.py`
  - `services/common/metadata/tempo.py`
  - `services/common/metadata/transition_scoring.py`
  - `services/common/providers/base.py`
  - `services/common/providers/deezer.py`
  - `services/common/providers/discogs.py`
  - `services/common/providers/saved_keys.py`
  - `services/common/providers/tidal.py`
  - `services/common/providers/web_call_log.py`
  - `services/common/refmb/match.py`
  - `services/common/refmb/resolve.py`
  - `services/common/refmb/settings.py`
  - `services/common/secrets_manager.py`
  - `services/common/tests/test_metadata_camelot.py`
  - `services/common/tests/test_no_hardcoded_secrets.py`
  - `services/common/tests/test_ref_mb_resolve.py`
  - `services/common/tests/test_target_scrape.py`
  - `services/common/track_metadata.py`

## Context

`services/common` holds shared datalayer orchestration, Memgraph projection, metadata normalization/consensus/scoring, provider HTTP clients, local MusicBrainz (`ref_mb`) resolution, and credential hygiene used across SongNodes services.

## Decision

1. **Artist cleaner & hot-loop memoization (`artist_name_cleaner.py`, `metadata/camelot.py`, `metadata/matching.py`):**
   - Module-level pre-compiled regexes and LRU/dict memoization speed up hot matching and batch cleaning loops.
   - `clean_artist_name` returns the original string if cleaning strips every character.
   - Relative minor keys share the Camelot number of the major a minor third above; `'original mix'` normalizes as no version suffix.
2. **Audio analysis & Deezer governance (`datalayer/audio.py`):**
   - `RhythmExtractor2013` multifeature confidence spans `0` to `5.32`.
   - `4xx`/`502`/`504` clip download errors count as per-clip failures rather than quota/network errors.
   - Key names are recorded directly so consensus derives `camelot_key` (the analyser image cannot import `common.metadata`).
   - Deezer preview downloads here are governed by `AUDIO_ANALYSIS_ENABLED`, not `ENRICHMENT_PROVIDERS`.
3. **Datalayer backfill, ER, evidence, jobs, outbox & scrape windows:**
   - `backfill.py`: keep the cursor before failed tracks so retries re-visit them.
   - `enrichment.py`: the first confirmed match pins duration and ISRC for downstream providers; runs where all providers are unavailable and match nothing do not consume a retry attempt.
   - `er.py`: auto-match near-identical text only, skip oversized partitions cleanly, and separate remixes/alternate recordings from originals.
   - `evidence.py`: `legacy` snapshots remain rollback-only and never count as independent measurements; human edits override review while keeping provider disagreement; provider IDs record only on confirmed matches.
   - `ingest.py`: directed `N -> N+1` edges recompute HS4 scores on every write.
   - `handlers.py` / `jobs.py`: 15-minute job leases match the 900 s spider timeout; `job_id` keys live scraper progress.
   - `outbox.py` / `runner.py`: broad `except Exception` (`# noqa: BLE001`) routes every handler failure through retry and dead-letter policies; outbox rebase skips when another worker rebased first.
   - `target_scrape.py`: DS24B `scrape_window` enforces inclusive Melbourne calendar days (exempting manual scrapes); priority ordering uses an explicit `CASE` statement matching the table `CHECK` constraint (`high`, `medium`, `low`).
   - `transition_scores.py`: store energy provenance only when energy contributed to the score.
4. **Memgraph projection invariants (`datalayer/graph_projection.py`):**
   - Ignore Memgraph constraint/index dialect errors when already present.
   - Project observed transitions 1:1 from `silver_track_transitions` with no BPM/key edge inference; drop stale or previously inferred edges before rewriting.
   - Guard `ref_mb` schema existence before projecting reference edges.
5. **Metadata consensus, energy, parsing, tempo & transition scoring:**
   - `consensus.py`: human corrections suppress review while retaining provider evidence; same-upstream sources do not count as independent dissent.
   - `energy.py` / `track_metadata.py`: contiguous `PRECISION`-stepped bands leave no gaps; `legacy_linear` and `provider` readings are uncalibrated unless stated; canonical 1–10 energy never relabels legacy 0–1 values or populates `band` when uncalibrated.
   - `field_resolution.py`: `None` source denotes the weakest legacy value; sub-second duration differences count as equal.
   - `parsing.py`: preserve catalogue compound artist names across splits and retain trailing-dash remix/version suffixes in track titles.
   - `tempo.py`: match genre tempo ranges longest keyword first so `"drum and bass"` takes precedence over `"bass"`.
   - `transition_scoring.py`: design system uses Unicode minus `U+2212`; same-letter mod-12 Camelot delta table treats unlisted moves as clashes; Q-B1 octave moves are never perfect; require full coverage for display/storage while using partial inputs for routing cost.
6. **Provider clients & secret/DSN hygiene:**
   - `providers/base.py`: attach `web_call_log` only to internally constructed clients, never caller-injected shared clients.
   - `deezer.py` / `discogs.py` / `tidal.py`: respect ~8 req/s Deezer and 60 req/min Discogs budgets; hydrate Deezer search candidates for BPM/ISRC; substitute filtered target title for missing Discogs release titles; keep live-contract-confirmed TIDAL array filter encoding, treat 404 on documented collection endpoints as contract failure, and paginate single-ISRC lookups only.
   - `saved_keys.py` / `web_call_log.py` / `secrets_manager.py`: redact credential query parameters and log only service/exception class names (never raw messages that may echo DSNs or secrets); logging errors never break provider requests; prefer env/secret `DATABASE_URL` and rewrite `postgresql://`/`postgresql+psycopg2://` to `postgresql+asyncpg://` when `async_driver=True`.
7. **Local MusicBrainz (`ref_mb`) & tests:**
   - `refmb/match.py`: follow ListenBrainz `combined_lookup` pipeline (`strip`, `lowercase`, `transliterate`).
   - `refmb/resolve.py` / `settings.py`: cast ISRC parameters to `bpchar` to hit `char(12)` index; `sn_cmd_lookup` indexes Python `combined_lookup`; `sn_ac_trgm` indexes unaccented lowercase `artist_credit.name`; compare `uuid = uuid` (text casts seq-scan past the 2 s timeout); query CC0 `l_genre_release_group` only (`recording_tag` is non-commercial); conflicting preferred MBIDs and fuzzy matches always require review; redirect tier requires canonical GID divergence; dynamically inspect `load_manifest` columns; keep `public` on `search_path` for `unaccent` and `pg_trgm`.
   - Test invariants (`test_metadata_camelot.py`, `test_no_hardcoded_secrets.py`, `test_ref_mb_resolve.py`, `test_target_scrape.py`): guard against retired Camelot wheel tables, compare SHA-256 digest instead of committing retired passwords, expect CJK `\w` survival to Pinyin, and pin Melbourne AEST/AEDT DST boundary checks.

## Consequences

- Shared datalayer, metadata, provider, and SQL index invariants stay protected by single-line `ADR-083` pointers.
- Missing `reconcile()` edge comparison and `rebuild()` overlay node projection are tracked in GitHub issues.
