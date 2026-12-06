# ADR-090: Frontend Root Components Architectural and Workaround Decisions

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/components/ContextMenu.tsx`
  - `frontend/src/components/DJInterface.tsx`
  - `frontend/src/components/EdgeDetailsModal.tsx`
  - `frontend/src/components/EnergyMeter.tsx`
  - `frontend/src/components/GraphControlsDock.tsx`
  - `frontend/src/components/GraphFilterPanel.tsx`
  - `frontend/src/components/GraphMiniMap.tsx`
  - `frontend/src/components/HarmonicCompatibility.tsx`
  - `frontend/src/components/KeyMoodPanel.tsx`
  - `frontend/src/components/LiveDataLoader.tsx`
  - `frontend/src/components/MoodVisualizer.tsx`
  - `frontend/src/components/OAuthCallback.tsx`
  - `frontend/src/components/PathfinderPanel.tsx`
  - `frontend/src/components/QuickSearch.tsx`
  - `frontend/src/components/ServicePlaylistView.tsx`
  - `frontend/src/components/SettingsPanel.tsx`
  - `frontend/src/components/SpotifyPlaylistManager.tsx`
  - `frontend/src/components/TidalPlaylistManager.tsx`
  - `frontend/src/components/targetSearchStatus.ts`
  - `frontend/src/components/TargetTracksManager.tsx`
  - `frontend/src/components/TrackDetailsModal.tsx`
  - `frontend/src/components/TracklistImporter.tsx`

## Context

Root components under `frontend/src/components/` coordinate graph exploration, harmonic/energy inspection, OAuth flows, playlist synchronization, target-track queues, and live tracklist imports. Several non-obvious design-system constraints, API compatibility shims, security invariants, performance safeguards, and data-integrity rules live across these components.

## Decision

1. **Graph Shell, Controls, Filtering, and Canvas Overlay (`DJInterface.tsx`, `ContextMenu.tsx`, `GraphControlsDock.tsx`, `GraphFilterPanel.tsx`, `GraphMiniMap.tsx`, `KeyMoodPanel.tsx`, `PathfinderPanel.tsx`):**
   - `ContextMenu.tsx` retains its side-effect `import 'd3-transition'`, centers on the first matching node when a track appears on multiple nodes, and omits toggled labels/edges controls (permanently enabled).
   - `DJInterface.tsx` persists mode and right-panel tab in URL query parameters (so deep links like `?tab=pathfinder` activate Plan mode), relies on Zustand persist middleware rather than manual mount loading for credentials, deduplicates backend nodes and converted tracks by ID to stabilize React keys, keeps track selection consistent across Play/Plan modes (zooming the graph without opening a modal), replaces only the canvas during loading/error states so panels retain their frame, and omits page wordmark/title from the toolbar because `AppHeader` owns them.
   - `GraphControlsDock.tsx` stacks overlays with `z-sticky` above the appended PIXI canvas, intercepts pointer/mouse/wheel/double-click events on the dock so canvas zoom cannot hijack control clicks, holds only `View` in the top-right slot until `Colour by` is built, and uses a relative zoom bound tolerance so fitted zooms down to ~2% match bounds cleanly.
   - `GraphFilterPanel.tsx` applies edge-first filtering (limit/filter edges -> derive referenced nodes -> filter nodes -> prune edges missing either endpoint) consistently across both live preview counts and store updates via `setGraphData`.
   - `GraphMiniMap.tsx` disables the PIXI event system on its mini stage/containers, forces a static snapshot after 10 seconds if physics keeps running, and skips ticker/canvas minimap rendering entirely for huge graphs to protect frame rate.
   - `KeyMoodPanel.tsx` relies on its outer tab label as the panel title and keeps only the view switch in `.km__head`. (`handleKeySelect` node-selection fallback is tracked separately in Issue #151.)
   - `PathfinderPanel.tsx` reads `graphData` directly from the Zustand store so pathfinding runs against the exact same filtered node set rendered on the canvas.

2. **Music Domain Semantics, Honesty, and Legacy API Shims (`EdgeDetailsModal.tsx`, `EnergyMeter.tsx`, `HarmonicCompatibility.tsx`, `LiveDataLoader.tsx`, `MoodVisualizer.tsx`, `ServicePlaylistView.tsx`, `TrackDetailsModal.tsx`):**
   - `EdgeDetailsModal.tsx` displays stored edge scoring read from the graph API rather than recomputing compatibility client-side, and shows design-system verdict wording only when the tracks' own keys produce that matching level.
   - `EnergyMeter.tsx` and `HarmonicCompatibility.tsx` retain legacy wrapper signatures (`size`, etc.) for backwards compatibility while delegating to fixed design-system primitives (`1–10` scale, en dash for unknown values — never a default of `5`).
   - `LiveDataLoader.tsx` preserves empty titles and enforces `hasValidArtist` rather than inventing placeholder track titles or `"Unknown Artist"` strings.
   - `MoodVisualizer.tsx` uses design-system energy tiers (`Low`/`Building`/`High`), treats missing energy as `null` rather than defaulting, uses solid vs. dashed line pattern (not colour) for played vs. unplayed transitions, and keeps energy axes as integers rather than percentages.
   - `ServicePlaylistView.tsx` restricts service brand colours strictly to Connect buttons per design-system rules, keeping the surrounding UI neutral.
   - `TrackDetailsModal.tsx` derives connected tracks from Zustand store edges without issuing redundant network calls.

3. **Auth Security, Playlist Sync, Queue Search, and Tracklist Parsing (`OAuthCallback.tsx`, `SettingsPanel.tsx`, `SpotifyPlaylistManager.tsx`, `TidalPlaylistManager.tsx`, `QuickSearch.tsx`, `targetSearchStatus.ts`, `TargetTracksManager.tsx`, `TracklistImporter.tsx`):**
   - `OAuthCallback.tsx` guards against React Strict Mode double invocation with a ref, immediately strips sensitive query params with `history.replaceState`, verifies cryptographic `state` against the one-time nonce in `sessionStorage`, keeps OAuth client secrets server-side, stores tokens with explicit expiry rather than indefinite persistence, and treats backend token-sync failures as non-fatal if client tokens were obtained.
   - `SettingsPanel.tsx` treats tokens within 5 minutes of expiry as expired to trigger early refresh, validates `postMessage` origin, defaults legacy OAuth messages without a `service` field to `tidal`, and performs one-time migration of legacy `localStorage` tokens into Zustand.
   - `SpotifyPlaylistManager.tsx` and `TidalPlaylistManager.tsx` mirror auth state in refs for async closure freshness, and Spotify playlist track additions chunk into batches of 100 per API limits.
   - `QuickSearch.tsx` ignores malformed JSON entries in `localStorage` recent-search history without aborting search rendering.
   - `targetSearchStatus.ts` maps search state strictly from backend API fields (`search_jobs` and `last_searched`) without synthetic percentages, treating `last_searched` with missing job records as unknown outcome. `TargetTracksManager.tsx` uses numbered pagination rather than load-more appending, polls quietly only while any search is queued/running, and resets to page 1 on filter changes while clamping when filtered lists shrink.
   - `TracklistImporter.tsx` enforces design-system StagedProgress stall rules (60s), shows only API-reported failure messages (never raw exceptions), skips lines lacking a valid `Artist – Title` split rather than guessing unknown artists, and retains unparsed lines in the preview text after partial import so users can fix and re-parse them.

## Consequences

- Agents modifying OAuth flows, filter logic, canvas overlays, or domain metadata formatting must maintain these invariants rather than simplifying guards or reintroducing synthetic defaults.
- Code sites carry one-line `// See ADR-090: ...` or `{/* See ADR-090: ... */}` pointers back to this ADR.
