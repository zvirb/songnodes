# Feature check: instant audio preview strip (FL4) and key and BPM coverage (AA2)

Outcome: FL4 and AA2 hold on the production build: 9 of 9 checks passed in Chromium. Nothing for Markus.
Separately: in the dev server (React StrictMode) a row's preview never starts and stays on its spinner; one fix record below for the planner.

Task: WQ00141. Spec: `frontend/tests/e2e/features/audio-preview.spec.ts`. Briefs: plan/agents/FL4_instant_audio_preview_strip.md, plan/agents/AA2_deezer_preview_analysis.md.

## Results (Chromium, production build served by `vite preview`, 1440x900, test data)

| # | Check | Brief | Result |
|---|---|---|---|
| 1 | Rows show a paused strip, 0:00 / 0:30, at most 32 px high, and make no preview request before play | FL4 Do 1, PV2 lazy lookup | passed |
| 2 | Play fetches the clip, plays it (Pause label, aria-pressed true, time moves); pause stops it | FL4 Do 1 | passed |
| 3 | Only one preview plays at a time across the page | FL4 Do 3 | passed |
| 4 | Deezer has no clip: "No preview", disabled, named "No preview for ..." | FL4 Do 2 | passed |
| 5 | A clip the browser cannot decode ends in the quiet unavailable state | FL4 Do 2 | passed |
| 6 | A playing row that leaves the list (unmount) stops its audio | FL4 Do 2 | passed |
| 7 | A failed lookup (502) is "No preview" with the server's cause in the tooltip; no other console error | FL4 Do 2 | passed |
| 8 | "Have key and BPM" counts tracks with both values from the library data (3 of 294, 1%) | AA2 Done when | passed |
| 9 | With no analysed tracks the figure is an honest 0% (0 of 294) | AA2, AGENTS.md rule 8 | passed |

Not checked here: AA2's server side (the recurring audio_analysis job, Deezer clip download, evidence and consensus) needs the stack; it is covered by its pytest files and by the e2e rebuild task re-running this spec against the live stack.

## Finding (dev server only)

| Id | What happens | File:line | Fix record |
|---|---|---|---|
| FL4-STRICT | Under `npm run dev` (React.StrictMode in src/main.tsx) pressing play on a library row leaves the strip on "loading" for good. StrictMode re-runs effects on mount: LibraryRowPreview's effect clicks the player (play starts), then the simulated unmount runs MiniAudioPreview's cleanup, which pauses and tears down the Audio; play() rejects with AbortError, which the catch ignores, so the state is never reset. The production build does not double-run effects, so the live page works (check 2 passed there). Evidence: the same check 2 run against the dev server fails with "Expected: playing, Received: loading". | frontend/src/components/ds/MiniAudioPreview.tsx:86-90 and 118; frontend/src/features/musicLibrary/components/LibraryRowPreview.tsx:50-55 | `{"origin": "feature-check:FC-audio-preview:FL4-STRICT", "role": "frontend", "resources": ["file:frontend/src/components/ds/MiniAudioPreview.tsx", "file:frontend/src/features/musicLibrary/components/LibraryRowPreview.tsx"], "description": "Library row preview stays on its spinner in the dev server: an AbortError from play() leaves MiniAudioPreview in 'loading' after StrictMode's effect re-run tears the Audio down", "criteria": ["On AbortError the strip returns to 'paused' (never stays 'loading'); a play started from LibraryRowPreview survives StrictMode's effect re-run or is restarted once", "frontend/tests/e2e/features/audio-preview.spec.ts 'play fetches the clip and plays it; pause stops it' passes against `npm run dev` as well as the production build", "MiniAudioPreview unit tests pass; precheck passes; record every check run and 'not run' for any that was not"]}` |

## How this was checked

- Isolated copy of frontend/ under the device VM's /tmp, dependencies linked read-only; `vite build` then `vite preview` on 127.0.0.1; Playwright from frontend/node_modules with Chromium 158 (headless shell).
- Data: test data. The library API answers from frontend/tests/e2e/data/library.fixture.json (294 tracks, test data, via tests/e2e/libraryApi.ts); the preview lookup and a 4-second silent WAV come from page.route in the spec; attributions and target tracks answer empty lists. No mock data in source.
- Every test fails on any console error (tests/e2e/fixtures.ts), except check 7, which allows only the expected 502 resource line.
- Not run: Firefox and WebKit (not installed in the device VM), the live stack (e2e rebuild task), dark theme and 390 px (no route change; Q031 does not apply).
