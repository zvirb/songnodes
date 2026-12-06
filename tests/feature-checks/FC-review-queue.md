# Feature check: review queue page, overrides written and the count endpoint (UX-T01, REL01)

Outcome: Nothing for Markus. 14 of 20 checks passed in Chromium; 6 are kept as test.fixme for 4 app defects, with 4 fix records below for the planner.

Task: WQ00150. Spec: `frontend/tests/e2e/features/review-queue.spec.ts`. Sources: merged PR #589 (6d74c06e, UX-T01) and its STATUS slot, PR #604 (23acd20d, REL01). There is no plan/agents brief for UX-T01 or REL01, so the checks come from the PRs.

## Results (Chromium, Vite dev server, 1440x900, test data)

| # | Check | Brief | Result |
|---|---|---|---|
| 1 | Opens at /library/review as "Library: Review queue", requests `?limit=500`, lists every queued track with mix version and crate | PR #589 route, page | passed |
| 2 | Filter chips (All, Missing BPM, Energy estimate, Needs check) show per-issue counts, narrow the rows, and mark the pressed chip | PR #589 filter chips | passed |
| 3 | Search filters by artist or title; Clear; no match shows "No tracks match filter" and "Clear filters" restores the list | PR #589 search | passed |
| 4 | Each row shows its issue pill, energy rounded (7.4 as 7), pillar, rotation and local path | PR #589 table | passed |
| 5 | An empty queue says "Review queue is clear" | PR #589 | passed |
| 6 | "Refresh queue" loads the queue again | PR #589 | passed |
| 7 | Energy stepper writes POST /api/v1/library/overrides with the row's fields (energy 8, pillar, rotation); toast; the track leaves the queue and the counts drop | PR #589 overrides, energy steppers | passed |
| 8 | Changing the pillar writes genre_pillar, keeps the row and marks it Saved | PR #589 overrides | passed |
| 9 | Changing rotation writes rotation_status with the row's other fields | PR #589 overrides | passed |
| 10 | A local path is written on Enter | PR #589 local_path | passed |
| 11 | Enter writes a text edit once, not twice | PR #589 overrides | fixme (RQ-ESCAPE) |
| 12 | Escape rolls an edit back without writing an override | PR #589 inline edit | fixme (RQ-ESCAPE) |
| 13 | Bulk actions set pillar and rotation for every selected row, toast, and clear the selection | PR #589 bulk actions | passed |
| 14 | An energy estimate the curator agrees with can be accepted as-is | PR #589 energy estimates | fixme (RQ-ACCEPT) |
| 15 | A track with no energy shows an empty field, not a made-up 6 | PR #589, AGENTS.md rule 8 | fixme (RQ-ACCEPT) |
| 16 | A queue longer than the 500 rows loaded shows its real total | PR #589, REL01 count | fixme (RQ-TOTAL) |
| 17 | REL01: /pipeline shows the count endpoint's figure (37) and "Open review queue" opens the page | PR #604 count endpoint | passed |
| 18 | A queue that fails to load (500) says so and "Try again" loads it; no other console error | PR #589 | passed |
| 19 | A failed override save shows "Save failed", rolls the value back, keeps the row, no success toast; no other console error | PR #589 | passed |
| 20 | The bulk toast counts only the tracks actually saved | PR #589 bulk actions, AGENTS.md rule 8 | fixme (RQ-BULK) |

Not checked here: the server side needs the live stack: library_overrides.py writing `overrides/energy_overrides.csv` and syncing library.energy_model, library.rotation_history and library.pending; the list endpoint dropping overridden tracks and sending X-Total-Count; the count endpoint (CSV first, then enrichment_reviews / library.pending, else 0) and review_queue.py's duplicate `/count` route. These are covered by services/rest_api/tests/test_review_queue_router.py (not run here) and by the e2e rebuild task re-running this spec against the live stack.

## Findings

