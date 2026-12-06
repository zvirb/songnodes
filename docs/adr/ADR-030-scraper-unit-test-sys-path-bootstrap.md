# ADR-030: Add scrapers directory to sys.path in scraper unit tests

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/unit/scrapers/conftest.py` (lines 5–7)

## Context

In production Docker containers, the `scrapers/` directory is copied to `/app`, so spider and pipeline modules resolve bare sibling imports such as `from items import ...` and `from utils.processors import ...`. Running `pytest` from the repository root does not place `scrapers/` on `sys.path`.

## Decision

Insert the resolved `scrapers/` directory path at index 0 of `sys.path` inside `tests/unit/scrapers/conftest.py` so unit tests mirror container import resolution without restructuring scraper packages.

## Consequences

- Scraper unit tests run directly from the repository root without needing custom `PYTHONPATH` overrides.
