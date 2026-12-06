# ADR-058: Graph Visualization API Catalog Invariants and Runtime Guards

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/graph-visualization-api/catalog.py`
  - `services/graph-visualization-api/main.py`

## Context

`services/graph-visualization-api` enforces query, snapshot, schema-URL, and memory-monitoring invariants across `catalog.py` and `main.py`:

1. **Empty subgraph guard (`catalog.py`):** Induced-edge queries require both `from_track_id` and `to_track_id` in `node_ids` so an empty list returns an empty subgraph rather than leaking all edges.
2. **Bounded neighbourhood frontier (`catalog.py`):** Frontier tracks discovered at depth `steps` retain only links already traversed and never add tracks beyond `steps`.
3. **Baseline substring search (`catalog.py`):** `search()` intentionally performs literal substring matching in the baseline; typo-tolerant search belongs to milestone 5.
4. **Asyncpg URL rewriting (`main.py`):** Kubernetes secrets can provide `DATABASE_URL` with a bare `postgresql://` scheme; startup unconditionally normalizes it to `postgresql+asyncpg://` for async SQLAlchemy.
5. **No `pg_trgm` assumption (`main.py`):** Title suggestion queries avoid `pg_trgm` operators for extension compatibility.
6. **View-backed nodes (`main.py`):** `bulk_insert_nodes` is intentionally disabled (returning `0`) because graph nodes derive dynamically from the `graph_nodes` database view.
7. **Default CORS origins (`main.py`):** Default `CORS_ALLOWED_ORIGINS` includes both `localhost` and `127.0.0.1` for local browser compatibility.
8. **REPEATABLE READ graph snapshot (`main.py`):** `/api/graph/nodes` executes counts, selected nodes, and induced edges inside a single `REPEATABLE READ` PostgreSQL snapshot so totals stay mutually consistent.
9. **cgroup v1 memory sentinel guard (`main.py`):** Rejects cgroup v1 `memory.limit_in_bytes >= 1024 ** 4` sentinel "unlimited" values so host memory monitoring via `psutil` acts as the fallback (see also `ADR-043`).
10. **Detail-modal response envelope (`main.py`):** Preserves `name`, `label`, `type='track'`, and nested `track={...}` keys on node responses for frontend detail-modal consumers.

## Decision

Preserve all ten catalog query, SQLAlchemy URL, snapshot isolation, cgroup-v1, CORS, and response-contract invariants until explicitly superseded (such as milestone 5 search enhancements).

## Consequences

Changing any of these behaviors silently can leak full-graph edges on empty filters, produce inconsistent node/edge snapshots under concurrent writes, break Kubernetes DB connections, or break UI detail modals.
