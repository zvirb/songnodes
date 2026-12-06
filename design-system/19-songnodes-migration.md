# SongNodes migration

Phased plan and acceptance checks for moving the SongNodes frontend onto this system.

## Graph colours from tokens

```ts
// src/lib/graphColours.ts
const css = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${n}`).trim();
const hex = (n: string) => parseInt(css(n).replace("#", ""), 16);
export function graphColours() {
  return {
    node: { default: hex("fg-2"), selected: hex("brand"), now: hex("now"), path: hex("mod-paths"), hovered: hex("fg") },
    edge: { default: hex("fg-3"), selected: hex("brand"), path: hex("mod-paths") },
    chart: Array.from({ length: 8 }, (_, i) => hex(`chart-${i + 1}`)),
    key: (code: string) => hex(`key-${code.toLowerCase()}`),
    energy: (e: number) => hex(`energy-${e}`),
    faded: Number(css("opacity-faded")), edgeAlpha: Number(css("opacity-edge")),
  };
}
// re-run on theme change:
// new MutationObserver(cb).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] })
```

## Legacy palette to tokens

| Old | Meaning | Token |
|---|---|---|
| #4A90E2 | Accent, selected tab / default node / link to Graph | `brand` / `fg-3` / `mod-graph` |
| #7ED321 | Success, excellent / hover node / mode button | `status-ok`, `compat-perfect` / `fg` ring / `brand` |
| #F5A623 | Warning, good / waypoint | `status-warn`, `compat-possible` / `mod-paths` |
| #F56565 | Error / delete | `status-bad` / `.sn-btn--danger` |
| #8E8E93 | Secondary text / captions, edges / borders | `fg-2` / `fg-3` / `line-strong` |
| #00FF41, #00ff00 | Brand, focus / success / path edge | `brand` / `status-ok` / `mod-paths` |
| #0a0a0a, #1a1a1a | Backgrounds | `bg`, `surface-1` |
| #FF1744 | Now playing / path edges | `now` / `mod-paths` |
| #FF6B35 | Selected node/edge | `brand` |
| #1DB954 | Spotify | `svc-spotify` (Connect Spotify and Spotify SourceBadge only) |
| rgba(74,144,226,0.2) | Selected tab fill | none: `Tabs` underline in `--m` |

## z-index to tokens

| Old | Token |
|---|---|
| 2, 3, 10 | `z-sticky` |
| 50, 60, 90, 100 | `z-header` or `z-drawer` |
| 1000 | `z-dialog` (scrim `z-overlay`) |
| 10000, 10001 | `z-popover` / `z-tooltip` |
| 9999 | `z-toast` |

## Acceptance greps

```sh
grep -r "camelotData\|getEnergyColor\|COMPATIBILITY_PROPS" src   # empty
grep -rE "zIndex: *[0-9]{3,}" src                                 # empty
```

## Styling and tokens

- **MIG-001** The frontend shall not use Tailwind: tailwind.config.js, src/index.css, tailwindcss, @tailwindcss/postcss, tailwind-merge and class-variance-authority shall be removed.
- **MIG-002** Utility classes shall be replaced with sn-* classes or a component CSS module that uses tokens only.
- **MIG-004** The legacy style files src/styles/tokens.css, globals.css, global.css, src/styles/README.md and src/lib/tokens.ts shall be deleted.
- **MIG-011** Legacy iOS/Matrix palette hex values shall be replaced with the tokens given in the palette mapping table.
- **MIG-012** Numeric z-index values shall be replaced by z-* tokens (z-sticky, z-header, z-drawer, z-dialog, z-overlay, z-popover, z-tooltip, z-toast).
- **MIG-029** postcss.config.js shall be deleted or reduced to autoprefixer only.

## Graph

- **MIG-005** The 2D PIXI ring graph shall be the only graph on GraphExplorerPage and the 3D graph shall exist only as the separate /graph/3d page: CamelotHelix3D, GraphModeToggle, GraphVisualizationWrapper, GraphVisualization.disabled and the old Graph3D shall be deleted, react-force-graph-3d dropped, three used only by the /graph/3d page, and the Ctrl+Shift+3 shortcut removed.
- **MIG-006** No 2D/3D toggle shall exist anywhere; GraphControls shall carry a "Colour by" control instead.
- **MIG-007** The two graph modes shall be "Play" and "Plan", typed in sentence case in source, selected with ?mode=play|plan.
- **MIG-008** Graph colours shall be read from CSS variables once per theme change and node fill shall follow the "Colour by" choice.
- **MIG-009** Alias tokens used for graph marks shall be resolved to hex through getComputedStyle, and rgba() values shall not be used for graph marks.

## Migration process

- **MIG-013** From Phase 0 no new hex literals, emoji or alert calls shall be introduced, enforced in CI on changed files.
- **MIG-014** Each migration phase shall remove what it replaces in the same pull request. *Review: PR deletes the legacy code it replaces.*
- **MIG-015** Phase 4 pages may live at their new routes while the old DJInterface stays at / until Phase 4 ends, and no other flags shall be used. *Review: No feature flags apart from this routing arrangement.*

## Acceptance checks

- **MIG-016** ESLint no-alert shall pass, one dialog at a time shall be enforced (test), and no zIndex of three or more digits shall remain.
- **MIG-018** Pages shall be snapshot-tested in dark, light and booth themes and shall show no horizontal scroll at phone width 375.
- **MIG-020** Stylelint shall forbid hex outside the design-system, the emoji grep shall be empty and the bundle size shall not be larger than before Phase 0.
- **MIG-021** Phase 0 shall show no theme flash on reload (Playwright first-paint screenshot) and no external font or CDN requests (Lighthouse).
- **MIG-022** Domain code shall be tested so that the 24 keys round-trip camelot(keyName(c)) === c, legacy_0_1 0.73 converts to 7, and no reference remains to camelotData, getEnergyColor or COMPATIBILITY_PROPS.
- **MIG-023** Shell routing shall make every route reachable from the drawer, Back/Forward shall restore filters, tab and mode, and axe shall report zero serious violations.
- **MIG-035** OAuth sign-in shall work end to end for Spotify and TIDAL. *Review: Manual check: connect Spotify and TIDAL from Settings and land back connected.*
- **MIG-036** npm run build shall pass and unused dependencies shall be dropped.

## Domain

- **DATA-304** Energy display shall use displayEnergy(value, scale) and formatStoredEnergy shall be used only in logs.
- **MIG-034** Camelot logic shall live in one module utils/camelot.ts wrapping SongNodes.camelot, keyName and compat.

## Clean-up

- **DIA-037** Log messages shall not contain emoji.
- **MIG-031** Shadowed, legacy and unused files shall be deleted: components/DJInterface/, IntelligentBrowser.legacy.tsx, the shadowing SetlistBuilder.tsx, EditTrackModal.tsx, RadialMenu, AdvancedSearch, components/ui/*, layouts/BentoGrid.tsx, DesignTrendsShowcase.tsx and examples/.
- **MIG-032** There shall be one track edit form, TrackEditModal, as a Dialog.
- **MIG-037** DataQualityReview shall be mounted as a review queue with prev/next and Toast with Undo, and DataQualityReview.css shall be deleted.
- **MIG-038** The live data loader shall be a LoadingState.

## Shell

- **MIG-030** App.tsx shall be the Shell plus router and shall not contain the classic interface, ToolbarButton, djModeEnabled, inline styles or a key handler.
- **PLT-083** The frontend index.html head shall contain <title>SongNodes</title> and preload links for the design-system fonts.

## Shortcuts

- **MIG-033** hooks/useKeyboardShortcuts.ts shall be the one shortcut registry and shall feed ShortcutSheet.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
