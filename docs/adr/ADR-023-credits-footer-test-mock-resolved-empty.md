# ADR-023: Mock resolved empty list for fetchAttributions failure in CreditsFooter tests

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/shell/CreditsFooter.test.tsx` (lines 60–71)

## Context

In production, `fetchAttributions` catches network and HTTP errors internally and resolves with `[]`, so `CreditsFooter` awaits `fetchAttributions().then(...)` without an extra `.catch()` rejection handler. Using `mockRejectedValue(...)` in unit tests would trigger an unhandled promise rejection rather than exercising the fallback path.

## Decision

Mock failure in the `'keeps static list if fetch is rejected/failed'` test case using `fetchSpy.mockResolvedValue([])` to match `fetchAttributions`'s internal error-catching contract.

## Consequences

- Keeps the test aligned with the real `fetchAttributions` error-handling boundary while preventing spurious unhandled-rejection failures in Vitest.
