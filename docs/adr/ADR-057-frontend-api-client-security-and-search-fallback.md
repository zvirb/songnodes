# ADR-057: Frontend API Client Security, Proxy Routing, and Search Contracts

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/services/api.ts`
  - `frontend/src/services/unifiedTrackService.ts`

## Context

`frontend/src/services/api.ts` and `unifiedTrackService.ts` enforce several transport, security, and schema invariants:

1. **Third-party header stripping (`api.ts`):** `stripSensitiveHeaders` removes authorization, cookie, and token headers whenever a request targets an external origin or CDN so SongNodes credentials are never leaked off-origin.
2. **Error message sanitization (`api.ts`):** `sanitizeErrorMessage` redacts credential/token patterns, local filesystem paths, and stack frames before errors reach UI surfaces.
3. **Manual relative-URL serialization (`api.ts`):** Query parameters are serialized with `URLSearchParams` manually instead of passing `endpoint` to `new URL(endpoint, this.baseUrl)` because the standard `URL` constructor rejects relative `baseUrl` values such as `'/api'`.
4. **Gateway proxy routing (`api.ts`):** Both `apiClient` and `graphApiClient` use `'/api'` so containerized frontend deployments route through the API Gateway proxy cleanly.
5. **Graph edge field mapping (`api.ts`):** The backend `/graph/data` endpoint returns `edge.source` and `edge.target` (rather than `source_id`/`target_id`).
6. **Intentional local search fallback (`api.ts`):** `searchApi.searchTracks` falls back to client-side Fuse.js search in `TrackSearch.tsx` because camera centering requires searched tracks to exist inside the ~5k loaded graph nodes rather than querying the ~31k-track database at large.
7. **Target track mix and Camelot normalization (`unifiedTrackService.ts`):** The `target_tracks` table has no `mix` column (`mix: null` is preserved honestly), and Camelot key normalization routes exclusively through `SN.camelot`.

## Decision

Preserve header stripping, error sanitization, manual relative-URL query serialization, relative `/api` client bases, `edge.source`/`edge.target` mapping, local Fuse.js search fallback, null `mix` on target tracks, and `SN.camelot` normalization.

## Consequences

Replacing manual URL assembly with `new URL(..., '/api')` breaks relative gateway requests; switching `edge.source`/`target` breaks edge rendering; moving search purely server-side breaks camera centering on unloaded nodes.
