# Design check: Services, Settings (`/settings`)

2 own deviations (44 px horizontal scroll at booth, 390 px, XL; tonal instead of neutral cards) plus G1; axe clean in all 12 views. Nothing for Markus; the planner imports the records at the end of this file.

- Task: WQ00128 (group WQ00128-WQ00134, Q023), builder Opus-04-20261205-0829, Sat 5 Dec 2026, Melbourne.
- Page source: `frontend/src/pages/SettingsPage.tsx` (read only). Design source: the current design system in `design-system/` (13-page-patterns SettingsPage, 05-layout, 07-feedback-status, 10-navigation, 01-writing).
- Environment: isolated copy of `frontend/` under vite dev in the device VM (Chromium 141 headless, Playwright 1.65); no API, graph or scraper service was running, so every `/api` call answered 502. This audit therefore covers the failed-load state of the page; data-loaded states are covered by WQ00170 (e2e rebuild against the live stack).

## Deviations

| ID | Rule and card | What is wrong | File:line | Matrix occurrences |
|---|---|---|---|---|
| S1 | 05-layout and the design-rules check "survives text size XL without horizontal scroll" | The page scrolls sideways by 44 px: the About card's `dd.sn-mono` "en-AU · Australia/Melbourne" does not wrap at XL text in booth theme (found by walking text nodes: the only box past the 390 px edge) | `SettingsPage.tsx:890` (also 888, 892 use the same unbreakable mono `dd`) | booth/390/xl (1 of 12) |
| S2 | 13-page-patterns SettingsPage: the overview is a grid of neutral `Card` components; the detail page a focused `Card` | Every card except About is `variant="tonal"` with a module tint (AI assistants plum, Appearance green), so the overview reads as a coloured mosaic instead of neutral cards | `SettingsPage.tsx:1137` (overview), `:1041` (detail) | all 12 views |
| G1 | shared | Header pill "Live" with the API down | `AppShell.tsx:158-160` | all 12 views |

## Group findings (Q023: one root cause per rule across /settings, /settings/:settingId, /login, /oauth/callback, /callback/:service and the not-found page)

| ID | Rule and card | Routes in this group | Shared file | Record origin |
|---|---|---|---|---|
| G1 | 07-feedback-status ConnectionStatus; 10-navigation AppHeader: the header pill must not say Live while the API refuses | /settings, /settings/:settingId, /login, not found (the OAuth return pages have no shell) | `frontend/src/shell/AppShell.tsx:158-160` | already filed as `design-check:shell:connection-pill` (DC-home.md, WQ00116); add these routes |
| O | 13-page-patterns AuthCallbackPage; 07-feedback-status ErrorState; 14-identity-icons | /oauth/callback and /callback/:service (one component) | `frontend/src/components/OAuthCallback.tsx` | new: `design-check:auth-callback:error-state` |
| S2 | 13-page-patterns SettingsPage: neutral cards | /settings and /settings/:settingId (one page file) | `frontend/src/pages/SettingsPage.tsx:1041, 1137` | new: `design-check:settings:neutral-cards` |

The G1 record is in DC-home.md; the new records of this group are in DC-settings.md, section Follow-up records, so the planner imports each once.

## What conforms

- `PageHeader` "Services: Settings" with the Services module band; `SearchField` "Search settings, API keys, appearance..."; responsive card grid (3 columns at 1440, 1 at 390); each card has eyebrow, title, description, control and an "Open setting page" foot link: passed.
- One h1; 0 primary buttons; gutter 16 px at 390 and 32 px at 1440; no N/A or Unknown; lang en-AU: passed.
- Eyebrows ("AI ASSISTANTS", "APPEARANCE") uppercased only through the label style: passed.

## False positives

- The 502 console errors (`/api/v1/api-keys`, `/api/v1/api-keys/requirements`, `/api/v1/attributions`) come from the missing API stack in the device VM, not from the page.

