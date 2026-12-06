# Design check: Not found (`*`, checked as `/no-such-page`)

1 own deviation (the words differ from the ErrorPage pattern) plus G1; axe clean in all 12 views. Nothing for Markus; records in DC-settings.md.

- Task: WQ00134 (group WQ00128-WQ00134, Q023), builder Opus-04-20261205-0829, Sat 5 Dec 2026, Melbourne.
- Page source: `frontend/src/pages/ModulePages.tsx` (NotFoundPage, lines 57-72; route `routes/registry.tsx:22`) (read only). Design source: the current design system in `design-system/` (13-page-patterns ErrorPage, 01-writing, 10-navigation).
- Environment: isolated copy of `frontend/` under vite dev in the device VM (Chromium 141 headless, Playwright 1.65); no API, graph or scraper service was running, so every `/api` call answered 502. This audit therefore covers the failed-load state of the page; data-loaded states are covered by WQ00170 (e2e rebuild against the live stack).

## Deviations

| ID | Rule and card | What is wrong | File:line | Matrix occurrences |
|---|---|---|---|---|
| N1 | 13-page-patterns ErrorPage: "The in-app 404 uses the same words inside the shell": `title-l` "Page not found", one sentence "Check the address or go to Home.", a plain link to `/` | The title is "There is no page here" (the AppHeader says "Page not found"), and the body is a sentence plus a two-item list instead of the one sentence | `ModulePages.tsx:62-67` | all 12 views |
| G1 | shared | Header pill "Live" with the API down | `AppShell.tsx:158-160` | all 12 views |

## Group findings (Q023: one root cause per rule across /settings, /settings/:settingId, /login, /oauth/callback, /callback/:service and the not-found page)

| ID | Rule and card | Routes in this group | Shared file | Record origin |
|---|---|---|---|---|
| G1 | 07-feedback-status ConnectionStatus; 10-navigation AppHeader: the header pill must not say Live while the API refuses | /settings, /settings/:settingId, /login, not found (the OAuth return pages have no shell) | `frontend/src/shell/AppShell.tsx:158-160` | already filed as `design-check:shell:connection-pill` (DC-home.md, WQ00116); add these routes |
| O | 13-page-patterns AuthCallbackPage; 07-feedback-status ErrorState; 14-identity-icons | /oauth/callback and /callback/:service (one component) | `frontend/src/components/OAuthCallback.tsx` | new: `design-check:auth-callback:error-state` |
| S2 | 13-page-patterns SettingsPage: neutral cards | /settings and /settings/:settingId (one page file) | `frontend/src/pages/SettingsPage.tsx:1041, 1137` | new: `design-check:settings:neutral-cards` |

The G1 record is in DC-home.md; the new records of this group are in DC-settings.md, section Follow-up records, so the planner imports each once.

## What conforms

- Inside the shell; AppHeader "SongNodes: Page not found"; one h1; a plain link to `/` ("go to Home"); the requested address in mono: passed.
- 0 primary buttons; gutter 16 px at 390 and 32 px at 1440; no overflow at 390 or 1440, m or xl; no N/A or Unknown; lang en-AU: passed.

## False positives

- The 502 console errors come from the missing API stack in the device VM, not from the page.

## Checks

| Check | Result |
|---|---|
| Display matrix render, 12 views (dark, light, booth x 390, 1440 x m, xl), Chromium 141 headless from an isolated copy under vite dev, API stack not running | passed: 12 of 12 rendered, see matrix |
| axe WCAG 2.2 AA (tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) on every view | passed: 0 violations in 12 of 12 views |
| `scripts/check_design_system.py --check --strict` (whole tracked tree) | passed: exit 0 in precheck |
| `frontend/tests/e2e/design-rules.spec.ts` for this route, chromium, Playwright 1.65 | not applicable: the spec has no test for this route (SHELL_ROUTES in `tests/e2e/fixtures.ts:30`) |
| Data-loaded states (stamp, populated lists, refresh-failure stamp) | not run: needs the running API stack (WQ00170) |
| Firefox and WebKit | not run: Chromium only in the device VM |
| Print rules | not applicable: the page has no print or export action |

## Display matrix

| View (theme/width/text) | HTTP | Overflow px | h1 | Primaries in main | Skip link | N/A, Unknown | Axe WCAG 2.2 AA | Console (besides API 502) | External requests | Screenshot |
|---|---|---|---|---|---|---|---|---|---|---|
| dark/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/not-found-dark-390-m.png` |
| dark/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/not-found-dark-390-xl.png` |
| dark/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/not-found-dark-1440-m.png` |
| dark/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/not-found-dark-1440-xl.png` |
| light/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/not-found-light-390-m.png` |
| light/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/not-found-light-390-xl.png` |
| light/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/not-found-light-1440-m.png` |
| light/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/not-found-light-1440-xl.png` |
| booth/390/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/not-found-booth-390-m.png` |
| booth/390/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/not-found-booth-390-xl.png` |
| booth/1440/m | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/not-found-booth-1440-m.png` |
| booth/1440/xl | 200 | 0 | 1 | 0 | yes | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/not-found-booth-1440-xl.png` |

## Follow-up records

The N1 record is in DC-settings.md, section Follow-up records.
