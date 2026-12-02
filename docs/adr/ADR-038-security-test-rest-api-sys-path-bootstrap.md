# ADR-038: Add services/rest_api to sys.path in security tests

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/security/test_rest_auth.py` (lines 8–10)

## Context

`services/rest_api` runs as its own application root in containers, importing internal packages such as `security.auth` and `routers.*` relative to `services/rest_api`. Security test modules running under `pytest` from the repository root fail with `ModuleNotFoundError` unless `services/rest_api` is added to `sys.path`.

## Decision

Insert `../../services/rest_api` into `sys.path` in security test modules prior to importing `security.auth` rather than rewriting application imports into `services.rest_api.*`.

## Consequences

- Security regression tests remain directly runnable from the repository root without altering deployment import paths inside `services/rest_api`.
