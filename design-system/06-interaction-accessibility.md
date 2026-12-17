# Interaction and accessibility

How controls look in each state and work by keyboard, pointer, touch and screen reader.

## States

| State | Treatment | Markup |
|---|---|---|
| Hover | `hover-bg` on rows, menu items, quiet buttons; `surface-2` on secondary; `brand-strong` on primary; link underline 2px; `duration-fast`. Never on a disabled control. | `:hover` inside `@media (hover: hover)` with `:not(:disabled):not([aria-disabled="true"])`, and an `:active` pair outside that query |
| Focus | 2px solid `focus` ring, 2px offset (3px booth) | `:focus-visible` |
| Pressed | `surface-3` on secondary; `brand-strong` on primary | `:active`, `aria-pressed="true"` |
| Selected | `brand-soft` fill, `fg` text; chips invert to `fg` fill with ✓ | `aria-selected`, `aria-pressed` (chips), `aria-checked` (segments) |
| Current | drawer: `brand-soft` row + bold; link: dotted underline; now: `now` 3px inset bar | `aria-current="page"` / `"step"` / `"true"` |
| Disabled | `opacity-disabled` 0.45, `fg-disabled`, `cursor: not-allowed` | `aria-disabled="true"` or `disabled` |
| Busy | ongoing verb label, `.sn-spinner` replaces icon, fixed width | `aria-busy="true"` |
| Invalid | `status-bad` border, ✕ message under field | `aria-invalid="true"`, `aria-describedby` |

- **A11Y-003** Hover treatment shall be a hover-bg wash on rows (DataTable rows included), menu items, quiet buttons and FilterChips, surface-2 on secondary buttons, and brand-strong on primary buttons.
- **A11Y-004** Links shall thicken their underline to 2px on hover.
- **A11Y-005** Hover styles shall be applied only inside `@media (hover: hover)`, with transition `duration-fast`.
- **A11Y-006** Every interactive element shall show focus on :focus-visible as a solid focus ring at least 2px thick around the whole control with a 2px offset (3px in booth); the ring shall never be removed, and outline: none shall not be set without an equal replacement indicator.
- **A11Y-007** Pressed state shall be a `surface-3` fill on secondary buttons and `brand-strong` on primary buttons, with `:active` and `aria-pressed="true"` for toggles.
- **A11Y-008** Selected state shall be a brand-soft fill with fg text, and selected chips shall invert to a fg fill with a check mark.
- **A11Y-009** Selected items shall expose `aria-selected="true"` (rows, tabs, options), `aria-pressed` (chips) or `aria-checked` (segments).
- **A11Y-012** Current items shall expose `aria-current="page"`, `"step"` or `"true"`.
- **A11Y-013** Disabled controls shall use `opacity-disabled` (0.45), `fg-disabled` label, `cursor: not-allowed` and no hover change.
- **A11Y-014** A disabled control shall show a reason nearby or in `aria-describedby`.
- **A11Y-015** Disabled controls shall use `aria-disabled="true"` (keeps focus) or `disabled` for form fields.
- **A11Y-016** A busy button shall change its label to the ongoing verb with an ellipsis ("Testing…"), replace its icon with .sn-spinner, keep its width and ignore further presses; a save control run by SongNodes.save shall read "Saving", then "Still saving" after 1 s, without an ellipsis, and shall stay pressable and queue the later save.
- **A11Y-017** A busy button or region shall set aria-busy="true".
- **A11Y-018** An invalid field shall set a 2px `status-bad` border and show a cross-glyph message under the field.
- **A11Y-019** An invalid field shall set aria-invalid="true" and aria-describedby pointing to the error element id.
- **A11Y-020** Selected and current states shall not share the same visual treatment.
- **A11Y-021** State shall never be signalled by colour alone; every state shall also change a glyph, weight, outline or text.
- **A11Y-279** Hover styles shall sit inside @media (hover: hover), shall not match a disabled or aria-disabled control, and every hovered control shall have an :active rule outside that query.

## Focus ring

- **A11Y-026** Inside tonal cards and on module fills the focus ring shall stay `focus` (brand), not the module hue.
- **A11Y-028** Focus shall never be hidden under a toast; toasts shall be bottom-aligned away from focused content.
- **A11Y-029** When a Dialog or SideSheet opens, focus shall move to its heading or first field; when NavDrawer opens, focus shall move to its current page row, or the first row when no row is current.
- **A11Y-030** When a `Dialog`, `SideSheet` or `NavDrawer` closes, focus shall return to the control that opened it.

