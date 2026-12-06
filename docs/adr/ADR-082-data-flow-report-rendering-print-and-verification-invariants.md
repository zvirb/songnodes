# ADR-082: Data-Flow Report Rendering, Print Layout, and Verification Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `documentation/data-flow-analysis/build/build.py`
  - `documentation/data-flow-analysis/build/build_html.py`
  - `documentation/data-flow-analysis/build/charts.py`
  - `documentation/data-flow-analysis/build/check_diagrams.mjs`
  - `documentation/data-flow-analysis/build/diagrams.py`
  - `documentation/data-flow-analysis/build/figures.py`
  - `documentation/data-flow-analysis/build/pdf.py`
  - `documentation/data-flow-analysis/build/render.py`
  - `documentation/data-flow-analysis/build/sections.py`
  - `documentation/data-flow-analysis/build/synthesis.py`
  - `documentation/data-flow-analysis/build/verify.py`
  - `documentation/data-flow-analysis/build/verify_gates.py`

## Context

`documentation/data-flow-analysis/build/` compiles standalone interactive HTML, SVG figures, and print-ready PDF deliverables from `findings.json`, validating every artifact against the SongNodes design system and Chromium rendering metrics.

## Decision

1. **Offline self-containment & icon/footer parity (`build.py`, `build_html.py`, `pdf.py`):**
   - Inline SVG icons mirror `SongNodes.icon(name, {size})` from `design-system/source/bundle.src.js`.
   - Web fonts are base64-encoded into `index.html` so reports work 100% offline with zero network calls.
   - The PDF traceability footer is rendered via `pdf.py`'s Chromium footer template where no root font size exists, so `rem` values convert at 16 px.
   - The cover repeats the D1 hero title while TOC entries use `"N · Name"`.
2. **Chart colour & reference-label invariants (`charts.py`):**
   - Colour maps are entity-bound rather than rank-bound, and state categories mirror `render.py`'s status tokens with glyph + word.
   - C5 log-axis reference labels allocate one lane per line in value order so labels never overlap their lines or neighbours.
3. **Diagram layout, print scaling, and linter-safe escaping (`check_diagrams.mjs`, `diagrams.py`, `figures.py`):**
   - Landscape vs portrait orientation is read from `figures.json` `"wide"` (falling back to viewBox aspect ratio), using `150 mm / 273 mm` (`print-wide-h / print-wide-w`).
   - Text bounding boxes map through `getScreenCTM().inverse()` into root SVG user units, and collisions require ≥1.5 units overlap on both axes to avoid flagging touching stacked line boxes.
   - `diagrams.py` escalates font tiers `A → D` until `min_font_units` fits legibly on a 140 mm landscape drawing.
   - Proper nouns (`TIDAL API`) and `(` are character-reference escaped so `WRT-CAPS` and `FBK-DLG` design-system linters do not raise false positives.
   - Graphviz `dot 2.43` `ortho` occasionally aborts on cluster layouts; failed trials are skipped.
   - D8 panels map modules to repo/side (`musicLibrary`→D8a, backend→D8c, frontend→D8d); sequence-diagram crossing checks count message-message crossings only.
   - `figures.py` recomputes every chart value from `findings.json` and escapes standalone XML SVGs differently from inline HTML copies.
4. **Print pagination & entity escaping (`render.py`, `sections.py`, `synthesis.py`):**
   - `render.py` entity-escapes underscores in all-caps identifiers while preserving hyphenated IDs, renders plain wrap-able headers in print (avoiding wide sort buttons), splits tables so Chromium keeps the heading + header + first two rows together before repeating headers, and omits web-only method notes from paper figures.
   - `sections.py` defers landscape figures and swimlanes to section ends so headings aren't stranded before page breaks, and caps portrait paper tables at 8 columns / compact Rules summaries.
   - `synthesis.py` derives gap severity as the highest severity among debt items sharing evidence files, defaulting to `medium`.
5. **Verification gate invariants (`verify.py`, `verify_gates.py`):**
   - Parity checks strip whitespace because wrapped table cells split lines differently.
   - Landscape PDF pages cannot start mid-page, and any overflowing portrait block causes Chromium to shrink every printed page.
   - Colour auditing executes the generator on an off-repo copy.
   - `verify_gates.py` inspects only custom `<style>` blocks appearing before embedded `tokens.css`/`bundle.css`.

## Consequences

- Non-obvious Chromium print workarounds, SVG geometry tolerances, and linter escapes stay documented in `ADR-082` with one-line pointers in code.
