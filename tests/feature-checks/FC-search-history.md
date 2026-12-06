# Feature check: search history and favourite queries (UX1, UX2, UX7) - WQ00135

Outcome: 4 of 5 criteria pass in Chromium; 1 fails (recent chips need a reload). Next for Markus: nothing; the planner imports the record below.

Spec: `frontend/tests/e2e/features/search-history.spec.ts`. Builder Opus-49-20261205-0900, Sat 5 Dec 2026 Melbourne.

## Results

| Criterion (brief) | Test | Result |
|---|---|---|
| UX1 store per namespace under `sn-recent-<ns>`, trimmed | a search is remembered, survives a reload ... | passed: '  Mall Grab  ' stored as ['Mall Grab'] |
| UX1 case-insensitive de-duplication, newest first, cap 10 | repeats are de-duplicated ... | passed: Bicep, Ross From Friends, bicep -> ['bicep', 'Ross From Friends']; 11 more -> 10 kept, newest first |
| UX7 recent chips persist and a chip runs the search again | a search is remembered, survives a reload ... | passed: after reload the 'Mall Grab' chip shows; clicking it fills the field and calls /music-search/spotify?q=Mall Grab |
| UX7 'Clear history' removes chips and the stored list | Clear history removes ... | passed |
| UX7 Done-when: returning to an empty search shows the chip | returning to an empty search shows the recent chips without a reload | failed, kept as test.fixme (finding 1) |
| UX2 favourites: save, list, apply, survive reload, delete (crate filter presets, `sn-favs-library-crate-presets`) | a saved preset lists, applies ... | passed |

## Findings

1. **Recent chips hidden after a search** (UX7). `frontend/src/components/MusicServiceSearch.tsx:191-200` shows the chip group only while `searchResults` is empty; emptying the field keeps the previous results, so the chips never show until a reload. Rule: UX7 Do 2 and Done-when.

## Checks

| Check | Result |
|---|---|
| `npx playwright test <spec> --project=chromium` (Playwright 1.65, Chromium headless shell 158) from an isolated copy under `vite` dev on 127.0.0.1:5174, API answered by page.route fixtures (no API stack in the device VM) | passed: 4 passed, 1 fixme (evidence run-a.txt) |
| `npx oxlint tests/e2e/features` | passed: 0 warnings, 0 errors |
| `tsc --noEmit` of the five specs (module esnext, bundler resolution, types node) | passed: exit 0 |
| precheck (`scripts/check_design_system.py --check --strict`, tsc of frontend) | see the stage note |
| Live stack run (real API, real data) | not run: needs the running stack; the e2e rebuild task WQ00172 re-runs this spec |
| Firefox, WebKit | not run: Chromium only in the device VM |

## Follow-up records

```json
[
 {
  "origin": "feature-check:music-service-search:recent-chips",
  "type": "deviation",
  "priority": 2,
  "role": "frontend",
  "description": "Targets > Find in services (MusicServiceSearch.tsx:191-200): after a search, clearing the field keeps the old results and the Recent searches chips do not show until the page is reloaded (UX7 Done-when).",
  "resources": ["file:frontend/src/components/MusicServiceSearch.tsx"],
  "dependencies": [],
  "source": "feature-check WQ00135 (Opus :49, Sat 5 Dec 2026), spec frontend/tests/e2e/features/search-history.spec.ts",
  "criteria": [
   "With an empty search field the Recent searches chips show, whether or not an earlier search had results",
   "frontend/tests/e2e/features/search-history.spec.ts 'returning to an empty search shows the recent chips without a reload' passes with test.fixme removed (chromium)",
   "Render /sources/targets (Find in services) from an isolated copy at 390 px and 1440 px (Q031) and run npm run lint on the changed file",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 }
]
```
