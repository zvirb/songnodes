# ADR-036: Fuzzy track matching in Serato batch import requires pg_trgm

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/serato-integration/batch_import.py` (lines 140–155)

## Context

Audio files tagged by Serato frequently contain minor punctuation, remixer, or casing differences relative to scraped SongNodes `tracks` rows, causing strict `LOWER(artist_name)` / `LOWER(track_name)` equality lookups to miss valid matches.

## Decision

Fall back from exact case-insensitive lookup in `SeratoBatchImporter.find_matching_track()` to Postgres trigram `similarity()` matching (`> 0.8` threshold on both artist and title), requiring the `pg_trgm` database extension to be installed.

## Consequences

- Increases Serato-to-track match recall while creating an explicit runtime dependency on Postgres `pg_trgm`.
