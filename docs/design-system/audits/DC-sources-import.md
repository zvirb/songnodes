# Design check: Sources, Import tracklist (`/sources/import`)

2 own deviations (nested `<p>` console error, form labels uppercased) plus G1; axe clean in all 12 views. Nothing for Markus; records in DC-sources-targets.md.

- Task: WQ00125 (group WQ00124-WQ00127, Q023), builder Opus-04-20261205-0810, Sat 5 Dec 2026, Melbourne.
- Page source: `frontend/src/features/aiSetlists/AISetlistsPage.tsx` (read only). Design source: the current design system in `design-system/` (12-inputs, 04-typography, 01-writing, 07-feedback-status, 13-page-patterns).
- Environment: isolated copy of `frontend/` under vite dev in the device VM (Chromium 141 headless, Playwright 1.65); no API, graph or scraper service was running, so every `/api` call answered 502. This audit therefore covers the failed-load state of the page; data-loaded states are covered by WQ00170 (e2e rebuild against the live stack).

## Deviations

| ID | Rule and card | What is wrong | File:line | Matrix occurrences |
|---|---|---|---|---|
| I1 | 06-interaction-accessibility valid markup; the zero-console-errors rule of `design-rules.spec.ts` | React logs "&lt;p&gt; cannot be a descendant of &lt;p&gt;" on every load: the import confirm dialog passes a `<p className="body">` as children, and `ConfirmDialog` wraps children in its own `<p className="sn-confirm-dialog__text">` | `AISetlistsPage.tsx:392` inside `components/ds/index.tsx:1313` | all 12 views |
| I2 | 04-typography Uppercase (line 57: uppercase only through `.sn-eyebrow`, `.sn-table th`, `.sn-group`, `.sn-preview__label`); 12-inputs Field | Field labels use the `label` text style (`<span className="label">`), so "Genre / style", "DJs or events", "Count", "Additional exclusions", "Provider" and "Enable Web Search" render in capitals; a field label is `.sn-field__label` (600, sentence case, `fg-2`). "Enable Web Search" is also Title Case (01-writing sentence case) | `AISetlistsPage.tsx:209, 213, 217, 221, 259, 267` | all 12 views |
| G1 | shared | Header pill "Live" with the API down | `AppShell.tsx:158-160` | all 12 views |

## Group findings (Q023: one root cause per rule across /sources/targets, /sources/import, /pipeline and /pipeline/runs)

| ID | Rule and card | Routes in this group | Shared file | Record origin |
|---|---|---|---|---|
| G1 | 07-feedback-status ConnectionStatus; 10-navigation AppHeader: the header pill must not say Live while the API refuses | all four (all 12 views each) | `frontend/src/shell/AppShell.tsx:158-160` (state from `navigator.onLine` only) | already filed as `design-check:shell:connection-pill` (DC-home.md, WQ00116); add these four routes to its criteria |
| G2 | 07-feedback-status Failed and Source link rows: an error says what to do, offers Retry, and a data-caused one ends with one `sn-link--src` | /sources/targets (Retry, no source link), /pipeline (Retry, no source link, raw "HTTP 502: Bad Gateway", hand-built panel instead of `ErrorPanel`) | `TargetTracksManager.tsx:545-554`; `ScraperProgressPage.tsx:212-238` | already filed as `design-check:error-state:retry-source-link` (DC-home.md); add these two routes |
| G3 | UX-10 / 07-feedback-status Data freshness: data pages carry a `FreshnessStamp` under the `PageHeader` title | /sources/targets, /pipeline, /pipeline/runs | `frontend/src/shell/PageParts.tsx` PageHeader stamp; callers `pages/ModulePages.tsx:16-23`, `pages/ScraperProgressPage.tsx:215`, `features/pipeline/RunsPage.tsx:115-156` | already filed as `design-check:freshness:ux-10` (DC-home.md); add these three routes |
| G4 | 07-feedback-status honest states; UX-08 Unknown values: a failed load is never shown as an empty list or a zero count | /sources/targets ("0 target tracks" above the error), /pipeline/runs ("0 records", every filter "(0)", "No runs recorded. No scrape or pipeline runs have run yet.") | `components/TargetTracksManager.tsx:455-458`; `features/pipeline/RunsPage.tsx:21,207-213` (the telemetry error is never read) | new: `design-check:honest-states:failed-load-as-empty` (record below in DC-sources-targets.md) |

The records for G1 to G3 are in DC-home.md (section Follow-up records, WQ00116); G4 and the per-page records of this group are in DC-sources-targets.md, section Follow-up records, so the planner imports each once.

## What conforms

- Page container with gutter 16 px at 390 and 32 px at 1440; module band and breadcrumb "Sources > Import tracklist"; one h1 "Sources: Import tracklist"; one primary button ("Review data"): passed.
- Tabs "Copy prompt" and "Use API" in sentence case; numbered steps "1. Copy prompt", "2. Paste result": passed.
- No overflow at 390 or 1440, m or xl; lang en-AU: passed.
- G3 does not apply: the page is a tool page and shows no fetched data.

