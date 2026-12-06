# ADR-043: WebSocket API cgroup v1 Memory Limit Guard and Connection Cap

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/websocket-api/main.py`

## Context

Two resource-monitoring guards in `services/websocket-api/main.py` prevent false health status reports and unbounded connection growth:

1. **cgroup v1 unlimited sentinel values (`get_container_memory_usage`):** Containers without an explicit memory cap report very large sentinel integers (e.g., near `2^63` bytes) in `/sys/fs/cgroup/memory/memory.limit_in_bytes`. Treating that sentinel as a real byte limit yields ~0% memory usage and hides host memory exhaustion.
2. **WebSocket connection limit (`health_check`):** Tracks active WebSocket connections against `ws_max_connections = 1000` as the memory-leak prevention warning threshold for health monitoring.

## Decision

1. Reject cgroup v1 `memory.limit_in_bytes` values `>= 1024 ** 4` (1 TiB) so unconstrained containers fall back to host memory monitoring via `psutil`.
2. Keep `ws_max_connections = 1000` in `health_check` until container memory budgets and scaling limits are explicitly raised.

## Consequences

Do not remove the `< 1024 ** 4` cgroup v1 sanity check or increase `ws_max_connections` without revisiting container memory limits and leak protection thresholds.
