# Design check: OAuth return page (`/callback/:service`, checked as `/callback/tidal` with no parameters)

3 deviations in the shared `OAuthCallback` component (raw failure text, missing icon, no centred card); axe clean in all 12 views. Nothing for Markus; one record for both callback routes in DC-settings.md.

- Task: WQ00132 (group WQ00128-WQ00134, Q023), builder Opus-04-20261205-0829, Sat 5 Dec 2026, Melbourne.
- Page source: `frontend/src/components/OAuthCallback.tsx` (routes `App.tsx:32-34`) (read only). Design source: the current design system in `design-system/` (13-page-patterns AuthCallbackPage, 07-feedback-status, 14-identity-icons, 01-writing).
- Environment: isolated copy of `frontend/` under vite dev in the device VM (Chromium 141 headless, Playwright 1.65); no API, graph or scraper service was running, so every `/api` call answered 502. This audit therefore covers the failed-load state of the page; data-loaded states are covered by WQ00170 (e2e rebuild against the live stack).

## Deviations

| ID | Rule and card | What is wrong | File:line | Matrix occurrences |
|---|---|---|---|---|
| O1 | 13-page-patterns AuthCallbackPage ("On failure `ErrorState`: what happened ... Never show raw codes or tokens"); 07-feedback-status ErrorState | The failure says "Missing required OAuth parameters" and other messages pass provider codes and exception text through ("Authentication failed: <error>", "OAuth state mismatch or invalid nonce (potential CSRF attack)."), not what happened in plain words and what to do; it does not name the service | `OAuthCallback.tsx:189, 214, 245, 393` | all 12 views |
| O2 | 14-identity-icons: only names in the icon set | The error icon is `SnIcon name="alert-triangle"`, which the icon set does not have (it has `triangle-alert`), so a fallback question-mark glyph is drawn | `OAuthCallback.tsx:425` | all 12 views |
| O3 | 13-page-patterns AuthCallbackPage: a centred `Card` | The failure is a bare `sn-error-state` panel at the top left of an empty page, not inside the centred card the processing and success states use | `OAuthCallback.tsx:423-436` (card at 439) | all 12 views |

## Group findings (Q023: one root cause per rule across /settings, /settings/:settingId, /login, /oauth/callback, /callback/:service and the not-found page)

| ID | Rule and card | Routes in this group | Shared file | Record origin |
|---|---|---|---|---|
| G1 | 07-feedback-status ConnectionStatus; 10-navigation AppHeader: the header pill must not say Live while the API refuses | /settings, /settings/:settingId, /login, not found (the OAuth return pages have no shell) | `frontend/src/shell/AppShell.tsx:158-160` | already filed as `design-check:shell:connection-pill` (DC-home.md, WQ00116); add these routes |
| O | 13-page-patterns AuthCallbackPage; 07-feedback-status ErrorState; 14-identity-icons | /oauth/callback and /callback/:service (one component) | `frontend/src/components/OAuthCallback.tsx` | new: `design-check:auth-callback:error-state` |
| S2 | 13-page-patterns SettingsPage: neutral cards | /settings and /settings/:settingId (one page file) | `frontend/src/pages/SettingsPage.tsx:1041, 1137` | new: `design-check:settings:neutral-cards` |

The G1 record is in DC-home.md; the new records of this group are in DC-settings.md, section Follow-up records, so the planner imports each once.

## What conforms

- No shell, as the AuthCallbackPage pattern says; `main#main`; one h1 "Authentication failed"; one primary "Try again" that restarts the flow: passed.
- The error panel has `role="alert"`; no overflow at 390 or 1440, m or xl; no N/A or Unknown; lang en-AU; no external request: passed.

## False positives

- No skip link and no AppHeader: correct for this pattern ("No shell").
- Only the failure state was reachable without a provider round trip; the processing (`StagedProgress`) and success states were not rendered (not run: needs a real Spotify or TIDAL redirect).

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
| dark/390/m | 200 | 0 | 1 | 1 | no | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/service-callback-dark-390-m.png` |
| dark/390/xl | 200 | 0 | 1 | 1 | no | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/service-callback-dark-390-xl.png` |
| dark/1440/m | 200 | 0 | 1 | 1 | no | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/service-callback-dark-1440-m.png` |
| dark/1440/xl | 200 | 0 | 1 | 1 | no | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/service-callback-dark-1440-xl.png` |
| light/390/m | 200 | 0 | 1 | 1 | no | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/service-callback-light-390-m.png` |
| light/390/xl | 200 | 0 | 1 | 1 | no | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/service-callback-light-390-xl.png` |
| light/1440/m | 200 | 0 | 1 | 1 | no | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/service-callback-light-1440-m.png` |
| light/1440/xl | 200 | 0 | 1 | 1 | no | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/service-callback-light-1440-xl.png` |
| booth/390/m | 200 | 0 | 1 | 1 | no | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/service-callback-booth-390-m.png` |
| booth/390/xl | 200 | 0 | 1 | 1 | no | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/service-callback-booth-390-xl.png` |
| booth/1440/m | 200 | 0 | 1 | 1 | no | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/service-callback-booth-1440-m.png` |
| booth/1440/xl | 200 | 0 | 1 | 1 | no | none | pass, 0 violations | none | 0 | `plan/agent-queue/reports/Opus-04-20261205-0829/evidence/service-callback-booth-1440-xl.png` |

## Follow-up records

One record covers both callback routes (same component): `design-check:auth-callback:error-state` in DC-settings.md, section Follow-up records.
