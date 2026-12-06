# FC-settings-auth: settings cards by kind, AI keys on the server, the API token from the UI (WQ00156)

Outcome: ST1 and AK1 work as their briefs ask (10 tests passed); 1 test.fixme: when the server asks for its API token, the service keys page claims there are no requirements. Markus: one question below (the UI never sends SONGNODES_API_TOKEN). One fix record for the planner.

Run: Opus-19-20261205-1120 (Opus :19 scheduled run), Sat 5 Dec 2026. Claimed with WQ00147 and WQ00161 (Q023): one Vite dev server and one Chromium session.

How it ran: isolated copy of `frontend/` in the device VM, Vite dev server, Playwright, Chromium headless shell, project `chromium`, 1440x900. API answers come from test fixtures through `page.route`; no source file changed. The shared console-error fixture is overridden only to set aside Chromium's "Failed to load resource" line for the 401 and 500 answers the tests return on purpose.

## Criteria and tests

| Brief | Acceptance criterion | Test | Result |
| --- | --- | --- | --- |
| ST1 (1-5) | One card per service, none for Beatport; AI keys and services pink (sn-m-paths), display teal (sn-m-harmony), logins gold (sn-m-library); About neutral without the API status claim; group order | 'one card per service, coloured by kind ...' | passed |
| ST1 (6) | Sentence-case leads | 'card leads are the sentence-case group names' | passed |
| ST1 (3) | /settings/service-discogs shows only the Discogs field; /settings/scraper-keys lists every visible service; Beatport has no page | 'a service card opens a page for that service alone ...' | passed |
| ST1 (3) | Search matches service names | 'search finds a service card by its name' | passed |
| AK1 (2) | Claude, OpenAI and Gemini keys saved under anthropic, openai and google with key api_key; only the mask stays; the mask survives a reload | three 'saved under ...' tests | passed |
| AK1 (2) | Raw keys from older builds removed on first read | 'raw keys kept by older builds are removed on first read' | passed |
| AK1 (2) | A failed server save throws: error shown, nothing stored locally | 'a failed server save shows the error ...' | passed |
| SEC5 | With the token required, a refused save shows the refusal and stores nothing; the page sends no token header | 'a save refused with 401 ...' | passed (the error text is the server's "Unauthorized") |
| SEC5, AGENTS.md rule 8 | A refused key list is reported, not shown as "No scraper API key requirements configured." | 'when the key list is refused (401) ...' | test.fixme: SettingsPage.tsx:311-318 ignores non-OK answers |

## Checks

1. Spec: 10 passed, 1 skipped (test.fixme), 0 failed, Chromium.
2. The fixme test run un-skipped once: failed for the stated reason (the page still says "No scraper API key requirements configured.").
3. oxlint (type-aware) on the spec: 0 warnings, 0 errors. tsc strict on the spec: passed.
4. Not run: AK1's database half (`SELECT service_name FROM api_keys`) and the live stack (WQ00170 re-runs the spec), Firefox, WebKit.

## For Markus (question, not a task)

When SONGNODES_API_TOKEN is set on the server, every write from the browser is refused (saving keys, target tracks, set saves, AI setlists), because the UI never sends X-API-Token (SEC5 kept the frontend out of scope; checked here: no request carries a token header). Today compose leaves it empty, so nothing is broken. Choose when it matters: keep the token unset for the local app, or ask for a frontend way to send it. Planner: file as a human-lane question (Q018) if Markus wants it tracked.

## Ready-to-import fix records (for the planner; this run added no tasks)

```json
[
  {
    "origin": "Opus-19-20261205-1120:FC-settings-auth:401-empty-state",
    "type": "fix",
    "priority": 2,
    "role": "frontend",
    "description": "Settings shows a false empty state when the server refuses the key list: SettingsPage.tsx:311-318 drops non-OK answers from /api/v1/api-keys/requirements and /api/v1/api-keys, so with SONGNODES_API_TOKEN set /settings/scraper-keys says 'No scraper API key requirements configured.' (SettingsPage.tsx:487) instead of naming the refusal (AGENTS.md rule 8).",
    "resources": [
      "file:frontend/src/pages/SettingsPage.tsx"
    ],
    "dependencies": [],
    "source": "FC-settings-auth (WQ00156), Opus :19 run Sat 5 Dec 2026",
    "criteria": [
      "A 401 or 403 from either call shows an explicit error that names the cause (the server wants its API token); other non-OK answers show an explicit error with the status",
      "Un-skip 'when the key list is refused (401), the service keys page says so instead of \"no requirements\"' in frontend/tests/e2e/features/settings-auth.spec.ts; it passes in Chromium",
      "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not"
    ]
  }
]
```
