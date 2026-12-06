# FC-queue-applied-fixes: the 110 applied queue fixes hold in a real browser (WQ00157)

Outcome: every rule fixed by WQ00001-WQ00110 holds on every route its tasks named, at 390px and 1440px: 37 tests passed, 0 fixme, 0 failed. Nothing for Markus. No fix record.

Run: Opus-04-20261205-1206 (Opus :04 scheduled run), Sat 5 Dec 2026. Claimed with WQ00154 and WQ00162 (Q023): one Vite dev server and one Chromium session.

How it ran: isolated copy of `frontend/` in the device VM, Vite dev server, Playwright, Chromium headless shell, project `chromium`, viewports 390x900 and 1440x900 (the audit's widths). Every `/api/` call answers an empty list from a test fixture through `page.route`; /library and /track/:id also use the shared library fixture (tests/e2e/libraryApi.ts) so rows are drawn. No source file changed. Checks mirror frontend/scripts/design-system-audit.mjs (inspectPage and its header-scroll step) and axe-core with only the rules those tasks fixed.

## What the 110 tasks fixed, and the test for each

| Rule (tasks) | Routes | Test | Result |
| --- | --- | --- | --- |
| header-scroll (52) | /, /harmony, /library, /library/buy, /library/review, /login, /pipeline, /pipeline/runs, /sets, /settings, /sources, /sources/import, /sources/targets | per route and width: scroll 500px, AppHeader top within 1px | passed (26 cases) |
| header (11) | /graph, /harmony, /library, /login, /pipeline, /sets, /settings, /sources/import | one visible `header.sn-app-header` | passed |
| heading (13) | the shell routes above, /oauth/callback, /callback/spotify | one visible `main h1` | passed |
| skip-link (11) | /graph, /harmony, /library, /login, /pipeline, /sets, /settings, /sources/import | `a.sn-skip[href="#main"]` present | passed |
| connection (4) and WQ00001 follow-up | /, /paths, /sources | `.sn-pill.sn-app-header__conn` with `data-status` in the header | passed (all 15 shell routes) |
| tools (4) | /, /paths, /sources, /sources/targets | More actions button in the header | passed (all 15 shell routes) |
| Suspense busy state (1) | lazy routes | `main#main[aria-busy="true"]` gone once loaded | passed |
| axe target-size (3) | /library at 390px | axe `target-size` with fixture rows drawn | passed, 0 violations |
| axe scrollable-region-focusable (1) | /track/:id at 390px | every `.sn-tablebox` has tabindex 0; axe rule clean | passed |
| axe aria-prohibited-attr (1) | /oauth/callback (and /callback/spotify) | axe rule clean | passed, both widths |
| console 401 on /login (2) | /login | no `/api/v1/auth/me` request with no session, no console error | passed |

The shared zero-console-error check also ran on every test and passed.

## Notes
- header-scroll: with fixture data most pages are shorter than 500px, so the test adds a 1200px spacer inside main before scrolling (the live audit scrolled real content). Sanity check that the measurement bites: with the AppHeader forced to `position: static`, the same measurement reads -500px (the original finding); as built it reads 0.
- /sources/import logs React's nested <p> warning. It is already filed by WQ00147 (fix record in FC-ai-setlists.md) and is not one of the 110 fixes, so only that line, on that route, is set aside; any other console error still fails.
- /sources redirects to /sources/targets; both were checked.
- The AuthContext guard for jsdom mocks (the 110th task) is a unit-test fix, not a browser behaviour; LoginPage.test.tsx covers it.
- "No concrete example" tasks (/tracks/:id, /settings/:settingId, /callback/:service, *) were coverage notes, not fixes; /track/:id stands for the track page.
- Not run: the live stack (WQ00170 and WQ00172 re-run this spec), the audit's light and booth themes and XL text size, Firefox, WebKit.

## Fix records for the planner
None.
