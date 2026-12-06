# FC-send-to-tidal: Send to TIDAL, track-level TIDAL ids, no set-level flag (WQ00144)

Outcome: TX1's send works as its brief asks and TX1C's flag is gone (3 tests passed); 1 test.fixme: the dialog's confirmation and error toasts are never shown. Nothing for Markus.

Run: Opus-19-20261205-0920 (Opus :19 scheduled run), Sat 5 Dec 2026. Claimed with WQ00138, WQ00140, WQ00142, WQ00143, WQ00144 (Q023): one Vite dev server and one Chromium session for all five specs.

How it ran: isolated copy of `frontend/` in the device VM, Vite dev server, Playwright 1.65, Chromium (headless shell 158), project `chromium`, viewport 1440x900, the shared console-error fixture (`tests/e2e/fixtures.ts`) on every test except the one named below. API answers come from test fixtures through `page.route` (the stateful `tests/e2e/libraryApi.ts` plus fixtures inside the spec); no source file changed. The e2e rebuild task re-runs the spec against the live stack.

## Criteria and tests

| Brief | Acceptance criterion | Test | Result |
| --- | --- | --- | --- |
| TX1 | Send to TIDAL is available once the set is saved | frontend/tests/e2e/features/send-to-tidal.spec.ts: every test (disabled before Save set, enabled after) | passed |
| TX1 | New playlist named '<today> · <set name>' (middle dot), note as description, tracks in set order | frontend/tests/e2e/features/send-to-tidal.spec.ts: 'sends a new playlist named ...' | passed |
| TX1 | Unmatched tracks are listed in the dialog | frontend/tests/e2e/features/send-to-tidal.spec.ts: 'unmatched tracks are listed in the dialog after sending' | passed |
| TX1 | The result is shown: confirmation with an Open link, or the error | frontend/tests/e2e/features/send-to-tidal.spec.ts: 'TX1: the result is announced ...' | test.fixme: no toast is ever rendered |
| TX1C | No set-level tidal flag in the saved set (server and this device); Send to TIDAL still works; no weekly-run switch | frontend/tests/e2e/features/send-to-tidal.spec.ts: 'each sent track carries its own TIDAL id; the set and the saved copy carry no tidal flag' | passed |
| TV1 | Track-level TIDAL ids; the page calls only the SongNodes API, never a TIDAL host | same test (no request to *.tidal.com) | passed; the real playlist in a signed-in TIDAL account: not run |

## Checks

1. Spec: 3 passed, 1 skipped (test.fixme), 0 failed, Chromium.
2. The fixme test run un-skipped once: failed as stated (no 'Playlist created in TIDAL').
3. oxlint (type-aware) and tsc strict on the spec: passed.
4. TV1 backend (official API v2, OAuth token, `git grep api.tidal.com services/rest_api`): not run (backend role).
5. Live stack with a signed-in TIDAL account, Firefox, WebKit: not run.

## Ready-to-import fix records (for the planner; this run added no tasks)

```json
[
  {
    "origin": "Opus-19-20261205-0920:FC-send-to-tidal:toasts",
    "type": "fix",
    "priority": 2,
    "role": "frontend",
    "description": "The Send to TIDAL dialog never shows its result: SendToTidalDialog.tsx:17 calls its own useToaster() and never renders that hook's region, so the 'Playlist created in TIDAL · Open' confirmation and the failure message are dropped; a failed send looks like nothing happened (AGENTS.md rule 8: an explicit error that names the cause).",
    "resources": [
      "file:frontend/src/features/setBuilder/SendToTidalDialog.tsx"
    ],
    "dependencies": [],
    "source": "FC-send-to-tidal (WQ00144), Opus :19 run Sat 5 Dec 2026",
    "criteria": [
      "After a send, the confirmation with the playlist's Open link is shown; after a failed send, the error is shown",
      "Un-skip 'TX1: the result is announced ...' in frontend/tests/e2e/features/send-to-tidal.spec.ts; it passes in Chromium",
      "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not"
    ]
  }
]
```
