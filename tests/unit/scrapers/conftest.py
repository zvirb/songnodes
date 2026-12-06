"""Path setup for the scraper unit tests."""
import sys
from pathlib import Path

# See ADR-030: add scrapers/ to sys.path to match container /app import root
_SCRAPERS_DIR = str(Path(__file__).resolve().parents[3] / "scrapers")
if _SCRAPERS_DIR not in sys.path:
    sys.path.insert(0, _SCRAPERS_DIR)
