# ADR-004: Preserve CSS stylesheet import order in `main.tsx`

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/main.tsx` (line 4)

## Context

`design-system/17-governance.md` requires design-system tokens and bundle styles to load before legacy variable aliases and app-level CSS so cascade precedence resolves tokens first, component styles second, alias remappings third, and app layout overrides last.

## Decision

Keep the explicit stylesheet import sequence in `frontend/src/main.tsx`:
1. `./styles/design-system/tokens.css`
2. `./styles/design-system/bundle.css`
3. `./styles/legacy-aliases.css`
4. `./styles/app.css`

Do not reorder these imports alphabetically or via import sorting.

## Consequences

- CSS custom properties and app layout overrides remain deterministic across builds.
