# ADR-010: Keep `services/rest_api` and `services` on `sys.path` in AI proxy tests

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/ai_proxy/test_ai_proxy.py` (line 8)

## Context

`tests/ai_proxy/test_ai_proxy.py` imports `routers.ai_proxy` directly using the container-relative module layout (`routers.*` inside `services/rest_api/` and `common.*` inside `services/`). Without `services/rest_api` and `services` on `sys.path`, CI and local `pytest` invocations from the repository root fail with `ModuleNotFoundError`.

## Decision

Keep the `sys.path.append("services/rest_api")` and `sys.path.append("services")` bootstrap in `tests/ai_proxy/test_ai_proxy.py` before importing `routers.ai_proxy`.

## Consequences

- `tests/ai_proxy/test_ai_proxy.py` runs directly from the repository root without requiring custom `PYTHONPATH` overrides.
