# Design check: Sources, Target tracks (`/sources/targets`)

1 own deviation (failed load shown as "0 target tracks", G4) plus 3 shared (G1-G3); axe clean in all 12 views. Nothing for Markus; the planner imports the records at the end of this file.

- Task: WQ00124 (group WQ00124-WQ00127, Q023), builder Opus-04-20261205-0810, Sat 5 Dec 2026, Melbourne.
- Page source: `frontend/src/pages/ModulePages.tsx` (SourcesPage) and `frontend/src/components/TargetTracksManager.tsx` (read only). Design source: the current design system in `design-system/` (07-feedback-status, 10-navigation, 13-page-patterns, 01-writing).
- Environment: isolated copy of `frontend/` under vite dev in the device VM (Chromium 141 headless, Playwright 1.65); no API, graph or scraper service was running, so every `/api` call answered 502. This audit therefore covers the failed-load state of the page; data-loaded states are covered by WQ00170 (e2e rebuild against the live stack).

## Deviations

| ID | Rule and card | What is wrong | File:line | Matrix occurrences |
|---|---|---|---|---|
| G4 | 07-feedback-status honest states; UX-08 | With the target tracks API refusing, the toolbar still states "0 target tracks" above the error panel: the count is a real-looking zero for a load that failed; it should show the none mark or be hidden while the error stands | `TargetTracksManager.tsx:455-458` (`filteredTracks.length`) | all 12 views |
| G1 | shared | Header pill "Live" with the API down | `AppShell.tsx:158-160` | all 12 views |
| G2 | shared | "SongNodes couldn't load target tracks" has Try again but no `sn-link--src` naming where the cause is fixed (Pipeline or Services) | `TargetTracksManager.tsx:545-554` | all 12 views |
| G3 | shared | No FreshnessStamp under the PageHeader title | `pages/ModulePages.tsx:16-23` | all 12 views |

## Group findings (Q023: one root cause per rule across /sources/targets, /sources/import, /pipeline and /pipeline/runs)

| ID | Rule and card | Routes in this group | Shared file | Record origin |
|---|---|---|---|---|
| G1 | 07-feedback-status ConnectionStatus; 10-navigation AppHeader: the header pill must not say Live while the API refuses | all four (all 12 views each) | `frontend/src/shell/AppShell.tsx:158-160` (state from `navigator.onLine` only) | already filed as `design-check:shell:connection-pill` (DC-home.md, WQ00116); add these four routes to its criteria |
| G2 | 07-feedback-status Failed and Source link rows: an error says what to do, offers Retry, and a data-caused one ends with one `sn-link--src` | /sources/targets (Retry, no source link), /pipeline (Retry, no source link, raw "HTTP 502: Bad Gateway", hand-built panel instead of `ErrorPanel`) | `TargetTracksManager.tsx:545-554`; `ScraperProgressPage.tsx:212-238` | already filed as `design-check:error-state:retry-source-link` (DC-home.md); add these two routes |
| G3 | UX-10 / 07-feedback-status Data freshness: data pages carry a `FreshnessStamp` under the `PageHeader` title | /sources/targets, /pipeline, /pipeline/runs | `frontend/src/shell/PageParts.tsx` PageHeader stamp; callers `pages/ModulePages.tsx:16-23`, `pages/ScraperProgressPage.tsx:215`, `features/pipeline/RunsPage.tsx:115-156` | already filed as `design-check:freshness:ux-10` (DC-home.md); add these three routes |
| G4 | 07-feedback-status honest states; UX-08 Unknown values: a failed load is never shown as an empty list or a zero count | /sources/targets ("0 target tracks" above the error), /pipeline/runs ("0 records", every filter "(0)", "No runs recorded. No scrape or pipeline runs have run yet.") | `components/TargetTracksManager.tsx:455-458`; `features/pipeline/RunsPage.tsx:21,207-213` (the telemetry error is never read) | new: `design-check:honest-states:failed-load-as-empty` (record below in DC-sources-targets.md) |

The records for G1 to G3 are in DC-home.md (section Follow-up records, WQ00116); G4 and the per-page records of this group are in DC-sources-targets.md, section Follow-up records, so the planner imports each once.

## What conforms

- Page container with gutter 16 px at 390 and 32 px at 1440; module band with breadcrumb "Sources > Target tracks"; one h1 "Sources: Target tracks"; 0 primary buttons (UX-07 allows at most one): passed.
- The error replaces only the failed list region, says what happened in plain words, gives a retry hint and a Try again button: passed (only the source link is missing, G2).
- Import link "Import a tracklist with AI" is a same-app `sn-link` with the module colour; Add target track is a secondary button: passed.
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
| dark/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/targets-dark-390-m.png` |
| dark/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/targets-dark-390-xl.png` |
| dark/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/targets-dark-1440-m.png` |
| dark/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/targets-dark-1440-xl.png` |
| light/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/targets-light-390-m.png` |
| light/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/targets-light-390-xl.png` |
| light/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/targets-light-1440-m.png` |
| light/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/targets-light-1440-xl.png` |
| booth/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/targets-booth-390-m.png` |
| booth/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/targets-booth-390-xl.png` |
| booth/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/targets-booth-1440-m.png` |
| booth/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/targets-booth-1440-xl.png` |

