# ADR-091: Design System Source, Token Generator, and Preview Helpers Decisions

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `design-system/linters/check.py`
  - `design-system/source/agentconf/build_agentconf.py`
  - `design-system/source/build_bundle.py`
  - `design-system/source/build_tokens.py`
  - `design-system/source/bundle.src.js`
  - `design-system/source/previews/pagesb/src/common.js`

## Context

The authored sources under `design-system/` generate `tokens.css`, `components/bundle.js`, `components/bundle.css`, agent configuration, preview pages, and lint enforcement. They encode governance constraints (INP-OVERRIDE, TYP-086/087, GOV-038), colour-space gamut clamping and colour-blind palettes, harmonic-1 and `DR-034`/`DR-035`/`DR-056`/`DR-057` algorithms, security sanitization, browser-storage fallbacks, and ARIA interaction timing guarantees.

## Decision

1. **Governance, Bundle Composition, and Agent Configuration (`linters/check.py`, `build_agentconf.py`, `build_bundle.py`):**
   - `linters/check.py` enforces `INP-OVERRIDE`/`GOV-038` by flagging `.sn-*` rule overrides in page styles while skipping `source/css/` and `components/bundle.css` where those classes originate.
   - `build_agentconf.py` keeps the historical source archive separate from `rules.yaml` to satisfy schema constraints.
   - `build_bundle.py` appends `livechange.src.js` and `source/js/*.src.js` in sorted name order after `bundle.src.js` establishes `window.SongNodes`.

2. **Token Generation, Colour Gamut, Print `@page` Boxes, and Typography Scale (`build_tokens.py`):**
   - OKLCH conversions iteratively reduce chroma until colours fit within the sRGB gamut.
   - Theme surface tokens target charcoal dark (`dark`), warm-neutral (`light`), and pure black (`booth`); harmony tokens avoid lavender brand collision; traffic-light status tokens always pair with glyphs and wording; chart slots follow an Okabe-Ito colour-blind-safe palette; booth `ok`/`bad` tokens preserve explicit lightness separation; Camelot keys step 30° per wheel position; and WorkQueue tokens alias existing tokens so all themes inherit changes automatically.
   - Typography tokens `--fs-*`, `--lh-*`, and `--fw-*` derive strictly from the named type scale without off-scale sizes (`TYP-086`, `TYP-087`).
   - Print `@page` margin boxes cannot read CSS custom properties, so values are interpolated directly from token tables; `@page sheet` places page numbers in the top margin box to clear the PrintSheet footer.

3. **Core Runtime Helpers (`bundle.src.js`):**
   - **Harmonic & Tempo Engine (`harmonic-1`, `DR-056`):** Float noise is cleared before rounding half away from zero; energy steps apply Naarm step labels/verdicts; half-/double-time tempo comparisons are valid when strictly closer and within 8 BPM, capped at `"compatible"`.
   - **Graph Layout & Neighbourhood (`DR-034`, `DR-035`, `DR-057`):** Link band thresholds fit quartiles cross-checked against 4-class Jenks (defaulting below 200 links). Weak links render only when top-2 for an endpoint or touching the anchor/focus. `ringLayout` uses binary heaps to replicate scan/sort selection in `O(n log n)`, merges bidirectional angular walks around parent sectors, places unlinked tracks on shared outer rings, and reserves node clearance boxes including state ring, zoom-1.5 label, and `"Now"` tag. `neighbourhood` reuses the same heap ordering.
   - **Dates, Calendar & Duration (`en-AU`, `Australia/Melbourne`):** Date-only ISO strings are formatted without timezone shifts; durations accept seconds; `today()` always evaluates Melbourne local date rather than UTC.
   - **DateRange (`DR-047`):** Visually renders at most two stacked coded day marks while retaining all marks in accessible labels/titles, and guarantees the roving `tabindex="0"` lands on a rendered cell.
   - **CSV Export (`15-print-export`):** OWASP CSV formula-injection guarding (`=`, `+`, `-`, `@`, tab, CR prefixed with `'`) runs before RFC 4180 quoting; numeric numbers and explicit `{numeric: true}` strings are exempt.
   - **Preferences & Dismissed Warnings:** Storage write refusals fall back to in-memory per-visit storage and log once at warn; dismissed warnings expire at the next Melbourne calendar day.
   - **InfoTip & Toast (`DR-055`, WCAG 1.4.13):** InfoTip flips relative to clipping Dialog/SideSheet ancestors; capture-phase `Escape` closes the tip first before closing enclosing dialogs and suppresses hover reopening until pointer exit. `Toast` accepts confirmations only (1 visible, up to 3 queued dropping oldest, 4s plain / 8s with action, restores focus if focused on close).

4. **Preview Determinism (`previews/pagesb/src/common.js`):**
   - Visual regression previews pin `NOW` to `Sat 24 Oct 2026, 21:30 AEDT` for deterministic timestamps.

## Consequences

- Agents updating design-system algorithms, tokens, or linters must update `design-system/source/` alongside `ADR-091`/`ADR-092` and rebuild/sync rather than removing edge-case guards or CSS-variable workarounds.
- Source files carry one-line `# See ADR-091: ...`, `// See ADR-091: ...`, or `/* See ADR-091: ... */` pointers back to this ADR.
