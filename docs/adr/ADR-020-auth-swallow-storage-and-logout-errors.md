# ADR-020: Swallow storage and logout errors in AuthContext

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/features/auth/AuthContext.tsx` (lines 30–55, 152–169)

## Context

`AuthContext.tsx` tracks a client-side session hint in `window.sessionStorage` (and checks cookies via `document.cookie`) to avoid unauthenticated `/api/v1/auth/me` probes on `/login`, and posts to `/api/v1/auth/logout` when the user signs out. Browser privacy modes, third-party storage restrictions, or transient offline states can cause storage access or the logout fetch to throw.

## Decision

Intentionally ignore storage/cookie access exceptions in `hasSessionHint` and `setSessionHint`, and ignore network errors from the logout request inside `logout` so local React authentication state and the session hint are always cleared in the `finally` block.

## Consequences

- Strict privacy/sandboxed browser contexts degrade cleanly instead of crashing initial auth state hydration, and users can always clear local session state offline.
