"""Feature check WQ00162 (U17B, GV3, HS5): the GraphQL mount, the graph neighbourhood API and projected edge scoring.

Checks the code as merged (services/ is read-only here). No database, Redis or Memgraph is needed: the graph API
is called through FastAPI's TestClient with catalog stubs, catalog functions get a fake session, and the Memgraph
projection gets fake connections and a recording client. The parts that need the live stack are marked skip; the
e2e rebuild task runs them live.

Sources: plan/agents/U17B_graphql_websocket_route.md, U17C_remove_graphql_api.md, GV3_graph_neighbourhood_api.md,
HS5_graph_projection_scoring.md; docs/specs/HARMONIC_SCORING.md section 4.
"""
from __future__ import annotations

import asyncio
import heapq
import random
import sys
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

REPO = Path(__file__).resolve().parents[2]
GRAPH_API = REPO / "services" / "graph-visualization-api"
SERVICES = REPO / "services"
for path in (GRAPH_API, SERVICES):
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))

LIVE = "needs the live stack (graph-visualization-api on :8084 with Postgres); the e2e rebuild task runs it"


# ---------------------------------------------------------------------------------------------------------------
# U17B: GraphQL HTTP and websocket on /graphql. Superseded by U17C (Markus, 2 Nov 2026: remove services/graphql-api;
# "It supersedes U17B (websocket mount), which is no longer needed"). The check is therefore that the removal holds.
# ---------------------------------------------------------------------------------------------------------------

def test_u17b_superseded_graphql_service_has_no_source_left():
    service = SERVICES / "graphql-api"
    sources = [p for p in service.rglob("*") if p.is_file() and "__pycache__" not in p.parts and ".pytest_cache" not in p.parts] if service.exists() else []
    assert sources == [], f"U17C removed services/graphql-api; files still there: {sources[:5]}"


@pytest.mark.parametrize("relative", [
    "compose.dev.yaml", "start-docker.sh", "deploy/build-and-push-images.sh", ".github/dependabot.yml",
    "services/api-gateway/routes/health.js", "services/api-gateway/.env.example",
])
def test_u17b_superseded_nothing_builds_starts_or_checks_graphql_api(relative):
    path = REPO / relative
    if not path.exists():
        pytest.skip(f"{relative} is not in this checkout")
    text = path.read_text(encoding="utf-8", errors="replace")
    assert "graphql-api" not in text and "GRAPHQL_API_URL" not in text


@pytest.mark.skip(reason="U17B superseded by U17C (Markus, 2 Nov 2026): the graphql-api service was removed, so there is no /graphql mount to open")
def test_u17b_graphql_http_and_websocket_on_graphql():
    """U17B's own done-when (POST { __typename } and a graphql-transport-ws socket on /graphql)."""


# ---------------------------------------------------------------------------------------------------------------
# GV3: the neighbourhood view without reading or sending the whole library.
# ---------------------------------------------------------------------------------------------------------------

catalog = pytest.importorskip("catalog")


def undirected(pairs):
    adjacency = {}
    for a, b, w in pairs:
        adjacency.setdefault(a, []).append((b, w))
        adjacency.setdefault(b, []).append((a, w))
    return adjacency


def reference_neighbourhood(adjacency, anchor, steps, max_nodes):
    """Second method: the GV3 rule written plainly (no heap). Repeatedly take the untaken track reachable from a
    taken one within `steps` links whose link is strongest; ties go to more links, then to the order it was
    reached (first offered). Each offer remembers the hop it was offered at, as the bundle does."""
    if anchor not in adjacency:
        return [], False
    taken, hops, offers, order = [anchor], {anchor: 0}, [], 0

    def offer(track):
        nonlocal order
        if hops[track] < steps:
            for other, weight in adjacency[track]:
                if other not in hops:
                    offers.append((weight, len(adjacency[other]), -order, other, hops[track] + 1))
                    order += 1

    offer(anchor)
    while True:
        live = [o for o in offers if o[3] not in hops]
        if not live:
            return taken, False
        if len(taken) >= max_nodes:
            return taken, True
        best = max(live, key=lambda o: (o[0], o[1], o[2]))
        offers.remove(best)
        hops[best[3]] = best[4]
        taken.append(best[3])
        offer(best[3])


def test_gv3_strongest_link_first_by_hand():
    # a-c (3) beats a-b (1); d is reached through c within 3 links, so it comes before b.
    adjacency = undirected([("a", "b", 1), ("a", "c", 3), ("c", "d", 2)])
    assert catalog.strongest_first(adjacency, "a", steps=3, max_nodes=10) == (["a", "c", "d", "b"], False)
    assert catalog.strongest_first(adjacency, "a", steps=1, max_nodes=10) == (["a", "c", "b"], False)
    assert catalog.strongest_first(adjacency, "a", steps=3, max_nodes=2) == (["a", "c"], True)


