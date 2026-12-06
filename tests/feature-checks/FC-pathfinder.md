# Feature check: route finder (P1, PF1, PF01, HS6)

Outcome: P1, PF1, PF01 and HS6's request contract hold on the production build: 9 of 9 checks passed in Chromium. Nothing for Markus; no fix record.

Task: WQ00145. Spec: `frontend/tests/e2e/features/pathfinder.spec.ts`. Briefs: plan/agents/P1_paths_page.md, PF1_paths_find_route.md, HS6_pathfinder_cost.md (PF01: the 'paths' work in PR #603 named in plan/agent-queue/imports/2026-11-15-wave/build_records.py).

## Results (Chromium, production build served by `vite preview`, 1440x900, test data)

| # | Check | Brief | Result |
|---|---|---|---|
| 1 | /paths renders the route finder with its data source and "1 tracks excluded due to missing keys." | P1 Do 1, 3 | passed |
| 2 | An empty library is an empty state with an "Open library" link to /library | P1 Do 3 | passed |
| 3 | Backend down (every API 502): "Cannot load tracks" names the status, never "No tracks found"; only the 502 lines in the console | P1 Done when | passed |
| 4 | Search matches artist or title, prefix matches first, shows key and BPM, never offers a key-less track | PF01 | passed |
| 5 | Library tracks (raw ids) resolve to the graph's song_ ids, and both ids are in the posted tracks | PF01 track ID resolution | passed |
| 6 | Find path posts the timed graph tracks (5 of 6; the one with no duration left out and counted "1 tracks left out: no duration.") and edges, with no min_bpm, max_bpm, allowed_keys or max_energy_change; the route shows total 18:00, 3 tracks, Key fits and Key clash | PF1 Do 1-3, Done when | passed |
| 7 | Edge weight goes to the server as the transition count (12, 3, 1, 7, 2 as in the graph); unticking "Prefer harmonic key matches" sends prefer_key_matching false | HS6 Do 1 (request contract) | passed |
| 8 | A 422 with an array detail reads "Field required; Input should be a valid list", never "[object Object]" | PF1 Do 4 | passed |
| 9 | A server sentence ("No path found between ...") is shown as written | PF1 Done when | passed |

Not checked here: HS6's edge cost itself (path_cost, compat_score, the waypoint discount) is server-side; its pytest files (tests/rest_api/test_pathfinder_cost.py, tests/security/test_pathfinder_security.py) cover it, and the e2e rebuild task re-runs this spec against the live stack.

## How this was checked

- Isolated copy of frontend/ under the device VM's /tmp, dependencies linked read-only; `vite build` then `vite preview`; Playwright from frontend/node_modules, Chromium 158 (headless shell).
- Data: test data. The spec answers GET /api/v1/library/search (6 rows, one without key), GET /api/graph/data (6 nodes with song_ ids, one with no duration, 5 weighted edges) and POST /api/v1/pathfinder/find-path from page.route; attributions and target tracks answer empty lists. No mock data in source.
- Every test fails on any console error (tests/e2e/fixtures.ts), except checks 3, 8 and 9, which allow only the expected failed-request lines (and the graph loader's own report of the 502 in check 3).
- Not run: Firefox and WebKit (not installed in the device VM), the live stack (e2e rebuild task), dark theme and 390 px (no route change; Q031 does not apply).
