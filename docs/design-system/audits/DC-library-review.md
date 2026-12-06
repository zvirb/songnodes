# Design check /library/review (WQ00122)

Outcome: 4 confirmed deviations: rotation filter labels (page-own), and shared RC-1, RC-2 (no freshness stamp), RC-4 (document title "SongNodes"). axe: 0 violations in 12 views. Nothing for Markus; the planner imports the follow-up records below.

Page: `frontend/src/features/musicLibrary/ReviewQueuePage.tsx` (read only). Pattern: LogPage (log or entry page). Document title (test data): `SongNodes`.

## Confirmed page-own deviations

| Id | Rule and card | File:line | What renders | Follow-up record |
|---|---|---|---|---|
| RQ-1 | Sentence case, never Title Case (01-writing lines 24, 29); rotation vocabulary High, Standard, Vault, calculated by the weekly run (11-data-display line 109; DR-027) | ReviewQueuePage.tsx:42-46 (ROTATION_OPTIONS), used at 241 and 411 | Rotation options read "High Rotation", "Standard", "Cold Crash" (not shown in the matrix because the test queue was empty; confirmed in source) | `{"origin": "design-check:library-review:rotation-labels", "role": "frontend", "resources": ["file:frontend/src/features/musicLibrary/ReviewQueuePage.tsx"], "description": "Review queue rotation options use the design-system rotation values High, Standard, Vault in sentence case, matching the library and the override API", "criteria": ["Options read High, Standard, Vault; overrides still save the value the API expects (check the API contract first)", "Precheck passes; render with a test queue row at 390 and 1440 px"]}` |

Shared root causes that apply here: RC-1, RC-2, RC-4 (table below; one follow-up each for the whole group).

## States
No API: ErrorState naming Bad Gateway with Try again. Test data (empty queue): "Review queue is clear".

## Display matrix (test data, 12 views)

| View | h1 | Visible primaries | Overflow px | Placeholder text | Title Case labels | Stamp | axe violations | External requests |
|---|---|---|---|---|---|---|---|---|
| dark-390-m | 1 | none | 0 | none | none | no | 0 | 0 |
| dark-390-xl | 1 | none | 0 | none | none | no | 0 | 0 |
| dark-1440-m | 1 | none | 0 | none | none | no | 0 | 0 |
| dark-1440-xl | 1 | none | 0 | none | none | no | 0 | 0 |
| light-390-m | 1 | none | 0 | none | none | no | 0 | 0 |
| light-390-xl | 1 | none | 0 | none | none | no | 0 | 0 |
| light-1440-m | 1 | none | 0 | none | none | no | 0 | 0 |
| light-1440-xl | 1 | none | 0 | none | none | no | 0 | 0 |
| booth-390-m | 1 | none | 0 | none | none | no | 0 | 0 |
| booth-390-xl | 1 | none | 0 | none | none | no | 0 | 0 |
| booth-1440-m | 1 | none | 0 | none | none | no | 0 | 0 |
| booth-1440-xl | 1 | none | 0 | none | none | no | 0 | 0 |

No-API pass: dark-1440-m: h1 1, overflow 0, axe 0; light-390-m: h1 1, overflow 0, axe 0. Console errors in every view are the refused API calls (502) only; no page error.

## False positives and notes
1. The empty queue in test data shows "Review queue is clear" (honest). No API: "Failed to load review queue: Bad Gateway" with Try again (names the cause).
2. design-rules.spec.ts: route not in SHELL_ROUTES (not applicable).

## Shared root causes (Q023: one follow-up each across WQ00120, WQ00121, WQ00122, WQ00123, WQ00133)

