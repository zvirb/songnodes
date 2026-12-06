# ADR-019: Halve ETL batch size for multi-join adjacency inserts

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/gold-to-operational-etl/gold_to_operational_etl.py` (lines 513–516)

## Context

`GoldToOperationalETL.migrate_song_adjacencies` performs multi-way joins across `silver_track_transitions`, `gold_track_analytics`, `tracks`, `track_artists`, and `artists` before upserting into `song_adjacency`, which is materially heavier per row than single-table artist or track upserts.

## Decision

Pass `batch_size // 2` into `migrate_song_adjacencies` inside `run_migration` (and use `batch_size // 2` as the loop termination threshold) so adjacency batches remain half the size of earlier phases.

## Consequences

- Reduces transaction duration, memory pressure, and lock hold time during Phase 4 graph edge writes while keeping the CLI `--batch-size` flag uniform across phases.
