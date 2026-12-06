# FC-set-transitions-presets: Suggest next on /sets and crate filter presets (WQ00140)

Outcome: FL2's Suggest next adds a compatible track to slot 2 and FL3's presets save, apply and delete (3 tests passed); 1 test.fixme: tracks with no key are suggested as 'Key match null'. Nothing for Markus.

Run: Opus-19-20261205-0920 (Opus :19 scheduled run), Sat 5 Dec 2026. Claimed with WQ00138, WQ00140, WQ00142, WQ00143, WQ00144 (Q023): one Vite dev server and one Chromium session for all five specs.

How it ran: isolated copy of `frontend/` in the device VM, Vite dev server, Playwright 1.65, Chromium (headless shell 158), project `chromium`, viewport 1440x900, the shared console-error fixture (`tests/e2e/fixtures.ts`) on every test except the one named below. API answers come from test fixtures through `page.route` (the stateful `tests/e2e/libraryApi.ts` plus fixtures inside the spec); no source file changed. The e2e rebuild task re-runs the spec against the live stack.

## Criteria and tests

| Brief | Acceptance criterion | Test | Result |
| --- | --- | --- | --- |
| FL2 | With a track in slot 1, Suggest next lists harmonically compatible crate tracks (key clash left out) | frontend/tests/e2e/features/set-transitions-presets.spec.ts: 'lists a harmonically compatible crate track and leaves out a key clash' | passed |
| FL2 | Clicking a suggestion adds it to slot 2 | frontend/tests/e2e/features/set-transitions-presets.spec.ts: 'clicking a suggestion adds it to slot 2' | passed |
| FL2 | Only tracks with a known compatible key are listed | frontend/tests/e2e/features/set-transitions-presets.spec.ts: 'lists only tracks with a known compatible key' | test.fixme: 4 keyless tracks listed with 'Key match null' |
| FL3 | Change filters, Save current filters, name 'Warmup': chip appears; reset filters, click Warmup: state restored; delete removes it; survives reload | frontend/tests/e2e/features/set-transitions-presets.spec.ts: 'save a preset, reset the filters, apply the preset, then delete it' | passed |

## Checks

1. Spec: 3 passed, 1 skipped (test.fixme), 0 failed, Chromium.
2. The fixme test run un-skipped once: failed as stated (5 suggestions instead of 1).
3. Test data: three library tracks get a key and BPM inside the spec (8A 124, 9A 125, 3B 124); the shared fixture has none.
4. oxlint (type-aware) and tsc strict on the spec: passed.
5. Live stack, Firefox, WebKit: not run.

## Ready-to-import fix records (for the planner; this run added no tasks)

```json
[
  {
    "origin": "Opus-19-20261205-0920:FC-set-transitions-presets:keyless-suggestions",
    "type": "fix",
    "priority": 2,
    "role": "frontend",
    "description": "Suggest next on /sets lists tracks with no key as compatible: findCompatibleTracks (frontend/src/features/setBuilder/transitions.ts:39-41) accepts keyMove's 'key ?' score 0.3 for an unknown key and labels the track 'Key match null'. FL2 asks for harmonically compatible tracks only; unknown stays unknown (AGENTS.md rule 8).",
    "resources": [
      "file:frontend/src/features/setBuilder/transitions.ts",
      "file:frontend/src/features/setBuilder/transitions.test.ts"
    ],
    "dependencies": [],
    "source": "FC-set-transitions-presets (WQ00140), Opus :19 run Sat 5 Dec 2026",
    "criteria": [
      "A track with no key (or no key on the current track) is not listed as a key match and never shows 'Key match null'",
      "Un-skip 'lists only tracks with a known compatible key' in frontend/tests/e2e/features/set-transitions-presets.spec.ts; it passes in Chromium",
      "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not"
    ]
  }
]
```
