# ADR-013: Design-system `CODE_REFERENCE.md` generator parsing invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `docs/design-system/gen_code_reference.py` (lines 120, 149, 157)

## Context

`docs/design-system/gen_code_reference.py` extracts token tables and TypeScript helper signatures from `design-system/` sources:
1. `tokens.css` escapes dots in CSS custom property names (for example `--space-0\.5`), so `tokens.json` names must undergo `.replace(".", "\\.")` to match the CSS output.
2. When scanning TypeScript signatures for balanced `<...>`, `(...)`, `{...}`, and `[...]` brackets, arrow functions contain `=>` whose `>` character would prematurely decrement bracket depth.
3. Untyped arrow exports (`export const foo = (a, b) => ...`) yield only `export const foo` after stripping the initializer, losing their parameter list unless the full single-line signature is kept.

## Decision

Preserve all three parsing behaviors in `docs/design-system/gen_code_reference.py`:
- Escape `.` to `\.` in generated token names.
- Ignore `>` when preceded by `=` inside `gen_react()`.
- Fall back to the full line signature when `sig` matches `export const \w+`.

## Consequences

- `CODE_REFERENCE.md` stays synchronized with `tokens.css` and TypeScript arrow helper declarations.
