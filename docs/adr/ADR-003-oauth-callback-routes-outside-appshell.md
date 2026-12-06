# ADR-003: Render OAuth callback routes outside `AppShell`

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/App.tsx` (line 26)

## Context

OAuth sign-in flows (`/callback/spotify`, `/oauth/callback`, `/callback/:service`) can return inside a dedicated pop-up window rather than the main application window. Wrapping them in `AppShell` would mount navigation drawers, headers, and application chrome inside the pop-up callback window.

## Decision

Mount the OAuth callback `<Route>` elements as siblings outside `<Route element={<AppShell />}>` in `frontend/src/App.tsx`. Do not move them inside `AppShell`.

## Consequences

- OAuth callback returns render cleanly without navigation shell chrome whether opened in a pop-up or a full tab.
