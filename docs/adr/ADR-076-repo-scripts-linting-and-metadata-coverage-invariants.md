# ADR-076: Repo Scripts Linting and Metadata Coverage Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `scripts/backfill_artist_relationships.py`
  - `scripts/check_design_system.py`
  - `scripts/clean_artist_names.py`
  - `scripts/dev/seed_pipeline_jobs.py`
  - `scripts/enrich_unknown_artists.py`
  - `scripts/metadata_coverage.py`
  - `scripts/scope_guard.py`

## Context

Repository automation, backfill, and CI guard scripts enforce several non-obvious static-analysis, host-environment, and evidence-integrity rules:

1. **SQL JSONB backfill & enrichment pipeline ownership (`backfill_artist_relationships.py`, `enrich_unknown_artists.py`):**
   - `backfill_artist_relationships.py` extracts artists directly from metadata JSONB via SQL rather than importing container-only `SpotifyClient` when run on the host.
   - `enrich_unknown_artists.py` delegates updating `tracks` and artist relationships to the enrichment service rather than writing them twice locally.
2. **Design-system conformance exceptions & shrink-only baseline (`check_design_system.py`):**
   - Recognizes dynamic `className={... ? ...}` ternary/template button attributes; exempts dynamic colour computation helpers from raw-colour errors; exempts root `html` `font-size` resets from raw-px errors; skips runtime-interpolated classes (`sn-m-${key}`); and enforces a shrink-only pending exemption list.
3. **Standalone CLI flag testability (`dev/seed_pipeline_jobs.py`):**
   - Swallows service import errors at startup so CLI flag logic remains testable without runtime service containers installed.
4. **Immutable evidence, surviving-record metrics, and output safety (`metadata_coverage.py`):**
   - Treats existing evidence files as immutable so accidental reruns never overwrite baselines; measures gains/losses strictly over surviving records while reporting deletions separately; guards Unicode arrow console printing against `cp1252` consoles after writing the report file; and never echoes subprocess args, env, or DB output in error messages.
5. **Shrink-only pending exemption enforcement (`scope_guard.py`):**
   - Requires every newly added comment line in `frontend/design-system-pending.txt` to cite a file modified and resolved by the PR itself.

## Decision

Preserve these script invariants, leaving one-line `# See ADR-076` (and `# See ADR-061` for empty artist-cleaner fallback) pointers in code.

## Consequences

Removing `cp1252` output guarding crashes Windows consoles after saving reports; weakening evidence immutability corrupts baseline comparisons; and loosening `check_design_system.py` or `scope_guard.py` exemptions creates false CI failures or allows unapproved design-system drift.
