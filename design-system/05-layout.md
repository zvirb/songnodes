# Layout

Page width, spacing, density, reflow, scrolling, pinning, sizes, elevation and radius rules.

## Page width and gutters

- **LAY-001** Page content shall be centred and capped at content-max (1400px).
- **LAY-002** Only the `GraphExplorerPage` graph canvas and a page-level Banner (`sn-banner--page`, directly under the header) shall be full-bleed content.
- **LAY-003** Side gutters shall be space-4 (16px) below bp-tablet, space-6 (24px) from bp-tablet up to below bp-desktop, and space-8 (32px) from bp-desktop.
- **LAY-006** Running text and help shall not exceed prose-max (68ch).

## Spacing scale

| Token | px | Use |
|---|---|---|
| `space-0.5` | 2 | Energy segment gaps, icon to badge |
| `space-1` | 4 | Chip block padding, icon to label in dense rows, label to field |
| `space-2` | 8 | Inside controls, between chips and buttons in a group |
| `space-3` | 12 | Between fields in a row, table cell inline padding, card inner gap |
| `space-4` | 16 | Compact card padding, gap between cards, phone gutter |
| `space-5` | 20 | Default card padding |
| `space-6` | 24 | Between sections inside a page, drawer padding, tablet gutter |
| `space-8` | 32 | Between page regions, desktop gutter |
| `space-10` | 40 | Above a `SectionHeading` |
| `space-12` | 48 | Page top padding below the header on wide screens |
| `space-16` | 64 | `EmptyState` and `HomePage` breathing room |

## Spacing

- **GOV-045** An inline text inset of 7px or less inside an edged box shall fail the design check and block the pull request.
- **GOV-046** The text inset audit shall run in every preview in dark, light and booth themes at 1440 and 390 widths. *Review: Review confirms tools/padding-audit.js ran on every preview in all three themes at both widths.*
- **INP-367** A SegmentedControl whose segments do not fit shall use `.sn-segmented-control--block` so segments wrap rather than let text spill past its track.
- **LAY-009** Spacing shall be built on a 4px base unit using the space scale tokens (space-0.5 … space-16); spacing in a feature stylesheet or inline style shall come from the component or page pattern or from a `var(--space-*)` token.
- **LAY-010** Spacing between siblings in flex and grid containers shall use `gap`, not margins.
- **LAY-011** Energy segment gaps and icon-to-badge spacing shall use `space-0.5` (2px).
- **LAY-012** Chip block padding, icon-to-label spacing in dense rows, and label-to-field spacing shall use `space-1` (4px).
- **LAY-013** Spacing inside controls and between chips and buttons in a group shall use `space-2` (8px).
- **LAY-014** Spacing between fields in a row and card inner gap shall use `space-3` (12px), and table cells, menu items and inputs shall keep text at least `space-3` (12px) from their left and right edges.
- **LAY-015** Compact card padding, gap between cards, and phone gutter shall use `space-4` (16px).
- **LAY-016** Default card padding shall use `space-5` (20px).
- **LAY-018** Spacing between page regions (rail and content) and the desktop gutter shall use `space-8` (32px).
- **LAY-020** Page top padding below the header on wide screens shall use `space-12` (48px).
- **LAY-021** `EmptyState` and `HomePage` breathing room shall use `space-16` (64px).
- **LAY-022** The gap inside a group shall be smaller than the gap between groups.
- **LAY-023** Spacing values shall not be odd values such as 10px or 15px.
- **LAY-139** Chips, tags, badges, counts and key caps that draw an edge shall keep text at least space-2 (8px) from their left and right edges.
- **LAY-140** Text inside a box that draws an edge shall have at least space-0.5 (2px) of clear space above and below its glyphs.
- **LAY-141** Table cells shall pad `space-1` (4px) at top and bottom.
- **LAY-142** Tags, pills, counts, key caps and badges shall not wrap their text; their group shall wrap instead.
- **LAY-143** A card whose only content is a table, EmptyState, LoadingState or ErrorState shall have no card padding.
- **LAY-144** A flush card shall not add an inner padded wrapper; the cells or the state panel shall carry the inset.

## Density

