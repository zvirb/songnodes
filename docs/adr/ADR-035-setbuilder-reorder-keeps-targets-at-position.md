# ADR-035: Keep slot energy/curve targets fixed to position when reordering tracks

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/features/setBuilder/reorder.ts` (lines 3–10)

## Context

In the Set Builder curve/slot editor, each slot couples a track assignment (`id`, `lock`) with a positional target envelope (`tgt` / energy target defined by the set shape). Moving a track up or down in the play order is intended to reassign tracks across slots rather than distorting the overall set energy curve.

## Decision

When swapping adjacent slots `i` and `j` in `reorderTracks()`, swap only `id` and `lock` while keeping slot targets anchored to their original slot position.

## Consequences

- Reordering tracks preserves the user's chosen set energy arc while transferring manual track locks with their tracks.