## Keyboard access

- **A11Y-032** Esc shall close the topmost layer only, one layer per press; with no layer open it shall clear the selection.
- **A11Y-033** The first focusable element on every shell page shall be the skip link .sn-skip "Skip to content", targeting <main id="main" tabindex="-1">.
- **A11Y-034** Composite widgets (`Tabs`, `SegmentedControl`, selectable `DataTable` rows, `CamelotWheel` segments, `ContextMenu`, `OverflowMenu`, `CommandPalette` results) shall use one tab stop with arrow keys inside.
- **A11Y-037** The graph canvas shall be focusable with `tabindex="0"`, `role="application"` and an `aria-label` such as "Track graph, 2,410 tracks".
- **A11Y-038** With the graph canvas focused, arrow keys shall pan, + and − zoom, F or 0 fit, Escape clear the selection, Tab and Shift+Tab cycle the selected tracks, Enter open track info and Shift+F10 open the context menu.

## Screen-reader semantics

- **A11Y-039** Pages shall use landmarks: `header` (`AppHeader`), `nav` (`NavDrawer`, labelled "Main"), `main`, `aside` for `FilterRail` and docked panels (labelled "Filters", "Track detail"), and `footer` only where there is one.
- **A11Y-042** Heading levels shall not be skipped.
- **A11Y-043** Every control shall have a visible label or an `aria-label` that contains the visible text.
- **A11Y-045** Tables shall be real `<table>` elements with `<th scope="col">`.
- **A11Y-046** Sortable table headers shall be buttons inside `th`, and only the sorted `th` shall carry `aria-sort`.
- **A11Y-050** A set rebuild shall be announced through `role="status"` (polite) on the running order summary.
- **A11Y-051** A save shall be announced politely through `role="status"`: the Toast region or the save control's own message line.
- **A11Y-053** A finished background job shall be announced through `role="status"`.
- **A11Y-054** A save failure or lost connection shall be announced through `role="alert"` (assertive) via `Banner` or `InlineMessage`.
- **A11Y-055** `role="alert"` shall be used only for errors that need action now. *Review: Every role=alert usage is an error requiring action.*
- **A11Y-056** WebSocket updates shall not be announced individually; they shall be batched into one status announcement at most every 10 s. *Review: Live-region updates from WebSocket occur at most once per 10 s.*
- **A11Y-278** While a modal layer is open (`Dialog`, `ConfirmDialog`, a phone `SideSheet`, the open `NavDrawer`), `SongNodes.save`, `SongNodes.resp` and `SongNodes.live` shall speak in a polite live region inside the topmost open layer, and in the page's region when none is open.

## Small repeated controls

- **A11Y-057** Small repeated controls (slot actions, energy chips, row "Add to set" buttons) shall have a 32px (`control-sm`) visual size.
- **A11Y-060** Seven actions or more on a card, and four or more in a DataTable row or SetSlot, shall show the main action as one default button (never .sn-btn--primary) and one kebab; every other action shall be a kebab item.
- **A11Y-061** Row actions shall always be in the DOM and reachable by keyboard.
- **A11Y-062** Row actions may appear on hover only on `hover: hover` devices and shall be visible on focus-within.

## Gestures

- **A11Y-063** Graph canvas panning by drag shall have an arrow-key alternative, with Fit and Reset in GraphControls.
- **A11Y-064** Graph canvas zoom by pinch or Ctrl + wheel shall have + / - key and `GraphControls` zoom-button alternatives.
- **A11Y-067** Swipe-to-delete, swipe between pages, and shake gestures shall not be used.
- **A11Y-068** Actions shall fire on pointer up, not pointer down, so a press can be cancelled by moving away.

## Keyboard shortcuts

