Outcome: Stack started and left running at http://127.0.0.1:3006 (HTTP 200); static checks passed except Windows host `npm run lint`/`test:unit` (POSIX `.bin` symlinks; supplemental read-only Linux container run: `type-check` exit 0, `lint` exit 0 with 1396 warnings, `test:unit` exit 1 with 2 failed files); E2E Playwright run finished with 114 passed, 71 failed (0 skipped) out of 185.

## 1. Start the dev stack
- Docker Desktop was running (Docker Server `29.9.3`).
- Default `bash` on Windows `PATH` (`C:\WINDOWS\system32\bash.exe`) is broken WSL (`execvpe(/bin/bash) failed: No such file or directory`), so Git Bash (`C:\Program Files\Git\bin\bash.exe`) was used.
- Ran from `E:\songnodes`:
  `& "C:\Program Files\Git\bin\bash.exe" scripts/start-dev.sh`
- Result: Built all 6 images (`songnodes-dev-graph-api`, `songnodes-dev-rest-api`, `songnodes-dev-worker`, `songnodes-dev-unified-scraper`, `songnodes-dev-audio-analysis`, `songnodes-dev-frontend`), applied SQL migrations, brought all 9 `compose.dev.yaml` services up to `healthy`, curled `http://127.0.0.1:8084/api/graph/data` (returned graph JSON with `total_nodes: 5000`, `total_edges: 24`), and reached the final line:
  `Backend ready. In frontend/, run npm ci and npm run dev.`
  *(Note: PowerShell's command wrapper reported exit code 1 due to Docker BuildKit stderr output, while `scripts/start-dev.sh` itself completed every line under `set -euo pipefail`.)*
- The Compose `frontend` container (`songnodes-dev-frontend-1`) answers directly at `http://127.0.0.1:3006/` (HTTP 200), so no separate `vite`/`npm run dev` process was started.

## 2. `docker compose -f compose.dev.yaml ps` and HTTP health status
`docker compose -f compose.dev.yaml ps`:
```text
NAME                              IMAGE                           COMMAND                  SERVICE           CREATED          STATUS                    PORTS
songnodes-dev-audio-analysis-1    songnodes-dev-audio-analysis    "python -m uvicorn m…"   audio-analysis    39 minutes ago   Up 38 minutes (healthy)   8020/tcp
songnodes-dev-frontend-1          songnodes-dev-frontend          "/docker-entrypoint.…"   frontend          38 minutes ago   Up 38 minutes (healthy)   127.0.0.1:3006->8080/tcp
songnodes-dev-graph-api-1         songnodes-dev-graph-api         "uvicorn main:app --…"   graph-api         39 minutes ago   Up 38 minutes (healthy)   127.0.0.1:8084->8084/tcp
songnodes-dev-postgres-1          postgres:18-alpine              "docker-entrypoint.s…"   postgres          39 minutes ago   Up 39 minutes (healthy)   5432/tcp
songnodes-dev-rabbitmq-1          rabbitmq:4.3-alpine             "docker-entrypoint.s…"   rabbitmq          4 weeks ago      Up 38 minutes (healthy)   4369/tcp, 5671-5672/tcp, 15691-15692/tcp, 25672/tcp
songnodes-dev-redis-1             redis:8.10-alpine               "docker-entrypoint.s…"   redis             4 weeks ago      Up 39 minutes (healthy)   6379/tcp
songnodes-dev-rest-api-1          songnodes-dev-rest-api          "uvicorn main:app --…"   rest-api          39 minutes ago   Up 38 minutes (healthy)   127.0.0.1:8082->8082/tcp
songnodes-dev-unified-scraper-1   songnodes-dev-unified-scraper   "python -u unified_s…"   unified-scraper   39 minutes ago   Up 38 minutes (healthy)   127.0.0.1:8012->8000/tcp
songnodes-dev-worker-1            songnodes-dev-worker            "celery -A celery_ap…"   worker            39 minutes ago   Up 38 minutes (healthy)   
```
HTTP checks:
- `http://127.0.0.1:3006/` -> HTTP `200`
- `http://127.0.0.1:8082/health` -> HTTP `200` (`{"status":"healthy","timestamp":"2026-12-05T04:35:13.981519Z","database_connected":true,"services_available":{"database":true,"api":true,"checks":{"database_pool":{"status":"ok","usage":0.3333333333333333,"threshold":0.8},"memory":{"status":"ok","usage":23.1,"threshold":85}}}}`)
- `http://127.0.0.1:8084/health` -> HTTP `200` (`{"status":"healthy","timestamp":"2026-12-05T04:35:14.126693","service":"graph-visualization-api","checks":{"database_pool":{"status":"ok","usage":0.5,"threshold":0.8},"memory":{"status":"ok","usage":23.2,"threshold":85},"database":{"status":"ok","connected":true},"redis":{"status":"ok","connected":true}}}`)

## 3. Static checks, queue audit, and frontend type-check / lint / unit tests

### 3a. `cd frontend && python3 ../scripts/check_design_system.py --check`
- Exit code: `0`
- Last 20 lines (0 lines emitted):
```text
(no output)
```

### 3b. `bash scripts/sync-design-system.sh --check`
- Ran directly via Git Bash (`"C:\Program Files\Git\bin\bash.exe" scripts/sync-design-system.sh --check`); Git Bash did not refuse the CRLF line endings.
- Exit code: `0`
- Last 20 lines (1 line total):
```text
design-system 1.18.0: frontend copy in sync
```

### 3c. `python3 plan/agent-queue/tools/queue.py audit`
- Exit code: `0`
- Last 20 lines (of 24 total):
```json
      "state": "Ready",
      "role": "human",
      "title": "In a chat with Markus (as D025/D039; design-system/ is outside every worker's writable paths): recor"
    }
  ],
  "chat_only": [],
  "dead_dependencies": [
    {
      "id": "WQ00195",
      "state": "Waiting",
      "role": "frontend",
      "title": "GX6: Cap default Neighbourhood expansion to 35 strongest links with '+N weaker links' expand toggle,",
      "blocked_by": [
        "WQ00223"
      ]
    }
  ],
  "handed_back_twice": [],
  "categories": "docs/CATEGORIES.md (one scheme; category H is the human lane, Q018)"
}
```

### 3d. `cd frontend && npm run type-check && npm run lint && npm run test:unit`
**Windows host execution** (without modifying `frontend/node_modules`, which has POSIX symlinks in `.bin/` rather than Windows `.cmd` shims; `tsc` resolved only because a global `tsc.ps1` is installed):
- `npm run type-check` -> Exit code: `0`
```text
> songnodes-dj@2.0.0 type-check
> tsc --noEmit

npm notice
npm notice New major version of npm available! 11.6.2 -> 11.21.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/v11.21.3
npm notice To update run: npm install -g npm@11.21.3
npm notice
```
- `npm run lint` -> Exit code: `1`
```text
> songnodes-dj@2.0.0 lint
> oxlint --type-aware src

'oxlint' is not recognized as an internal or external command,
operable program or batch file.
```
- `npm run test:unit` -> Exit code: `1`
```text
> songnodes-dj@2.0.0 test:unit
> vitest run src

'vitest' is not recognized as an internal or external command,
operable program or batch file.
```
- Combined `&&` chain on Windows host stops at `npm run lint` (exit code `1`).

**Supplemental read-only Linux container execution** (`mcr.microsoft.com/playwright:v1.65.0-noble` with `-v "E:\songnodes:/repo:ro"` and `-v songnodes-e2e-node-modules:/repo/frontend/node_modules -w /repo/frontend`, no host files modified):
- `npm run type-check` -> Exit code: `0`
```text
=== type-check ===

> songnodes-dj@2.0.0 type-check
> tsc --noEmit

npm notice
npm notice New major version of npm available! 11.20.0 -> 12.2.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
npm notice To update run: npm install -g npm@12.2.3
npm notice
```
- `npm run lint` -> Exit code: `0` (last 20 lines):
```text
  ! typescript(no-unsafe-type-assertion): Unsafe type assertion: type '"l" | "m" | "s" | "xl"' is more narrow than the original type.
    ,-[src/shell/PreferencesPanel.tsx:41:20]
 40 |             label="Text size"
 41 |             value={p.textSize as 's' | 'm' | 'l' | 'xl'}
    :                    ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
 42 |             options={[{ value: 's', label: 'S' }, { value: 'm', label: 'M' }, { value: 'l', label: 'L' }, { value: 'xl', label: 'XL' }]}
    `----
  help: The original expression has type `string`, and the assertion changes it to `"l" | "m" | "s" | "xl"`. Use a type guard to narrow the value before asserting a more specific type.

  ! typescript(no-unsafe-type-assertion): Unsafe type assertion: type '"comfortable" | "compact"' is more narrow than the original type.
    ,-[src/shell/PreferencesPanel.tsx:50:20]
 49 |             label="Row density"
 50 |             value={p.density as 'comfortable' | 'compact'}
    :                    ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
 51 |             options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]}
    `----
  help: The original expression has type `string`, and the assertion changes it to `"comfortable" | "compact"`. Use a type guard to narrow the value before asserting a more specific type.

Found 1396 warnings and 0 errors.
Finished in 17.9s on 277 files with 256 rules using 16 threads.
```
- `npm run test:unit` -> Exit code: `1` (last 20 lines):
```text
     80|     expect(end - start).toBeLessThan(50); // Setting generous buffer; …

 Test Files  2 failed | 77 passed (79)
       |                         ^
      Tests  1 failed | 713 passed | 5 skipped (719)
   Start at  05:11:41
     81|
   Duration  50.38s (transform 53%, environment 20%, import 15%, tests 12%)
     82|     const results = trie.searchPrefix('word123');
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯

    Isolate  79 workers spawned · ~2.28s startup each (spawn + environment, per file)
             at least ~9.74s faster with isolate: false — reuses workers across files instead of one per file

npm notice
npm notice New major version of npm available! 11.20.0 -> 12.2.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
npm notice To update run: npm install -g npm@12.2.3
npm notice
UNIT_EXIT=1
```
  Failing unit suites/tests in that container run:
  - `src/components/ds/index.test.tsx`: Failed suite (`ReferenceError: document is not defined` at `src/styles/design-system/bundle.js:884:5`; its 5 tests were skipped).
  - `src/utils/lexiconTrie.test.ts > LexiconTrie > supports bulk insertion efficiently`: Failed (`AssertionError: expected 313.3423129999999 to be less than 50`).

