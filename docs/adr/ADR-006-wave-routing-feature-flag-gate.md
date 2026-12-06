# ADR-006: Gate wave routing behind `VITE_ENABLE_WAVE_ROUTING`

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/vite-env.d.ts` (line 10)
  - `docs/DEVELOPMENT.md` (lines 6–9)

## Context

Wave routing belongs to milestone 6 and is not yet validated for end users (as documented in `AGENTS.md` and `docs/DEVELOPMENT.md`). Removing or enabling the `VITE_ENABLE_WAVE_ROUTING` visibility gate prematurely exposes unvalidated routing UI.

## Decision

Keep `VITE_ENABLE_WAVE_ROUTING` strictly as a visibility gate defaulted off until milestone-6 route validation is complete. Do not remove the flag or default it to enabled in production builds before validation.

## Consequences

- Incomplete wave-routing controls stay hidden in production and standard dev builds while remaining testable when explicitly enabled.
