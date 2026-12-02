# ADR-047: Disable asyncpg Statement Cache for PgBouncer Transaction Pooling in Data Validator

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/data-validator/main.py`

## Context

`services/data-validator` connects to PostgreSQL via PgBouncer (`db-connection-pool:6432`) configured in transaction pooling mode. By default, `asyncpg` caches prepared statements per connection, which collides and raises prepared-statement errors when backend connections are multiplexed across clients by PgBouncer.

## Decision

Pass `statement_cache_size=0` to `asyncpg.create_pool` inside `init_database` (`services/data-validator/main.py`) so PgBouncer transaction pooling works reliably.

## Consequences

Do not remove `statement_cache_size=0` (or enable asyncpg statement caching) unless connections bypass PgBouncer or PgBouncer is switched to session pooling mode.
