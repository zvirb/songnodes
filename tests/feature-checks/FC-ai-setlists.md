# FC-ai-setlists: AI setlists import page at /sources/import (WQ00147)

Outcome: the page works as P3, NV1, SEC6A/SEC6B and AK1 ask (9 tests passed); 2 test.fixme: the "Add keys in Settings" link lands on "Setting not found", and every visit logs a React nesting error. Nothing for Markus; one fix record below for the planner.

Run: Opus-19-20261205-1120 (Opus :19 scheduled run), Sat 5 Dec 2026. Claimed with WQ00156 and WQ00161 (Q023): one Vite dev server and one Chromium session for both specs.

How it ran: isolated copy of `frontend/` in the device VM, Vite dev server, Playwright, Chromium headless shell, project `chromium`, 1440x900. API answers come from test fixtures through `page.route` inside the spec; no source file changed. The spec overrides the shared console-error fixture to set aside two known lines (the nested-`<p>` warning, which has its own fixme test, and Chromium's "Failed to load resource" line for the 401, 429 and 500 answers the tests return on purpose); every other console or page error still fails a test.

## Criteria and tests

| Brief | Acceptance criterion | Test | Result |
| --- | --- | --- | --- |
| P3, NV1 | Sources shows "Import a tracklist with AI"; it opens /sources/import with Sources current in the drawer | 'Sources links to the import page ...' | passed |
| NV1 | Home: Sources card names imports and AI setlists; Pipeline card has true text, no "not connected" | 'Home: the Sources card names ...' | passed |
| P3 | Prompt built from the parameters, excluding catalog setlists | 'the prompt carries the parameters ...' | passed |
| AK1 (5), P3 | Paste, review, dedupe against the catalog; a setlist counts as created only on 2xx; failed ones kept for retry and left out of the ledger | 'a pasted answer is reviewed ...' | passed |
| P3 | A malformed answer shows the validation errors, no review | 'a malformed answer shows ...' | passed |
| SEC6A, SEC6B, AK1 (4) | AI calls go to /api/v1/ai/complete only; preferred provider first; Gemini sends web_search; no key in the request; no provider host contacted | 'Use API starts with the preferred provider ...' | passed |
| AK1 (4) | Proxy errors become plain en-AU messages pointing to Settings | 'proxy errors become plain messages ...' | passed |
| AK1 (4) | No key configured: the page says so and points to Settings | 'with no provider key saved ...' | passed |
| AK1 (4) | The Settings link opens a page where a key can be saved | 'AK1: "Add keys in Settings" opens ...' | test.fixme: /settings/api-keys is not a setting (AISetlistsPage.tsx:255) |
| AGENTS.md (zero console errors) | The page loads without console errors | 'the page loads without console errors ...' | test.fixme: `<p>` inside ConfirmDialog's `<p>` (AISetlistsPage.tsx:392, components/ds/index.tsx:1313) |
| LY1 | Every `sn-*` class on the reviewed page is defined by the design-system stylesheets | 'every sn-* class on the reviewed page ...' | passed |

## Checks

1. Spec: 9 passed, 2 skipped (test.fixme), 0 failed, Chromium.
2. Each fixme test run un-skipped once: both failed for the stated reason ("Services: Setting not found"; 29-line nesting error).
3. oxlint (type-aware) on the spec: 0 warnings, 0 errors. tsc strict on the spec: passed.
4. Not run: the live stack and a real provider answer (the e2e rebuild task WQ00170 re-runs the spec), Firefox, WebKit.

Separately: the setlist checkboxes in the review list have no accessible name (AISetlistsPage.tsx:333; the DJ and event text is a sibling span, not a label). Included in the fix record below.

## Ready-to-import fix records (for the planner; this run added no tasks)

```json
[
  {
    "origin": "Opus-19-20261205-1120:FC-ai-setlists:page-fixes",
    "type": "fix",
    "priority": 2,
    "role": "frontend",
    "description": "AI setlists page (/sources/import), three small fixes in one file: (1) the 'Add keys in Settings' link (AISetlistsPage.tsx:255) points to /settings/api-keys, which is not a setting and shows 'Setting not found'; (2) the import confirmation passes <p className=\"body\"> into ConfirmDialog, which already wraps children in <p> (AISetlistsPage.tsx:392, components/ds/index.tsx:1313), so React logs a nesting error on every visit; (3) the review-list setlist checkboxes have no accessible name (AISetlistsPage.tsx:333).",
    "resources": [
      "file:frontend/src/features/aiSetlists/AISetlistsPage.tsx"
    ],
    "dependencies": [],
    "source": "FC-ai-setlists (WQ00147), Opus :19 run Sat 5 Dec 2026",
    "criteria": [
      "Un-skip 'AK1: \"Add keys in Settings\" opens a page where an AI key can be saved' and 'the page loads without console errors (no <p> inside the confirmation <p>)' in frontend/tests/e2e/features/ai-setlists.spec.ts; both pass in Chromium",
      "Each review-list checkbox is named by its setlist (getByRole('checkbox', { name: /Fixture DJ @ Fixture Festival/ }) finds it)",
      "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not"
    ]
  }
]
```
