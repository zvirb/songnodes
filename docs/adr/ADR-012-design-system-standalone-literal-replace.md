# ADR-012: Inline standalone HTML assets with literal `str.replace`

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `docs/design-system/build_standalone.py` (line 68)

## Context

`docs/design-system/build_standalone.py` inlines bundled CSS and JavaScript into `reference.standalone.html`. Using `re.sub` interprets backslashes inside the replacement string (such as CSS escapes like `--space-0\.5` or JS regex escapes) as regex backreference sequences, corrupting the generated bundle or raising `re.error`.

## Decision

Use literal `str.replace(tag, inline)` rather than `re.sub` when substituting stylesheet and script tags in `build_standalone.py`.

## Consequences

- Backslashes inside CSS and JavaScript bundles pass through verbatim into `reference.standalone.html`.
