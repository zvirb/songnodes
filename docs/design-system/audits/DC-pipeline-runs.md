# Design check: Pipeline, Run history (`/pipeline/runs`)

2 own deviations (failed load shown as an empty history, G4; hand-built header without the module band) plus G1 and G3; axe clean in all 12 views. Nothing for Markus; records in DC-sources-targets.md.

- Task: WQ00127 (group WQ00124-WQ00127, Q023), builder Opus-04-20261205-0810, Sat 5 Dec 2026, Melbourne.
- Page source: `frontend/src/features/pipeline/RunsPage.tsx` (rendered by `pages/ScraperProgressPage.tsx:208-210` for `/pipeline/runs`) (read only). Design source: the current design system in `design-system/` (07-feedback-status, 11-data-display, 13-page-patterns, 10-navigation).
- Environment: isolated copy of `frontend/` under vite dev in the device VM (Chromium 141 headless, Playwright 1.65); no API, graph or scraper service was running, so every `/api` call answered 502. This audit therefore covers the failed-load state of the page; data-loaded states are covered by WQ00170 (e2e rebuild against the live stack).

## Deviations

| ID | Rule and card | What is wrong | File:line | Matrix occurrences |
|---|---|---|---|---|
| G4 | 07-feedback-status honest states; 11-data-display DataTable error state | With the telemetry API refusing, the page says "0 records", "All runs (0)" ... "Failed (0)" and "No runs recorded. No scrape or pipeline runs have run yet.": a failed load is shown as an empty history. `usePipelineTelemetry()` is read without its error, and the DataTable `state` is only loading, empty or data, never `error` | `RunsPage.tsx:21`, `:207-213` | all 12 views |
| R1 | 13-page-patterns and 10-navigation PageHeader: every page uses `PageHeader` with its module band and breadcrumb | The header is hand-built (`header.sn-page-header` with inline flex styles and a "Back to health" button) instead of `PageHeader mod="pipeline"`; no module band or breadcrumb "Pipeline > Run history", unlike /pipeline | `RunsPage.tsx:115-156` | all 12 views |
| G1 | shared | Header pill "Live" with the API down | `AppShell.tsx:158-160` | all 12 views |
| G3 | shared | No FreshnessStamp under the title | `RunsPage.tsx:115-156` | all 12 views |

## Group findings (Q023: one root cause per rule across /sources/targets, /sources/import, /pipeline and /pipeline/runs)

| ID | Rule and card | Routes in this group | Shared file | Record origin |
|---|---|---|---|---|
| G1 | 07-feedback-status ConnectionStatus; 10-navigation AppHeader: the header pill must not say Live while the API refuses | all four (all 12 views each) | `frontend/src/shell/AppShell.tsx:158-160` (state from `navigator.onLine` only) | already filed as `design-check:shell:connection-pill` (DC-home.md, WQ00116); add these four routes to its criteria |
| G2 | 07-feedback-status Failed and Source link rows: an error says what to do, offers Retry, and a data-caused one ends with one `sn-link--src` | /sources/targets (Retry, no source link), /pipeline (Retry, no source link, raw "HTTP 502: Bad Gateway", hand-built panel instead of `ErrorPanel`) | `TargetTracksManager.tsx:545-554`; `ScraperProgressPage.tsx:212-238` | already filed as `design-check:error-state:retry-source-link` (DC-home.md); add these two routes |
| G3 | UX-10 / 07-feedback-status Data freshness: data pages carry a `FreshnessStamp` under the `PageHeader` title | /sources/targets, /pipeline, /pipeline/runs | `frontend/src/shell/PageParts.tsx` PageHeader stamp; callers `pages/ModulePages.tsx:16-23`, `pages/ScraperProgressPage.tsx:215`, `features/pipeline/RunsPage.tsx:115-156` | already filed as `design-check:freshness:ux-10` (DC-home.md); add these three routes |
| G4 | 07-feedback-status honest states; UX-08 Unknown values: a failed load is never shown as an empty list or a zero count | /sources/targets ("0 target tracks" above the error), /pipeline/runs ("0 records", every filter "(0)", "No runs recorded. No scrape or pipeline runs have run yet.") | `components/TargetTracksManager.tsx:455-458`; `features/pipeline/RunsPage.tsx:21,207-213` (the telemetry error is never read) | new: `design-check:honest-states:failed-load-as-empty` (record below in DC-sources-targets.md) |

The records for G1 to G3 are in DC-home.md (section Follow-up records, WQ00116); G4 and the per-page records of this group are in DC-sources-targets.md, section Follow-up records, so the planner imports each once.

## What conforms

- One h1 "Pipeline: Run history"; 0 primary buttons (Refresh is quiet); gutter 16 px at 390 and 32 px at 1440: passed.
- DataTable caption "Pipeline and scrape run history"; column headers uppercased only through the `th` label style: passed.
- Filter chips in sentence case; no N/A or Unknown; lang en-AU; no overflow at 390 or 1440, m or xl: passed.

## False positives

- The empty history is caused by the missing API stack in the device VM; the deviation (G4) is that the page presents that failure as an empty history.

## Checks

| Check | Result |
|---|---|
| Display matrix render, 12 views (dark, light, booth x 390, 1440 x m, xl), Chromium 141 headless from an isolated copy under vite dev, API stack not running | passed: 12 of 12 rendered, see matrix |
| axe WCAG 2.2 AA (tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) on every view | passed: 0 violations in 12 of 12 views |
| `scripts/check_design_system.py --check --strict` (whole tracked tree) | passed: exit 0 in precheck |
| `frontend/tests/e2e/design-rules.spec.ts` for this route, chromium, Playwright 1.65 | not applicable: the spec has no test for /pipeline/runs (SHELL_ROUTES in `tests/e2e/fixtures.ts:30` lists /pipeline only) |
| Data-loaded states (stamp, populated lists, refresh-failure stamp) | not run: needs the running API stack (WQ00170) |
| Firefox and WebKit | not run: Chromium only in the device VM |
| Print rules | not applicable: the page has no print or export action |

## Display matrix

| View (theme/width/text) | HTTP | Overflow px | h1 | Primaries in main | Skip link | N/A, Unknown | Axe WCAG 2.2 AA | Console (besides API 502) | External requests | Screenshot |
|---|---|---|---|---|---|---|---|---|---|---|
| dark/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-runs-dark-390-m.png` |
| dark/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-runs-dark-390-xl.png` |
| dark/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-runs-dark-1440-m.png` |
| dark/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-runs-dark-1440-xl.png` |
| light/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-runs-light-390-m.png` |
| light/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-runs-light-390-xl.png` |
| light/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-runs-light-1440-m.png` |
| light/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-runs-light-1440-xl.png` |
| booth/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-runs-booth-390-m.png` |
| booth/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-runs-booth-390-xl.png` |
| booth/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-runs-booth-1440-m.png` |
| booth/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-runs-booth-1440-xl.png` |

## Follow-up records

The records for G4 and R1 are in DC-sources-targets.md, section Follow-up records.
