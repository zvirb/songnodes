# ADR-028: Use contracts.normalise.combined_lookup for reconcile candidate keys

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/library/reconcile/match.py` (lines 4, 34–40)

## Context

Library rows and silver catalog rows may encode punctuation, accents, featuring clauses, or whitespace inconsistently. Ad-hoc `.lower()` normalization diverges from the rest of the SongNodes contract pipeline and produces silent misses during track reconciliation.

## Decision

Compute both `lib_norm_key` and `sil_norm_key` via `contracts.normalise.combined_lookup(artist_name, track_title)` (when not precomputed on the library row) so both sides always share the canonical contract normalizer.

## Consequences

- Keeps reconciliation lookup normalization synchronized across contracts, importers, and silver rows.