def test_gv3_ties_go_to_more_links_then_reach_order():
    # b and c tie on weight; c has more links, so it is taken first. x and y tie on both: reach order decides.
    adjacency = undirected([("a", "b", 2), ("a", "c", 2), ("c", "e", 1), ("c", "f", 1), ("a", "x", 1), ("a", "y", 1)])
    ids, capped = catalog.strongest_first(adjacency, "a", steps=1, max_nodes=10)
    assert ids[:3] == ["a", "c", "b"]
    assert ids[3:] == ["x", "y"] and not capped


def test_gv3_steps_limit_and_unknown_anchor():
    chain = undirected([(f"t{i}", f"t{i + 1}", 1) for i in range(10)])
    assert catalog.strongest_first(chain, "t0", steps=3, max_nodes=200) == (["t0", "t1", "t2", "t3"], False)
    assert catalog.strongest_first(chain, "missing", steps=3, max_nodes=200) == ([], False)


@pytest.mark.parametrize("seed", range(12))
def test_gv3_selection_matches_a_second_method_on_random_graphs(seed):
    rng = random.Random(seed)
    n = rng.randint(30, 400)
    pairs = {(min(a, b), max(a, b)) for a, b in ((rng.randrange(n), rng.randrange(n)) for _ in range(n * 3)) if a != b}
    adjacency = undirected([(f"t{a}", f"t{b}", rng.choice([1, 1, 1, 2, 3, 5])) for a, b in sorted(pairs)])
    anchor = max(adjacency, key=lambda t: (len(adjacency[t]), -int(t[1:])))
    for steps, cap in ((1, 200), (3, 200), (3, 25), (6, 2000)):
        got = catalog.strongest_first(adjacency, anchor, steps=steps, max_nodes=cap)
        want = reference_neighbourhood(adjacency, anchor, steps, cap)
        assert got == want, f"seed {seed}, steps {steps}, max {cap}"
        assert len(got[0]) <= cap and len(set(got[0])) == len(got[0])


class FakeSession:
    """Answers the catalog's queries by matching their text; records every query."""

    def __init__(self, links, visible, library_size):
        self.links, self.visible, self.library_size, self.queries = links, set(visible), library_size, []

    async def scalar(self, statement, params=None):
        sql = str(statement)
        self.queries.append(sql)
        if "count(*) DESC" in sql:  # most-linked visible track
            counts = {}
            for a, b, _ in self.links:
                for t in (a, b):
                    if t in self.visible:
                        counts[t] = counts.get(t, 0) + 1
            return max(counts, key=lambda t: (counts[t], -int(str(t).split("-")[-1], 16))) if counts else None
        if "count(*)" in sql:
            return self.library_size
        if "WHERE id = :id" in sql:
            return params["id"] if params["id"] in self.visible else None
        raise AssertionError(sql)

    async def execute(self, statement, params=None):
        sql = str(statement)
        self.queries.append(sql)
        if ":frontier" in sql:
            frontier = set(params["frontier"])
            return [(a, b, w) for a, b, w in self.links if (a in frontier or b in frontier) and a in self.visible and b in self.visible]
        if ":ids" in sql:
            return [MagicMock(id=t) for t in params["ids"] if t in self.visible]
        raise AssertionError(sql)


def uid(n):
    return uuid.UUID(int=n)


def star_library():
    """TEST DATA: a hub (1) with 10 spokes (2..11, weight 3), each with 30 leaves (weight 1); 311 tracks, plus 50
    tracks (1000..1049) in a separate chain that the neighbourhood must never read."""
    links = []
    for s in range(2, 12):
        links.append((uid(1), uid(s), 3))
        links += [(uid(s), uid(100 + s * 40 + leaf), 1) for leaf in range(30)]
    links += [(uid(1000 + k), uid(1001 + k), 1) for k in range(49)]
    visible = {t for a, b, _ in links for t in (a, b)}
    return links, visible


def run(coro):
    return asyncio.run(coro)


