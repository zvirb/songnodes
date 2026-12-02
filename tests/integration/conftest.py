"""
Pytest configuration for integration tests.

The test_dev_* modules run against the development Compose stack (scripts/start-dev.sh:
REST 8082, graph 8084, worker) and need no fixtures from here.
"""
import sys
from pathlib import Path

# See ADR-059: add tests/integration to sys.path for bare sibling imports under pytest and unittest
_INTEGRATION_DIR = str(Path(__file__).resolve().parent)
if _INTEGRATION_DIR not in sys.path:
    sys.path.insert(0, _INTEGRATION_DIR)
