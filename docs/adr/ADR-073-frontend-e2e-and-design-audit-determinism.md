# ADR-073: Frontend E2E and Design Audit Determinism

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/playwright.config.ts`
  - `frontend/scripts/design-system-audit.mjs`
  - `frontend/scripts/smoke-dev.mjs`
  - `frontend/tests/e2e/all-pages.spec.ts`
  - `frontend/tests/e2e/design-rules.spec.ts`
  - `frontend/tests/e2e/fixtures.ts`
  - `frontend/tests/e2e/library.spec.ts`
  - `frontend/tests/e2e/sets.spec.ts`
  - `frontend/tests/e2e/visual.spec.ts`
  - `frontend/tests/setup/webgl.ts`

## Context

The frontend Playwright E2E suite, visual regression checks, and dev smoke scripts rely on strict determinism rules:

1. **Playwright isolation & SwiftShader WebGL (`playwright.config.ts`, `tests/setup/webgl.ts`):**
   - Runs sequentially (`workers: 1`, `retries: 0`) so flaky tests fail immediately. Chromium uses SwiftShader software WebGL flags so graph rendering and screenshots are independent of host GPU hardware, and visual baselines are only captured/verified in the Linux Playwright Docker image.
2. **Dynamic CSS resolution & Vite module identity (`scripts/design-system-audit.mjs`, `scripts/smoke-dev.mjs`):**
   - `design-system-audit.mjs` measures computed `rem` heights via a live DOM element rather than assuming a 16px root font size, and scrolls the real document while recording short pages explicitly as untested.
   - `smoke-dev.mjs` inspects the timestamped module URL loaded by React in Vite dev mode before importing it dynamically.
3. **Zero-console-error guarantee (`tests/e2e/fixtures.ts`):**
   - Extends every test to fail unconditionally on any browser console error or uncaught page exception.
4. **Controlled timer interception (`tests/e2e/all-pages.spec.ts`):**
   - Intercepts only the 3-second OAuth callback redirect timer during full-page audits so React and axe retain real timers.
5. **Layout & DR-050 text-inset boundaries (`tests/e2e/design-rules.spec.ts`):**
   - Exempts horizontal scroll containers from page-gutter clipping, clips measured element bounds by overflow-hiding ancestors (content box for `text-overflow: ellipsis`, padding box otherwise), and excludes non-main chrome, form inputs, SVG text, off-screen panels, and `EXCLUDED_BOX_CLASSES`.
6. **DOM/CSS behavioural assertions (`tests/e2e/library.spec.ts`, `sets.spec.ts`):**
   - Checks rendered set-builder state after `?pool=crate` navigation because the page replaces the URL query; verifies WCAG 2.5.8 24×24px row icon targets on fixture rows; accounts for CSS `<q>` quotes absent from `textContent`; and asserts `ConfirmDialog` initially focuses Cancel.
7. **Deterministic visual baselines (`tests/e2e/visual.spec.ts`):**
   - Hides dynamic timestamps via `visual.css` rather than mask overlays (which paint over the open NavDrawer), falls back to viewport screenshots when page height exceeds SwiftShader's 8192px texture limit, stubs empty pipeline endpoints, and fixes `page.clock` to `FIXED_NOW` after `library.fixture.json`'s last play (24 Oct 2026) so weekly counts remain constant.

## Decision

Preserve these test determinism, viewport/overflow geometry, SwiftShader, and fixture contracts across all frontend E2E and audit scripts, referencing this ADR via one-line `// See ADR-073` pointers.

## Consequences

Relaxing worker/retry policies hides flakiness; changing timer interception, SwiftShader height fallbacks, visual clock pinning, or overflow clipping breaks visual or DR-050 parity across developer and CI machines.