def test_gv3_neighbourhood_caps_at_200_and_reports_anchor_and_library_size():
    links, visible = star_library()
    session = FakeSession(links, visible, library_size=len(visible))
    with patch.object(catalog, "node_from_row", lambda row: {"id": f"song_{row.id}"}), \
         patch.object(catalog, "edges", AsyncMock(return_value={"edges": []})):
        result = run(catalog.neighbourhood(session, center=None, steps=3, max_nodes=200))
    meta = result["metadata"]
    assert meta["view"] == "neighbourhood"
    assert len(result["nodes"]) == 200 and meta["capped"] is True
    assert meta["library_nodes"] == len(visible) == 361
    # Spokes have 31 links each, the hub 10: the most-linked track is a spoke (lowest id on ties: uid(2)).
    assert meta["anchor"] == f"song_{uid(2)}"
    assert result["nodes"][0]["id"] == meta["anchor"]


def test_gv3_neighbourhood_reads_only_the_ball_not_the_whole_library():
    links, visible = star_library()
    session = FakeSession(links, visible, library_size=len(visible))
    with patch.object(catalog, "node_from_row", lambda row: {"id": f"song_{row.id}"}), \
         patch.object(catalog, "edges", AsyncMock(return_value={"edges": []})):
        result = run(catalog.neighbourhood(session, center=str(uid(5)), steps=2, max_nodes=200))
    ids = {n["id"] for n in result["nodes"]}
    assert f"song_{uid(5)}" == result["metadata"]["anchor"]
    assert not any(f"song_{uid(1000 + k)}" in ids for k in range(50)), "the separate chain was read"
    assert sum(":frontier" in q for q in session.queries) <= 2  # one query per link level, at most `steps`


def test_gv3_unknown_center_is_404():
    from fastapi import HTTPException
    links, visible = star_library()
    session = FakeSession(links, visible, library_size=len(visible))
    with pytest.raises(HTTPException) as caught:
        run(catalog.neighbourhood(session, center=str(uid(99999)), steps=3, max_nodes=200))
    assert caught.value.status_code == 404


@pytest.fixture(scope="module")
def graph_api():
    pytest.importorskip("fastapi")
    pytest.importorskip("sqlalchemy")
    pytest.importorskip("redis")
    pytest.importorskip("prometheus_client")
    try:
        import main  # noqa: PLC0415  graph-visualization-api/main.py
    except Exception as error:  # noqa: BLE001  report why the app could not be imported
        pytest.skip(f"graph-visualization-api main.py does not import here: {error}")
    from fastapi.testclient import TestClient
    return main, TestClient(main.app)


class _Session:
    async def connection(self, **_):
        return None


class _SessionMaker:
    def __call__(self):
        return self

    async def __aenter__(self):
        return _Session()

    async def __aexit__(self, *exc):
        return False


def test_gv3_graph_data_routes_the_view(graph_api):
    main, client = graph_api
    hood = AsyncMock(return_value={"nodes": [], "edges": [], "metadata": {"view": "neighbourhood"}})
    library = AsyncMock(return_value={"nodes": [], "edges": [], "metadata": {}})
    with patch.object(main, "async_session", _SessionMaker()), patch.object(main.catalog, "neighbourhood", hood), \
         patch.object(main.catalog, "graph", library):
        assert client.get("/api/graph/data?view=neighbourhood&center=song_x&steps=2&max=35").status_code == 200
        assert client.get("/api/graph/data?limit=10").status_code == 200
    assert hood.await_args.args[1:] == ("song_x", 2, 35)
    assert library.await_args.args[1:] == (10,)  # view=library (default) unchanged


def test_gv3_graph_data_defaults_are_3_links_and_200_tracks(graph_api):
    main, client = graph_api
    hood = AsyncMock(return_value={"nodes": [], "edges": [], "metadata": {}})
    with patch.object(main, "async_session", _SessionMaker()), patch.object(main.catalog, "neighbourhood", hood):
        assert client.get("/api/graph/data?view=neighbourhood").status_code == 200
    assert hood.await_args.args[1:] == (None, 3, 200)


@pytest.mark.parametrize("query", ["view=everything", "view=neighbourhood&steps=0", "view=neighbourhood&steps=7", "view=neighbourhood&max=2001", "limit=15001"])
def test_gv3_graph_data_rejects_out_of_range_parameters(graph_api, query):
    _, client = graph_api
    assert client.get(f"/api/graph/data?{query}").status_code == 422


@pytest.mark.skip(reason=LIVE)
def test_gv3_live_neighbourhood_returns_at_most_200_nodes_with_anchor_and_library_size():
    """GV3 done-when: curl /api/graph/data?view=neighbourhood (<= 200 nodes, metadata.anchor, metadata.library_nodes)."""


# ---------------------------------------------------------------------------------------------------------------
# HS5: the Memgraph projection writes observed transitions only, with their stored scoring; unknowns stay null.
# ---------------------------------------------------------------------------------------------------------------

