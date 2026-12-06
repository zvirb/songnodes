# ADR-081: Frontend Utilities Metadata, Harmonic, Pathfinding, and Spatial Index Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/utils/attributions.ts`
  - `frontend/src/utils/energyUtils.ts`
  - `frontend/src/utils/favoriteQueries.ts`
  - `frontend/src/utils/filterNodes.ts`
  - `frontend/src/utils/graphFilterUtils.ts`
  - `frontend/src/utils/harmonic.ts`
  - `frontend/src/utils/harmonicCompatibility.ts`
  - `frontend/src/utils/pathfinding.ts`
  - `frontend/src/utils/pathfinding.test.ts`
  - `frontend/src/utils/recentSearches.test.ts`
  - `frontend/src/utils/serverPath.ts`
  - `frontend/src/utils/spatialIndex.test.ts`
  - `frontend/src/utils/trackMetadata.ts`

## Context

`frontend/src/utils` provides core graph transformation, harmonic/energy calculations, pathfinding, spatial indexing, and API track normalization helpers shared across UI features and tests. Several non-obvious invariants prevent subtle bugs in display honesty, performance, and test fidelity.

## Decision

1. **HTTPS-only provider attributions (`attributions.ts`):** Only well-formed `https:` URLs are retained for provider attribution links; anything else is dropped rather than rendered.
2. **Canvas/PIXI token resolution (`energyUtils.ts`):** Canvas and PIXI callers cannot use CSS `var(...)` directly, so `--energy-*` design-system tokens are resolved via `getComputedStyle(document.documentElement)`, falling back to `var(--energy-*)` when no DOM is available.
3. **Favorite query upsert (`favoriteQueries.ts`):** Saving a favorite with an existing label updates the stored payload/timestamp in place while preserving the existing `id`.
4. **Unified node filtering and edge-first graph filtering (`filterNodes.ts`, `graphFilterUtils.ts`):** Visualization and pathfinder share `filterNodes` so both subsystems see identical node IDs. `graphFilterUtils` filters edges first (`weight`/`maxEdges`) so node filtering only evaluates nodes attached to visible edges.
5. **Harmonic display & D3 force-simulation caches (`harmonic.ts`, `harmonicCompatibility.ts`):** Missing musical key labels render as an en dash per `design-system/01-writing.md`. `harmonicCompatibility` precomputes a 24×24 Camelot lookup table at module load and memoizes `getGenreCluster` to avoid repeated string/regex allocations inside hot D3 force-simulation loops.
6. **Pathfinding performance & track inclusion (`pathfinding.ts`, `pathfinding.test.ts`, `serverPath.ts`):**
   - `MinHeap` replaces `O(N)` array `shift`/`splice` in Dijkstra's loop.
   - Graph nodes are indexed into a `Map` for `O(1)` lookup during adjacency list construction and traversal.
   - Tracks missing a title or valid artist (`hasValidArtist`) are excluded before building adjacency edges so edges to invalid tracks are dropped.
   - Path reconstruction traverses backwards from `endTrackId`, so unit tests checking inclusion inspect the tail of `result.path`.
   - `serverPath.ts` documents that REST route responses do not include detailed client-side analytics or search timing breakdowns.
7. **SSR test guard & `d3-quadtree` spatial index semantics (`recentSearches.test.ts`, `spatialIndex.test.ts`):**
   - `recentSearches.test.ts` casts `globalThis` via `unknown` to delete `window` when simulating SSR.
   - `SpatialIndex` measures distance to node edges while linear scan measures to centers; benchmark agreement tests assign uniform radius and place a node directly on the query point.
   - Shared CI runner timings vary, so the benchmark parity test verifies result agreement and timing capture rather than wall-clock speedup assertions.
   - `d3-quadtree` may return only one node when multiple nodes share identical `(x, y)` coordinates.
8. **Track metadata honesty & stored energy scales (`trackMetadata.ts`):**
   - Fresh direct and `metadata` fields (including explicit `null`) override nested/cached `track` fields.
   - Missing titles and artists remain empty strings (displayed as en dashes / rejected by `hasValidArtist`), never fabricated placeholders.
   - `graph.metadata.label` is display text only and never falls back into `record_label`.
   - `graphNodeFromApi` serves as the single unified mapper for initial loads, reloads, and legacy node payloads.
   - `formatStoredEnergy` and `displayEnergy` preserve uncalibrated/unknown energy honestly: `displayEnergy` outputs an integer `1–10` or `null` (rendered as an en dash), never defaults to `5`, and never converts uncalibrated floats to percentages.
   - `routeTracksFromNodes` enforces that every supplied track has a positive measured duration before calling the duration-based legacy router.

## Consequences

- Agents modifying utility code have explicit single-line `See ADR-081` pointers protecting each non-obvious invariant while tautological comments remain deleted.
- Replacing the Dijkstra delegation stub in `findDJPathAStar` (`pathfinding.ts`) is tracked separately.
