# ADR-050: Scraper Processors Local Import and Remix Parser Precedence

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `scrapers/utils/processors.py`
  - `scrapers/utils/remix_parser.py`

## Context

Two parsing invariants live under `scrapers/utils/`:

1. **Local artist cleaner import (`processors.py`):** Scrapy jobs execute with `scrapers/` on `sys.path` and import `normalize_artist_name` from the sibling top-level `artist_name_cleaner` module in `scrapers/`.
2. **Label vs remix precedence & Unicode support (`remix_parser.py`):** Bracketed tokens like `[Anjunabeats]` can collide with remix/version heuristics if not matched against `KNOWN_LABELS` first. Additionally, `remix_artist_pattern` preserves Unicode character ranges so accented international artist names (e.g., `Tiësto`) match.

## Decision

1. Keep `from artist_name_cleaner import normalize_artist_name as _normalize_artist_name` until `scrapers/` is packaged as a namespace distribution.
2. Match `KNOWN_LABELS` on bracketed tokens ahead of `REMIX_KEYWORDS`, and keep Unicode matching in `remix_artist_pattern`.

## Consequences

Changing the import path breaks Scrapy runtime resolution; reversing label precedence misclassifies record labels as remix credits; narrowing `remix_artist_pattern` to ASCII drops non-ASCII remixer names.
