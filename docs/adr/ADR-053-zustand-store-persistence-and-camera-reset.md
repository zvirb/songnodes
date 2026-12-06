# ADR-053: Zustand Store Persistence, Camera Non-Persistence, and Merge Workaround

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/store/useStore.ts`
  - `frontend/src/store/useStore.persist.test.ts`

## Context

Five persistence and graph-state invariants govern `frontend/src/store/useStore.ts`:

1. **Permanent labels and edges:** `showLabels` and `showEdges` stay permanently `true`; `toggleLabels` and `toggleEdges` are kept as intentional no-ops so existing callers continue working without hiding labels or edges.
2. **Exploded cached node position guard:** LocalStorage restoration rejects node coordinates with `Math.abs(x) > 5000 || Math.abs(y) > 5000` so corrupted positions are dropped silently and re-initialized by the force simulation.
3. **Credential compatibility shims:** `loadCredentialsFromStorage` and `saveCredentialsToStorage` are intentionally no-ops because Zustand `persist` (`version: 6`) automatically hydrates and persists `musicCredentials`.
4. **Graph camera non-persistence (GR1):** Neither `pan` nor `zoom` is persisted (`partialize` writes `{ x: 0, y: 0 }` and `defaultZoom`, and `onRehydrateStorage` resets any persisted camera from older schema versions) so `/graph` always opens fitted and never trips extreme-viewport warnings.
5. **`Object.assign` merge workaround:** Zustand v4+ `persist.merge` uses `Object.assign(currentState, persistedState || {})` instead of object spread (`{ ...currentState, ...persistedState }`) because spreading `currentState` eagerly invokes ES getters (`viewSettings`, `selectedNodes`, `filteredNodes`, etc.) and freezes them into static values.

## Decision

Preserve the no-op toggles and credential shims, the `5000` coordinate threshold guard, schema v6 credential persistence, GR1 camera reset on `partialize` and `onRehydrateStorage`, and `Object.assign` inside `persist.merge`.

## Consequences

Replacing `Object.assign` with object spread breaks reactive store getters; persisting `pan`/`zoom` breaks fitted `/graph` loads; removing the position threshold allows exploded cached coordinates to corrupt graph layouts.
