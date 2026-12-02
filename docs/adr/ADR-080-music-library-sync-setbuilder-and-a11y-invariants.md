# ADR-080: Music Library Sync, Set Builder, and A11y Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/features/musicLibrary/LibraryPage.tsx`
  - `frontend/src/features/musicLibrary/SetBuilderPage.tsx`
  - `frontend/src/features/musicLibrary/components/CrateFilterRail.tsx`
  - `frontend/src/features/musicLibrary/components/FilterPresets.tsx`
  - `frontend/src/features/musicLibrary/components/LibraryImportDialog.tsx`
  - `frontend/src/features/musicLibrary/components/LibraryRowPreview.tsx`
  - `frontend/src/features/musicLibrary/components/ui.tsx`
  - `frontend/src/features/musicLibrary/data.ts`
  - `frontend/src/features/musicLibrary/setBuilder.ts`
  - `frontend/src/features/musicLibrary/storage.ts`
  - `frontend/src/features/musicLibrary/targetAction/TargetActionButton.tsx`

## Context

The Naarm / Melbourne crate Music Library & Set Builder feature implements several non-obvious synchronization, layout, accessibility, and artifact-parity contracts:

1. **URL filter precedence, responsive header actions, and rail focus forwarding (`LibraryPage.tsx`, `CrateFilterRail.tsx`):**
   - URL filter query params override per-device stored filters so shared links always open consistently.
   - At viewports `<= 600px`, the secondary `PageHeader` button is hidden and its action lives in the More menu.
   - Autocomplete trie suggestions exclude built-in keys/pillars absent from the current crate; `CrateFilterRail` forwards its form ref so `LibraryPage` can focus and select the search input via `searchRef`.
2. **Saved-set race protection & local/server pairing (`SetBuilderPage.tsx`, `data.ts`, `storage.ts`, `TargetActionButton.tsx`):**
   - Monotonic request sequence numbers prevent late-resolving saves from overwriting newer saved-set state; local->server ID remaps touch only open drafts still holding the local ID; slots whose tracks left the library clear once loaded.
   - `data.ts` preserves the pipeline's compact track field keys (mapping only at boundaries) because `/api/v1/library/search` omits library build timestamps; pairs server sets with local copies by ID or content (name + ordered track IDs) to survive create responses lacking IDs while keeping unsynced local sets and dropping numeric IDs deleted on the server.
   - `storage.ts` wraps all `localStorage` access to degrade cleanly to in-memory storage when blocked, and parses zoneless pipeline run timestamps as `Australia/Melbourne` local time regardless of browser timezone.
   - `TargetActionButton.tsx` matches existing targets by ID first, then normalized `artist + title`.
3. **Dialog focus, preset/meta row geometry, lazy preview, and WCAG target spacing (`FilterPresets.tsx`, `LibraryImportDialog.tsx`, `LibraryRowPreview.tsx`, `ui.tsx`):**
   - `FilterPresets` focuses the preset name field instead of the dialog close button on open and places its control below the list because `FilterRail` is too narrow for the legend row.
   - `LibraryImportDialog` discards stale reads from replaced files and runs without polling delays in test mode.
   - `LibraryRowPreview` fetches Deezer preview URLs lazily on play (zero upfront crate requests) and auto-starts playback once mounted if play was clicked while resolving.
   - `ConfirmDialog` focuses Cancel first and returns focus to the opener; `TrackCell` keeps the info flag in the meta row (not a 40px button on the title line) so service links underneath retain 24px clear WCAG 2.5.8 target spacing.
4. **Artifact Set Builder parity (`setBuilder.ts`):**
   - Pure TypeScript port (no DOM/`window.SongNodes`) assuming Camelot-normalized `k`; missing sort keys always sort last with artist/title tie-breakers; wave issues flag `+2` jumps or consecutive `-1` drops; genre mix uses largest-remainder scaling to sum to 100 while keeping zeros at zero.

## Decision

Preserve all URL/local filter rules, monotonic set save sequencing, content-based set pairing, Melbourne timezone parsing, lazy preview fetching, meta-row target spacing, and pure artifact builder algorithms, linking each code site with a single-line ADR-080 pointer.

## Consequences

Removing sequence gating or content pairing loses or duplicates saved sets; reading pipeline timestamps in local browser time shifts Melbourne run hours; moving the `TrackCell` info flag onto the title line violates axe target-size checks; and mutating sorting/rounding breaks `setBuilder.test.ts` parity.
