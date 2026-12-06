# Feature check: jobs date span and the scheduled-scrape window (JOBDATE, DS24B)

Outcome: JOBDATE and DS24B hold except one JOBDATE criterion: 21 of 22 pytest checks passed; GET /api/v1/jobs sends no X-Job-Retention-Days header (kept as xfail). Nothing for Markus; one fix record below for the planner.

Task: WQ00158. Checks: `tests/feature_checks/test_jobs-window.py`. Briefs: plan/agents/JOBDATE_jobs_date_span.md, plan/agents/DS24B_scrape_window_backend.md. services/ was read-only.

## Results (pytest, Python 3.10, fakes for asyncpg; no database)

| # | Check | Brief | Result |
|---|---|---|---|
| 1 | No span: the existing list query and its filters (status, kind, limit, offset) are unchanged | JOBDATE Do 3 | passed |
| 2 | created_from=2026-10-03, created_to=2026-10-04 lists exactly the jobs created on 3 and 4 Oct Melbourne time across the 4 Oct DST start (4 Oct has 23 hours); the SQL converts naive Melbourne midnights 3 Oct 00:00 and 5 Oct 00:00 AT TIME ZONE 'Australia/Melbourne'. Expected rows worked out two ways (fixed +10/+11 offsets by hand, and zoneinfo); they agree | JOBDATE Do 1, 3 | passed |
| 3 | Open-ended spans (only created_from, only created_to) | JOBDATE Do 1, 3 | passed |
| 4-6 | 422 with a sentence for 2026-13-01, 30/10/2026, and from after to | JOBDATE Do 1, 3 | passed |
| 7 | The list response carries X-Job-Retention-Days: 14 | JOBDATE Do 2, Done when | failed, kept as xfail |
| 8 | GET /api/v1/scrape/window with no row reads open (both null) | DS24B Do 2 | passed |
| 9 | PUT 1-31 Dec 2026 stores and returns the window; GET reads it back | DS24B Do 2 | passed |
| 10-12 | PUT a reversed span, 2026-02-30, or "1 Dec 2026" is a 422 with a sentence and writes nothing | DS24B Do 2 | passed |
| 13-14 | Today 30 Nov 2026 or 1 Jan 2027 with a 1-31 Dec window: scrape_targets returns `{selected: 0, enqueued: 0, skipped_existing: 0, outside_window: true, starts_on, ends_on}`, never runs the target query (last_searched untouched) and queues nothing | DS24B Do 3, Done when | passed |
| 15-20 | Inside the window (first and last day), open-ended windows, no row and a missing table: targets are selected and one job per source is queued | DS24B Do 3 | passed |
| 21 | 2026-10-03T15:30Z is 4 Oct in Melbourne (zoneinfo and a hand +10 offset agree) | DS24B Do 4 | passed |
| 22 | A manual scrape (POST /api/v1/scrape/trigger) is accepted (202, job queued) and never reads the window | DS24B (manual scrapes never limited) | passed |

## Finding

| Id | What happens | File:line | Fix record |
|---|---|---|---|
| JOBDATE-HDR | `list_jobs` returns the rows only; no response header tells the page how far back succeeded jobs go (JOB_RETENTION_DAYS, default 14). Measured: `response.headers.get('X-Job-Retention-Days')` is None. | services/rest_api/routers/jobs.py:109-130 | `{"origin": "feature-check:FC-jobs-window:JOBDATE-HDR", "role": "backend", "resources": ["file:services/rest_api/routers/jobs.py", "file:tests/rest_api/test_jobs_date_span.py"], "description": "GET /api/v1/jobs sends X-Job-Retention-Days from JOB_RETENTION_DAYS (default 14) on every list response (JOBDATE brief step 2)", "criteria": ["tests/feature_checks/test_jobs-window.py::test_jobdate_sends_the_retention_header passes with its xfail mark removed", "tests/rest_api/test_jobs_date_span.py asserts the header for the default and for JOB_RETENTION_DAYS=7", "python -m pytest tests/rest_api -q run and recorded; record every check run and 'not run' for any that was not"]}` |

Note: services/rest_api/routers/jobs.py is not in config.json's writable paths for role frontend, so the fix record is role backend (a run with pytest; Q016, Q024).

## How this was checked

- `python3 -m pytest -o addopts= --noconftest tests/feature_checks/test_jobs-window.py` from an isolated copy whose services/ links the live tree read-only (PYTHONDONTWRITEBYTECODE=1). Packages: fastapi, httpx, pytest, asyncpg, aiohttp, neo4j, sqlalchemy, pyjwt, redis, psutil, prometheus-client, python-multipart (user site in the device VM).
- Check 7 was confirmed failing before it was marked xfail (strict): `assert None == '14'`.
- Not run: Postgres itself (the AT TIME ZONE conversion is modelled in the fake with zoneinfo, the same tz database Postgres ships), the live stack and the DS24B reviewer check with SCRAPE_TARGETS_INTERVAL_SECONDS=60 (needs the running worker; WQ00172 rebuild).
