# ADR-027: Derive deterministic UUID5 aggregate_id for saved sets in outbox

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/library/model/library_db.py` (lines 8, 22–28)

## Context

`library.sets.id` is an integer primary key, whereas `outbox_events.aggregate_id` requires a `UUID` type.

## Decision

Compute `aggregate_id = uuid.uuid5(SET_NAMESPACE, str(set_id))` inside `save_set()` so every saved set maps deterministically to a stable UUID without altering the integer primary key schema of `library.sets`.

## Consequences

- Outbox event consumers receive deterministic per-set aggregate UUIDs while preserving the integer foreign-key schema of `library.set_tracks`.
