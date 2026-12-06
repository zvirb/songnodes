# FC-graph-apis: GraphQL mount, graph neighbourhood API, projected edge scoring (WQ00162)

Outcome: GV3 and HS5 work as their briefs ask (38 passed); U17B is superseded by U17C (graphql-api removed, Markus 2 Nov 2026) and the removal holds. Nothing for Markus. No fix record.

Run: Opus-04-20261205-1206 (Opus :04 scheduled run), Sat 5 Dec 2026. Claimed with WQ00154 and WQ00157 (Q023).

How it ran: `python3 -m pytest -o addopts= --noconftest tests/feature_checks/test_graph-apis.py` in the device VM (Python 3.10, FastAPI 0.162.5, SQLAlchemy 2.0.59; `pip3 install --user pytest fastapi httpx sqlalchemy redis prometheus_client uvicorn asyncpg` once). services/ is read only: the graph API is called through FastAPI's TestClient with catalog stubs, catalog functions get a fake session, and the Memgraph projection gets fake connections and a recording client. Result: 38 passed, 3 skipped, 0 failed.

## Criteria and tests

| Brief | Acceptance criterion | Test | Result |
| --- | --- | --- | --- |
| U17B / U17C | U17B's /graphql HTTP and websocket mount: superseded; services/graphql-api has no source left | 'u17b_superseded_graphql_service_has_no_source_left' | passed (only untracked caches remain) |
| U17C | Nothing builds, starts, health-checks or configures graphql-api (compose.dev.yaml, start-docker.sh, deploy script, dependabot, api-gateway health and env example) | 'u17b_superseded_nothing_builds_starts_or_checks_graphql_api' (6 files) | passed |
| U17B | POST { __typename } and a graphql-transport-ws socket on /graphql | 'u17b_graphql_http_and_websocket_on_graphql' | skipped: superseded by U17C |
| GV3 | `strongest_first`: strongest link first, ties by more links then reach order, at most `steps` links, at most `max_nodes` | three hand-worked tests | passed |
| GV3 | Same selection by a second method (a plain, heap-free version of the rule) on 12 random graphs x 4 settings | 'selection_matches_a_second_method_on_random_graphs' | passed, 48 cases agree |
| GV3 | `neighbourhood`: no center gives the most-linked visible track as anchor; capped at 200 with `metadata.anchor`, `capped`, `library_nodes` | 'neighbourhood_caps_at_200_and_reports_anchor_and_library_size' | passed |
| GV3 | Reads links one level at a time, never the rest of the library | 'neighbourhood_reads_only_the_ball_not_the_whole_library' | passed (a separate 50-track chain is never read) |
| GV3 | Unknown center is a 404 | 'unknown_center_is_404' | passed |
| GV3 | `/api/graph/data?view=neighbourhood&center=&steps=&max=` routes to the neighbourhood; `limit=10` (view=library) unchanged; defaults 3 links and 200 tracks | two TestClient tests | passed |
| GV3 | Out-of-range view, steps (1-6), max (up to 2,000) and limit (up to 15,000) are refused with 422 | 5 parametrised cases | passed |
| GV3 | Live: `curl /api/graph/data?view=neighbourhood` returns at most 200 nodes with anchor and library size | 'live_neighbourhood_...' | skipped: needs the live stack (WQ00172) |
| HS5 | An observed edge carries `occurrence_count` and every stored scoring column (Decimal as float, timestamps as ISO text) | 'observed_edge_carries_its_count_and_every_stored_scoring_field' | passed |
| HS5 | An unscored edge carries nulls, never invented values; no `key_compatibility` | 'unscored_edge_carries_nulls_never_invented_values' | passed |
| HS5 | A track with no observed transition gets no edge (only its old edges are removed) | 'a_track_with_no_observed_transition_gets_no_edge' | passed |
| HS5 | Edges come from silver_track_transitions only, one per row (counted by row id as a second method) | 'edges_come_from_silver_transitions_only' | passed |
| HS5 | No all-pairs BPM-distance edges and no hard-coded key score in the projection | 'no_inferred_bpm_edges_or_hard_coded_scores_in_the_projection' | passed |
| HS5 | A missing energy stays null, not 0.0 | 'missing_energy_stays_null_not_zero' | passed |
| HS5 | Live: edge count after rebuild equals silver_track_transitions | 'live_rebuild_edge_count_equals_silver_transitions' | skipped: needs Memgraph and Postgres (WQ00172) |

## Notes
- services/graphql-api still exists as a folder holding only untracked `__pycache__` and `.pytest_cache`; git tracks nothing there. Harmless; moving it to `_to_delete/` is housekeeping, not a defect.
- Without asyncpg installed, the three /api/graph/data tests skip with the import error as reason, never pass silently.

## Fix records for the planner
None.
