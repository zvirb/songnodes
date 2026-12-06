# ADR-005: Suppress browser context menu on `<canvas>` elements

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/main.tsx` (line 13)

## Context

The interactive graph view renders onto an `HTMLCanvasElement`, where right-clicking opens the application's own node/edge context menu. Leaving the browser's default right-click context menu enabled on `<canvas>` obscures and conflicts with the custom graph menu.

## Decision

Keep the document-level `contextmenu` listener in `frontend/src/main.tsx` that calls `e.preventDefault()` when `e.target instanceof HTMLCanvasElement`, while leaving native right-click menus intact everywhere outside `<canvas>`.

## Consequences

- Right-clicking on the graph canvas opens only the app's custom context menu, while text inputs and regular DOM elements retain standard browser context menus.
