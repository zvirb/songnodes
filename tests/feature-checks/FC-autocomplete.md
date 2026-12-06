# Feature check: lexicon autocomplete (UX3, UX4, UX5, UX6) - WQ00136

Outcome: every criterion checked passes in Chromium (8 tests); no follow-up. Next for Markus: nothing.

Spec: `frontend/tests/e2e/features/autocomplete.spec.ts`. Builder Opus-49-20261205-0900, Sat 5 Dec 2026 Melbourne.

## Results

| Criterion (brief) | Test | Result |
|---|---|---|
| UX4 combobox semantics (aria-autocomplete list, aria-expanded, aria-controls -> listbox) | '/' focuses the field ... | passed |
| UX5 '/' focuses the crate field; prefix suggests the artist with 'Artist · count' (UX3 prefix completion) | '/' focuses the field ... | passed |
| UX4 ArrowDown sets aria-activedescendant and aria-selected; Enter selects and closes; UX5 the crate filters; recent saved (`sn-recent-library-crate`) | ArrowDown marks the active option ... | passed |
| UX5 choosing the artist filters to that artist's tracks; Clear search restores all | choosing the artist filters ... | passed |
| UX4 'Recent searches' group on focus; Escape closes and keeps focus | recent searches show on focus ... | passed |
| No results state: a prefix with no match opens no popup; the crate shows its empty state | a prefix with no match ... | passed |
| Popup holds only option groups (no stray text) with no recent searches | the popup holds only option groups ... | passed (guards AutocompleteSearchField.tsx:276) |
| UX6 Start track suggests 'Artist – Title' with 'key · BPM' meta and sets the start point | typing in Start track ... | passed |
| UX6 End track by keyboard (ArrowDown, Enter) sets the end point | End track suggests by keyboard ... | passed |

## Notes

- The pathfinder routes only tracks with a key and the checked-in library fixture has none, so the UX6 block answers library search with the same fixture plus key 8A and 124 BPM, labelled test data in the spec. The page itself says '294 tracks excluded due to missing keys' on the plain fixture: correct behaviour, not a finding.
- UX3 Camelot vocabulary and ranking weights are unit-level (`src/utils/lexiconTrie.test.ts`); the UI check covers prefix completion and kind/count meta only.

## Checks

| Check | Result |
|---|---|
| `npx playwright test <spec> --project=chromium` (Playwright 1.65, Chromium headless shell 158) from an isolated copy under `vite` dev on 127.0.0.1:5174, API answered by page.route fixtures (no API stack in the device VM) | passed: 8 passed (evidence run-a.txt) |
| `npx oxlint tests/e2e/features` | passed: 0 warnings, 0 errors |
| `tsc --noEmit` of the five specs (module esnext, bundler resolution, types node) | passed: exit 0 |
| precheck (`scripts/check_design_system.py --check --strict`, tsc of frontend) | see the stage note |
| Live stack run (real API, real data) | not run: needs the running stack; the e2e rebuild task WQ00172 re-runs this spec |
| Firefox, WebKit | not run: Chromium only in the device VM |
