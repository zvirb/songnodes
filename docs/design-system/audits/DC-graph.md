# Design check: Graph (`/graph`)

1 deviation group of its own (R1) plus 3 shared (G1-G3); axe clean in all 12 views. Nothing for Markus; records in DC-home.md.

- Task: WQ00117 (group WQ00116-WQ00119, Q023), builder Opus-34-20261205-0740, Sat 5 Dec 2026, Melbourne.
- Page source: `frontend/src/pages/GraphPage.tsx` (read only). Design source: the current design system in `design-system/` (07-feedback-status, 13-page-patterns and 14-identity-icons cards, and the 01-writing sentence-case rule).
- Environment: isolated copy of `frontend/` under vite dev in the device VM; no API, graph or scraper service was running, so every `/api` call answered 502. This audit therefore covers the failed-load state of the page; data-loaded states are covered by WQ00170 (e2e rebuild against the live stack).

## Deviations

| ID | Rule and card | What is wrong | File:line | Matrix occurrences |
|---|---|---|---|---|
| R1a | 13-page-patterns GraphExplorerPage, phones | At 390 px the page stacks the canvas card and the side panel; the pattern gives phones the list view with the canvas behind a "Show graph" button | `DJInterface.tsx` layout, `DJInterface.graph.css` | 6 of 6 views at 390 |
| R1b | 05-layout / 07-feedback-status ErrorState in its region | At 390 px the error card is clipped by the canvas card's bottom edge (bottom border and space under Try again cut) | `DJInterface.tsx:485-487` inside the canvas region | 6 of 6 views at 390 (worse at xl) |
| R1c | 07-feedback-status, no blank region | At 1440 px the side panel shows an empty bordered box under "Nothing playing yet" | `DJInterface.tsx` side panel | 6 of 6 views at 1440 |
| R1d | 13-page-patterns common rules | `main` lacks the "design-system exception" comment the full-bleed graph canvas must carry | `GraphPage.tsx:40` | source |
| G1 | shared | Header pill "Live" with the API down | `AppShell.tsx:158-160` | all 12 views |
| G2 | shared | Error state has Retry but no `sn-link--src` | `DJInterface.tsx:485-487` | all 12 views |
| G3 | shared | No FreshnessStamp | `GraphPage.tsx:35` | all 12 views |

## Group findings (Q023: one root cause per rule across Home, Graph, Paths and Harmony)

| ID | Rule and card | Routes | Shared file | Record origin |
|---|---|---|---|---|
| G1 | 07-feedback-status, ConnectionStatus; 10-navigation AppHeader: the header pill must say Offline or degraded when the app cannot reach its API | /, /graph, /paths, /harmony (all 12 views each) | `frontend/src/shell/AppShell.tsx:158-160` (state from `navigator.onLine` only), `:139-140` | `design-check:shell:connection-pill` |
| G2 | 07-feedback-status Failed row and Source link row: an `ErrorState` says what to do, offers Retry, and a data-caused one ends with one `sn-link--src` | /graph (Retry, no source link), /paths (no Retry, no source link, raw text), /harmony (no ErrorState at all, see H1) | `frontend/src/components/ds` ErrorPanel, used by `PathfinderPage.tsx:151`; graph error at `DJInterface.tsx:485-487` | `design-check:error-state:retry-source-link` |
| G3 | UX-10 / 07-feedback-status Data freshness: data pages carry a `FreshnessStamp` under the `PageHeader` title | /graph, /paths, /harmony (no stamp prop in source); / (stamp only after the library loads) | `frontend/src/shell/PageParts.tsx:30-60` PageHeader stamp; callers `CamelotPage.tsx:82`, `PathfinderPage.tsx:137`, `GraphPage.tsx:35`, `HomePage.tsx:263-269` | `design-check:freshness:ux-10` |

The full follow-up records for G1 to G3 are in DC-home.md (section Follow-up records); the other three reports point there so the planner imports each once.

## What conforms

- One h1 ("Graph: Adjacency", `sn-sr`, `GraphPage.tsx:41`); 0 primary buttons: passed.
- Compact header row: Play / Plan `SegmentedControl`, status pill "Not loaded", Filters, Settings, overflow: present.
- Full-bleed canvas (main padding 0) is the documented exception: not a gutter finding.
- Failed load shows an `ErrorState` with what happened ("The graph API answered 502"), what to do and Try again: passed apart from G2.
- No N/A or Unknown, lang en-AU, no horizontal overflow at 390 or 1440, m or xl: passed.

## False positives

- Console lines "Failed to load graph data" and "Graph fallback failed: 502" are the app logging the missing API, not page faults.

## Checks

| Check | Result |
|---|---|
| Display matrix render, 12 views (dark, light, booth x 390, 1440 x m, xl), Chromium 141 headless from an isolated copy under vite dev, API stack not running | passed: 12 of 12 rendered, see matrix |
| axe WCAG 2.2 AA (tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) on every view | passed: 0 violations in 12 of 12 views |
| `scripts/check_design_system.py --check --strict` (whole tracked tree) | passed: exit 0, no findings |
| `frontend/tests/e2e/design-rules.spec.ts` for this route, chromium, Playwright 1.65 | failed: 6 tests, every one only on the shared zero-console-errors fixture (`tests/e2e/fixtures.ts:17`) because every `/api/*` call answered 502 (no API stack in the device VM); no test body assertion failed. Re-run against the live stack: WQ00170 (e2e rebuild) |
| Data-loaded states (stamp, populated lists, refresh-failure stamp) | not run: needs the running API stack (WQ00170) |
| Firefox and WebKit | not run: Chromium only in the device VM |
| Print rules | not applicable: the page has no print or export action |

## Display matrix

| View (theme/width/text) | HTTP | Overflow px | h1 | Primaries in main | Skip link | N/A, Unknown | Axe WCAG 2.2 AA | Console (besides API 502) | External requests | Screenshot |
|---|---|---|---|---|---|---|---|---|---|---|
| dark/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/graph-dark-390-m.png` |
| dark/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/graph-dark-390-xl.png` |
| dark/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/graph-dark-1440-m.png` |
| dark/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/graph-dark-1440-xl.png` |
| light/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/graph-light-390-m.png` |
| light/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/graph-light-390-xl.png` |
| light/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/graph-light-1440-m.png` |
| light/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/graph-light-1440-xl.png` |
| booth/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/graph-booth-390-m.png` |
| booth/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/graph-booth-390-xl.png` |
| booth/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/graph-booth-1440-m.png` |
| booth/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/graph-booth-1440-xl.png` |

## Follow-up records

Shared records G1-G3 and this page's record are in DC-home.md, section Follow-up records (origin `design-check:graph:phone-layout`).
