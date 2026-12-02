# ADR-064: Frontend Lib Transport, Sanitization, and Design-System Bridges

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/lib/apiBase.ts`
  - `frontend/src/lib/graphColours.ts`
  - `frontend/src/lib/songnodes.tsx`
  - `frontend/src/lib/textInset.ts`
  - `frontend/src/lib/utils.ts`

## Context

`frontend/src/lib/` bridges SongNodes browser APIs, design-system tokens, E2E layout validation, and XSS defense:

1. **Same-origin API routing & OAuth redirect origin (`apiBase.ts`):**
   - API traffic defaults to same-origin (`/api/...` proxied by Vite in dev and nginx in Compose). Explicit `VITE_API_BASE_URL` overrides pass through `isTrustedOrigin` to reject SSRF, backslashes, embedded userinfo, and non-HTTP(S) schemes.
   - `oauthRedirectUri` supports `VITE_OAUTH_REDIRECT_ORIGIN` because Spotify only accepts loopback OAuth redirects registered as `127.0.0.1` (not `localhost`).
2. **Runtime PIXI token colours & OS theme observer (`graphColours.ts`):**
   - PIXI requires `0xRRGGBB` numbers rather than CSS strings, so colours are resolved at runtime from `:root`, resolving `var()` aliases and functional colours through a probe element rather than hard-coding colours.
   - `watchGraphColours` listens to both `data-theme` attribute changes and `prefers-color-scheme` media changes because `"system"` mode follows the OS without mutating `data-theme`.
3. **Design-system wrapper (`songnodes.tsx`):**
   - Typed bindings around `window.SongNodes` synced from `design-system/components/bundle.js` via `scripts/sync-design-system.sh`; files under `frontend/src/styles/design-system/` must never be edited directly.
4. **Pure DR-050 text-inset checker (`textInset.ts`):**
   - Pure geometry shared with `tests/e2e/design-rules.spec.ts` and `textInset.test.ts` (never imported by runtime app code); includes a 0.5px sub-pixel tolerance so 7.6px rendered insets from 8px padding do not fail falsely, and exempts `KeyPicker` grid cells per the design-system spec.
5. **URL-only response sanitization (`utils.ts`):**
   - `sanitizeInput` removes control characters and neutralizes `javascript:`, `vbscript:`, and non-image `data:` schemes to `about:blank`, deliberately omitting HTML entity encoding because React escapes rendered text (encoding would display `&amp;` to users and corrupt stored database values).
   - `sanitizeObject` sanitizes API response strings so dangerous URLs cannot reach `href` attributes while leaving outgoing request payloads raw.

## Decision

Retain the transport origin validation, runtime CSS probe and system theme listener, synced bundle wrapper boundary, pure DR-050 geometry tolerances/exemptions, and URL-only response sanitization behaviour, documented by one-line `// See ADR-064` pointers in code.

## Consequences

Hard-coding PIXI colours breaks theming; removing `prefers-color-scheme` listening breaks `"system"` theme graph colours; adding HTML entity encoding to `sanitizeInput` double-escapes UI text and pollutes persisted tracks; and importing `textInset.ts` from app runtime bundles dead test-check geometry.
