# ADR-092: Design System Bundle (`bundle.js`) and Type Declaration (`*.d.ts`) Decisions

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `design-system/components/bundle.js`
  - `design-system/components/index.d.ts`
  - `design-system/source/types/*.d.ts`

## Context

`design-system/components/bundle.js` combines `design-system/source/bundle.src.js` (covered in `ADR-091`) with compiled/ported helper modules (`SN_LIVE`, `SongNodes.diag`, `SongNodes.save`, `SongNodes.resp`, `CardFlag`, `rowAsk`, and `SuggestionActions`), while `design-system/components/index.d.ts` and `design-system/source/types/*.d.ts` mirror the component prop specifications. Keeping machine-readable headers, FLIP/outbox/retry invariants, privacy redaction rules, and focus-management guards documented via ADRs ensures neither build artifacts nor synced frontend copies drift silently.

## Decision

1. **Bundle Header & Core Helpers (`design-system/components/bundle.js` lines 1–850):**
   - Line 1 carries `/* @ds-bundle: {"format":4,"namespace":"SongNodes","components":[]} */`, a machine-readable metadata header required by the design-system tooling and explicitly allowlisted on line 1 in `scripts/check_comments.py`.
   - Lines 2–850 implement the helpers built from `design-system/source/bundle.src.js`; their non-obvious decisions are recorded in `ADR-091`.

2. **LiveChange (`SN_LIVE` / `SongNodes.live`, `bundle.js` lines 851–1237):**
   - `LVC-034`, `LVC-008`, `LVC-016`, `LVC-014`, `LVC-015`, `LVC-025`, `LVC-027`, `LVC-028`, `LVC-032`, `LVC-033`, `LVC-036`–`043`: enforces movement caps, 4s/8s marker timeouts, 5 retries with exponential backoff and equal jitter (10s timeout per try), 60s placeholder timeout, and FLIP animation durations by distance.
   - `data-motion="full"` overrides the OS reduced-motion setting (`MNU-108`–`111`); storage-refusal in `motionToggle` keeps the preference for the current visit.
   - Element generation counters invalidate stale timers/observers; `whenSeen` triggers only when an element is visible and the user has interacted with the page; FLIP measures final layout first so scroll anchoring holds; outermost keyed elements absorb inner child moves.
   - `LIV-008` / `LIV-017`: row markers attach to the first cell so horizontal table scroll keeps them visible; polite live regions clear text before updating so repeated announcements fire; put-backs emit an `InlineMessage` after the list/table (never inside a table, never a toast); `.sn-lc-wave` bars stay static.

3. **Diagnostics (`SongNodes.diag`, `bundle.js` lines 1238–1336):**
   - Redaction regexes (`QUOTED`, `SECRET`, `BEARER`, `TOKEN`) strip titles, credentials, bearer tokens, and path prefixes from diagnostic lines.
   - All `diag` probes, storage reads, and legacy `execCommand` clipboard fallbacks follow a strict never-throws contract so telemetry never breaks the page.
   - `SongNodes.save` logs steps and kept/failed saves through `diag.report()`.

4. **QuickSave & Settings (`SongNodes.save`, `bundle.js` lines 1337–1611):**
   - `whyOf()` classifies errors as `refused` (explicit `{refused:true}` / refusal name), `away` (`offline`/`unreachable`/`!navigator.onLine`), `unanswered`, or `failed`; neither `refused` nor `away` is retried (`QSV-025`, `QSV-026`).
   - `afterPaint` pairs two animation frames with a timer fallback in backgrounded tabs where `requestAnimationFrame` pauses.
   - Active controls stay `aria-busy` rather than disabled (`QSV-010`), retryable jobs retain their initial UID (`QSV-021`), custom deadlines execute once (`QSV-020`), and lanes release immediately before settling so `pending()` reflects true queue depth.
   - `setting()` keeps storage-refused preferences in memory for the session and warns once per key.

5. **Responsive Pages & Outbox (`SongNodes.resp`, `bundle.js` lines 1612–1958):**
   - `SongNodes.save` is looked up dynamically at send time because bundle modules load independently.
   - Loading messages appear after 1s inside reserved row height so skeleton swap causes zero vertical shift.
   - Outbox keeps away/offline edits instead of rolling back (`LS_RESP 1.0.1` fix), supersedes pending waiting edits with newer values while keeping failed rows visible, puts storage errors in an `InlineMessage` (never toast), uses a modal bottom sheet on phone, allows one open `SideSheet`, and reserves toasts strictly for `"Kept from earlier"` confirmation.

6. **CardFlag, In-Row Ask & SuggestionActions (`bundle.js` lines 1959–2141):**
   - `CARD_FLAGS` stays identical to `components/CardFlag/README.md`.
   - Fixed-viewport tip positioning probes `(0, 0)` to offset transformed containing blocks inside clipped boxes.
   - Flag tips install a capture-phase `Escape` handler before `InfoTip`'s listener to return focus to the flag button without reopening the tip; suggestion tips open on hover/focus/long-press while taps execute actions (or open tips only for unavailable/done items).

7. **Type Declarations (`index.d.ts`, `source/types/*.d.ts`):**
   - Canonical component documentation lives in `design-system/components/*/README.md`; `.d.ts` files carry TypeScript interfaces synchronized to `frontend/src/styles/design-system/` via `scripts/sync-design-system.sh`.

## Consequences

- Agents modifying `design-system/components/bundle.js` or type definitions must maintain these runtime contracts and run `scripts/sync-design-system.sh` afterwards so `frontend/src/styles/design-system/` stays in sync.
- Key locations carry one-line `// See ADR-091/092: ...` or `/* See ADR-091/092: ... */` pointers.