## 4. Playwright E2E specs against the running stack
Command run via Git Bash:
`& "C:\Program Files\Git\bin\bash.exe" -o igncr scripts/e2e-docker.sh --project=chromium design-rules all-pages routes.smoke shell accessibility`
- Exit code: `1`
- Results (`frontend/test-results/results.json` & Playwright summary):
  - Total: `185` tests (`24.0m` / `1438144.46ms`)
  - Passed: `114`
  - Failed: `71` (70 failed assertions + 1 timeout)
  - Skipped: `0`
  - Flaky: `0`

All 71 failing tests and their first error line (with Expected/Received for the 69 `all-pages.spec.ts` version-mismatch failures):
1. `tests/e2e/accessibility.spec.ts:30:5 › /library in dark has no serious or critical axe violations` — `Test timeout of 30000ms exceeded.`
2. `tests/e2e/all-pages.spec.ts:47:5 › /callback/spotify complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
3. `tests/e2e/all-pages.spec.ts:47:5 › /oauth/callback complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
4. `tests/e2e/all-pages.spec.ts:47:5 › /callback/reddit complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
5. `tests/e2e/all-pages.spec.ts:47:5 › / complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
6. `tests/e2e/all-pages.spec.ts:47:5 › /graph complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
7. `tests/e2e/all-pages.spec.ts:47:5 › /paths complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
8. `tests/e2e/all-pages.spec.ts:47:5 › /sources complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
9. `tests/e2e/all-pages.spec.ts:47:5 › /sources/targets complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
10. `tests/e2e/all-pages.spec.ts:47:5 › /pipeline complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
11. `tests/e2e/all-pages.spec.ts:47:5 › /settings complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
12. `tests/e2e/all-pages.spec.ts:47:5 › /settings/theme complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
13. `tests/e2e/all-pages.spec.ts:47:5 › /__audit_not_found__ complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
14. `tests/e2e/all-pages.spec.ts:47:5 › /sources/import complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
15. `tests/e2e/all-pages.spec.ts:47:5 › /login complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
16. `tests/e2e/all-pages.spec.ts:47:5 › /harmony complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
17. `tests/e2e/all-pages.spec.ts:47:5 › /library complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
18. `tests/e2e/all-pages.spec.ts:47:5 › /sets complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
19. `tests/e2e/all-pages.spec.ts:47:5 › /library/buy complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
20. `tests/e2e/all-pages.spec.ts:47:5 › /library/review complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
21. `tests/e2e/all-pages.spec.ts:47:5 › /pipeline/runs complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
22. `tests/e2e/all-pages.spec.ts:47:5 › /tracks/h%3Ab47b2982b692 complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
23. `tests/e2e/all-pages.spec.ts:47:5 › /track/h%3Ab47b2982b692 complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
24. `tests/e2e/all-pages.spec.ts:65:3 › every offered settings page complies in dark` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
25. `tests/e2e/all-pages.spec.ts:47:5 › /callback/spotify complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
26. `tests/e2e/all-pages.spec.ts:47:5 › /oauth/callback complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
27. `tests/e2e/all-pages.spec.ts:47:5 › /callback/reddit complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
28. `tests/e2e/all-pages.spec.ts:47:5 › / complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
29. `tests/e2e/all-pages.spec.ts:47:5 › /graph complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
30. `tests/e2e/all-pages.spec.ts:47:5 › /paths complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
31. `tests/e2e/all-pages.spec.ts:47:5 › /sources complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
32. `tests/e2e/all-pages.spec.ts:47:5 › /sources/targets complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
33. `tests/e2e/all-pages.spec.ts:47:5 › /pipeline complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
34. `tests/e2e/all-pages.spec.ts:47:5 › /settings complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
35. `tests/e2e/all-pages.spec.ts:47:5 › /settings/theme complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
36. `tests/e2e/all-pages.spec.ts:47:5 › /__audit_not_found__ complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
37. `tests/e2e/all-pages.spec.ts:47:5 › /sources/import complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
38. `tests/e2e/all-pages.spec.ts:47:5 › /login complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
39. `tests/e2e/all-pages.spec.ts:47:5 › /harmony complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
40. `tests/e2e/all-pages.spec.ts:47:5 › /library complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
41. `tests/e2e/all-pages.spec.ts:47:5 › /sets complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
42. `tests/e2e/all-pages.spec.ts:47:5 › /library/buy complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
43. `tests/e2e/all-pages.spec.ts:47:5 › /library/review complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
44. `tests/e2e/all-pages.spec.ts:47:5 › /pipeline/runs complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
45. `tests/e2e/all-pages.spec.ts:47:5 › /tracks/h%3Ab47b2982b692 complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
46. `tests/e2e/all-pages.spec.ts:47:5 › /track/h%3Ab47b2982b692 complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
47. `tests/e2e/all-pages.spec.ts:65:3 › every offered settings page complies in light` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
48. `tests/e2e/all-pages.spec.ts:47:5 › /callback/spotify complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
49. `tests/e2e/all-pages.spec.ts:47:5 › /oauth/callback complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
50. `tests/e2e/all-pages.spec.ts:47:5 › /callback/reddit complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
51. `tests/e2e/all-pages.spec.ts:47:5 › / complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
52. `tests/e2e/all-pages.spec.ts:47:5 › /graph complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
53. `tests/e2e/all-pages.spec.ts:47:5 › /paths complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
54. `tests/e2e/all-pages.spec.ts:47:5 › /sources complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
55. `tests/e2e/all-pages.spec.ts:47:5 › /sources/targets complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
56. `tests/e2e/all-pages.spec.ts:47:5 › /pipeline complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
57. `tests/e2e/all-pages.spec.ts:47:5 › /settings complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
58. `tests/e2e/all-pages.spec.ts:47:5 › /settings/theme complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
59. `tests/e2e/all-pages.spec.ts:47:5 › /__audit_not_found__ complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
60. `tests/e2e/all-pages.spec.ts:47:5 › /sources/import complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
61. `tests/e2e/all-pages.spec.ts:47:5 › /login complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
62. `tests/e2e/all-pages.spec.ts:47:5 › /harmony complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
63. `tests/e2e/all-pages.spec.ts:47:5 › /library complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
64. `tests/e2e/all-pages.spec.ts:47:5 › /sets complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
65. `tests/e2e/all-pages.spec.ts:47:5 › /library/buy complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
66. `tests/e2e/all-pages.spec.ts:47:5 › /library/review complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
67. `tests/e2e/all-pages.spec.ts:47:5 › /pipeline/runs complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
68. `tests/e2e/all-pages.spec.ts:47:5 › /tracks/h%3Ab47b2982b692 complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
69. `tests/e2e/all-pages.spec.ts:47:5 › /track/h%3Ab47b2982b692 complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
70. `tests/e2e/all-pages.spec.ts:65:3 › every offered settings page complies in booth` — `Error: expect(received).toBe(expected) // Object.is equality` (`Expected: "1.10.0" | Received: "1.18.0"`)
71. `tests/e2e/design-rules.spec.ts:138:5 › /library keeps text at least 8px inside its box at 1440px` — `Error: text 4 to 7px from the edge of its box (DR-050: needs 8px, space-2)`

## 5. Report and constraints
- Report written to `tests/e2e-runs/interface-review-20261205/ANTIGRAVITY-REPORT.md`.
- Stack left running and verified answering `200` at `http://127.0.0.1:3006/`.
- No files were fixed, edited, committed, pushed, merged, deployed, or deleted; no `down -v`, `volume rm`, `prune`, or DB reset was run; `E:\musicLibrary` and Beatport were not touched.
