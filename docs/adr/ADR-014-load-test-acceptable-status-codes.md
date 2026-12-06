# ADR-014: Treat expected non-200 HTTP codes as success in Locust load probes

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/performance/load_tests.py` (lines 76, 131, 389)

## Context

Several Locust load-test scenarios in `tests/performance/load_tests.py` deliberately exercise endpoints under conditions where non-200 status codes represent healthy system behavior rather than performance failures:
1. Polling `GET /tasks/{task_id}` can receive `404` when a fast background task has already completed and been pruned.
2. Unauthenticated `APIGatewayUser` load probes against `GET /api/v1/tracks` can receive `401` when authentication enforcement is active.
3. `StressTestScenario` floods `POST /tasks/submit` and treats `429` as expected rate-limiting rather than an error.

## Decision

Keep the `response.success()` branches for `404` (task status lookup), `401` (unauthenticated `/api/v1/tracks` probe), and `429` (`StressTestScenario`) in `tests/performance/load_tests.py`.

## Consequences

- Load-test error budgets reflect genuine server failures and latency regressions rather than expected cleanup, auth rejections, or rate-limit enforcement.
