# Feature check: bronze row savepoints and the playlists_found recount (BRZ1, SC2B)

Outcome: BRZ1 holds in full; SC2B's recount holds but three brief criteria do not: 7 of 10 pytest checks passed, 3 kept as xfail. Nothing for Markus; three fix records below for the planner (SC2B-MATCH was already named as a possible follow-up in the SC2B STATUS slot).

Task: WQ00159. Checks: `tests/feature_checks/test_bronze-integrity.py`. Briefs: plan/agents/BRZ1_bronze_batch_savepoints.md, plan/agents/SC2B_playlists_found.md. scrapers/ and services/ were read-only.

## Results (pytest, Python 3.10, fakes for asyncpg and the unified scraper; no database, no network)

| # | Check | Brief | Result |
|---|---|---|---|
| 1 | No bad row: all 10 bronze tracks written and counted, no data loss, no playlist flagged incomplete | BRZ1 Do 1-2 | passed |
| 2 | The very first insert of the batch fails ("Strobe", in both playlists): the other 8 rows commit; written count 8 equals rows in the table and the scraper API's bronze_tracks_persisted; data_loss_count 2; log "Inserted 8 tracks to bronze layer (skipped=0, errors=2)"; both playlists flagged incomplete at positions [1] and [2] | BRZ1 Do 1-2, 4 | passed |
| 3 | The last row of the batch fails ("Children"): the 9 before it commit and are counted; the error is logged with the row | BRZ1 Do 2 | passed |
| 4 | A payload with no target id, or a bad one, makes no database call | SC2B Do 2 | passed |
| 5 | The count is a recount of this search only: this job's 4 plus the other source's 3 (an older search's 9 and a dead job's 5 excluded); a retry gives the same 7; the SQL sets `playlists_found = $2 + ...`, never `playlists_found + ...`; each call runs in its own nested transaction (savepoint). Expected 7 worked out by hand and by the fake's model of the SQL; they agree | SC2B Do 1-2, 4 | passed |
| 6 | A missing target is skipped (lock query only, no UPDATE) | SC2B Do 2 | passed |
| 7 | The scrape handler calls the recount once, with the payload and the job's own bronze playlists | SC2B Do 2, 4 | passed |
| 8 | A failed recount never fails the scrape job | SC2B Do 2 | failed, kept as xfail |
| 9 | A missing or archived target is said in the job result as `target_playlists_found: null` | SC2B Do 2 | failed, kept as xfail |
| 10 | The count is distinct bronze playlists holding a track whose artist and title match the target | SC2B Do 1, Done when | failed, kept as xfail |

## Findings

| Id | What happens | File:line | Fix record |
|---|---|---|---|
| SC2B-FAILSOFT | `handlers.scrape` awaits `record_playlists_found` with no try/except, so an error in the count (measured: RuntimeError "fixture: lock timeout") fails the whole scrape job after bronze was written. | services/common/datalayer/handlers.py:94 | `{"origin": "feature-check:FC-bronze-integrity:SC2B-FAILSOFT", "role": "backend", "resources": ["file:services/common/datalayer/handlers.py", "file:services/common/tests/test_target_scrape.py"], "description": "Scrape handler: a failed playlists_found recount is logged and never fails the scrape job (SC2B brief step 2)", "criteria": ["tests/feature_checks/test_bronze-integrity.py::test_sc2b_a_failed_count_never_fails_the_scrape_job passes with its xfail mark removed", "The recount still runs in its own savepoint so its failure leaves the job's transaction usable; cd services && python -m pytest common/tests -q run and recorded"]}` |
| SC2B-RESULT | The job result has no `target_playlists_found` field, so a missing or archived target is not said anywhere. | services/common/datalayer/handlers.py:94-96 | `{"origin": "feature-check:FC-bronze-integrity:SC2B-RESULT", "role": "backend", "resources": ["file:services/common/datalayer/handlers.py", "file:services/common/tests/test_target_scrape.py"], "description": "Scrape job result carries target_playlists_found: the new count, or null when the target is missing or archived (SC2B brief step 2)", "criteria": ["tests/feature_checks/test_bronze-integrity.py::test_sc2b_a_missing_target_is_said_in_the_job_result passes with its xfail mark removed", "cd services && python -m pytest common/tests -q run and recorded"]}` |
| SC2B-MATCH | The count sums the `bronze_playlists` the search's jobs reported (playlists the source search returned for the query), not distinct bronze playlists holding a track matching the target, which the brief's reviewer check compares against. The SC2B STATUS slot names this as a possible follow-up that needs the scraper to return the playlist ids it persisted. | services/common/datalayer/target_scrape.py:137-179 | `{"origin": "feature-check:FC-bronze-integrity:SC2B-MATCH", "role": "backend", "resources": ["file:services/common/datalayer/target_scrape.py", "file:services/common/tests/test_target_scrape.py"], "description": "playlists_found counts distinct bronze_scraped_tracks playlists holding a positioned track whose trimmed, case-insensitive artist and title match the target (SC2B brief step 1 and Done when)", "criteria": ["tests/feature_checks/test_bronze-integrity.py::test_sc2b_count_is_distinct_bronze_playlists_holding_the_target_track passes with its xfail mark removed", "Against a disposable Postgres the count equals select count(distinct playlist_id) from bronze_scraped_tracks where lower(trim(artist_name)) = lower(<artist>) and lower(trim(track_title)) = lower(<title>)", "Still a recount (retry-safe); cd services && python -m pytest common/tests -q run and recorded"]}` |

Note: services/ is not in config.json's writable paths for role frontend, so the fix records are role backend (a run with pytest; Q016, Q024). SC2B-MATCH changes what the number means; the planner may want Markus to confirm it before it is built.

## How this was checked

- `python3 -m pytest -o addopts= --noconftest tests/feature_checks/test_bronze-integrity.py` from an isolated copy whose scrapers/ and services/ link the live tree read-only (PYTHONDONTWRITEBYTECODE=1). The BRZ1 checks reuse the Postgres-like transaction fake from scrapers/tests/test_bronze_batch_bad_row.py (a failed statement aborts the transaction; a nested transaction is a savepoint) over the SC6 fixture playlists. Packages added in the device VM user site: scrapy, pytest-asyncio and the REST API's packages.
- Checks 8-10 were confirmed failing before they were marked xfail (strict): RuntimeError "fixture: lock timeout"; `'target_playlists_found' in {...}` False; the UPDATE reads ingestion_jobs, not bronze_scraped_tracks.
- Not run: Postgres itself, the live stack and the SC2B reviewer check on /sources/targets (needs the running worker; WQ00172 rebuild).
