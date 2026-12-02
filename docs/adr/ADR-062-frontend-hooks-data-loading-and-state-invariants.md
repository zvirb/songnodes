# ADR-062: Frontend Hooks Data Loading and State Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/hooks/useDataLoader.ts`
  - `frontend/src/hooks/useStaleClosureSafeState.ts`
  - `frontend/src/hooks/useUnifiedTracks.ts`

## Context

Frontend React hooks enforce several non-obvious data-integrity and state-synchronization invariants across graph loading, React closures, and track target reconciliation:

1. **API Gateway proxy & graph hygiene (`frontend/src/hooks/useDataLoader.ts`):**
   - `useDataLoader` fetches graph data via the same-origin API Gateway proxy (`/api/graph/data`) rather than directly calling `graph-visualization-api` on port 8084 to preserve CORS and service discovery.
   - Both the primary `/api/graph/data` path and the legacy `/api/graph` fallback path filter out tracks lacking valid artist attribution (`hasValidArtist`) and exclude isolated zero-degree nodes (tracks with no edges).
2. **Synchronous ref update (`frontend/src/hooks/useStaleClosureSafeState.ts`):**
   - The synchronized setter updates `ref.current` immediately before invoking React's `setValue`, ensuring callbacks or timers running before the next render never observe stale state.
3. **Target reconciliation & offline resilience (`frontend/src/hooks/useUnifiedTracks.ts`):**
   - Library tracks and backend target records do not share primary IDs (backend targets use database UUIDs), so `useUnifiedTracks` reconciles them by normalized `artist|title` keys (`artist.toLowerCase()|title.toLowerCase()`).
   - When `syncTargetTrack` fails during an optimistic UI update, the hook retains the optimistic local target state handled by the sync adapter rather than rolling back user intent.

## Decision

Preserve the same-origin proxy path and dual node/edge hygiene filters in `useDataLoader`, the synchronous ref update before React state scheduling in `useStaleClosureSafeState`, and `artist|title` reconciliation with offline-tolerant optimistic state retention in `useUnifiedTracks`, leaving one-line `// See ADR-062` pointers at each site.

## Consequences

Calling port 8084 directly breaks CORS behind Vite/nginx; omitting `hasValidArtist` or isolated-node filtering reintroduces unattributed or disconnected nodes into the graph; deferring `ref.current` updates reintroduces stale closures; and assuming library track IDs match backend UUIDs breaks target unmarking and hydration.
