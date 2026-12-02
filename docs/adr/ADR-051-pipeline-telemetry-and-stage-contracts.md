# ADR-051: Pipeline Telemetry, Outbox Consumers, and Stage Mapping Contracts

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/features/pipeline/jobStages.ts`
  - `frontend/src/features/pipeline/RunMonitor.tsx`
  - `frontend/src/features/pipeline/ScrapeJobStages.tsx`
  - `frontend/src/features/pipeline/usePipelineTelemetry.ts`
  - `frontend/src/features/pipeline/usePipelineTelemetry.test.ts`

## Context

The `/pipeline` UI and telemetry hooks enforce several backend-UI integration contracts and honest-state safeguards:

1. **Stage state derivation (`jobStages.ts`):** `GET /api/v1/jobs/{job_id}/stages` returns `done`, `running`, `waiting`, or `failed`, never `stalled`. `StagedProgress` derives `stalled` client-side once `secondsSinceProgress` reaches 60 s. `pages` becomes `null` on finished scrapes once the scraper evicts its live record, and unknown stage states map to `waiting` with explicit detail copy because `StagedProgress` has no separate `unknown` state.
2. **Single-banner severity budget (`RunMonitor.tsx`):** `getWorstCondition` surfaces at most one top banner (`bad` before `warn`).
3. **Running scrape job card (`ScrapeJobStages.tsx`):** Running scrapes offer neither Cancel (no cancel API exists) nor Try again (retry applies to dead jobs only). Polling pauses while `document.hidden` and resumes via the `visibilitychange` listener. On request failure, `data` is cleared to `null` so unreadable/stale stage progress is never shown.
4. **Outbox & housekeeping segregation (`usePipelineTelemetry.ts`, `usePipelineTelemetry.test.ts`):**
   - `HOUSEKEEPING_KINDS` (`projection_consume`, `ingest_pending`) are timer housekeeping tasks, not pipeline work; `/api/v1/jobs` for scrapes is queried separately so frequent housekeeping ticks cannot evict scrape jobs from the 200-job window.
   - Zero-result finished scrapes map to `'found_nothing'` rather than `'done'`.
   - `mapPipelineStages` computes the 4 medallion stages (bronze scrapes, silver `projection_tracks` outbox, gold `graph_projection` outbox, serving drift report) using a 10-minute unresolved backlog stall rule, and consumer `updated_at` moves only when an event is handled (not on 15 s polls).
   - `mapOutboxToStages` remains exported as a backward-compatible alias, and tests avoid over-mocking timers/hooks that would trigger an infinite loop in `startPolling`.

## Decision

Preserve these state derivation, error-clearing, polling/visibility, housekeeping-segregation, and API status mapping contracts across future telemetry refactors.

## Consequences

Changing any of these mappings (such as synthesizing `stalled` on the backend, retaining stale stage data on error, dropping separate scrape-job fetches, or treating empty scrapes as `done`) would mislead operators or break the tests verifying these guarantees.
