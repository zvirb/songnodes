# ADR-040: Frontend API and type boundary contracts

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/types/index.ts` (lines 3–15, 405–414)
  - `frontend/src/types/pathfinding.ts` (lines 89–108)

## Context

Three TypeScript interfaces in `frontend/src/types/` document backend/UI contract invariants that are not self-evident from property names alone:
1. `StoredTrackMetadata`: stored track metadata (`energy_scale`, `duration_ms`, etc.) is transported as-is from storage/API without implicit energy rescaling or calibration in transit.
2. `APIKeyRequirement`: public API-key configuration endpoints return key requirements and status metadata (`masked_value`, etc.), never raw secret values.
3. `ServerPathResult`: the REST pathfinder boundary reports all durations (`duration_ms`, `cumulative_duration_ms`, `total_duration_ms`, `target_duration_ms`, `duration_difference_ms`) in milliseconds, unlike UI `PathResult.totalDuration` which uses seconds.

## Decision

Record all three boundary guarantees in this ADR and reference it with single-line pointers on `StoredTrackMetadata`, `APIKeyRequirement`, and `ServerPathResult`.

## Consequences

- Downstream UI callers and mappers retain explicit awareness of uncalibrated track values, masked/public API-key shapes, and ms-vs-seconds duration unit boundaries.
