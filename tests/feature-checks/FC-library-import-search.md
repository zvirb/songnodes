# Feature check: library import, search energy, track row reason, search errors (L8, LS1, IB1, S3) - WQ00155

Outcome: L8 passes (4 tests); S3 passes the both-fail case but fails on a single service error (the message is lost); LS1 and IB1 have no screen this suite can reach and are left to pytest, vitest and the e2e rebuild. Next for Markus: nothing; the planner imports the record below.

Spec: `frontend/tests/e2e/features/library-import-search.spec.ts`. Builder Opus-49-20261205-0900, Sat 5 Dec 2026 Melbourne.

## Results

| Criterion (brief) | Test | Result |
|---|---|---|
| L8 quiet 'Import library' button beside the one primary 'Build set from crate' | Import library is a quiet button ... | passed |
| L8 valid export shows 'N tracks, generated <date>', posts to /api/v1/library/ingest with JSON content type and an Idempotency-Key, polls the job, toast 'Library imported: N tracks', last stage Done | a valid export ... | passed |
| L8 file without a tracks array: error, nothing posted | a file without a tracks array ... | passed: 'The export has no tracks array' |
| L8 dead job: error shown, Try again calls POST /api/v1/jobs/{id}/retry | a dead job ... | passed |
| S3 both services failing: errors shown, never 'No results' | both services failing ... | passed |
| S3 a 424 shows detail.message with the Settings hint and keeps the other service's results | a 424 shows detail.message ... | failed, test.fixme (finding 1) |
| LS1 energy_min, energy_max, energy_band, eb, X-Search-Ms | none | not run: REST router only (services/rest_api/routers/library_search.py), no screen; pytest tests/rest_api/test_library_search_energy.py and the curl Done-when need the rest-api (e2e or backend run) |
| IB1 reason inside sn-track-cell__meta, row height 72, no overlap | none | not run: the graph browser renders only with graph data and this suite seeds none (tests/e2e/graph.spec.ts); its unit check is TrackItem.test.tsx (not run here), the e2e rebuild WQ00172 on live data |

## Findings

1. **Service error text lost** (S3). `frontend/src/components/MusicServiceSearch.tsx:72` calls `api.get`; the client in `frontend/src/services/api.ts:601-611` throws `new Error('HTTP 424: ...')` and drops the response body, so `err.detail` is never set (MusicServiceSearch.tsx:98-104) and the panel cannot show detail.message or the 'connect in Settings' hint. Checked two ways: the spec (fixture 424 with detail.message, 200 from Spotify) and the source path above.

## Notes

- L8 stage names are 'Upload file', 'Queue job', 'Import tracks' with Running, Done or Failed (LibraryImportDialog.tsx:186-199); the brief's Done-when words 'Queued, Importing, Done' are shown as these stages. The result count shows in the toast, not inside the dialog. Recorded, not filed.

## Checks

| Check | Result |
|---|---|
| `npx playwright test <spec> --project=chromium` (Playwright 1.65, Chromium headless shell 158) from an isolated copy under `vite` dev on 127.0.0.1:5174, API answered by page.route fixtures (no API stack in the device VM) | passed: 5 passed, 1 fixme (evidence run-b.txt); S3 tests use the plain Playwright test because the browser logs the 4xx/5xx it is fed |
| `npx oxlint tests/e2e/features` | passed: 0 warnings, 0 errors |
| `tsc --noEmit` of the five specs (module esnext, bundler resolution, types node) | passed: exit 0 |
| precheck (`scripts/check_design_system.py --check --strict`, tsc of frontend) | see the stage note |
| Live stack run (real API, real data) | not run: needs the running stack; the e2e rebuild task WQ00172 re-runs this spec |
| Firefox, WebKit | not run: Chromium only in the device VM |
| vitest TrackItem.test.tsx (IB1) in the device VM | not run: vitest stopped with an unhandled worker error on the mounted node_modules (evidence vitest-trackitem.txt) |

## Follow-up records

```json
[
 {
  "origin": "feature-check:music-service-search:error-detail",
  "type": "deviation",
  "priority": 2,
  "role": "frontend",
  "description": "Targets > Find in services: a 424, 502 or 503 from /api/v1/music-search/{service} shows 'HTTP 424: Failed Dependency' instead of the response's detail.message and the 'connect in Settings' hint (S3), because the client in services/api.ts:601-611 throws without the body and MusicServiceSearch.tsx:98-104 never sees err.detail.",
  "resources": ["file:frontend/src/components/MusicServiceSearch.tsx"],
  "dependencies": [],
  "source": "feature-check WQ00155 (Opus :49, Sat 5 Dec 2026), spec frontend/tests/e2e/features/library-import-search.spec.ts",
  "criteria": [
   "A 424, 502 or 503 shows detail.message from the response with the 'connect in Settings' hint; the other service's results stay on screen; 'No results' never shows when the cause was an error",
   "If the fix needs services/api.ts, the task is amended to own it first (one owner per file)",
   "library-import-search.spec.ts 'a 424 shows detail.message with the Settings hint and keeps the other service results' passes with test.fixme removed (chromium)",
   "Render /sources/targets (Find in services) from an isolated copy at 390 px and 1440 px (Q031) and run npm run lint on the changed file",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 }
]
```