| Id | Rule and card | Routes | File:line | What renders | Follow-up record |
|---|---|---|---|---|---|
| RC-1 | ConnectionStatus shown only when not normal and tied to live updates (10-navigation row 5) | all five | frontend/src/shell/AppShell.tsx:137-141, 158-160 | The header pill always shows and reads "Live" from navigator.onLine, also while every API call is refused (no-API screenshots) | `{"origin": "design-check:shell:connection-status", "role": "frontend", "resources": ["file:frontend/src/shell/AppShell.tsx"], "description": "Header connection pill: show ConnectionStatus only when not normal and drive it from the API (refused or failing calls), not navigator.onLine; silent when healthy (10-navigation row 5)", "criteria": ["With the API refused, /library, /library/buy, /library/review, /sets and /track/:id show Offline or Reconnecting, rendered at 390 and 1440 px", "With the API answering, no pill shows", "Precheck passes; screenshots and lint in the stage note (Q031)"]}` (also reported in the WQ00113 run report, Separately 2: the planner keeps one) |
| RC-2 | FreshnessStamp on every page of stored data (11-data-display FreshnessStamp row; 07-feedback-status Data freshness; UX-10) | /library, /library/buy, /library/review, /track/:id | frontend/src/features/musicLibrary/data.ts:126 (`generated: null`), LibraryPage.tsx:270-272, BuyListPage.tsx:258-262, ReviewQueuePage.tsx:266-270, TrackDetailPage.tsx:102 | /library shows "Built –" in every view because the search API reports no build time; the other three show no stamp at all. Known design-system gap `sn-fe-gap-library-generated` (TODO-ARCHITECTURAL-IMPROVEMENTS UX-T10) | Two linked records, backend first: `{"origin": "design-check:library-family:UX-10:api", "role": "backend", "description": "GET /api/v1/library/meta returning generated, ledger_updated, counts, sources and runs from the ingest job result (library-meta/v1 = LibraryFile minus tracks)"}` then `{"origin": "design-check:library-family:UX-10:ui", "role": "frontend", "dependencies": ["the api record"], "resources": ["file:frontend/src/features/musicLibrary/data.ts", "file:frontend/src/features/musicLibrary/BuyListPage.tsx", "file:frontend/src/features/musicLibrary/ReviewQueuePage.tsx", "file:frontend/src/features/trackDetail/TrackDetailPage.tsx"], "description": "Merge library meta in loadLibrary and show the FreshnessStamp 'Library as of <stamp>' on /library, /library/buy, /library/review and /track/:id"}` |
| RC-3 | Honest states: an explicit error that names the cause (AGENTS.md rule 8; 07-feedback-status ErrorState) | /library/buy, /track/:id | BuyListPage.tsx:74-76, TrackDetailPage.tsx:73-75 (catch logs to the console only) | API refused: Buy list says "No tracks to buy. All High and Standard rotation tracks are currently owned."; Track says "Track not found in library" (evidence librarybuy-noapi-dark-1440-m.png, track-noapi-dark-1440-m.png). /library, /sets and /library/review already show an ErrorState | `{"origin": "design-check:library-family:honest-error", "role": "frontend", "resources": ["file:frontend/src/features/musicLibrary/BuyListPage.tsx", "file:frontend/src/features/trackDetail/TrackDetailPage.tsx"], "description": "Buy list and Track detail: when the library load fails, show the ErrorState 'The library file didn't load' with Try again (as /library does), never the empty or not-found state", "criteria": ["API refused: both routes show the ErrorState, rendered at 390 and 1440 px", "API answering: unchanged"]}` |
| RC-4 | Document titles `<Page title> · <Module> · SongNodes` (14-identity-icons; 06 2.4.2) | /library/review, /track/:id | ReviewQueuePage.tsx (no usePageHeader call), TrackDetailPage.tsx:102 (`lead: 'Track'`) | /library/review title is "SongNodes"; /track/:id title is "3.14 (AR) – My Type of House · Track · SongNodes", the pattern says "· Library ·" | `{"origin": "design-check:library-family:document-title", "role": "frontend", "resources": ["file:frontend/src/features/musicLibrary/ReviewQueuePage.tsx", "file:frontend/src/features/trackDetail/TrackDetailPage.tsx"], "description": "Review queue calls usePageHeader (title 'Review queue · Library · SongNodes'); Track detail's document title uses module Library ('Bicep – Glue · Library · SongNodes')"}` |

## How this was checked

- Run: Opus-49-20261205-0752 (Opus :49 scheduled run), Sat 5 Dec 2026, claim 29010f3a, one claim for WQ00120, WQ00121, WQ00122, WQ00123 and WQ00133 (Q023: one dev server and one browser session for the group).
- Tree: today's working tree of E:\songnodes, copied to an isolated folder in the device VM (frontend/src, design-system, scripts); vite dev server from that copy, Chromium 141 (Playwright 1.56.1).
- Design system: the current design system in design-system/ (read only); cards read for this audit: 01-writing (sentence case, verbs), 06-interaction-accessibility (2.4.2 page titled), 07-feedback-status (FreshnessStamp, honest states), 10-navigation (ConnectionStatus row 5), 11-data-display (FreshnessStamp on stored data, rotation tags), 13-page-patterns (the page's pattern), 14-identity-icons (document titles, Lucide icons), 17-governance (inline spacing tokens allowed), 18-music-domain (rotation is calculated), AGENTS.md rule 8 (no mock data).
- Display matrix: dark, light and booth themes x 390 x 844 and 1440 x 900 x text sizes m and xl = 12 views, each measured for: one visible h1, visible primaries in main, horizontal overflow, "N/A", "Unknown", "undefined", "NaN" text in main, lang en-AU, Title Case labels, FreshnessStamp, ConnectionStatus, external requests, console and page errors.
- axe-core (wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) on all 12 views.
- Data: test data. The device VM has no API, so the 12-view matrix ran with the library API answered from frontend/tests/e2e/data/library.fixture.json (294 tracks, test data); attributions, target tracks and graph calls stayed refused (502). A second pass with no API at all (dark 1440 m, light 390 m) checked the error states.
- scripts/check_design_system.py --check --strict: run by precheck on the staged bytes (see the run report).
- Evidence: plan/agent-queue/reports/Opus-49-20261205-0752/evidence/ (matrix JSON per route and mode, screenshots, design-rules log, the matrix script as matrix-run.js.txt).
- Not run: Codex review (no credits checked, never waited for); e2e against a running stack (no Docker in the device VM); print check (none of these pages prints).

