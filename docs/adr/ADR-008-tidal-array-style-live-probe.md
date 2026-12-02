# ADR-008: Probe both `comma` and `repeat` TIDAL array encodings in live contract tests

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/live/test_provider_contracts.py` (line 51)

## Context

The TIDAL API has historically exhibited ambiguity over whether repeated query parameters (`repeat`) or comma-joined parameters (`comma`) are accepted for batch ISRC lookups. Hardcoding a single `array_style` assertion in the live provider contract test would hide upstream API behavior changes rather than diagnosing which style currently succeeds or fails.

## Decision

Keep the loop in `tests/live/test_provider_contracts.py` that probes both `comma` and `repeat` `array_style` modes and reports their result counts or `ProviderError` outcomes without failing the test on one encoding.

## Consequences

- Upstream TIDAL query-encoding drift is surfaced directly in the live provider contract report without breaking the probe when one encoding fails.
