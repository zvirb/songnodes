import ast
import importlib
import logging
import os
import pkgutil
from fastapi.routing import APIRoute
from fastapi import APIRouter
import sys

logger = logging.getLogger(__name__)

def _defines_register(package_dirs, module_name):
    """True if the module's source has a top-level register() function.

    Read from source so that routers without register(app) (legacy modules main.py does not
    mount, such as data_quality) are never imported at startup. Returns None when there is no
    source file to read, and the caller falls back to importing the module.
    """
    for d in package_dirs:
        path = os.path.join(d, f"{module_name}.py")
        if os.path.isfile(path):
            with open(path, encoding="utf-8") as f:
                tree = ast.parse(f.read(), filename=path)
            return any(isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name == "register"
                       for n in tree.body)
    return None


def register_all(app):
    """
    Import every module in routers that defines register(app) and is not already
    included explicitly by main.py. Call each once, in module-name order.
    """
    import routers

    modules = []
    for _, module_name, is_pkg in pkgutil.iter_modules(routers.__path__):
        if not is_pkg:
            modules.append(module_name)

    modules.sort()

    app_routes = set()
    for r in app.routes:
        if isinstance(r, APIRoute):
            for m in r.methods:
                app_routes.add(f"{m}:{r.path}")

    for module_name in modules:
        try:
            mod_name = f"routers.{module_name}"
            # See ADR-085: register_all runs at end of main.py and deduplicates already-mounted routes safely


            if _defines_register(list(routers.__path__), module_name) is False:
                logger.debug(f"Skipping {module_name}: no top-level register(app)")
                continue

            mod = importlib.import_module(mod_name)

            if hasattr(mod, "register") and callable(mod.register):
                is_included = False

                if hasattr(mod, "router") and isinstance(mod.router, APIRouter):
                    for r_route in mod.router.routes:
                        if isinstance(r_route, APIRoute):
                            for m in r_route.methods:
                                if f"{m}:{r_route.path}" in app_routes:
                                    is_included = True
                                    break
                        if is_included:
                            break

                if not is_included:
                    for route in app.routes:
                        if hasattr(route, 'original_router') and hasattr(mod, "router"):
                            if id(route.original_router) == id(mod.router):
                                is_included = True
                                break

                if not is_included:
                    mod.register(app)
                    logger.info(f"Registered router from {module_name}")
        except Exception as e:
            logger.error(f"Failed to load router module {module_name}: {str(e)}")
            raise
