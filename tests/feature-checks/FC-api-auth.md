# FC-api-auth: REST write and admin routes need the API token (WQ00161)

Outcome: SN-T01 and SEC5 hold for every route in the code (89 checks passed); 1 xfail: the "limit on repeated 401s" changes nothing. Nothing for Markus; one fix record below for the planner.

Run: Opus-19-20261205-1120 (Opus :19 scheduled run), Sat 5 Dec 2026. Claimed with WQ00147 and WQ00156 (Q023).

How it ran: `python3 -m pytest -o addopts= --noconftest tests/feature_checks/test_api-auth.py` in an isolated copy in the device VM (Python 3.10, FastAPI 0.162, pytest 9.2; the repo conftest imports docker, so it is skipped as the run guide says). The test reads the real route table from services/rest_api/main.py and routers/*.py (AST), mounts each route on a stub FastAPI app with the real middleware (security/auth.py) in front, and needs no database. services/ is read-only here.

## Criteria and tests

| Brief | Acceptance criterion | Test | Result |
| --- | --- | --- | --- |
| SEC5 (1) | Token set: every non-GET route answers 401 without or with a wrong token, 200 with X-API-Token or Bearer | test_write_route_needs_the_token_when_set (one case per write route found: 53) | passed |
| SEC5 (1), SN-T01 | Admin GETs (api-keys, jobs, every data-layer GET, Spotify token status) need the token; no data in the 401 | test_admin_get_route_needs_the_token_when_set (12 routes) | passed |
| SEC5 (1) | Read-only catalog, health, docs and CORS preflight stay open | test_catalog_reads_stay_open_when_set (12 routes), test_health_docs_and_preflight_stay_open_when_set | passed |
| SEC5 (1) | Token unset: routes open, startup warning | test_unset_token_leaves_routes_open_and_warns | passed |
| SEC5 (2) | Generic 401; the token is never echoed or logged | test_401_is_generic_and_never_echoes_or_logs_the_token | passed |
| SN-T01 | X-API-Token wins over a provider Bearer header | test_x_api_token_wins_over_a_provider_bearer_token | passed |
| SEC5 (2) | Simple in-memory limit on repeated 401s | test_repeated_401s_are_limited | xfail (strict): security/auth.py:78-83 answers the 6th wrong attempt exactly like the 1st |
| SEC5 | main.py registers the middleware | test_main_registers_the_middleware | passed |
| SEC5 | Live stack with the token set | test_live_stack_write_route_needs_the_token | skipped: needs the running stack (WQ00170) |

## Checks

1. pytest: 89 passed, 1 xfailed, 1 skipped.
2. Second method for the route count: `grep -cE "@(app|router).(post|put|patch|delete)("` over main.py and routers/*.py also gives 53 write routes, the same as the AST scan.
3. Precheck (design-system strict check and tsc): see the stage note.
4. Not run: the live stack with SONGNODES_API_TOKEN set (WQ00170).

Separately: with the token set the UI cannot write at all (it never sends X-API-Token); see FC-settings-auth.md, For Markus.

## Ready-to-import fix records (for the planner; this run added no tasks)

```json
[
  {
    "origin": "Opus-19-20261205-1120:FC-api-auth:401-limit",
    "type": "fix",
    "priority": 3,
    "role": "backend",
    "description": "The 'simple in-memory limit on repeated 401s' asked for by SEC5 does nothing: services/rest_api/security/auth.py:78-83 counts wrong attempts per client IP but answers the sixth and later ones exactly like the first five (same 401, no Retry-After), and the counter dict never shrinks.",
    "resources": [
      "file:services/rest_api/security/auth.py"
    ],
    "dependencies": [],
    "source": "FC-api-auth (WQ00161), Opus :19 run Sat 5 Dec 2026",
    "criteria": [
      "After the limit, wrong attempts get 429 with Retry-After (or are otherwise visibly limited) until the window ends; the right token still works",
      "tests/feature_checks/test_api-auth.py::test_repeated_401s_are_limited passes (remove its xfail); tests/security/test_rest_auth.py still passes",
      "Check that security/auth.py is writable for role backend in config.json before claiming (Q016, Q028); if not, the planner re-files it under the human lane"
    ]
  }
]
```
