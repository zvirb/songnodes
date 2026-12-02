# ADR-088: Frontend Components Subdirectories (`ds`, `IntelligentBrowser`, `PathfinderPanel`) Design Decisions

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/components/ds/DateField.tsx`
  - `frontend/src/components/ds/DateRange.tsx`
  - `frontend/src/components/ds/FileDrop.tsx`
  - `frontend/src/components/ds/MiniAudioPreview.tsx`
  - `frontend/src/components/ds/StagedProgress.tsx`
  - `frontend/src/components/IntelligentBrowser/TrackItem.tsx`
  - `frontend/src/components/IntelligentBrowser/utils.ts`
  - `frontend/src/components/PathfinderPanel/hooks.ts`
  - `frontend/src/components/PathfinderPanel/pathfinder.machine.ts`
  - `frontend/src/components/PathfinderPanel/types.ts`

## Context

The modular UI building blocks under `frontend/src/components/ds`, `IntelligentBrowser`, and `PathfinderPanel` encode several design-system rules, ARIA patterns, browser timezone workarounds, virtualizer geometry contracts, and state-machine invariants that are not self-evident from surrounding code alone.

## Decision

1. **Date-only timezone isolation and accessibility in `ds/DateField.tsx` & `ds/DateRange.tsx`:**
   - Month-length calculations use UTC date parts only (`Date.UTC`) so local device time zones and DST boundaries cannot shift calendar dates.
   - When `native` mode is enabled in `DateField`, the readable `en-AU` date string is rendered below the native `<input type="date">` because browsers format native date inputs according to the browser locale.
   - Outside clicks on the `DateRangeField` popover close the popover without shifting focus; extra page/week presets passed via options render inside the popover only (`DR-046`), and pressing the outcome button closes the popover without mutating the boxes (treating a single `From` date as a one-day range).
   - Preset chips use `<div role="group">` instead of a nested `<fieldset>` to avoid nesting a third `<legend>` inside the range fieldset.
   - `DateRange` implements the APG date-picker grid (`<table role="grid">` with explicit `role="gridcell"` on every `<td>` because not every assistive stack infers it), moves keyboard focus to a day cell only on open and arrow-key navigation (never on unrelated clicks), renders at most two stacked coded day marks visually (`DR-047`) while keeping all marks in the button's accessible name and title, and renders the popover outcome action as a filled primary button (`DR-044` exception for popovers).

2. **Row precedence and render-derived resets in `ds/FileDrop.tsx`, `ds/MiniAudioPreview.tsx`, `ds/StagedProgress.tsx`:**
   - `FileDrop` renders page-managed rows ahead of client-side rejected rows so page-supplied parse summaries or errors take precedence over local checks.
   - `MiniAudioPreview` resets player state during render when the clip prop changes (avoiding an extra effect pass) and treats an aborted `play()` caused by pausing during load as non-fatal.
   - `StagedProgress` marks a running step `stalled` based only on lack of progress notifications for `stallSeconds` (never elapsed duration), keeps a stalled step's progress meter at its last position, and emits live-region announcements only when a step transitions state rather than on elapsed-time ticks.

3. **Virtual list geometry and harmonic/score compatibility in `IntelligentBrowser/`:**
   - `TrackItem` fixes `TRACK_ITEM_HEIGHT` at 72px (`--row-two-line` 56px plus top and bottom `--space-2` 8px margins) because the virtualized list positions rows absolutely using that constant (`IB1`).
   - `IntelligentBrowser/utils.ts` delegates key compatibility to `SN.camelot` and `SN.compat` while mapping unknown keys to `"clash"`, and applies interim `80/60/40` recommendation score bands (design-system `17-governance.md` Q9) rendered via `CompatibilityBadge`.

4. **Duration units and XState wizard invariants in `PathfinderPanel/`:**
   - `PathfinderPanel/hooks.ts` normalizes shared track durations in seconds and preserves seconds-only graph nodes via `trackFromNode`.
   - `pathfinder.machine.ts` shares the `CALCULATE` transition across `idle`, `success`, and `error` states so recalculations always read the latest graph, and handles `VALIDATION_FAILED` for pre-request validation failures (such as missing graph or durations).
   - `PathfinderPanel/types.ts` marks optional end-track and waypoint steps as unconditionally valid.

## Consequences

- Agents modifying date controls, virtualized rows, progress meters, or pathfinder transitions must preserve these contracts and update the design-system components or specifications rather than removing ARIA roles, changing timezone math, or altering virtual row dimensions in isolation.
- Code locations carry one-line `// See ADR-088: ...` or `{/* See ADR-088: ... */}` pointers back to this document.
