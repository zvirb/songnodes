# ADR-063: OAuth Token Refresh Cross-Tab Locking

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/hooks/useTokenRefresh.ts`

## Context

Rotating OAuth refresh tokens (Spotify and Tidal) across multiple open browser tabs causes race conditions: if two tabs refresh simultaneously with the same single-use refresh token, one invalidates the other's session.

1. **Web Locks API primary mechanism:** `withCrossTabLock` uses `navigator.locks.request(lockName, { mode: 'exclusive' }, ...)` when available in modern browsers.
2. **`localStorage` mutex fallback:** When `navigator.locks` is unavailable (older browsers or test runners such as jsdom), `withCrossTabLock` falls back to a `localStorage` lease lock (`mutex_lock_<name>`, 10s lease TTL, 12s acquire timeout).
3. **Double-checked expiry inside lock:** Once the exclusive lock is acquired, `refreshToken` re-reads `useStore.getState().musicCredentials[service]` and re-evaluates `needsRefresh(currentData.expiresAt)` so tabs that queued behind an already-completed refresh skip duplicate network calls.

## Decision

Keep the Web Locks API primary path, the `localStorage` TTL mutex fallback, and the double-checked expiry check inside the lock in `frontend/src/hooks/useTokenRefresh.ts`, pointing to this ADR with one-line comments.

## Consequences

Removing the fallback breaks cross-tab serialization or tests in environments without `navigator.locks`, and removing the inner store re-read triggers multi-tab refresh storms when expiring tabs queue on the same lock.
