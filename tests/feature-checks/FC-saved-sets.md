# FC-saved-sets: saved sets through the per-set API (WQ00143)

Outcome: SB4 and SV1 work as their briefs ask (5 tests passed, no fixme). L3 has no browser-visible effect. Nothing for Markus.

Run: Opus-19-20261205-0920 (Opus :19 scheduled run), Sat 5 Dec 2026. Claimed with WQ00138, WQ00140, WQ00142, WQ00143, WQ00144 (Q023): one Vite dev server and one Chromium session for all five specs.

How it ran: isolated copy of `frontend/` in the device VM, Vite dev server, Playwright 1.65, Chromium (headless shell 158), project `chromium`, viewport 1440x900, the shared console-error fixture (`tests/e2e/fixtures.ts`) on every test except the one named below. API answers come from test fixtures through `page.route` (the stateful `tests/e2e/libraryApi.ts` plus fixtures inside the spec); no source file changed. The e2e rebuild task re-runs the spec against the live stack.

## Criteria and tests

| Brief | Acceptance criterion | Test | Result |
| --- | --- | --- | --- |
| SB4, SV1 | Save set creates the set once (PUT /api/v1/library/sets/0, track ids only) | frontend/tests/e2e/features/saved-sets.spec.ts: 'Save set creates the set once on the server ...' | passed |
| SV1 | Reload twice: still once; clear site data and reload: the set comes back from the database | frontend/tests/e2e/features/saved-sets.spec.ts: 'reloading twice keeps one copy; clearing this device brings the set back ...' | passed |
| SV1 | Rename and save again: still one (PUT /sets/{id}) | frontend/tests/e2e/features/saved-sets.spec.ts: 'renaming and saving again updates the same server set ...' | passed |
| SB4 | A saved set can be deleted and stays deleted after a reload | frontend/tests/e2e/features/saved-sets.spec.ts: 'deleting a saved set deletes it on the server ...' | passed |
| SV1 | API down: saved sets from this device, and the page says so | frontend/tests/e2e/features/saved-sets.spec.ts: 'SV1: with the sets API down ...' (plain Playwright test: the browser logs the refused request as a console error; uncaught page errors still fail it) | passed |
| L3 | Outbox event with a UUID aggregate id stable per set id | server-side only; tests/library_model/test_saved_sets_outbox.py | not applicable in a browser; pytest not run here |

## Checks

1. Spec: 5 passed, 0 skipped, 0 failed, Chromium.
2. oxlint (type-aware) and tsc strict on the spec: passed.
3. L3 pytest: not run (backend role; no database in the device VM).
4. Live stack (bash scripts/e2e-docker.sh sets), Firefox, WebKit: not run.

Separately (not a criterion, not filed): the delete confirmation says "This removes the saved set from this device" (SetBuilderPage.tsx:668) although it also deletes the server copy; listed for the planner to word-check.

## Ready-to-import fix records (for the planner; this run added no tasks)

None: every criterion passed.
