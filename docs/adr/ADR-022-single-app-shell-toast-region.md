# ADR-022: Mount a single ToastRegion at the AppShell root

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/shell/AppShell.tsx` (lines 213–215)

## Context

Per the SongNodes design-system `Toast` component contract, toast notifications are delivered into a shared live region (`ToastRegion`) and individual route pages must not mount competing or duplicate ARIA live regions or miss early toasts triggered during initial shell mount.

## Decision

Render a single `<ToastRegion />` directly inside `AppShell` outside the lazy route `<Outlet />` so it stays mounted once for the entire application lifetime.

## Consequences

- Route components can emit toasts without managing region lifecycle, and accessibility announcements are never duplicated by nested `<ToastRegion />` instances.
