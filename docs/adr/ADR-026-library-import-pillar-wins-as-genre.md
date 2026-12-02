# ADR-026: Prefer musicLibrary pillar over subgenre when populating track genre

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/library/importer/import_library.py` (lines 74–78)

## Context

The `musicLibrary` export schema distinguishes between top-level musical pillar `p` (e.g., `House`, `Techno`, `UKG`) and subgenre `g`. The SongNodes Library UI reads its top-level pillar filter directly from the normalized `genre` column.

## Decision

Populate `genre` using `t.get('p') or t.get('g')` during library export normalization so the pillar always takes precedence when present.

## Consequences

- Tracks imported from `musicLibrary` classify accurately under the Library page's pillar facets while still falling back to `g` when no pillar is specified.