| Id | What happens | File:line | Fix record |
|---|---|---|---|
| RQ-ESCAPE | Escape calls rollback() then blur(); the blur handler from the same render runs commit() with the typed value, so the cancelled edit is written (the field keeps "/music/fixture/typo.flac" and one POST goes out). On Enter, commit() disables the input while saving, the input blurs, and onBlur commits again: two identical POSTs per edit (spec checks 11, 12). | frontend/src/components/ds/EditableCell.tsx:64, 98-102, 241, 268 | `{"origin": "feature-check:FC-review-queue:RQ-ESCAPE", "role": "frontend", "resources": ["file:frontend/src/components/ds/EditableCell.tsx"], "description": "EditableCell writes an edit the curator cancelled with Escape, and writes a text edit twice on Enter: the blur handler re-runs commit() with stale state", "criteria": ["Escape restores the committed value and sends no request (no POST /api/v1/library/overrides)", "Enter on a text or select cell sends exactly one save; the blur caused by disabling the input while saving does not commit again", "frontend/tests/e2e/features/review-queue.spec.ts 'Escape rolls an edit back without writing an override' and 'Enter writes a text edit once, not twice' pass with test.fixme removed", "EditableCell unit tests cover both cases; precheck passes; record every check run and 'not run' for any that was not"]}` |
| RQ-ACCEPT | commit() returns early when the value equals the shown value, so an estimate the curator agrees with cannot be saved without changing it. A null energy_score is shown as 6, a number the data does not carry. | frontend/src/features/musicLibrary/ReviewQueuePage.tsx:213; frontend/src/components/ds/EditableCell.tsx:64 | `{"origin": "feature-check:FC-review-queue:RQ-ACCEPT", "role": "frontend", "resources": ["file:frontend/src/features/musicLibrary/ReviewQueuePage.tsx", "file:frontend/src/components/ds/EditableCell.tsx"], "description": "Review queue: an energy estimate cannot be accepted as-is, and a track with no energy shows a made-up 6", "criteria": ["A curator can accept the shown energy estimate without changing it (for example Enter on the unchanged value, or an explicit Accept control); this writes an override with that energy_score and the row leaves the queue", "A track whose energy_score is null shows an empty energy field (or an en dash), never a default number presented as its energy", "frontend/tests/e2e/features/review-queue.spec.ts 'an energy estimate the curator agrees with can be accepted as-is' and 'a track with no energy shows an empty energy field' pass with test.fixme removed", "Precheck passes; record every check run and 'not run' for any that was not"]}` |
| RQ-BULK | Bulk "Set pillar" / "Set rotation" logs each failure and then toasts "... for N tracks" with N = all selected, even when saves failed. | frontend/src/features/musicLibrary/ReviewQueuePage.tsx:118-143 | `{"origin": "feature-check:FC-review-queue:RQ-BULK", "role": "frontend", "resources": ["file:frontend/src/features/musicLibrary/ReviewQueuePage.tsx"], "description": "Review queue bulk 'Set pillar' / 'Set rotation' toast claims every selected track was saved even when some saves failed", "criteria": ["The bulk toast counts only the overrides that saved (for example 'Set pillar to House for 1 of 2 tracks'); failed rows stay selected or are named", "frontend/tests/e2e/features/review-queue.spec.ts 'the bulk toast counts only the tracks actually saved' passes with fixme removed", "Precheck passes; record every check run and 'not run' for any that was not"]}` |
| RQ-TOTAL | The page fetches `?limit=500` and counts the rows it got; X-Total-Count and the count endpoint are ignored, so a 640-track queue reads "All 500" and the rest cannot be reached. | frontend/src/features/musicLibrary/ReviewQueuePage.tsx:62, 162 | `{"origin": "feature-check:FC-review-queue:RQ-TOTAL", "role": "frontend", "resources": ["file:frontend/src/features/musicLibrary/ReviewQueuePage.tsx"], "description": "Review queue shows at most 500 tracks and counts only those: a longer queue reads as 'All 500' and the rest cannot be reached", "criteria": ["When the queue is longer than one page the page shows the real total (X-Total-Count from GET /api/v1/library/review-queue, or GET /api/v1/library/review-queue/count) and offers the remaining rows (paging or load more)", "frontend/tests/e2e/features/review-queue.spec.ts 'a queue longer than the 500 rows loaded shows its real total, not 500' passes with test.fixme removed", "Precheck passes; record every check run and 'not run' for any that was not"]}` |

## How this was checked

- Isolated copy of frontend/ under the device VM's /tmp, dependencies linked; Vite dev server on 127.0.0.1 (React StrictMode on); Playwright from frontend/node_modules with Chromium (headless shell).
- Data: test data. All API answers come from page.route in the spec (5 queued tracks in the review-queue shape, override POSTs captured and answered `{saved: true}`, count 37 for the Pipeline tile); attributions and target tracks answer empty lists; any other /api path answers 404 so an unrouted request fails the test. No mock data in source.
- Every test fails on any console error (tests/e2e/fixtures.ts), except checks 18, 19 and 20, which allow only the expected 500 resource line (and, in 20, the page's own "Bulk save failed" log line).
- Each fixme was confirmed by running it unmarked once: all 6 failed on the app behaviour described above (two writes; typed value kept; 0 writes; "6"; "All 500"; toast without "1 of 2").
- Checks run: the spec (14 passed, 6 skipped as fixme; evidence/run-review-queue.txt), oxlint on the spec (0 warnings, 0 errors), tsc --noEmit --strict on the spec (passed).
- Not run: Firefox and WebKit (not installed in the device VM), the production build (`vite preview`), the live stack (e2e rebuild task), the pytest file above, the design-system strict check and the project tsc precheck (the integrator runs them at stage), dark theme and 390 px.
