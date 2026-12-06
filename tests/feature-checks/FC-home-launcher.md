# Feature check: Home launcher cards with live module state and figures (HOMESTATS)

Outcome: HOMESTATS holds for the figures: 9 of 11 checks passed in Chromium, 2 kept as test.fixme. Nothing for Markus.
Two cards turn an API failure into a "0" instead of an unknown state; two fix records below for the planner.

Task: WQ00153. Spec: `frontend/tests/e2e/features/home-launcher.spec.ts`. Source: merged PR #605 (39a65366; parents 06418dba, f078a00d) and its STATUS.md HOMESTATS slot; AGENTS.md rule 8 (honest states). No HOMESTATS brief exists in plan/agents/.

## Results (Chromium, dev server served by `vite`, 1440x900, test data)

| # | Check | Brief | Result |
|---|---|---|---|
| 1 | Eight module cards in drawer order, each linking to its module (/sets … /settings); no unrouted request | PR #605, all 8 cards | passed |
| 2 | Graph: "8,903 connections", nodes 1,420, edges 8,903, summary names tracks, edges and 312 sets | PR #605 Graph | passed |
| 3 | Library 4 tracks, 1 need an energy check (warn pill); Pathfinder 3 routeable tracks, 8,903 edges; Key & mood 2 keys in use, 2 tracks in 8A, 1 missing key | PR #605 Library, Pathfinder, Key & mood | passed |
| 4 | Set builder: 2 saved sets, longest set 1 h 30 min, 3 tracks in the latest | PR #605 Set builder | passed |
| 5 | Sources: 3 target tracks (archived left out), 2 pending search, "1 search failed" bad pill | PR #605 Sources | passed |
| 6 | Pipeline: 2 active jobs (housekeeping left out), 1 failed, "1 failed" bad pill | PR #605 Pipeline | passed |
| 7 | Services: 1 of 2 streaming connected, 1 API key saved (hidden Beatport not counted), "Spotify expired" warn pill | PR #605 Services | passed |
| 8 | Empty lists are honest zeros; graph stats without counts show an en dash and the plain summary | AGENTS.md rule 8 | passed |
| 9 | All APIs fail (500): Graph, Library, Pathfinder, Key & mood, Sources, Pipeline show en dashes, no pills; Graph and Library summaries name the failure; only the expected 500 console lines | AGENTS.md rule 8 | passed |
| 10 | Sets API fails: card is not titled "0 saved sets" | AGENTS.md rule 8 | fixme (HOMESTATS-SETS) |
| 11 | API-key endpoints fail: "API keys saved" is an en dash, not 0 | AGENTS.md rule 8 | fixme (HOMESTATS-KEYS) |

Not checked here: the real backend payloads (/api/graph/stats shape, /api/v1/jobs, /api/v1/target-tracks search_jobs, /api/v1/api-keys) need the live stack; the e2e rebuild task re-runs this spec against it. Visual baselines refreshed by f078a00d are covered by the visual suite, not this spec.

## Findings

| Id | What happens | File:line | Fix record |
|---|---|---|---|
| HOMESTATS-SETS | With /api/v1/library/sets answering 500 and no local copy, the Set builder card reads "Set builder: 0 saved sets": the title counts the localStorage fallback whether or not the server answered. Figures correctly show en dashes. Evidence: with the fixme lifted, check 10 fails with Received "Set builder: 0 saved sets". | frontend/src/pages/HomePage.tsx:38, 64-82, 276 | `{"origin": "feature-check:FC-home-launcher:HOMESTATS-SETS", "role": "frontend", "resources": ["file:frontend/src/pages/HomePage.tsx", "file:frontend/src/pages/HomePage.test.tsx"], "description": "Home Set builder card claims '0 saved sets' when /api/v1/library/sets fails and no local copy exists", "criteria": ["When the sets API fails and there are no locally saved sets, the card title shows an unknown state (no count) and the summary names the cause; with local sets it may show their count marked as local", "frontend/tests/e2e/features/home-launcher.spec.ts 'set builder: a failed sets API is not shown as \"0 saved sets\"' passes with its test.fixme removed", "HomePage unit tests pass; precheck passes; record every check run and 'not run' for any that was not"]}` |
| HOMESTATS-KEYS | With /api/v1/api-keys or /api/v1/api-keys/requirements answering 500, the Services card shows "API keys saved: 0": configuredScraperServices falls back to 0 when the lists are unknown, then adds only the local AI keys. Evidence: with the fixme lifted, check 11 fails with Expected "–", Received "0". | frontend/src/pages/HomePage.tsx:238-241, 248 | `{"origin": "feature-check:FC-home-launcher:HOMESTATS-KEYS", "role": "frontend", "resources": ["file:frontend/src/pages/HomePage.tsx", "file:frontend/src/pages/HomePage.test.tsx"], "description": "Home Services card shows 'API keys saved 0' when the API-key endpoints fail instead of an unknown state", "criteria": ["When /api/v1/api-keys or /api/v1/api-keys/requirements fails, the 'API keys saved' figure is an en dash (or names the failure), never a count that leaves out the unknown server keys", "frontend/tests/e2e/features/home-launcher.spec.ts 'services: failed API-key endpoints show \"API keys saved\" as an en dash, not 0' passes with its test.fixme removed", "HomePage unit tests pass; precheck passes; record every check run and 'not run' for any that was not"]}` |

Note (no record): on failure only Graph and Library name the cause in their summary; Sources, Pipeline and Services fall back to en dashes with their static summary. Honest, but quieter than AGENTS.md rule 8's "explicit error that names the cause".

## How this was checked

- Isolated copy of frontend/ under the device VM's /tmp, dependencies linked read-only; `vite` dev server on 127.0.0.1; Playwright from frontend/node_modules, Chromium headless shell.
- Data: test data. Every /api request is answered by page.route in the spec (library rows, sets, graph stats, target tracks, jobs, API-key lists, attributions); unrouted requests are recorded and fail the test. Streaming credentials are seeded into localStorage by an init script. No mock data in source.
- Every test fails on any console error (tests/e2e/fixtures.ts), except checks 9-11, which allow only the expected 500 resource lines.
- Both fixmes were confirmed as real failures by one run with test.fixme lifted (failures quoted above), then restored.
- Final run: 9 passed, 2 skipped (fixme); evidence/run-home-launcher.txt. `npx oxlint` on the spec: 0 warnings, 0 errors.
- Not run: precheck (design-system strict check and tsc), Firefox and WebKit (not installed in the device VM), the production build (`vite preview`), the live stack (e2e rebuild task), dark theme and 390 px (no route change).
