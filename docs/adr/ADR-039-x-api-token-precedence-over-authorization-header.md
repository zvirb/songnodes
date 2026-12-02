# ADR-039: X-API-Token takes precedence over Authorization header for admin auth

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/security/test_rest_auth.py` (lines 99–113)

## Context

SongNodes browser/frontend callers can forward a music provider OAuth token (such as TIDAL/Spotify) inside the `Authorization: Bearer ...` header while also authenticating SongNodes admin operations via `X-API-Token`. Evaluating `Authorization` ahead of `X-API-Token` would reject valid admin calls with `401`.

## Decision

When both `Authorization` and `X-API-Token` headers are present on a protected request, `X-API-Token` takes precedence for SongNodes admin token verification (enforced and locked in by `test_x_api_token_priority_over_authorization`).

## Consequences

- Preserves backward compatibility with requests carrying third-party OAuth tokens in `Authorization` alongside admin `X-API-Token` credentials.
