# Feature check: crate keyboard navigation (FL1, FL5) - WQ00139

Outcome: every criterion checked passes in Chromium (6 tests); no follow-up. Next for Markus: nothing.

Spec: `frontend/tests/e2e/features/keyboard-nav.spec.ts`. Builder Opus-49-20261205-0900, Sat 5 Dec 2026 Melbourne.

## Results

| Criterion (brief) | Test | Result |
|---|---|---|
| FL1/FL5 table box focusable (tabindex 0, data-keyboard) and names its shortcuts | the table box is focusable ... | passed |
| FL5 Done-when: J three times marks the third row (data-active, one row only), focus outline, live region '3 of N: Artist – Title' | J three times ... | passed |
| FL1 K and ArrowUp move up, ArrowDown down, top row clamped | K and ArrowUp ... | passed |
| FL1 keys ignored with Ctrl held and inside the search field | typing in the search field or holding Ctrl ... | passed |
| FL5 't' presses the active row's own target button; it shows 'In target tracks' and posts /api/v1/target-tracks | 't' presses ... | passed |
| FL5 'a' adds the active track to the set draft with a toast | 'a' adds ... | passed |

## Notes

- N in the announcement is the number of rows the table shows (150 of 294 with the fixture, 'showing 150'), the rows J and K can reach; FL1's example '4 of 120' reads the same way. Not a finding.
- The box's aria-keyshortcuts lists 'J K ArrowDown ArrowUp Enter T A Space'; Space presses the row's preview button when one is enabled (LibraryPage.tsx:203).

## Checks

| Check | Result |
|---|---|
| `npx playwright test <spec> --project=chromium` (Playwright 1.65, Chromium headless shell 158) from an isolated copy under `vite` dev on 127.0.0.1:5174, API answered by page.route fixtures (no API stack in the device VM) | passed: 6 passed (evidence run-b.txt) |
| `npx oxlint tests/e2e/features` | passed: 0 warnings, 0 errors |
| `tsc --noEmit` of the five specs (module esnext, bundler resolution, types node) | passed: exit 0 |
| precheck (`scripts/check_design_system.py --check --strict`, tsc of frontend) | see the stage note |
| Live stack run (real API, real data) | not run: needs the running stack; the e2e rebuild task WQ00172 re-runs this spec |
| Firefox, WebKit | not run: Chromium only in the device VM |
