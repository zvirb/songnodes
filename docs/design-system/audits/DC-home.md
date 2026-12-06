# Design check: Home (`/`)

3 deviations of its own (H1-H2 below) plus 3 shared ones (G1-G3); axe clean in all 12 views. Nothing for Markus; 6 follow-up records ready for the planner to import.

- Task: WQ00116 (group WQ00116-WQ00119, Q023), builder Opus-34-20261205-0740, Sat 5 Dec 2026, Melbourne.
- Page source: `frontend/src/pages/HomePage.tsx` (read only). Design source: the current design system in `design-system/` (07-feedback-status, 13-page-patterns and 14-identity-icons cards, and the 01-writing sentence-case rule).
- Environment: isolated copy of `frontend/` under vite dev in the device VM; no API, graph or scraper service was running, so every `/api` call answered 502. This audit therefore covers the failed-load state of the page; data-loaded states are covered by WQ00170 (e2e rebuild against the live stack).

## Deviations

| ID | Rule and card | What is wrong | File:line | Matrix occurrences |
|---|---|---|---|---|
| H1 | UX-08 Unknown values; 07-feedback-status honest states | With `/api/v1/library/sets` and `/api/v1/api-keys` answering 502 the cards state real-looking zeros: "Set builder: 0 saved sets", Services "0 streaming connected", "0 API keys saved". Other cards correctly show the none mark (–) | `HomePage.tsx:276` (title from `sets.length`), `:246-248` | all 12 views |
| H2 | 13-page-patterns HomePage regions | The pattern's "Recently opened" section and Health strip (`ServiceStatus` for API, scrapers, Spotify, TIDAL, only problems expanded) are absent: with the API down nothing on Home says the API is down except two card summaries | `HomePage.tsx:262-328` | all 12 views |
| G1 | shared, see Group findings | Header pill "Live" with the API down | `AppShell.tsx:158-160` | all 12 views |
| G3 | shared | No FreshnessStamp when the library fails (`stamp={lib?.generated ?? null}`, `stampUnknown={!!lib}`) | `HomePage.tsx:268-269` | all 12 views |

## Group findings (Q023: one root cause per rule across Home, Graph, Paths and Harmony)

| ID | Rule and card | Routes | Shared file | Record origin |
|---|---|---|---|---|
| G1 | 07-feedback-status, ConnectionStatus; 10-navigation AppHeader: the header pill must say Offline or degraded when the app cannot reach its API | /, /graph, /paths, /harmony (all 12 views each) | `frontend/src/shell/AppShell.tsx:158-160` (state from `navigator.onLine` only), `:139-140` | `design-check:shell:connection-pill` |
| G2 | 07-feedback-status Failed row and Source link row: an `ErrorState` says what to do, offers Retry, and a data-caused one ends with one `sn-link--src` | /graph (Retry, no source link), /paths (no Retry, no source link, raw text), /harmony (no ErrorState at all, see H1) | `frontend/src/components/ds` ErrorPanel, used by `PathfinderPage.tsx:151`; graph error at `DJInterface.tsx:485-487` | `design-check:error-state:retry-source-link` |
| G3 | UX-10 / 07-feedback-status Data freshness: data pages carry a `FreshnessStamp` under the `PageHeader` title | /graph, /paths, /harmony (no stamp prop in source); / (stamp only after the library loads) | `frontend/src/shell/PageParts.tsx:30-60` PageHeader stamp; callers `CamelotPage.tsx:82`, `PathfinderPage.tsx:137`, `GraphPage.tsx:35`, `HomePage.tsx:263-269` | `design-check:freshness:ux-10` |

The full follow-up records for G1 to G3 are in DC-home.md (section Follow-up records); the other three reports point there so the planner imports each once.

## What conforms

- Page container `main.sn-page__main#main`, gutter 16 px at 390 and 32 px at 1440: passed (`mainPad` in every view).
- One h1 "SongNodes: Home"; 0 primary buttons in main (UX-07 allows at most one): passed.
- Skip link to `#main`, AppHeader, NavDrawer button, More actions: present in every view.
- No N/A or Unknown text; html lang en-AU; no horizontal overflow at 390 or 1440, m or xl: passed.
- Launcher grid: 8 `LauncherCard`s in drawer order, 4 columns at 1440, 1 at 390: passed.
- Title Case (UX-08 sentence case): no Title Case label found in buttons, headings or card titles (module names such as Set builder, Pathfinder are names).