- **LAY-024** Rows, DataTable rows included, shall be `row-comfortable` (40px) with `control-md` controls in comfortable density, the default, and `row-compact` (32px) with 14px table text and `control-sm` table controls in compact density (`data-density="compact"`).
- **LAY-029** Density shall change rows and table controls only, leaving page gutters, card padding and touch targets unchanged.

## Breakpoints and reflow

- **LAY-034** At 1440px and wider, `LibraryPage` shall show the Track detail `SideSheet` beside the rail and table.
- **LAY-035** `SetBuilderPage` shall stack controls above `EnergyWave` with a one-column running order below 768px.
- **LAY-037** Below 768px GraphExplorerPage shall show the recommendations list first with the canvas behind "Show graph", and details in a bottom SideSheet with a scrim.
- **LAY-039** At 1440px and wider, `GraphExplorerPage` shall show library list, canvas and panel together.
- **LAY-041** Card grids other than the HomePage launcher grid shall use .sn-card-grid: auto-fill columns at least --sn-card-min (220px by default) wide with cards stretched to equal height; on wall displays --sn-card-min shall be raised rather than stretching cards.
- **LAY-042** Below bp-phone (480px), medium and large `Dialog`s (`sn-dialog--m`, `sn-dialog--l`) shall be full-screen sheets with no radius, `100dvh` height and footer buttons sharing the width, while small (`sn-dialog--s`, confirmation) dialogs stay centred cards; from 480px every Dialog size shall be centred.
- **LAY-096** On first load a page shall be no taller than ten screens at 390 × 844; a list drawn as cards shall stop at the number of cards that fits and offer the rest through `ShowMore`.
- **LAY-204** An open popover, menu or column chooser shall stay inside the screen, less the space-4 gutter, and inside the dialog or side sheet body that holds it; `SongNodes.fit` shall move it sideways and cap its height to the room below.
- **LAY-205** A form, button row or table inside a dialog or side sheet shall lay out for that box, never the page: its buttons wrap, and nothing runs past the body.
- **LAY-206** A page shall not scroll sideways at any width, and no text shall be cut by a hidden overflow except a TrackCell's planned truncation (DATA-311); `linters/check_fit.js` shall report none at 1440 x 900 and 390 x 844.
- **LAY-207** Nothing shall run past the edge of its card or page column (`.sn-page__cols`), also when that box does not cut it; a tip, popover or badge placed on purpose is exempt.

## Scrolling

- **LAY-044** Only the page shall scroll vertically; no page region may have its own vertical scroll except the `SideSheet` body, `NavDrawer`, menus and select lists longer than the viewport, `CommandPalette` results, an InfoTip panel taller than 60% of the viewport, a DataTable scroll box (not on the LibraryPage crate) and the TracklistPaste preview table.
- **LAY-045** Wide content (`DataTable` in `.sn-tablebox`, wide charts, code and JSON) shall scroll horizontally inside its own box.
- **LAY-047** The graph canvas shall capture the mouse wheel only when it has focus or the pointer has been over it for 400 ms; otherwise the wheel shall scroll the page. *Review: Wheel over an unfocused canvas within 400 ms scrolls the page; after focus or 400 ms it zooms.*
- **LAY-048** A caption hint "Hold Ctrl to zoom, or click the graph" shall be shown on the first wheel over an unfocused graph canvas. *Review: First wheel event over an unfocused canvas displays the exact hint caption.*

## Pinned and sticky elements

- **LAY-050** The LibraryPage FilterRail (rail-w) shall hold SearchField, FilterChip groups, Checkbox conditions and "Clear filters"; it shall not be pinned below 1024px, and from 1024px it shall be sticky below the header (z-sticky, top `space-4`), scroll inside itself and use radius-card and shadow-1.
- **LAY-052** The set builder action bar shall not be pinned at any width.
- **LAY-054** On phones nothing except the header and table headers shall be pinned: no floating action buttons, no sticky footers, no pinned now-playing bar over content.
- **LAY-055** html shall set scroll-padding-top: calc(var(--header-h) + var(--space-2)) so a focused or scrolled-to element is never hidden under the sticky header, and scroll targets shall not add their own scroll-margin-top.
- **LAY-202** No toast, sheet or other floating layer shall cover a button, link, tab or field when the page is scrolled to its end at 1440 and 390 px wide: `main` shall take bottom padding for what floats at the bottom.

## Long tables on small screens

