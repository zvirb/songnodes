# Design check: Pathfinder (`/paths`)

No deviation of its own; 3 shared ones (G1-G3) apply; axe clean in all 12 views. Nothing for Markus; records in DC-home.md.

- Task: WQ00118 (group WQ00116-WQ00119, Q023), builder Opus-34-20261205-0740, Sat 5 Dec 2026, Melbourne.
- Page source: `frontend/src/features/pathfinder/PathfinderPage.tsx` (read only). Design source: the current design system in `design-system/` (07-feedback-status, 13-page-patterns and 14-identity-icons cards, and the 01-writing sentence-case rule).
- Environment: isolated copy of `frontend/` under vite dev in the device VM; no API, graph or scraper service was running, so every `/api` call answered 502. This audit therefore covers the failed-load state of the page; data-loaded states are covered by WQ00170 (e2e rebuild against the live stack).

## Deviations

| ID | Rule and card | What is wrong | File:line | Matrix occurrences |
|---|---|---|---|---|
| G1 | shared | Header pill "Live" with the API down | `AppShell.tsx:158-160` | all 12 views |
| G2 | shared | "Cannot load tracks" has no Retry, no `sn-link--src`, and shows raw text "Failed to load library data: Library search failed with status 502" | `PathfinderPage.tsx:151-153` | all 12 views |
| G3 | shared | No FreshnessStamp | `PathfinderPage.tsx:137-146` | all 12 views |

## Group findings (Q023: one root cause per rule across Home, Graph, Paths and Harmony)

| ID | Rule and card | Routes | Shared file | Record origin |
|---|---|---|---|---|
| G1 | 07-feedback-status, ConnectionStatus; 10-navigation AppHeader: the header pill must say Offline or degraded when the app cannot reach its API | /, /graph, /paths, /harmony (all 12 views each) | `frontend/src/shell/AppShell.tsx:158-160` (state from `navigator.onLine` only), `:139-140` | `design-check:shell:connection-pill` |
| G2 | 07-feedback-status Failed row and Source link row: an `ErrorState` says what to do, offers Retry, and a data-caused one ends with one `sn-link--src` | /graph (Retry, no source link), /paths (no Retry, no source link, raw text), /harmony (no ErrorState at all, see H1) | `frontend/src/components/ds` ErrorPanel, used by `PathfinderPage.tsx:151`; graph error at `DJInterface.tsx:485-487` | `design-check:error-state:retry-source-link` |
| G3 | UX-10 / 07-feedback-status Data freshness: data pages carry a `FreshnessStamp` under the `PageHeader` title | /graph, /paths, /harmony (no stamp prop in source); / (stamp only after the library loads) | `frontend/src/shell/PageParts.tsx:30-60` PageHeader stamp; callers `CamelotPage.tsx:82`, `PathfinderPage.tsx:137`, `GraphPage.tsx:35`, `HomePage.tsx:263-269` | `design-check:freshness:ux-10` |

The full follow-up records for G1 to G3 are in DC-home.md (section Follow-up records); the other three reports point there so the planner imports each once.

## What conforms

- Page container with gutter 16 px at 390 and 32 px at 1440; module band; one h1 "Pathfinder: Route finder"; 0 primary buttons: passed.
- Error replaces only the failed region; no skeleton left behind; no N/A or Unknown; lang en-AU; no overflow at 390 or 1440, m or xl: passed.
- Link "Open Pathfinder in Graph" is a same-app `sn-link` to `/graph?tab=pathfinder`: passed.

## False positives

- /paths also logs graph-load 502s in the design-rules run: the route mounts shared graph data hooks; it comes from the missing API, not this page.

## Checks

| Check | Result |
|---|---|
| Display matrix render, 12 views (dark, light, booth x 390, 1440 x m, xl), Chromium 141 headless from an isolated copy under vite dev, API stack not running | passed: 12 of 12 rendered, see matrix |
| axe WCAG 2.2 AA (tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) on every view | passed: 0 violations in 12 of 12 views |
| `scripts/check_design_system.py --check --strict` (whole tracked tree) | passed: exit 0, no findings |
| `frontend/tests/e2e/design-rules.spec.ts` for this route, chromium, Playwright 1.65 | failed: 8 tests, every one only on the shared zero-console-errors fixture (`tests/e2e/fixtures.ts:17`) because every `/api/*` call answered 502 (no API stack in the device VM); no test body assertion failed. Re-run against the live stack: WQ00170 (e2e rebuild) |
| Data-loaded states (stamp, populated lists, refresh-failure stamp) | not run: needs the running API stack (WQ00170) |
| Firefox and WebKit | not run: Chromium only in the device VM |
| Print rules | not applicable: the page has no print or export action |

## Display matrix

| View (theme/width/text) | HTTP | Overflow px | h1 | Primaries in main | Skip link | N/A, Unknown | Axe WCAG 2.2 AA | Console (besides API 502) | External requests | Screenshot |
|---|---|---|---|---|---|---|---|---|---|---|
| dark/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/paths-dark-390-m.png` |
| dark/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/paths-dark-390-xl.png` |
| dark/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/paths-dark-1440-m.png` |
| dark/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/paths-dark-1440-xl.png` |
| light/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/paths-light-390-m.png` |
| light/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/paths-light-390-xl.png` |
| light/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/paths-light-1440-m.png` |
| light/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/paths-light-1440-xl.png` |
| booth/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/paths-booth-390-m.png` |
| booth/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/paths-booth-390-xl.png` |
| booth/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/paths-booth-1440-m.png` |
| booth/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/paths-booth-1440-xl.png` |

## Follow-up records

Shared records G1-G3 and this page's record are in DC-home.md, section Follow-up records.
