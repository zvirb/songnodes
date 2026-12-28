# ADR-094: Comment Ratchet Restored on main, Queue Archive Exempt, and Decisions Moved out of Comments

- **Status:** Accepted
- **Date:** 2026-12-28
- **Code references:**
  - `scripts/check_comments.py`
  - `design-system/tests/aria-state.spec.ts`
  - `frontend/src/components/GraphStrengthLegend.tsx`
  - `frontend/src/components/OAuthCallback.tsx`
  - `frontend/src/features/musicLibrary/LibraryPage.tsx`
  - `frontend/src/features/musicLibrary/energyWave.ts`
  - `frontend/src/features/musicLibrary/rotation.ts`
  - `frontend/src/hooks/useFailedRuns.ts`
  - `frontend/src/lib/graphFrame.ts`
  - `frontend/src/lib/graphTravel.ts`
  - `frontend/src/lib/lastGood.ts`
  - `frontend/tests/e2e/features/*.spec.ts`
  - `plan/agent-queue/tools/queue.py`
  - `tests/test_agent_queue.py`

## Context

The comment ratchet passed on `main` until 6 December 2026. Later merges of laptop work brought back earlier, uncleaned copies of files that the CMT packages had already cleaned (for example `GraphVisualization.tsx`, `useStore.ts` and `persistence_pipeline.py`) and added new files with prose comments. `comment-ratchet` and the unit test `test_repo_ratcheted_modules_pass` then failed on every pull request.

The original wording of every removed comment is in Git at commit `c0b03ea`.

## Decision

1. **Ratchet:**
   - Prose comments in the affected files are removed. The `See ADR` pointers of the cleaned versions are put back where their code still exists.
   - `plan/agent-queue/_archive/` is not checked. It holds rollback copies of files as they were before a queue change. Editing them would make a rollback restore something that never ran, and each new archive would fail the ratchet again. The live tools in `plan/agent-queue/tools/` are still checked.

2. **Music library:**
   - Energy-wave fit: "one off" is the set builder's spares window (same energy ±1), "two off" matches the +2 "too steep" edge of the wave rules, and three or more off scores zero. Score bands are the design system's recommendation-score edges (80/60/40). Slots with no track or energy count as unknown and are left out of the score. Closeness and points give the same value for whole-number energies, so a gap means a fractional energy.
   - Rotation freshness: the only play date kept is the last one heard on a show, a calendar date in Australia/Melbourne. A track without one goes in the "No play date" band and is never guessed.
   - When the API does not answer, the page shows the copy saved on the device, labelled stale with its saved time. With no saved copy the original error is thrown, and a failing cache never hides live data or that error.
   - A column that a sort or filter is applied to is never hidden.

3. **Failed-run badge:** a failed run is a scrape job with status `dead`. Its time is `finished_at`, else `updated_at`, else `created_at`; a job with none is not counted. The count is null, not zero, when the API cannot be reached or answers something that is not a list. The feed is read every five minutes because a run takes minutes.

4. **Graph:**
   - Links that touch the anchor stay straight along the ring spokes; other links bow outward from the centre. The store's copy of zoom and pan trails the camera, so camera frames never re-render the page.
   - A re-seat is a cut under reduced motion, with no duration, or when no seated track moves. After travelling in the neighbourhood view the camera centres the new anchor and keeps the reader's zoom when it is closer than the fit.
   - The strength legend prints the cut points the graph used; they are never hard-coded.

5. **OAuth:** tokens are read from `sessionStorage`. Tokens in the older `localStorage` place are migrated, and stale, malformed or expired ones are purged from both.

6. **Queue tool:** `observation` is free text on most rows and a dict only on observed deviations. `next` offers rows that free others first and rule checks last. A path that an open task still owns is not locked by retiring a duplicate (Q040). A retired file goes back from `_to_delete` on rollback so no second copy is left (WQ03118).

7. **Browser checks:** specs set aside only named console errors with a known cause, and any other error fails. A `test.fixme` marks a known defect; its cause is recorded in `tests/feature-checks/FC-<spec>.md`. Selecting a table row by hand must set `aria-selected`, because the coverage checks read previews only as loaded.

## Consequences

- `python3 scripts/check_comments.py --check` passes on `main` again, so the check reports only comments that a pull request adds.
- Code brought in from the laptop needs the same command run before it is pushed.
