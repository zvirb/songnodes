# ADR-025: Skip library import tracks missing artist or title

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/library/importer/import_library.py` (lines 70–75)

## Context

Exported library payloads may contain incomplete rows missing either `a` (artist) or `t` (title). Inserting tracks with fallback strings such as `"Unknown"` or blank attribution violates SongNodes' artist-attribution invariant across the library and graph layers.

## Decision

Skip any track entry in `normalize_export()` whose trimmed `artist` or `title` is empty (or whose `id` is missing) rather than substituting placeholder attribution.

## Consequences

- Downstream operational library and target-track tables remain free of unattributed placeholder tracks.
