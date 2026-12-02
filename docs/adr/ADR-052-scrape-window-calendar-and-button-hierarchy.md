# ADR-052: Scrape Window Calendar Semantics and Button Hierarchy

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/features/pipeline/ScrapeWindowCard.tsx`

## Context

`ScrapeWindowCard` manages `/api/v1/scrape/window`:

1. **Schedule semantics:** `GET/PUT /api/v1/scrape/window` stores `{starts_on, ends_on, updated_at}` representing inclusive Melbourne calendar days during which the hourly target scrape may queue jobs. Both `null` enables every day; one `null` leaves that bound open; manual scrapes are never gated by this window.
2. **Button hierarchy:** Because `/pipeline` reserves its single primary button for "Queue scrape", "Save" uses default button styling and "Clear" uses quiet styling.
3. **Retry trigger effect:** `attempt` state is intentionally included in `useEffect(..., [attempt])` (with `oxlint-disable-next-line react/exhaustive-effect-dependencies`) solely so clicking "Try again" re-triggers loading.

## Decision

Keep inclusive Melbourne calendar day window semantics, secondary Save / quiet Clear hierarchy, and the `attempt` dependency trigger.

## Consequences

Promoting Save to primary breaks the single-primary-CTA budget on `/pipeline`, and removing `attempt` from the effect dependencies breaks retry button reloads.
