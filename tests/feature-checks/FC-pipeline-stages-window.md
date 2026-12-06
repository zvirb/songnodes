# Feature check: scrape job stages, scrape window card, target search status, live pipeline data (DS23, DS24C, TT1, FE12)

Outcome: DS23, DS24C, TT1 and FE12 hold: 13 of 14 checks passed in Chromium; one kept as test.fixme (the shared API client logs its own console error when /pipeline's API is down). Nothing for Markus; one fix record below for the planner.

Task: WQ00148. Spec: `frontend/tests/e2e/features/pipeline-stages-window.spec.ts`. Briefs: plan/agents/DS23_pipeline_scrape_stages.md, plan/agents/DS24C_scrape_window_card.md, plan/agents/TT1_target_real_progress.md; FE12 from PR #116 "Pipeline page on real job and outbox data" (no plan/agents brief).

## Results (Chromium, production build served by `vite preview`, 1440x900, test data, clock fixed at Sat 5 Dec 2026 12:00 Melbourne)

| # | Check | Brief | Result |
|---|---|---|---|
| 1 | A running scrape job shows "Active scrape progress" with the four JOBSTG stages (Queued, Scraping and saving raw data, Ingest to silver, Graph projection), "3 pages, 2 playlists and 40 tracks read so far" and "Scrape on MixesDB"; a finished job shows no stages block and keeps its table row | DS23 Do 2-3 | passed |
| 2 | A running step whose last progress was 180 s ago shows "No progress for 180 s" | DS23 Do 2, Done when | passed |
| 3 | An unknown stage state is named ("State not known: the stages API sent \"paused\""), not guessed | DS23 Do 4 | passed |
| 4 | A failed stages request shows "Could not read the stages of this scrape" with the cause "... (HTTP 500)" and no invented stages | DS23 Do 3 | passed |
| 5 | An open window reads "Scheduled scrapes run every day.", pill "Every day", and says manual scrapes are not limited | DS24C Do 2-3 | passed |
| 6 | Set 1-31 Dec 2026 and save: PUT body `{starts_on: 2026-12-01, ends_on: 2026-12-31}`, toast "Scrape window saved", sentence "from ... 1 ... 31 Dec 2026", pill "Running inside window"; reload shows the same window | DS24C Done when | passed |
| 7 | Clear dates then save: PUT nulls, toast "Scrape window cleared", "Scheduled scrapes run every day." | DS24C Done when | passed |
| 8 | A window starting after today shows "Paused" and "Paused until ..." | DS24C Do 2 | passed |
| 9 | A 422 from the API shows its message as the field error | DS24C Do 4 | passed |
| 10 | /sources/targets rows show Never searched, Searching… with "1 of 2 sources done" (Search now disabled), Searched with "4 playlists found", Search failed with the job's error and "Retry search" (posts /target-tracks/{id}/search); no range slider and no "Progress: N%" | TT1 Do 2-3 | passed |
| 11 | Live data: "Live" pill, four figure tiles, review queue count 7 from the count endpoint, Medallion pipeline flow | FE12 | passed |
| 12 | A dead job is retried through the design-system ConfirmDialog ("Retry Job"), POST /jobs/{id}/retry, no native browser dialog | FE12 | passed |
| 13 | /api/v1/jobs answering 503 shows "Pipeline telemetry unavailable" with "Retry connection" and no runs table | FE12 | passed |
| 14 | With the API down, the page logs no console error beyond the browser's own failed-request line | FE12, tests/e2e/fixtures.ts (zero console errors) | failed, kept as test.fixme |

## Finding

| Id | What happens | File:line | Fix record |
|---|---|---|---|
| FE12-CONSOLE | Every failed request through the shared API client logs `console.error("[TargetTracks API Error]: HTTP 503: ...")`, so /pipeline logs four console errors when the REST API is down, and the label names the wrong feature. The page itself shows the honest unavailable state. | frontend/src/services/api.ts:609 | `{"origin": "feature-check:FC-pipeline-stages-window:FE12-CONSOLE", "role": "frontend", "resources": ["file:frontend/src/services/api.ts"], "description": "Shared API client: a failed request is returned to the caller without console.error (or with console.warn under a neutral '[API]' label), so pages that already show an error state log no console error", "criteria": ["frontend/tests/e2e/features/pipeline-stages-window.spec.ts: the test.fixme 'the job API failing logs no console error of its own' is turned into test and passes in Chromium", "Callers still receive the same Error message; vitest for services/api passes; precheck passes; record every check run and 'not run' for any that was not"]}` |

## How this was checked

- Isolated copy of frontend/ under the device VM's /tmp, dependencies linked read-only; `vite build` then `vite preview`; Playwright from frontend/node_modules, Chromium (headless shell).
- Data: test data. Every API answer comes from the fixtures inside the spec through page.route (jobs, JOBSTG stages, outbox status, review queue count, scrape window GET/PUT, retry, target tracks). No mock data in source. Every test fails on any console error (tests/e2e/fixtures.ts); tests that ask for a 4xx/5xx drop only the browser's own "Failed to load resource" line for that status.
- Test 14 was confirmed failing before it was marked fixme: the four console lines received were `[TargetTracks API Error]: HTTP 503: Service Unavailable`.
- oxlint on the spec: 0 warnings, 0 errors. tsc over the spec with tests/e2e/fixtures.ts: 0 errors.
- Not run: Firefox and WebKit (not installed in the device VM), the live stack and a real stalled scraper (the e2e rebuild task WQ00172 re-runs this spec), 390 px (no route change; Q031 does not apply).
