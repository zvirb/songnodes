# Design check: Pipeline, Health (`/pipeline`)

No deviation of its own beyond the shared G2 (hand-built error panel with raw "HTTP 502: Bad Gateway"), G1 and G3; axe clean in all 12 views. Nothing for Markus; records in DC-home.md and DC-sources-targets.md.

- Task: WQ00126 (group WQ00124-WQ00127, Q023), builder Opus-04-20261205-0810, Sat 5 Dec 2026, Melbourne.
- Page source: `frontend/src/pages/ScraperProgressPage.tsx` (route `features/pipeline/route.tsx:7`) (read only). Design source: the current design system in `design-system/` (07-feedback-status, 13-page-patterns, 10-navigation, 01-writing).
- Environment: isolated copy of `frontend/` under vite dev in the device VM (Chromium 141 headless, Playwright 1.65); no API, graph or scraper service was running, so every `/api` call answered 502. This audit therefore covers the failed-load state of the page; data-loaded states are covered by WQ00170 (e2e rebuild against the live stack).

## Deviations

| ID | Rule and card | What is wrong | File:line | Matrix occurrences |
|---|---|---|---|---|
| G2 | shared | The failed state is a hand-built `section` with inline styles instead of the design-system `ErrorPanel`; it shows the raw text "HTTP 502: Bad Gateway" instead of what happened and what to do, and has no `sn-link--src`. Retry connection is present | `ScraperProgressPage.tsx:212-238` (raw `{error}` at 233-234) | all 12 views |
| G1 | shared | Header pill "Live" with the API down | `AppShell.tsx:158-160` | all 12 views |
| G3 | shared | No FreshnessStamp under the PageHeader title | `ScraperProgressPage.tsx:215` | all 12 views |

## Group findings (Q023: one root cause per rule across /sources/targets, /sources/import, /pipeline and /pipeline/runs)

| ID | Rule and card | Routes in this group | Shared file | Record origin |
|---|---|---|---|---|
| G1 | 07-feedback-status ConnectionStatus; 10-navigation AppHeader: the header pill must not say Live while the API refuses | all four (all 12 views each) | `frontend/src/shell/AppShell.tsx:158-160` (state from `navigator.onLine` only) | already filed as `design-check:shell:connection-pill` (DC-home.md, WQ00116); add these four routes to its criteria |
| G2 | 07-feedback-status Failed and Source link rows: an error says what to do, offers Retry, and a data-caused one ends with one `sn-link--src` | /sources/targets (Retry, no source link), /pipeline (Retry, no source link, raw "HTTP 502: Bad Gateway", hand-built panel instead of `ErrorPanel`) | `TargetTracksManager.tsx:545-554`; `ScraperProgressPage.tsx:212-238` | already filed as `design-check:error-state:retry-source-link` (DC-home.md); add these two routes |
| G3 | UX-10 / 07-feedback-status Data freshness: data pages carry a `FreshnessStamp` under the `PageHeader` title | /sources/targets, /pipeline, /pipeline/runs | `frontend/src/shell/PageParts.tsx` PageHeader stamp; callers `pages/ModulePages.tsx:16-23`, `pages/ScraperProgressPage.tsx:215`, `features/pipeline/RunsPage.tsx:115-156` | already filed as `design-check:freshness:ux-10` (DC-home.md); add these three routes |
| G4 | 07-feedback-status honest states; UX-08 Unknown values: a failed load is never shown as an empty list or a zero count | /sources/targets ("0 target tracks" above the error), /pipeline/runs ("0 records", every filter "(0)", "No runs recorded. No scrape or pipeline runs have run yet.") | `components/TargetTracksManager.tsx:455-458`; `features/pipeline/RunsPage.tsx:21,207-213` (the telemetry error is never read) | new: `design-check:honest-states:failed-load-as-empty` (record below in DC-sources-targets.md) |

The records for G1 to G3 are in DC-home.md (section Follow-up records, WQ00116); G4 and the per-page records of this group are in DC-sources-targets.md, section Follow-up records, so the planner imports each once.

## What conforms

- `PageHeader` with module band "Pipeline", one h1 "Pipeline: Health", gutter 16 px at 390 and 32 px at 1440: passed.
- One primary button ("Retry connection", verb + object, sentence case), the only action on a failed page: passed.
- No N/A or Unknown; lang en-AU; no overflow at 390 or 1440, m or xl: passed.

## False positives

- The 502 console errors come from the missing API stack in the device VM, not from the page.

## Checks

| Check | Result |
|---|---|
| Display matrix render, 12 views (dark, light, booth x 390, 1440 x m, xl), Chromium 141 headless from an isolated copy under vite dev, API stack not running | passed: 12 of 12 rendered, see matrix |
| axe WCAG 2.2 AA (tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) on every view | passed: 0 violations in 12 of 12 views |
| `scripts/check_design_system.py --check --strict` (whole tracked tree) | passed: exit 0 in precheck |
| `frontend/tests/e2e/design-rules.spec.ts` for this route, chromium, Playwright 1.65 | failed: 8 tests, every one only on the shared zero-console-errors fixture (`tests/e2e/fixtures.ts:17`) because every `/api/*` call answered 502 (no API stack in the device VM); no test body assertion failed. Log `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/design-rules-spec.txt`. Re-run against the live stack: WQ00170 |
| Data-loaded states (stamp, populated lists, refresh-failure stamp) | not run: needs the running API stack (WQ00170) |
| Firefox and WebKit | not run: Chromium only in the device VM |
| Print rules | not applicable: the page has no print or export action |

## Display matrix

| View (theme/width/text) | HTTP | Overflow px | h1 | Primaries in main | Skip link | N/A, Unknown | Axe WCAG 2.2 AA | Console (besides API 502) | External requests | Screenshot |
|---|---|---|---|---|---|---|---|---|---|---|
| dark/390/m | 200 | 0 | 1 | 1 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-dark-390-m.png` |
| dark/390/xl | 200 | 0 | 1 | 1 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-dark-390-xl.png` |
| dark/1440/m | 200 | 0 | 1 | 1 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-dark-1440-m.png` |
| dark/1440/xl | 200 | 0 | 1 | 1 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-dark-1440-xl.png` |
| light/390/m | 200 | 0 | 1 | 1 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-light-390-m.png` |
| light/390/xl | 200 | 0 | 1 | 1 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-light-390-xl.png` |
| light/1440/m | 200 | 0 | 1 | 1 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-light-1440-m.png` |
| light/1440/xl | 200 | 0 | 1 | 1 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-light-1440-xl.png` |
| booth/390/m | 200 | 0 | 1 | 1 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-booth-390-m.png` |
| booth/390/xl | 200 | 0 | 1 | 1 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-booth-390-xl.png` |
| booth/1440/m | 200 | 0 | 1 | 1 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-booth-1440-m.png` |
| booth/1440/xl | 200 | 0 | 1 | 1 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/pipeline-booth-1440-xl.png` |

## Follow-up records

G2 extends `design-check:error-state:retry-source-link` (DC-home.md); see DC-sources-targets.md for the group's records.