## Follow-up records

Ready to import with `queue.py add records.json` (planner). G1-G3 already have records in DC-home.md (WQ00116): extend their routes rather than adding new ones.

```json
[
 {
  "origin": "design-check:honest-states:failed-load-as-empty",
  "type": "deviation",
  "priority": 2,
  "role": "frontend",
  "description": "A failed load is shown as an empty list or zero count (07-feedback-status honest states, UX-08): /sources/targets shows '0 target tracks' above its error panel (TargetTracksManager.tsx:455-458); /pipeline/runs shows '0 records', every filter '(0)' and 'No runs recorded. No scrape or pipeline runs have run yet.' because RunsPage reads usePipelineTelemetry() without its error and never passes state 'error' to DataTable (RunsPage.tsx:21, 207-213). Same rule as H1 on Home (DC-home.md). Found by DC-sources-targets and DC-pipeline-runs (Opus :04, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/components/TargetTracksManager.tsx",
   "file:frontend/src/features/pipeline/RunsPage.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00124-WQ00127 (Opus :04, Sat 5 Dec 2026), screenshots plan/agent-queue/reports/Opus-04-20261205-0810/evidence/*.png",
  "criteria": [
   "With the API refusing (502), /sources/targets shows no '0 target tracks' count (none mark or hidden) while its error panel stands",
   "With the API refusing, /pipeline/runs shows the DataTable error state (what happened, what to do, Retry) and no '0 records', '(0)' counts or 'No runs recorded' text",
   "With the API answering, both pages show their real counts and empty states as before",
   "Render both routes from an isolated copy at 390 px and 1440 px with the API refused (Q031) and run npm run lint on the changed files",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 },
 {
  "origin": "design-check:sources-import:nested-p",
  "type": "deviation",
  "priority": 2,
  "role": "frontend",
  "description": "/sources/import logs a React console error on every load: '<p> cannot be a descendant of <p>'. AISetlistsPage.tsx:392 passes <p className=\"body\"> as ConfirmDialog children and ConfirmDialog wraps children in <p className=\"sn-confirm-dialog__text\"> (components/ds/index.tsx:1313). Found by DC-sources-import (Opus :04, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/features/aiSetlists/AISetlistsPage.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00124-WQ00127 (Opus :04, Sat 5 Dec 2026), screenshots plan/agent-queue/reports/Opus-04-20261205-0810/evidence/*.png",
  "criteria": [
   "Opening /sources/import logs no 'cannot be a descendant' or 'cannot contain a nested' console error",
   "The import confirm dialog shows the same text as before",
   "Render /sources/import from an isolated copy at 390 px and 1440 px (Q031) and run npm run lint on the changed file",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 },
 {
  "origin": "design-check:sources-import:field-labels",
  "type": "deviation",
  "priority": 3,
  "role": "frontend",
  "description": "/sources/import field labels use the 'label' text style (<span className=\"label\">) so they render uppercased: Genre / style, DJs or events, Count, Additional exclusions, Provider, Enable Web Search (AISetlistsPage.tsx:209, 213, 217, 221, 259, 267). 04-typography allows uppercase only for .sn-eyebrow, .sn-table th, .sn-group and .sn-preview__label; a field label is .sn-field__label. 'Enable Web Search' is also Title Case (01-writing). Found by DC-sources-import (Opus :04, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/features/aiSetlists/AISetlistsPage.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00124-WQ00127 (Opus :04, Sat 5 Dec 2026), screenshots plan/agent-queue/reports/Opus-04-20261205-0810/evidence/*.png",
  "criteria": [
   "Every field label on /sources/import uses .sn-field__label in sentence case ('Enable web search'), not the uppercased label style",
   "Render /sources/import from an isolated copy at 390 px and 1440 px (Q031) and run npm run lint on the changed file",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 },
 {
  "origin": "design-check:pipeline-runs:page-header",
  "type": "deviation",
  "priority": 3,
  "role": "frontend",
  "description": "/pipeline/runs builds its own header (header.sn-page-header with inline flex styles and a 'Back to health' button, RunsPage.tsx:115-156) instead of PageHeader mod=\"pipeline\": no module band or breadcrumb 'Pipeline > Run history', unlike /pipeline (13-page-patterns, 10-navigation PageHeader). Found by DC-pipeline-runs (Opus :04, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/features/pipeline/RunsPage.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00124-WQ00127 (Opus :04, Sat 5 Dec 2026), screenshots plan/agent-queue/reports/Opus-04-20261205-0810/evidence/*.png",
  "criteria": [
   "/pipeline/runs uses PageHeader with the Pipeline module band and breadcrumb 'Pipeline > Run history', h1 'Pipeline: Run history' and Refresh as a header action",
   "No inline layout styles remain in the header",
   "Render /pipeline/runs from an isolated copy at 390 px and 1440 px (Q031) and run npm run lint on the changed file",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 }
]
```