- **LAY-056** Below 600px a `DataTable` shall render each row as a stacked card (`.sn-data-table--stack`): checkbox, `TrackCell` and row actions on top, then the row's values with their column labels, showing at most 4 default columns (two-line TrackCell list items where the job is picking rather than comparing), and the page shall not scroll sideways.
- **LAY-058** Table text shall not be shrunk below `body-s` to fit columns.
- **LAY-059** The column a sort or filter is applied to shall not be hidden.

## Component heights and row alignment

- **LAY-201** Buttons, chips, segmented controls and fields that share one row (a toolbar, a filter bar, the PageHeader actions, a dialog foot) shall share one control height; a row shall not mix `control-md` and `control-sm`.

## Touch targets

- **A11Y-058** Small repeated controls shall have a hit area of at least 24 x 24px with 8px between neighbours on pointer devices.
- **LAY-071** On touch (pointer: coarse), at every width, every target (buttons, AppHeader controls and small repeated controls included) shall be at least touch-min 44 x 44px, padding the hit area where the visual is smaller.

## Fixed widths

- **LAY-078** Fixed widths shall be allowed only for rail-w (248px), drawer-w (300px), SideSheet, Dialog, numeric table columns sized in ch and the SetBuilderPage controls column; all other widths shall be fluid.
- **LAY-081** Numeric table columns shall be sized in `ch` (`BPM` 7ch, `Key` 6ch, `Energy` 12ch, durations 7ch).

## Corner radius

| Token | Value | Used by |
|---|---|---|
| `radius-chip` | 4px | `FilterChip`, `CategoryTag`, `KeyBadge`, energy segments |
| `radius-control` | 8px | `Button`, inputs, `SelectField`, `SegmentedControl`, menu items, `Tooltip`, `.sn-tablebox` |
| `radius-card` | 14px | `Card`, `SetCard`, `LauncherCard`, `FigureTile`, `Popover` |
| `radius-sheet` | 18px | `NavDrawer` inner edge, `SideSheet`, `Dialog`, `MediaViewer` |
| `radius-pill` | 999px | `StatusPill`, `Switch`, `ProgressBar`, service avatars |

- **LAY-088** Radius shall use radius-chip (4px) for FilterChip, CategoryTag, KeyBadge, chips, tags, Tooltip and energy segments; radius-control (8px) for Button, inputs, SelectField, SegmentedControl, menu items and .sn-tablebox; radius-card (14px) for Card, SetCard, LauncherCard, FigureTile, tiles and Popover; radius-sheet (18px) for the NavDrawer inner edge, SideSheet, Dialog and MediaViewer; and radius-pill (999px) for StatusPill, Switch, ProgressBar and service avatars.
- **LAY-093** A nested element's inner radius shall equal the outer radius minus the padding and shall not exceed the outer radius.

## Sticky rule

```css
html { scroll-padding-top: calc(var(--header-h) + var(--space-2)); }
```

## Heights and alignment

- **LAY-060** `control-sm` (32px) shall be used for dense toolbars and, in compact density, for table row controls.
- **LAY-061** `control-md` (40px) shall be the default control height, used in comfortable density.
- **LAY-062** `control-lg` (48px) shall be used for empty-state actions, booth, and touch-first pages.
- **LAY-063** Buttons, inputs, selects and `SegmentedControl` in one row shall share one height.
- **LAY-065** Two-line rows (running order, list items) shall be `row-two-line` (56px).
- **LAY-068** Label and value pairs in a row of mixed controls shall align on the baseline (`align-items: baseline`), and icon plus text inside a control shall use `center`.

## Borders and elevation

- **LAY-083** Cards (`sn-card`) shall have a `surface-1` fill, `radius-card` and rest on a line (hairline) border and shadow-1; shadow-2 shall be used only for floating layers (popovers, menus, tooltips, toasts, the drag ghost, PreferencesPanel, the floating GraphControls groups, the print preview paper) and the header once scrolled; and shadow-3 only for the drawer, dialogs, CommandPalette, ShortcutSheet and sheets (overlay and phone SideSheets, the FilterRail sheet, the phone DateRange sheet).
- **LAY-086** In the booth theme, shadows shall be replaced with outlines: `shadow-2` as a 1px line and `shadow-3` as a 2px white line.
- **LAY-087** A coloured left border shall not be used as an accent on cards or messages.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
