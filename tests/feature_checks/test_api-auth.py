"""Feature check WQ00161 (SN-T01, SEC5): REST write and admin routes need SONGNODES_API_TOKEN when it is set.

Checks the code as merged (services/ is read-only here):
- services/rest_api/security/auth.py (the middleware) and main.py, which calls register_security(app);
- the real route table, read statically from main.py and services/rest_api/routers/*.py, so every write route
  and every admin GET route that exists today is checked, not a hand-picked sample.

Each route is mounted on a small stub FastAPI app (same method and path, handler answers 200) with the real
middleware in front, so no database, Redis or provider is needed. The live stack (compose with the token set)
is re-checked by the e2e rebuild task; that part is marked skip below.

Sources: plan/agents/SEC5_rest_auth.md; commit d33954bf "require X-API-Token on write and admin routes (SN-T01)".
"""
from __future__ import annotations

import ast
import importlib
import logging
import os
import re
import sys
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

REPO = Path(__file__).resolve().parents[2]
REST = REPO / "services" / "rest_api"
sys.path.insert(0, str(REST))

TOKEN = "fc-test-token-7f3a"  # test value only
WRITE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def collect_routes() -> list[tuple[str, str, str]]:
    """(method, full path, file) for every @app.* route in main.py and @router.* route in routers/*.py."""
    found: list[tuple[str, str, str]] = []

    def scan(path: Path, obj: str, prefix: str) -> None:
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                continue
            for dec in node.decorator_list:
                if (
                    isinstance(dec, ast.Call)
                    and isinstance(dec.func, ast.Attribute)
                    and isinstance(dec.func.value, ast.Name)
                    and dec.func.value.id == obj
                    and dec.func.attr in {"get", "post", "put", "patch", "delete"}
                    and dec.args
                    and isinstance(dec.args[0], ast.Constant)
                ):
                    found.append((dec.func.attr.upper(), prefix + dec.args[0].value, path.name))

    scan(REST / "main.py", "app", "")
    for path in sorted((REST / "routers").glob("*.py")):
        prefix = ""
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if isinstance(node, ast.Call) and getattr(node.func, "id", None) == "APIRouter":
                for kw in node.keywords:
                    if kw.arg == "prefix" and isinstance(kw.value, ast.Constant):
                        prefix = kw.value.value
        scan(path, "router", prefix)
    return sorted(set(found))


ROUTES = collect_routes()
WRITE_ROUTES = [r for r in ROUTES if r[0] in WRITE_METHODS]
# Admin GETs named by the brief: api-keys, jobs and the data-layer admin routes (every GET in datalayer.py),
# plus the Spotify token status added by SN-T01.
ADMIN_GET_ROUTES = [
    r for r in ROUTES
    if r[0] == "GET" and (r[2] in {"api_keys.py", "jobs.py", "datalayer.py"} or r[1] == "/api/v1/music-auth/spotify/token/status")
]
# Read-only catalog stays open (brief: "Health, docs and read-only catalog stay open").
CATALOG_GET_ROUTES = [r for r in ROUTES if r[0] == "GET" and r[2] == "catalog_reads.py"]


def concrete(path: str) -> str:
    return re.sub(r"\{[^}]+\}", "1", path)


def make_app(token: str | None, routes: list[tuple[str, str, str]]) -> FastAPI:
    if token is None:
        os.environ.pop("SONGNODES_API_TOKEN", None)
    else:
        os.environ["SONGNODES_API_TOKEN"] = token
    auth = importlib.import_module("security.auth")
    auth._401_limits.clear()
    app = FastAPI()

    def handler():
        return {"ok": True, "secret": "admin-data"}

    for method, path, _ in routes:
        app.add_api_route(path, handler, methods=[method])
    app.add_api_route("/health", handler, methods=["GET"])
    auth.register_security(app)
    return app


@pytest.fixture(autouse=True)
def _restore_env():
    before = os.environ.get("SONGNODES_API_TOKEN")
    yield
    if before is None:
        os.environ.pop("SONGNODES_API_TOKEN", None)
    else:
        os.environ["SONGNODES_API_TOKEN"] = before


def test_route_table_was_read():
    assert len(WRITE_ROUTES) >= 40, WRITE_ROUTES
    assert len(ADMIN_GET_ROUTES) >= 8, ADMIN_GET_ROUTES
    assert len(CATALOG_GET_ROUTES) >= 5, CATALOG_GET_ROUTES


def test_main_registers_the_middleware():
    tree = ast.parse((REST / "main.py").read_text(encoding="utf-8"))
    calls = [
        n for n in tree.body
        if isinstance(n, ast.Expr) and isinstance(n.value, ast.Call)
        and getattr(n.value.func, "id", None) == "register_security"
    ]
    assert calls, "main.py does not call register_security(app) at module level"


