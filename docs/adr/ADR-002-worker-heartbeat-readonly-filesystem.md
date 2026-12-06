# ADR-002: Continue Celery worker processing on read-only heartbeat filesystem

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/worker/celery_app.py` (line 70)

## Context

`touch_heartbeat()` touches `/tmp/worker-heartbeat` (or the path in `WORKER_HEARTBEAT`) for liveness probes on each `drain` and `schedule` tick. Containerized deployments may run with a read-only root filesystem or a restricted `/tmp` mount where touching the heartbeat file raises `OSError`.

## Decision

Catch `OSError` in `touch_heartbeat()` (`services/worker/celery_app.py`), log a warning, and continue executing jobs rather than letting the exception abort `songnodes.drain` or `songnodes.schedule`. Do not remove this `except OSError:` guard.

## Consequences

- Heartbeat write failures degrade liveness file updates to a logged warning instead of halting background job processing.
