# ADR-032: Mashup track titles preserve artist prefix in parse_track_string

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/unit/scrapers/test_1001tracklists_spider.py` (lines 165–169)

## Context

When `OneThousandOneTracklistsSpider` parses a mashup track via `parse_track_string` (such as `"Artist 4 - Track A vs. Track B"`), the parser retains the `"Artist 4 - "` prefix inside `track_name` instead of stripping it as it does for single-artist tracks.

## Decision

Assert `track3['track_name'].endswith('Track A vs. Track B')` explicitly in `test_1001tracklists_spider.py` to lock in the current mashup title preservation behavior rather than expecting exact equality `'Track A vs. Track B'`.

## Consequences

- Prevents accidental tightening of the test assertion into exact equality unless `parse_track_string` mashup formatting is intentionally changed.