## Checks

| Check | Result |
|---|---|
| Display matrix render, 12 views (dark, light, booth x 390, 1440 x m, xl), Chromium 141 headless from an isolated copy under vite dev, API stack not running | passed: 12 of 12 rendered, see matrix |
| axe WCAG 2.2 AA (tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) on every view | passed: 0 violations in 12 of 12 views |
| `scripts/check_design_system.py --check --strict` (whole tracked tree) | passed: exit 0 in precheck |
| `frontend/tests/e2e/design-rules.spec.ts` for this route, chromium, Playwright 1.65 | failed: 8 tests, every one only on the shared zero-console-errors fixture (`tests/e2e/fixtures.ts:17`) because every `/api/*` call answered 502 (no API stack in the device VM); no test body assertion failed. Log `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/design-rules-spec.txt`. Re-run against the live stack: WQ00170. The XL check in that run failed on the console fixture before its overflow assertion; S1 comes from the matrix render |
| Data-loaded states (stamp, populated lists, refresh-failure stamp) | not run: needs the running API stack (WQ00170) |
| Firefox and WebKit | not run: Chromium only in the device VM |
| Print rules | not applicable: the page has no print or export action |

## Display matrix

| View (theme/width/text) | HTTP | Overflow px | h1 | Primaries in main | Skip link | N/A, Unknown | Axe WCAG 2.2 AA | Console (besides API 502) | External requests | Screenshot |
|---|---|---|---|---|---|---|---|---|---|---|
| dark/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/settings-dark-390-m.png` |
| dark/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/settings-dark-390-xl.png` |
| dark/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/settings-dark-1440-m.png` |
| dark/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/settings-dark-1440-xl.png` |
| light/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/settings-light-390-m.png` |
| light/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/settings-light-390-xl.png` |
| light/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/settings-light-1440-m.png` |
| light/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/settings-light-1440-xl.png` |
| booth/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/settings-booth-390-m.png` |
| booth/390/xl | 200 | 44 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/settings-booth-390-xl.png` |
| booth/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/settings-booth-1440-m.png` |
| booth/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/settings-booth-1440-xl.png` |

## Follow-up records

Ready to import with `queue.py add records.json` (planner). G1 already has a record in DC-home.md (WQ00116): extend its routes rather than adding a new one.