## False positives

- The matrix scanner counted the word "null" 5 times in main: it is the prompt text shown to the person (`api/prompt.ts:76`, `"date": "YYYY-MM-DD or null"`), not a missing value.
- The 502 console errors come from the missing API stack in the device VM, not from the page.

## Checks

| Check | Result |
|---|---|
| Display matrix render, 12 views (dark, light, booth x 390, 1440 x m, xl), Chromium 141 headless from an isolated copy under vite dev, API stack not running | passed: 12 of 12 rendered, see matrix |
| axe WCAG 2.2 AA (tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) on every view | passed: 0 violations in 12 of 12 views |
| `scripts/check_design_system.py --check --strict` (whole tracked tree) | passed: exit 0 in precheck |
| `frontend/tests/e2e/design-rules.spec.ts` for this route, chromium, Playwright 1.65 | failed: 4 tests, every one only on the shared zero-console-errors fixture (`tests/e2e/fixtures.ts:17`) because every `/api/*` call answered 502 (no API stack in the device VM); no test body assertion failed. Log `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/design-rules-spec.txt`. Re-run against the live stack: WQ00170; the nested `<p>` error of I1 is also in that log |
| Data-loaded states (stamp, populated lists, refresh-failure stamp) | not run: needs the running API stack (WQ00170) |
| Firefox and WebKit | not run: Chromium only in the device VM |
| Print rules | not applicable: the page has no print or export action |

## Display matrix

| View (theme/width/text) | HTTP | Overflow px | h1 | Primaries in main | Skip link | N/A, Unknown | Axe WCAG 2.2 AA | Console (besides API 502) | External requests | Screenshot |
|---|---|---|---|---|---|---|---|---|---|---|
| dark/390/m | 200 | 0 | 1 | 1 | yes | text "null" x5 (prompt text, false positive) | pass, 0 violations | nested `<p>` (React validateDOMNesting), 2 messages | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/import-dark-390-m.png` |
| dark/390/xl | 200 | 0 | 1 | 1 | yes | text "null" x5 (prompt text, false positive) | pass, 0 violations | nested `<p>` (React validateDOMNesting), 2 messages | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/import-dark-390-xl.png` |
| dark/1440/m | 200 | 0 | 1 | 1 | yes | text "null" x5 (prompt text, false positive) | pass, 0 violations | nested `<p>` (React validateDOMNesting), 2 messages | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/import-dark-1440-m.png` |
| dark/1440/xl | 200 | 0 | 1 | 1 | yes | text "null" x5 (prompt text, false positive) | pass, 0 violations | nested `<p>` (React validateDOMNesting), 2 messages | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/import-dark-1440-xl.png` |
| light/390/m | 200 | 0 | 1 | 1 | yes | text "null" x5 (prompt text, false positive) | pass, 0 violations | nested `<p>` (React validateDOMNesting), 2 messages | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/import-light-390-m.png` |
| light/390/xl | 200 | 0 | 1 | 1 | yes | text "null" x5 (prompt text, false positive) | pass, 0 violations | nested `<p>` (React validateDOMNesting), 2 messages | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/import-light-390-xl.png` |
| light/1440/m | 200 | 0 | 1 | 1 | yes | text "null" x5 (prompt text, false positive) | pass, 0 violations | nested `<p>` (React validateDOMNesting), 2 messages | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/import-light-1440-m.png` |
| light/1440/xl | 200 | 0 | 1 | 1 | yes | text "null" x5 (prompt text, false positive) | pass, 0 violations | nested `<p>` (React validateDOMNesting), 2 messages | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/import-light-1440-xl.png` |
| booth/390/m | 200 | 0 | 1 | 1 | yes | text "null" x5 (prompt text, false positive) | pass, 0 violations | nested `<p>` (React validateDOMNesting), 2 messages | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/import-booth-390-m.png` |
| booth/390/xl | 200 | 0 | 1 | 1 | yes | text "null" x5 (prompt text, false positive) | pass, 0 violations | nested `<p>` (React validateDOMNesting), 2 messages | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/import-booth-390-xl.png` |
| booth/1440/m | 200 | 0 | 1 | 1 | yes | text "null" x5 (prompt text, false positive) | pass, 0 violations | nested `<p>` (React validateDOMNesting), 2 messages | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/import-booth-1440-m.png` |
| booth/1440/xl | 200 | 0 | 1 | 1 | yes | text "null" x5 (prompt text, false positive) | pass, 0 violations | nested `<p>` (React validateDOMNesting), 2 messages | 0 | `plan/agent-queue/reports/Opus-04-20261205-0810/evidence/import-booth-1440-xl.png` |

## Follow-up records

The records for I1 and I2 are in DC-sources-targets.md, section Follow-up records.
