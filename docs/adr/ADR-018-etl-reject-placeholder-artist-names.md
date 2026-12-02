# ADR-018: Reject placeholder artist names during gold-to-operational ETL

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/gold-to-operational-etl/gold_to_operational_etl.py` (lines 64–69, 127–149, 192–204)

## Context

`gold_track_analytics` can contain upstream placeholder attribution strings such as `unknown`, `unknown artist`, `various`, `various artists`, `va`, `[unknown]`, `(unknown)`, `n/a`, `tba`, and `tbd`. Allowing those strings into operational `artists` and `song_adjacency` tables pollutes the graph by merging unrelated tracks under synthetic placeholder nodes.

## Decision

Maintain `INVALID_ARTIST_PATTERNS` in `services/gold-to-operational-etl/gold_to_operational_etl.py` and reject exact or prefix matches via `GoldToOperationalETL.is_valid_artist_name` rather than creating placeholder artist rows or edges.

## Consequences

- Tracks and transitions lacking real artist attribution are skipped/counted under `skipped_invalid_artist` rather than silently corrupting the operational artist graph.
