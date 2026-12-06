# ADR-016: Keep `tabIndex={0}` and `aria-label` on horizontally scrollable `DataTable` regions

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/features/camelot/CamelotPage.tsx` (line 117)

## Context

`CamelotPage` uses the design-system `sn-data-table--stack` pattern where rows stack into cards below `600px` width to avoid horizontal scrolling on phones, while at wider viewports the `.sn-tablebox` container can scroll horizontally. Axe accessibility rule `scrollable-region-focusable` requires keyboard focusability (`tabIndex={0}`) and an accessible name (`aria-label`) on scrollable regions, even though `oxlint` warns on `jsx-a11y/no-noninteractive-tabindex`.

## Decision

Keep `tabIndex={0}` and `aria-label="Tracks by key"` on `<section className="sn-tablebox sn-data-table__box">` in `frontend/src/features/camelot/CamelotPage.tsx`. Do not remove `tabIndex={0}` to silence `jsx-a11y/no-noninteractive-tabindex`.

## Consequences

- Keyboard users can scroll wide tables horizontally and axe `scrollable-region-focusable` checks stay green.
