# Feature check: Camelot page and move-next cards (P2, HM1)

Outcome: P2 and HM1 hold except one accessibility criterion: 6 of 7 checks passed in Chromium; the move cards' accessible names leave out the Camelot code (kept as test.fixme). Nothing for Markus; one fix record below for the planner.

Task: WQ00146. Spec: `frontend/tests/e2e/features/harmony.spec.ts`. Briefs: plan/agents/P2_harmony_page.md, plan/agents/HM1_key_mood_move_next.md.

## Results (Chromium, production build served by `vite preview`, 1440x900, test data)

| # | Check | Brief | Result |
|---|---|---|---|
| 1 | /harmony renders one page: one h1 "Camelot wheel", one wheel in the wheel card, key-less and total counts | P2 Done when | passed |
| 2 | The wheel counts the library tracks in each key (8A 3, 9A 2, 10A 2, 1B 0) | P2 | passed |
| 3 | No key picked: honest empty panel "Pick a key on the wheel to see where you can move next.", no cards | HM1 Do 2 | passed |
| 4 | Picking 8A shows six cards in order Same key 8A, Up one 9A, Down one 7A, Relative major 8B, Energy boost +2 10A, Energy lift +7 3A, each with key badge, verdict pill and track count | HM1 Do 1-2, Done when | passed |
| 5 | Clicking the 10A card moves the wheel's active key and the "Tracks in" section to 10A | HM1 Do 3 | passed |
| 6 | Tab reaches each card and Enter activates it | HM1 Done when | passed |
| 7 | Each card is named "Move to <code>, <key name>" (for example "Move to 9A, E minor") | HM1 Do 2 | failed, kept as test.fixme |

## Finding

| Id | What renders | File:line | Fix record |
|---|---|---|---|
| HM1-NAME | Cards are named "Move to E minor": the Camelot code the brief asks for is missing, so a screen-reader user hears no key code while sighted users see "9A". | frontend/src/features/camelot/MoveNext.tsx:36 | `{"origin": "feature-check:FC-harmony:HM1-NAME", "role": "frontend", "resources": ["file:frontend/src/features/camelot/MoveNext.tsx", "file:frontend/src/features/camelot/camelot.test.tsx"], "description": "Move-next cards on /harmony: accessible name 'Move to <code>, <key name>' (HM1 Do 2), e.g. 'Move to 9A, E minor'", "criteria": ["Each of the six cards for 8A is named 'Move to 8A, A minor', 'Move to 9A, E minor', ... in order", "frontend/tests/e2e/features/harmony.spec.ts: the test.fixme 'HM1: each move card is named ...' is turned into test and passes in Chromium", "camelot.test.tsx render test asserts the names; precheck passes; record every check run and 'not run' for any that was not"]}` |

Note: the page also has a second, smaller wheel in the connections panel (HarmonicSet "Show compatible keys"); P2's "one page" holds, and the checks scope to the main wheel card.

## How this was checked

- Isolated copy of frontend/ under the device VM's /tmp, dependencies linked read-only; `vite build` then `vite preview`; Playwright from frontend/node_modules, Chromium 158 (headless shell).
- Data: test data. GET /api/v1/library/search answers 13 fixture rows from the spec (keys 8A x3, 9A x2, 7A, 8B x2, 10A x2, 3A, two without key); attributions and target tracks answer empty lists. No mock data in source. Every test fails on any console error (tests/e2e/fixtures.ts).
- Not run: Firefox and WebKit (not installed in the device VM), the live stack (e2e rebuild task), dark theme and 390 px (no route change; Q031 does not apply).
