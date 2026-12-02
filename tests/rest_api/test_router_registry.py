import sys
import pytest
from fastapi.testclient import TestClient

sys.path.append("services/rest_api")
sys.path.append("services")

def test_routes_unchanged():
    import main


    client = TestClient(main.app)
    resp = client.get("/openapi.json")

    assert resp.status_code == 200
    openapi_data = resp.json()
    assert "/api/v1/library/search" in openapi_data["paths"]

def test_router_duplicate_guard():
    import main
    import router_registry
    import sys, types
    from fastapi import APIRouter

    fake_router = APIRouter()
    @fake_router.get("/fake_test")
    def fake_test(): pass

    class FakeModule:
        def __init__(self):
            self.router = fake_router
            self.register_calls = 0

        def register(self, app):
            self.register_calls += 1
            app.include_router(self.router)

    fake_mod = FakeModule()

    import pkgutil
    import importlib

    original_iter_modules = pkgutil.iter_modules
    def mock_iter_modules(path):
        yield None, "fake_router", False

    pkgutil.iter_modules = mock_iter_modules

    original_import_module = importlib.import_module
    def mock_import_module(name):
        if name == "routers.fake_router":
            return fake_mod
        return original_import_module(name)

    importlib.import_module = mock_import_module

    try:
        main.app.include_router(fake_mod.router)

        router_registry.register_all(main.app)

        assert fake_mod.register_calls == 0
    finally:
        pkgutil.iter_modules = original_iter_modules
        importlib.import_module = original_import_module

def test_router_discovery():
    import main
    import router_registry
    import sys, types
    from fastapi import APIRouter

    fake_router = APIRouter()
    @fake_router.get("/fake_discover")
    def fake_discover(): pass

    class FakeModule:
        def __init__(self):
            self.router = fake_router
            self.register_calls = 0

        def register(self, app):
            self.register_calls += 1
            app.include_router(self.router)

    fake_mod = FakeModule()

    import pkgutil
    import importlib

    original_iter_modules = pkgutil.iter_modules
    def mock_iter_modules(path):
        yield None, "fake_discover_router", False

    pkgutil.iter_modules = mock_iter_modules

    original_import_module = importlib.import_module
    def mock_import_module(name):
        if name == "routers.fake_discover_router":
            return fake_mod
        return original_import_module(name)

    importlib.import_module = mock_import_module

    try:
        router_registry.register_all(main.app)

        assert fake_mod.register_calls == 1
    finally:
        pkgutil.iter_modules = original_iter_modules
        importlib.import_module = original_import_module


def test_dormant_routers_are_not_imported():
    """Routers without a top-level register(app) are read from source, never imported.

    data_quality.py has no register() and is not mounted by main.py; importing it at startup
    pulled in sqlalchemy.ext.asyncio and crashed rest-api when greenlet was absent (26 Oct).
    """
    # See ADR-066: import main first for side-effect registration and circular-import ordering
    import main  # noqa: F401
    import router_registry
    import routers
    dirs = list(routers.__path__)
    assert router_registry._defines_register(dirs, "data_quality") is False
    assert router_registry._defines_register(dirs, "library_search") is True
    assert "routers.data_quality" not in sys.modules
    assert router_registry._defines_register(dirs, "no_such_module") is None
