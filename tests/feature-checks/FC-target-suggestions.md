# FC-target-suggestions: target suggestions deck, crate discovery banner, add a library track to targets (WQ00138)

Outcome: TG1 to TG4 and FE9 work as their briefs ask (6 tests passed); 2 test.fixme for one defect: each track is posted to /api/v1/target-tracks twice, so /sources/targets lists it twice. Nothing for Markus.

Run: Opus-19-20261205-0920 (Opus :19 scheduled run), Sat 5 Dec 2026. Claimed with WQ00138, WQ00140, WQ00142, WQ00143, WQ00144 (Q023): one Vite dev server and one Chromium session for all five specs.

How it ran: isolated copy of `frontend/` in the device VM, Vite dev server, Playwright 1.65, Chromium (headless shell 158), project `chromium`, viewport 1440x900, the shared console-error fixture (`tests/e2e/fixtures.ts`) on every test except the one named below. API answers come from test fixtures through `page.route` (the stateful `tests/e2e/libraryApi.ts` plus fixtures inside the spec); no source file changed. The e2e rebuild task re-runs the spec against the live stack.

## Criteria and tests

| Brief | Acceptance criterion | Test | Result |
| --- | --- | --- | --- |
| TG1, TG2 | GET /api/v1/target-tracks/suggestions returns suggestions with a rationale; the hook loads them on mount | frontend/tests/e2e/features/target-suggestions.spec.ts: 'suggestions show title, artist and rationale' | passed |
| TG3 | Suggested tracks appear in the deck on /sources/targets | same test | passed |
| TG3 | '+ Add' (now 'Add to targets') moves the track into the target table | frontend/tests/e2e/features/target-suggestions.spec.ts: 'Add to targets posts the track and moves it into the target table' | passed |
| TG2 | Dismissed suggestions stay hidden (sn-dismissed-suggestions) | frontend/tests/e2e/features/target-suggestions.spec.ts: 'Dismiss hides a suggestion and keeps it hidden after a reload' | passed |
| TG3 | No suggestions: no deck | frontend/tests/e2e/features/target-suggestions.spec.ts: 'no suggestions: the deck is not shown' | passed |
| TG4 | /library with un-targeted tracks: banner appears; its action targets them and updates coverage | frontend/tests/e2e/features/target-suggestions.spec.ts: 'banner counts un-targeted tracks ...' (294 to 289 after 5 targeted) | passed |
| TG4 | Each targeted track is posted once | frontend/tests/e2e/features/target-suggestions.spec.ts: 'the banner action posts each of the five tracks once' | test.fixme: 10 POSTs for 5 tracks |
| FE9 | Click the row button: the track appears in /sources/targets | frontend/tests/e2e/features/target-suggestions.spec.ts: 'row action posts the track, shows it as targeted, ...' | passed |
| FE9 | The track is posted once and listed once | frontend/tests/e2e/features/target-suggestions.spec.ts: 'FE9: the row action posts the track once' | test.fixme: 2 POSTs, listed twice |

## Checks

1. Spec: 6 passed, 2 skipped (test.fixme), 0 failed, Chromium (log in the run report).
2. The two fixme tests were also run un-skipped once to confirm they fail for the stated reason: failed (10 and 2 POSTs).
3. oxlint (type-aware) on the spec: 0 warnings, 0 errors. tsc strict on the spec: passed.
4. Precheck (design-system strict check, tsc on frontend): see the run report.
5. Live stack, Firefox, WebKit: not run (no Docker or other browsers in the device VM).

## Ready-to-import fix records (for the planner; this run added no tasks)

```json
[
  {
    "origin": "Opus-19-20261205-0920:FC-target-suggestions:double-post",
    "type": "fix",
    "priority": 2,
    "role": "frontend",
    "description": "Targeting a library track posts it to /api/v1/target-tracks twice: TargetActionButton.tsx:45 and DiscoveryBanner.tsx:42 post the track themselves and also call useUnifiedTracks().setTrackAsTarget (TargetActionButton.tsx:38, DiscoveryBanner.tsx:37), whose syncTargetTrack (hooks/useUnifiedTracks.ts:156, services/trackSyncAdapter.ts:43) posts it again with different search_terms. /sources/targets then lists the track twice.",
    "resources": [
      "file:frontend/src/features/musicLibrary/targetAction/TargetActionButton.tsx",
      "file:frontend/src/features/musicLibrary/targetAction/DiscoveryBanner.tsx"
    ],
    "dependencies": [],
    "source": "FC-target-suggestions (WQ00138), Opus :19 run Sat 5 Dec 2026",
    "criteria": [
      "One POST per track from the row action and from the banner action",
      "Un-skip the two test.fixme tests in frontend/tests/e2e/features/target-suggestions.spec.ts ('posts each of the five tracks once', 'the row action posts the track once'); both pass in Chromium",
      "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not"
    ]
  }
]
```
