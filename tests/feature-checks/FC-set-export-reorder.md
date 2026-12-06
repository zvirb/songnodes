# FC-set-export-reorder: set exporters, export dialog and keyboard reorder (WQ00142)

Outcome: SB2's export dialog shows the summary first and downloads M3U8 in play order, and SB3's keyboard move up/down updates the transition verdicts (4 tests passed); 1 test.fixme: the Rekordbox XML is not in rekordbox's import layout. Nothing for Markus.

Run: Opus-19-20261205-0920 (Opus :19 scheduled run), Sat 5 Dec 2026. Claimed with WQ00138, WQ00140, WQ00142, WQ00143, WQ00144 (Q023): one Vite dev server and one Chromium session for all five specs.

How it ran: isolated copy of `frontend/` in the device VM, Vite dev server, Playwright 1.65, Chromium (headless shell 158), project `chromium`, viewport 1440x900, the shared console-error fixture (`tests/e2e/fixtures.ts`) on every test except the one named below. API answers come from test fixtures through `page.route` (the stateful `tests/e2e/libraryApi.ts` plus fixtures inside the spec); no source file changed. The e2e rebuild task re-runs the spec against the live stack.

## Criteria and tests

| Brief | Acceptance criterion | Test | Result |
| --- | --- | --- | --- |
| SB2 | On /sets, export a set as M3U8 and see the summary first | frontend/tests/e2e/features/set-export-reorder.spec.ts: 'Export opens the dialog with the missing-metadata summary first ...' | passed |
| SB1, SB2 | M3U8 download in play order | frontend/tests/e2e/features/set-export-reorder.spec.ts: 'downloads the set as M3U8 in play order' | passed |
| SB1, SB2 | Rekordbox XML (and CSV, JSON) chosen in the dialog change filename and preview | frontend/tests/e2e/features/set-export-reorder.spec.ts: 'Rekordbox XML, CSV and JSON formats change filename and preview' | passed |
| SB1 | Rekordbox XML imports into rekordbox (DJ_PLAYLISTS root, COLLECTION Entries, PLAYLISTS tree) | frontend/tests/e2e/features/set-export-reorder.spec.ts: 'SB1: Rekordbox XML uses the rekordbox import layout' | test.fixme: root is <djmds> |
| SB1 | TIDAL id list | not in the dialog (pure function only); covered by exporters.test.ts | not applicable in a browser |
| SB3 | Move a track up with the keyboard; the transition verdicts update | frontend/tests/e2e/features/set-export-reorder.spec.ts: 'Move up with the keyboard swaps the slots and the transition verdict updates' (Enter and Space; 'key clash' to '+1 key') | passed |

## Checks

1. Spec: 4 passed, 1 skipped (test.fixme), 0 failed, Chromium.
2. The fixme test run un-skipped once: failed as stated (no DJ_PLAYLISTS root).
3. oxlint (type-aware) and tsc strict on the spec: passed.
4. Import of the XML into rekordbox itself: not run (no rekordbox here).
5. Live stack, Firefox, WebKit: not run.

## Ready-to-import fix records (for the planner; this run added no tasks)

```json
[
  {
    "origin": "Opus-19-20261205-0920:FC-set-export-reorder:rekordbox-layout",
    "type": "fix",
    "priority": 2,
    "role": "frontend",
    "description": "The Rekordbox XML export is not in rekordbox's import layout: exporters.ts:48-50 writes a <djmds> root and <COLLECTION ENTRIES=...>. rekordbox imports <DJ_PLAYLISTS Version=\"1.0.0\"> with <PRODUCT>, <COLLECTION Entries=\"n\">, TRACK Location URIs (unknown kept unknown, never invented) and a <PLAYLISTS><NODE Type=\"0\" Name=\"ROOT\"> tree holding the set as a playlist in play order.",
    "resources": [
      "file:frontend/src/features/setBuilder/exporters.ts",
      "file:frontend/src/features/setBuilder/exporters.test.ts"
    ],
    "dependencies": [],
    "source": "FC-set-export-reorder (WQ00142), Opus :19 run Sat 5 Dec 2026",
    "criteria": [
      "exportRekordbox writes the DJ_PLAYLISTS layout; its golden output in exporters.test.ts is updated",
      "Un-skip 'SB1: Rekordbox XML uses the rekordbox import layout' in frontend/tests/e2e/features/set-export-reorder.spec.ts; it passes in Chromium",
      "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not"
    ]
  }
]
```