gp = pytest.importorskip("common.datalayer.graph_projection")
ts = pytest.importorskip("common.datalayer.transition_scores")


class RecordingClient:
    def __init__(self):
        self.writes = []

    async def execute_write(self, query, parameters=None):
        self.writes.append((" ".join(query.split()), parameters))


class FakeConn:
    def __init__(self, rows=None, track=None):
        self.rows, self.track, self.sql = rows or [], track, []

    async def fetch(self, sql, *args):
        self.sql.append(sql)
        return self.rows

    async def fetchrow(self, sql, *args):
        self.sql.append(sql)
        if "information_schema" in sql:
            return (False,)  # no library schema overlay in this check
        return self.track


def silver_row(**values):
    """TEST DATA: one silver_track_transitions row as HS4 stores it."""
    row = {name: None for name in gp.TRANSITION_COLUMNS}
    row.update(id=uuid.uuid4(), from_track_id=uuid.uuid4(), to_track_id=uuid.uuid4(), occurrence_count=4)
    row.update(values)
    return row


def test_hs5_observed_edge_carries_its_count_and_every_stored_scoring_field():
    scored = silver_row(key_relation="plus_one", key_level="compatible", key_score=0.8, bpm_gap=3, compat_score=0.8,
                        energy_from=Decimal("6.0"), energy_to=Decimal("7.0"), energy_delta=Decimal("1.0"),
                        energy_move="step_up", scoring_version="harmonic-1",
                        scored_at=datetime(2026, 11, 1, 9, 30, tzinfo=timezone.utc))
    params = gp.edge_params(scored)
    props = params["props"]
    assert params["from_id"] == str(scored["from_track_id"]) and params["to_id"] == str(scored["to_track_id"])
    assert props["occurrence_count"] == 4 and props["transition_id"] == str(scored["id"])
    assert set(ts.NAMES) <= set(props), "every HS4 stored column is projected"
    assert props["energy_from"] == 6.0 and isinstance(props["energy_from"], float)
    assert props["scored_at"] == "2026-11-01T09:30:00+00:00"


def test_hs5_unscored_edge_carries_nulls_never_invented_values():
    props = gp.edge_params(silver_row())["props"]
    assert all(props[name] is None for name in ts.NAMES), {k: v for k, v in props.items() if v is not None}
    assert "key_compatibility" not in props


def test_hs5_a_track_with_no_observed_transition_gets_no_edge():
    client = RecordingClient()
    with patch.object(gp, "client", client):
        run(gp.project_transitions(FakeConn(rows=[]), uuid.uuid4()))
    assert len(client.writes) == 1 and "DELETE r" in client.writes[0][0], "only the old edges are removed"


def test_hs5_edges_come_from_silver_transitions_only():
    rows = [silver_row(), silver_row()]
    client, conn = RecordingClient(), FakeConn(rows=rows)
    with patch.object(gp, "client", client):
        run(gp.project_transitions(conn, uuid.uuid4()))
    assert all("FROM silver_track_transitions" in sql for sql in conn.sql)
    written = [w for w in client.writes if "MERGE (from)-[r:TRANSITIONS_TO]->(to)" in w[0]]
    assert len(written) == 1 and len(written[0][1]["edges"]) == 2
    # Second method: the edge count equals the observed rows, by row id.
    assert {e["props"]["transition_id"] for e in written[0][1]["edges"]} == {str(r["id"]) for r in rows}


def test_hs5_no_inferred_bpm_edges_or_hard_coded_scores_in_the_projection():
    source = Path(gp.__file__).read_text(encoding="utf-8")
    assert "key_compatibility" not in source
    assert "abs(" not in source.replace("# ", ""), "an all-pairs BPM-distance rule is back"


def test_hs5_missing_energy_stays_null_not_zero():
    track = {"id": uuid.uuid4(), "artist_name": None, "track_title": "Test track", "bpm": None, "key": None,
             "camelot_key": None, "energy": None, "genre": None, "record_label": None}
    client = RecordingClient()
    with patch.object(gp, "client", client):
        run(gp.project_track(FakeConn(track=track), track["id"]))
    props = client.writes[0][1]["props"]
    assert "energy" not in props and "bpm" not in props, props  # absent = null in Memgraph, never 0.0


@pytest.mark.skip(reason="needs Memgraph and Postgres (MEMGRAPH_ENABLED=1, rebuild against real Silver rows); the e2e rebuild task runs it")
def test_hs5_live_rebuild_edge_count_equals_silver_transitions():
    """Live check: count of TRANSITIONS_TO edges after rebuild() equals SELECT count(*) FROM silver_track_transitions."""
