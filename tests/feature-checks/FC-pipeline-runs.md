# Feature check: pipeline Health page and Run history with the run monitor (UX-T03)

Outcome: UX-T03 holds: 9 of 10 checks passed in Chromium; one kept as test.fixme (switching to Run history does not change the address). Nothing for Markus; one fix record below for the planner.

Task: WQ00149. Spec: `frontend/tests/e2e/features/pipeline-runs.spec.ts`. Source: PR #591 "UX-T03: Pipeline health page and run history (UX-03)" with CIC07 (real review queue count) and CIC08 (route smoke); there is no plan/agents brief for UX-T03, so the checks follow what the PR built: RunsPage.tsx, RunMonitor.tsx and the Health view of ScraperProgressPage.tsx.

## Results (Chromium, production build served by `vite preview`, 1440x900, test data, clock fixed at Sat 5 Dec 2026 12:00 Melbourne)

| # | Check | Source | Result |
|---|---|---|---|
| 1 | /pipeline opens as Health with one h1, four tiles (Last run, Resolve yield, Review queue, Last backup), review queue 12 from the count endpoint with "Open review queue" to /library/review, last run "41 tracks", yield "Healthy", no banner | UX-T03, CIC07 | passed |
| 2 | A count the API does not give as a whole number shows an en dash, not 0 | CIC07 | passed |
| 3 | Problems first: a dead scrape puts one bad banner "Fixture query 5 failed after errors." whose "See the errors" opens the run history | UX-T03 (M5 banner) | passed |
| 4 | Run monitor: the latest run yielding 5 tracks after four runs averaging 40 raises a warn banner "Resolve yield dropped for ..." with "Fell to 5 tracks, less than half of the previous 4 runs average (40 tracks)."; tile shows "Yield drop" and "Avg 40 across last 4 runs" | UX-T03 (M5 yield) | passed |
| 5 | /pipeline/runs opens Run history with one h1 and every run in the table | UX-T03, CIC08 | passed |
| 6 | Chips count each state (All 6, Running 1, Done 3, Found nothing 1, Failed 1) and filter the table | UX-T03 | passed |
| 7 | "View stages" opens the StagedProgress inspector for that run ("4 pages, 2 playlists and 40 tracks read", Graph projection); "Close inspector" hides it | UX-T03 | passed |
| 8 | No runs: "No runs recorded" and "No scrape or pipeline runs have run yet." | UX-T03 | passed |
| 9 | "View all in run history" and "Back to health" switch views | UX-T03 | passed |
| 10 | Switching to Run history updates the address to /pipeline/runs, so Back and shared links work | UX-T03 (route /pipeline/runs exists) | failed, kept as test.fixme |

## Finding

| Id | What happens | File:line | Fix record |
|---|---|---|---|
| UX-T03-URL | "Run history", "View all in run history" and the banner link call `setView('runs')`, which changes React state only: the address stays /pipeline (measured: `http://127.0.0.1:5834/pipeline`), so the browser Back button leaves the page and the view cannot be shared. "Back to health" has the same gap the other way. | frontend/src/pages/ScraperProgressPage.tsx:279, 321, 472 (and RunsPage onBack) | `{"origin": "feature-check:FC-pipeline-runs:UX-T03-URL", "role": "frontend", "resources": ["file:frontend/src/pages/ScraperProgressPage.tsx", "file:frontend/src/pages/ScraperProgressPage.test.tsx"], "description": "/pipeline Health and Run history switch through the router (navigate to /pipeline/runs and back to /pipeline) instead of local state, so the address, Back and shared links match the view", "criteria": ["frontend/tests/e2e/features/pipeline-runs.spec.ts: the test.fixme 'switching to Run history updates the address' is turned into test and passes in Chromium", "Browser Back from /pipeline/runs returns to Health; ScraperProgressPage.test.tsx covers both directions; precheck passes; record every check run and 'not run' for any that was not"]}` |

## How this was checked

- Isolated copy of frontend/ under the device VM's /tmp, dependencies linked read-only; `vite build` then `vite preview`; Playwright, Chromium (headless shell).
- Data: test data. Jobs, outbox status, stages, review queue count and scrape window come from the fixtures inside the spec through page.route. No mock data in source. Every test fails on any console error.
- Check 10 was confirmed failing before it was marked fixme (Received string "http://127.0.0.1:5834/pipeline").
- oxlint on the spec: 0 warnings, 0 errors. tsc over the spec with tests/e2e/fixtures.ts: 0 errors.
- Not run: Firefox and WebKit (not installed in the device VM), the live stack (WQ00172 re-runs this spec), 390 px (no route change; Q031 does not apply).