- **A11Y-069** The global keyboard shortcut set shall be listed in ShortcutSheet, the only place in the UI that documents shortcuts, available on any page and opened with ?, from the drawer's "Keyboard shortcuts" row or from More actions.
- **A11Y-073** The Everywhere shortcuts shall be Ctrl/⌘ K or / for quick search, ? for the list, [ ] for previous/next period, G then L / S / G to go to Library / Set builder / Graph, and Esc to close the top-most layer.
- **A11Y-075** With the graph canvas focused, Space shall pause or resume the layout; Space shall not be used as a list shortcut (review skip and recommendation pick use S).
- **A11Y-077** Reload graph shall be a `Button` labelled "Reload graph" in `GraphControls`.
- **A11Y-078** Single-character shortcuts (?, /, G sequences, graph and set-slot keys and DataTable row keys) shall fire only when focus is not in a text input, textarea, select, contenteditable or dialog.
- **A11Y-079** Single-character shortcuts shall be able to be turned off in `PreferencesPanel` -> "Single-key shortcuts".
- **A11Y-080** Every keyboard shortcut shall map to a visible control. *Review: For each registered shortcut a visible control triggers the same action.*

## WCAG 2.2 AA checklist

- **A11Y-081** Icons shall be named or hidden, and charts shall have a text summary or table.
- **A11Y-082** Information and relationships shall use real tables, lists, headings and labels.
- **A11Y-083** Pages shall work in both portrait and landscape orientation.
- **A11Y-084** Every colour meaning shall be accompanied by a glyph or word, in every theme including booth.
- **A11Y-085** Text shall meet 4.5:1 contrast.
- **A11Y-086** Text shall remain usable when resized to 200% without loss.
- **A11Y-087** Pages and layouts shall reflow at 320 CSS px without sideways page scroll.
- **A11Y-088** Control edges, focus indicators (the focus ring on every surface) and chart marks shall have 3:1 non-text contrast.
- **A11Y-089** Text spacing overrides shall not cause clipping.
- **A11Y-090** Tooltips and popovers shall be dismissible (Esc), hoverable and persistent.
- **A11Y-094** The 2D graph layout and live updates shall be pausable.
- **A11Y-096** Focus order shall match visual order (DOM order equals visual order).
- **A11Y-097** Headings and labels shall be descriptive. *Review: Reviewer confirms headings and labels describe their content.*
- **A11Y-100** Dragging movements (`SetSlot`, `RangeSlider`, graph) shall have non-drag alternatives.
- **A11Y-101** Navigation order and identification (`NavDrawer`, `PageHeader`, module icons) shall be the same on every page.
- **A11Y-102** Help shall be in the same place on every page (the `AppHeader` help menu).
- **A11Y-103** Errors shall be identified in text with a suggested fix (`TextField`, `KeyPicker`, `TracklistPaste`). *Review: Error messages state the problem and the fix in text.*
- **A11Y-104** Destructive actions shall be confirmed or offer undo (`ConfirmDialog`, `Toast` with Undo). *Review: Each destructive action has a ConfirmDialog or Undo toast.*
- **A11Y-105** Information already entered in one flow shall not be requested twice (`TracklistPaste`, `SettingsPage`). *Review: Walk the flow; no field repeats previously entered data.*
- **A11Y-106** Authentication shall require no cognitive tests, and paste shall be allowed in `SecretField`.
- **A11Y-107** Custom widgets (`Switch`, `SegmentedControl`, `Tabs`, `CamelotWheel`) shall expose correct ARIA name, role and value.
- **A11Y-108** Status messages (`Toast`, `Banner`, `StagedProgress`) shall use live regions.

## Card overviews and detail sub-routes

- **A11Y-189** When navigating back from a detail sub-route such as /settings/:settingId to its card grid overview, focus shall return to the card action that opened it.
- **NAV-217** On a detail sub-route page, Escape outside a text input or open layer shall navigate back to the parent overview page.

## Live region announcements

| Event | Region | Example |
|---|---|---|
| Set rebuilt | `role="status"` on running order summary | "Built Peak time Friday: 24 tracks, 1 h 52 min, 2 clashes." |
| Saved | `role="status"` via `Toast` | "Saved Peak time Friday." |
| Filters applied | `role="status"` | "412 tracks." |
| Background job finished | `role="status"` | "Weekly run finished: 38 new tracks." |
| Save failed, connection lost | `role="alert"` via `Banner` or `InlineMessage` | "Couldn’t save. The connection dropped." |

## Skip link

```html
<a class="sn-skip" href="#main">Skip to content</a>
<main id="main" tabindex="-1">…</main>
```

## Conformance

- **A11Y-001** Pages shall meet WCAG 2.2 AA. *Review: Accessibility audit finds no WCAG 2.2 AA failures.*

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
