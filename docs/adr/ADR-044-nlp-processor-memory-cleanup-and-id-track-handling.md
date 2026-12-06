# ADR-044: NLP Processor Memory Cleanup and Unknown Track Handling

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/nlp-processor/main.py`
  - `services/nlp-processor/tracklist_extractor.py`

## Context

Two operational constraints govern memory stability and downstream enrichment spend in `services/nlp-processor`:

1. **Explicit memory release (`main.py`, `tracklist_extractor.py`):** Loaded spaCy language models expose no explicit `.close()` method, and spaCy `Doc` instances plus large Ollama HTTP response payloads can accumulate container RSS under sustained request volume.
2. **Unidentified tracklist entries (`tracklist_extractor.py`):** Setlists frequently include placeholder entries such as `ID - ID` or `Unknown - Unknown`. Downstream metadata enrichment services charge/rate-limit external API lookups on unresolved tracks unless marked intentionally unknown.

## Decision

1. Clear model references (`nlp_processor.nlp = None`, `tracklist_extractor.nlp = None`) in `cleanup_nlp_resources`, dereference `response = None` in `finally` blocks on Ollama handlers (`main.py`), and clear `doc = None` and call `gc.collect()` in `finally` blocks in `TracklistExtractor` (`tracklist_extractor.py`) to release native/Python memory promptly.
2. Emit `ID - ID` / `Unknown - Unknown` / `TBD` / `TBA` entries with `confidence: 0.99` and `is_id: True` in `_extract_structured_patterns` so downstream enrichment skips wasted external API calls.

## Consequences

Do not remove the `finally` cleanup/`gc.collect()` blocks without profiling container RSS under load, and do not drop `is_id: True` or lower confidence on placeholder `ID - ID` tracks unless enrichment filtering is replaced.