@pytest.mark.parametrize("method,path,src", WRITE_ROUTES, ids=[f"{m} {p}" for m, p, _ in WRITE_ROUTES])
def test_write_route_needs_the_token_when_set(method, path, src):
    client = TestClient(make_app(TOKEN, [(method, path, src)]))
    url = concrete(path)
    assert client.request(method, url).status_code == 401
    assert client.request(method, url, headers={"X-API-Token": "wrong"}).status_code == 401
    assert client.request(method, url, headers={"X-API-Token": TOKEN}).status_code == 200
    assert client.request(method, url, headers={"Authorization": f"Bearer {TOKEN}"}).status_code == 200


@pytest.mark.parametrize("method,path,src", ADMIN_GET_ROUTES, ids=[p for _, p, _ in ADMIN_GET_ROUTES])
def test_admin_get_route_needs_the_token_when_set(method, path, src):
    client = TestClient(make_app(TOKEN, [(method, path, src)]))
    url = concrete(path)
    res = client.get(url)
    assert res.status_code == 401
    assert "admin-data" not in res.text
    assert client.get(url, headers={"X-API-Token": TOKEN}).status_code == 200


@pytest.mark.parametrize("method,path,src", CATALOG_GET_ROUTES, ids=[p for _, p, _ in CATALOG_GET_ROUTES])
def test_catalog_reads_stay_open_when_set(method, path, src):
    client = TestClient(make_app(TOKEN, [(method, path, src)]))
    assert client.get(concrete(path)).status_code == 200


def test_health_docs_and_preflight_stay_open_when_set():
    client = TestClient(make_app(TOKEN, WRITE_ROUTES[:1]))
    assert client.get("/health").status_code == 200
    assert client.get("/docs").status_code == 200
    assert client.get("/openapi.json").status_code == 200
    # CORS preflight is never blocked (no route answers OPTIONS here, so 405 is fine; 401 is not)
    assert client.options(concrete(WRITE_ROUTES[0][1])).status_code != 401


@pytest.mark.parametrize("method,path,src", WRITE_ROUTES[:3] + ADMIN_GET_ROUTES[:3])
def test_unset_token_leaves_routes_open_and_warns(method, path, src, caplog):
    with caplog.at_level(logging.WARNING, logger="security.auth"):
        client = TestClient(make_app(None, [(method, path, src)]))
    assert client.request(method, concrete(path)).status_code == 200
    assert any("SONGNODES_API_TOKEN is not set" in r.getMessage() for r in caplog.records)


def test_401_is_generic_and_never_echoes_or_logs_the_token(caplog):
    method, path, src = WRITE_ROUTES[0]
    client = TestClient(make_app(TOKEN, [(method, path, src)]))
    with caplog.at_level(logging.DEBUG):
        res = client.request(method, concrete(path), headers={"X-API-Token": TOKEN[:-1] + "X"})
    assert res.status_code == 401
    assert res.json() == {"detail": "Unauthorized"}
    assert TOKEN not in res.text and TOKEN[:-1] not in res.text
    assert not any(TOKEN[:-1] in r.getMessage() for r in caplog.records)


def test_x_api_token_wins_over_a_provider_bearer_token():
    """SN-T01: X-API-Token is read first, so a provider OAuth Bearer header cannot clash with it."""
    method, path, src = WRITE_ROUTES[0]
    client = TestClient(make_app(TOKEN, [(method, path, src)]))
    res = client.request(method, concrete(path), headers={"X-API-Token": TOKEN, "Authorization": "Bearer tidal-oauth-token"})
    assert res.status_code == 200


def test_right_token_still_works_after_repeated_401s():
    method, path, src = WRITE_ROUTES[0]
    client = TestClient(make_app(TOKEN, [(method, path, src)]))
    for _ in range(8):
        assert client.request(method, concrete(path)).status_code == 401
    assert client.request(method, concrete(path), headers={"X-API-Token": TOKEN}).status_code == 200


@pytest.mark.xfail(strict=True, reason=(
    "SEC5 asks for 'a simple in-memory limit on repeated 401s', but security/auth.py:78-83 answers the "
    "sixth and later wrong attempts exactly like the first five (same 401, same body, no Retry-After); "
    "the counter changes nothing. Fix record SEC5-LIMIT in tests/feature-checks/FC-api-auth.md."
))
def test_repeated_401s_are_limited():
    method, path, src = WRITE_ROUTES[0]
    client = TestClient(make_app(TOKEN, [(method, path, src)]))
    answers = [client.request(method, concrete(path), headers={"X-API-Token": "wrong"}) for _ in range(7)]
    first, last = answers[0], answers[-1]
    assert (last.status_code, last.headers.get("retry-after")) != (first.status_code, first.headers.get("retry-after"))


@pytest.mark.skip(reason="Needs the live stack with SONGNODES_API_TOKEN set (compose.dev.yaml rest-api); the e2e rebuild task runs it.")
def test_live_stack_write_route_needs_the_token():
    """curl -X POST http://127.0.0.1:8082/api/v1/target-tracks -> 401; with -H 'X-API-Token: $SONGNODES_API_TOKEN' -> 2xx/422."""