```json
[
 {
  "origin": "design-check:auth-callback:error-state",
  "type": "deviation",
  "priority": 2,
  "role": "frontend",
  "description": "The OAuth return page (/oauth/callback, /callback/:service; OAuthCallback.tsx) fails the current design system AuthCallbackPage pattern: (1) failure text is raw ('Missing required OAuth parameters', 'Authentication failed: <provider error>', 'OAuth state mismatch or invalid nonce (potential CSRF attack).', exception text; lines 189, 214, 245, 393) instead of what happened in plain words and what to do, naming the service; (2) the icon name 'alert-triangle' is not in the icon set (it has 'triangle-alert'), so a fallback glyph shows (line 425); (3) the failure is a bare panel, not inside the centred Card (lines 423-436). Found by DC-oauth-callback and DC-service-callback (Opus :04, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/components/OAuthCallback.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00128-WQ00134 (Opus :04, Sat 5 Dec 2026), screenshots plan/agent-queue/reports/Opus-04-20261205-0829/evidence/*.png",
  "criteria": [
   "Every failure message on the OAuth return page says what happened in plain words and what to do, names the service (Spotify or TIDAL) when known, and shows no raw code, token or exception text",
   "The failure state sits in the same centred Card as the processing and success states and uses an icon from the icon set (triangle-alert)",
   "Try again still restarts the flow; the success path is unchanged",
   "Render /oauth/callback and /callback/tidal from an isolated copy at 390 px and 1440 px (Q031) and run npm run lint on the changed file",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 },
 {
  "origin": "design-check:settings:xl-overflow",
  "type": "deviation",
  "priority": 2,
  "role": "frontend",
  "description": "/settings scrolls sideways by 44 px at 390 px in booth theme with XL text: the About card's dd.sn-mono 'en-AU · Australia/Melbourne' does not wrap (SettingsPage.tsx:890; 888 and 892 use the same mono dd). Found by DC-settings (Opus :04, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/pages/SettingsPage.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00128-WQ00134 (Opus :04, Sat 5 Dec 2026), screenshots plan/agent-queue/reports/Opus-04-20261205-0829/evidence/*.png",
  "criteria": [
   "/settings has no horizontal scroll at 390 px with XL text in dark, light and booth themes (document scrollWidth equals clientWidth)",
   "The About card values still read in mono",
   "Render /settings from an isolated copy at 390 px (booth, XL) and 1440 px (Q031) and run npm run lint on the changed file",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 },
 {
  "origin": "design-check:settings:neutral-cards",
  "type": "deviation",
  "priority": 3,
  "role": "frontend",
  "description": "Settings cards are variant 'tonal' with module tints (SettingsPage.tsx:1137 overview, :1041 detail); the current design system SettingsPage pattern asks for a grid of neutral Card components and a focused Card on the detail page. Found by DC-settings and DC-settings-detail (Opus :04, Sat 5 Dec 2026). Claim after design-check:settings:xl-overflow (same file).",
  "resources": [
   "file:frontend/src/pages/SettingsPage.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00128-WQ00134 (Opus :04, Sat 5 Dec 2026), screenshots plan/agent-queue/reports/Opus-04-20261205-0829/evidence/*.png",
  "criteria": [
   "The /settings overview grid and the /settings/:settingId card use neutral Card components; module colour stays only where the pattern puts it (eyebrow or link)",
   "Render /settings and /settings/theme from an isolated copy at 390 px and 1440 px (Q031) and run npm run lint on the changed file",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 },
 {
  "origin": "design-check:login:page-header",
  "type": "deviation",
  "priority": 3,
  "role": "frontend",
  "description": "On /login the AppHeader reads 'SongNodes: Home' because LoginPage never calls usePageHeader (LoginPage.tsx:36-48; shell default in AppShell.tsx:157); 10-navigation AppHeader names the current page. Found by DC-login (Opus :04, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/features/auth/LoginPage.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00128-WQ00134 (Opus :04, Sat 5 Dec 2026), screenshots plan/agent-queue/reports/Opus-04-20261205-0829/evidence/*.png",
  "criteria": [
   "On /login the AppHeader names the sign-in page (for example 'SongNodes: Sign in'), not Home",
   "Render /login from an isolated copy at 390 px and 1440 px (Q031) and run npm run lint on the changed file",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 },
 {
  "origin": "design-check:not-found:error-page-words",
  "type": "deviation",
  "priority": 3,
  "role": "frontend",
  "description": "The in-app 404 (NotFoundPage, ModulePages.tsx:62-67) titles itself 'There is no page here' and uses a sentence plus a two-item list; the current design system ErrorPage pattern says the in-app 404 uses the same words as the static page: title-l 'Page not found', one sentence 'Check the address or go to Home.', a plain link to /. Found by DC-not-found (Opus :04, Sat 5 Dec 2026).",
  "resources": [
   "file:frontend/src/pages/ModulePages.tsx"
  ],
  "dependencies": [],
  "source": "design-check WQ00128-WQ00134 (Opus :04, Sat 5 Dec 2026), screenshots plan/agent-queue/reports/Opus-04-20261205-0829/evidence/*.png",
  "criteria": [
   "The not-found page shows title-l 'Page not found', the one sentence 'Check the address or go to Home.' with a plain link to /, and keeps the requested address in mono",
   "Render /no-such-page from an isolated copy at 390 px and 1440 px (Q031) and run npm run lint on the changed file",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 }
]
```
