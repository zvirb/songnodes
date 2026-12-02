# ADR-015: Keep small PgBouncer admin pool and staggered app-pool startup delay

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/db-connection-pool/main.py` (lines 95, 107)

## Context

`PoolManager.initialize()` opens two separate `asyncpg` pools against PgBouncer: `_admin_pool` (connected to the `pgbouncer` virtual admin database for `SHOW POOLS`) and `_app_pool` (connected to `musicdb`). Creating a large admin pool risks exhausting or conflicting with PgBouncer admin console sessions, and initializing both pools back-to-back without a pause can trigger concurrent startup connection contention.

## Decision

Keep `_admin_pool` constrained (`min_size=1, max_size=2`) and preserve the `await asyncio.sleep(0.1)` delay before creating `_app_pool` in `services/db-connection-pool/main.py`.

## Consequences

- Startup adds 100ms to pool initialization in exchange for avoiding PgBouncer admin-session contention.
