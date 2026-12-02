# ADR-071: Frontend Pages State Migration and Layout Contracts

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/pages/GraphPage.tsx`
  - `frontend/src/pages/HomePage.test.tsx`
  - `frontend/src/pages/ScraperProgressPage.tsx`
  - `frontend/src/pages/SettingsPage.tsx`

## Context

Route page components and tests enforce several migration, cache, and layout-ordering contracts:

1. **Legacy TIDAL token migration (`GraphPage.tsx`):**
   - `GraphPage` runs a one-time migration of legacy TIDAL OAuth tokens from `localStorage` into the Zustand store on mount so existing sessions survive store upgrades.
2. **Library cache reset in tests (`HomePage.test.tsx`):**
   - Forces a refresh of the module-level library cache on mount so tests read from mocked `fetch` responses rather than cached data from prior tests.
3. **Count contract & active-scrape card retention (`ScraperProgressPage.tsx`):**
   - Reads the dedicated `/count` contract instead of inferring totals from a paginated list response.
   - Retains scrape stages cards (newest first, up to 5) for jobs observed as queued or running during the current page visit until navigating away, even after completion.
4. **Design-system group ordering & legacy settings route alias (`SettingsPage.tsx`):**
   - Sorts dynamically rendered settings cards by design-system group (API keys, colour and size, logins and connections, About) while preserving relative order inside each group.
   - Preserves `/settings/scraper-keys` as a backwards-compatible single-page view of all service API keys.

## Decision

Keep the one-time TIDAL token migration, test library-cache refresh, dedicated count contract, in-visit 5-card scrape stage retention, design-system group sorting, and `/settings/scraper-keys` route alias, leaving one-line `// See ADR-071` pointers in code.

## Consequences

Removing TIDAL migration drops persisted legacy tokens; skipping cache invalidation in `HomePage.test.tsx` introduces cross-test coupling; assuming list endpoints return total counts breaks telemetry cards; and removing `/settings/scraper-keys` breaks bookmarked settings URLs.
