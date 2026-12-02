# ADR-029: Reject norm-key reconcile matches when mix versions conflict

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/library/reconcile/match.py` (lines 5, 42–50)

## Context

Different remixes, dubs, or club edits of the same track often normalize to identical base `combined_lookup` strings, creating false-positive reconciliation candidates if matched solely on `norm_key`.

## Decision

Parse both track titles using `common.metadata.matching.parse_title()` inside `find_candidates()` and suppress `norm_key_equality` evidence whenever both titles declare non-empty `versions` sets that differ.

## Consequences

- Prevents distinct mixes/remixes of a track from being merged automatically on normalized title equality alone.
