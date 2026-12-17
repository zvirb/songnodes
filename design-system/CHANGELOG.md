# Changelog

## 2.1.0 — 17 December 2026

Desktop music library release. Floor, glove, wallboard, keypad and alarm patterns are not part of this version.

- Hover styles in `source/css` sit inside `@media (hover: hover)`, skip disabled controls, and keep an `:active` press state. `source/check_hover.py` checks this.
- `manifest.json` no longer lists the 47 `source/previews/` paths that were not on disk and are not read by the build. Component previews stay in `components/*/preview.html`. Every path the manifest lists is a file.
- Origin-traceable motion for side sheets, dialogs and detail views (`components/lib/spatial_motion.js`), with popover and menu `transform-origin`, exact Back, Forward and per-tab scroll restore, and `preventScroll` focus return. Reduced motion uses a 120 ms opacity fade and still restores scroll, locks the page with `inert`, and returns focus. Graph canvas motion is unchanged.
- Motion tokens: `--mo-expand` 240 ms, `--mo-collapse` 200 ms, `--mo-settle` 180 ms, `--scale-popover` 0.96, `--scroll-restore-behavior` auto.
- Library patterns: save feedback that stays quiet for the person’s own write, then Waiting and Saved with the saved pulse; ActionBar (“3 selected”, Add to set, Tag, Clear); one header status pill; floating layers only when `data-float` is on, with clearance for a docked mini preview; skeletons that hold their slot, including a figure-tile row; one-at-a-time review; one table/grid/graph view switch; row flags for a missing key, a missing BPM and a duplicate, with a quiet destructive action; `overflow-wrap: anywhere` on narrow screens; figures that read at a glance; an empty crate, set or day that says why.
- Choosing-components guide (`23-choosing-components.md`): look-alike groups, when to use each, and pairs that are not used together.
- Control-border check: `line-strong` meets 3:1 against `bg`, `surface-1` and `surface-2` in Dark, Light and Booth (`linters/check_control_borders.py`).

## 2.0.0 — 7 December 2026

Rules live once in `rules/rules.yaml`. Guideline pages and component cards are generated from that file and `rules/pages.yaml`.
