# ADR-072: Frontend Vite Build and Worker Bundling Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/vite.config.ts`

## Context

`frontend/vite.config.ts` configures Rollup chunk splitting, cache-busting, and Web Worker bundling for the React + PIXI.js frontend:

1. **Content-hash cache busting without entry query strings:**
   - Asset cache busting uses `[name]-[hash]` filenames in `build.rollupOptions.output`. Never append `?v=` query strings to the entry script because lazy-loaded chunks import the entry by its plain URL, causing the browser to fetch and execute the application twice.
2. **`codeSplitting.groups` ordering:**
   - Vendor chunk groups (`pixi-vendor`, `d3-vendor`) precede component groups (`graph-visualization`, `ui-components`) because earlier groups capture the modules their members import.
3. **`assetsInlineLimit: 0` for PIXI.js workers:**
   - Disables asset inlining so PIXI.js web workers are emitted as standalone ES module files rather than failing to load when inlined.

## Decision

Retain content-hash asset naming without `?v=` entry query parameters, vendor-first `codeSplitting.groups` order, and `assetsInlineLimit: 0` in `frontend/vite.config.ts`, marking each rule with a one-line `// See ADR-072` pointer.

## Consequences

Re-enabling asset inlining breaks PIXI web workers; reordering vendor groups after component groups splits shared runtime dependencies unexpectedly; and adding entry query strings triggers duplicate app initialization.