## False positives

- Each `/api` request appears twice in the console list: React StrictMode double-invokes effects in vite dev only; not a production defect.
- The 502 console errors come from the missing API stack in the device VM, not from the page.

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
| dark/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/home-dark-390-m.png` |
| dark/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/home-dark-390-xl.png` |
| dark/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/home-dark-1440-m.png` |
| dark/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/home-dark-1440-xl.png` |
| light/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/home-light-390-m.png` |
| light/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/home-light-390-xl.png` |
| light/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/home-light-1440-m.png` |
| light/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/home-light-1440-xl.png` |
| booth/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/home-booth-390-m.png` |
| booth/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/home-booth-390-xl.png` |
| booth/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/home-booth-1440-m.png` |
| booth/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-34-20261205-0740/evidence/home-booth-1440-xl.png` |

## Follow-up records

Ready to import with `queue.py add records.json` (planner). Shared records (G1-G3) and the per-page records of Graph and Harmony are all here so each is imported once.

```json
[
 {
  "origin": "design-check:shell:connection-pill",
  "type": "deviation",
  "priority": 2,
  "role": "frontend",
  "description": "AppHeader connection pill says 'Live' (data-status ok) while every /api call answers 502: AppShell.tsx sets connection from navigator.onLine only (lines 158-160, 139-140). Seen on /, /graph, /paths and /harmony in all 12 display-matrix views (DC-home, DC-graph, DC-paths, DC-harmony, Opus :34, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/shell/AppShell.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00116-WQ00119 (Opus :34, Sat 5 Dec 2026), screenshots plan/agent-queue/reports/Opus-34-20261205-0740/evidence/*-1440-m.png",
  "criteria": [
   "With the API refusing (502 or network error) the AppHeader pill reads Offline or degraded per the current design system ConnectionStatus card, not Live, on /, /graph, /paths and /harmony",
   "With the API answering, the pill reads Live as before",
   "Unit test for the connection state covers navigator offline, API refused and API answering",
   "Render the four routes from an isolated copy at 390 px and 1440 px with the API refused (Q031) and run npm run lint on the changed files",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 },
 {
  "origin": "design-check:error-state:retry-source-link",
  "type": "deviation",
  "priority": 2,
  "role": "frontend",
  "description": "Failed-load error states miss parts the current design system requires (07-feedback-status Failed and Source link rows): /paths 'Cannot load tracks' (PathfinderPage.tsx:151-153) has no Retry and no sn-link--src and shows raw text 'Failed to load library data: Library search failed with status 502'; /graph 'SongNodes couldn't load the graph' (DJInterface.tsx:485-487) has Retry but no sn-link--src. Found by DC-graph and DC-paths (Opus :34, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/features/pathfinder/PathfinderPage.tsx",
   "file:frontend/src/components/DJInterface.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00117, WQ00118 (Opus :34, Sat 5 Dec 2026)",
  "criteria": [
   "/paths and /graph failed-load states say what happened in plain words, what to do, offer Retry, and end with one sn-link--src naming where the cause is changed (Pipeline or Services), per the current design system ErrorState card",
   "Retry re-runs the load without a full page reload where the page has a loader to call",
   "Render both routes from an isolated copy at 390 px and 1440 px with the API refused (Q031) and run npm run lint on the changed files",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 },
 {
  "origin": "design-check:freshness:ux-10",
  "type": "deviation",
  "priority": 2,
  "role": "frontend",
  "description": "UX-10: /graph, /paths and /harmony pass no stamp to PageHeader, so none of them shows a FreshnessStamp; Home shows one only after the library loads and none when it fails. Found by DC-home, DC-graph, DC-paths, DC-harmony (Opus :34, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/features/camelot/CamelotPage.tsx",
   "file:frontend/src/features/pathfinder/PathfinderPage.tsx",
   "file:frontend/src/pages/GraphPage.tsx",
   "file:frontend/src/pages/HomePage.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00116-WQ00119 (Opus :34, Sat 5 Dec 2026)",
  "criteria": [
   "Each of /, /graph, /paths and /harmony shows a FreshnessStamp per the current design system (07-feedback-status Data freshness) from the real generated time of the data it shows; never an invented time",
   "When the load fails the stamp says so in warn style, per the card, instead of disappearing",
   "Render the four routes from an isolated copy at 390 px and 1440 px with the API refused and with test fixtures from page.route (Q031); run npm run lint on the changed files",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 },
 {
  "origin": "design-check:home:honest-figures",
  "type": "deviation",
  "priority": 2,
  "role": "frontend",
  "description": "Home shows failed loads as real zeros: 'Set builder: 0 saved sets' (HomePage.tsx:276, sets.length) and Services figures '0 streaming connected', '0 API keys saved' (HomePage.tsx:246-248) while /api/v1/library/sets and /api/v1/api-keys answered 502; the page pattern's 'Recently opened' list and Health strip (ServiceStatus for API, scrapers, Spotify, TIDAL) are absent (13-page-patterns HomePage). Found by DC-home (Opus :34, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/pages/HomePage.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00116 (Opus :34, Sat 5 Dec 2026), evidence home-*-1440-m.png",
  "criteria": [
   "A figure whose request failed shows the none mark (–) and the card says the load failed, never 0 (UX-08 Unknown-value rules)",
   "Home has the Recently opened section and the Health strip from the current design system HomePage pattern, or a planner note records why they stay out",
   "Render / from an isolated copy at 390 px and 1440 px with the API refused (Q031); run npm run lint on the changed files",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 },
 {
  "origin": "design-check:harmony:failed-load-and-title",
  "type": "deviation",
  "priority": 2,
  "role": "frontend",
  "description": "/harmony hides a failed load: CamelotPage.tsx:17 ignores useUnifiedTracks' error, so with /api 502 the wheel shows 0 on every key, '0 tracks total', 'No tracks found / No tracks match the selected keys' with no key selected (line 153), 'Data source: backend' (line 102) and '0 tracks without key' (line 103). The page h1 lead is 'Music' (line 84) while the app header and Home card say 'Key & mood' (line 16). Found by DC-harmony (Opus :34, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/features/camelot/CamelotPage.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00119 (Opus :34, Sat 5 Dec 2026), evidence harmony-*-1440-m.png",
  "criteria": [
   "With the tracks request failing /harmony shows an ErrorState in place of the wheel and table (what happened, what to do, Retry, sn-link--src), no zero counts and no 'No tracks match' text",
   "The empty message names the real cause: no tracks loaded vs no tracks in the selected keys",
   "'Data source' shows a reader's name for the source, never the internal word 'backend'",
   "The h1 lead matches the app header and Home card: 'Key & mood: Camelot wheel'",
   "Render /harmony from an isolated copy at 390 px and 1440 px with the API refused and with page.route fixtures (Q031); run npm run lint on the changed files",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 },
 {
  "origin": "design-check:graph:phone-layout",
  "type": "deviation",
  "priority": 3,
  "role": "frontend",
  "description": "/graph at 390 px: the error card is clipped by the canvas card's bottom edge (its Try again row and bottom border cut, all six 390 views), and the page stacks canvas card and side panel instead of the pattern's phone list view with the canvas behind a 'Show graph' button (13-page-patterns GraphExplorerPage); at 1440 px the side panel shows an empty bordered box below 'Nothing playing yet'. GraphPage.tsx:40 main lacks the 'design-system exception' comment the pattern asks for on the full-bleed canvas. Found by DC-graph (Opus :34, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/components/DJInterface.tsx",
   "file:frontend/src/components/DJInterface.graph.css",
   "file:frontend/src/pages/GraphPage.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00117 (Opus :34, Sat 5 Dec 2026), evidence graph-*-390-*.png, graph-dark-1440-m.png",
  "criteria": [
   "At 390 px the graph error state sits fully inside its region at text sizes m and xl in dark, light and booth",
   "No empty bordered box in the side panel when nothing is playing",
   "Phone layout follows the current design system GraphExplorerPage pattern (list first, canvas behind Show graph), or the pattern is changed through a design-system proposal first",
   "GraphPage.tsx main carries the design-system exception comment",
   "Render /graph from an isolated copy at 390 px and 1440 px (Q031); run npm run lint on the changed files",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 }
]
```
