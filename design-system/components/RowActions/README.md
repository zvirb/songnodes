# RowActions

RowActions lays out the actions a row or card offers, with kebab and in-row ask.

## When to use

- **RAC-061** An element that does nothing on press shall not be a `button` or a link, and shall have no hover edge, pressed state, `aria-pressed`, pointer cursor or focus stop.

## Markup

```html
<!-- six or fewer -->
<div class="sn-ract-zone"><div class="sn-ract sn-ract--col">
  <button type="button" class="sn-btn sn-btn--primary">Match tracks</button>
  <button type="button" class="sn-btn">Import again</button>
  <button type="button" class="sn-btn">Remove…</button>
</div></div>

<!-- a row that repeats down a list: SongNodes.rowActions(list, { row, id }) -->
<div class="sn-ract-zone sn-ract-zone--icons">
  <div class="sn-sugact" role="group" aria-label="Actions for Overmono – So U Kno">
    <span class="sn-sugact__item"><button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-sugact__btn" aria-label="Add to set: Overmono – So U Kno" aria-describedby="k1-t0" data-act="add">…plus…</button>
      <span class="sn-tooltip sn-sugact__tip" id="k1-t0" role="tooltip" hidden>Add to set: puts it in slot 15 of Peak time Friday.</span></span>
    …up to four…
  </div>
  <div class="sn-overflow-menu sn-ract-menu">
    <button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-ract-kebab" id="k1-kb" aria-haspopup="menu" aria-expanded="false" aria-controls="k1-menu" aria-label="More actions for Overmono – So U Kno">…ellipsis-vertical…</button>
    <div class="sn-overflow-menu__menu sn-ract-panel" role="menu" id="k1-menu" aria-labelledby="k1-kb" hidden>…sn-overflow-menu__item…, sep, …--danger…</div>
  </div>
</div>
```

```js
cell.innerHTML = SongNodes.rowActions([{ id: "add", name: "Add to set", icon: "plus", tip: "…" }, …, { id: "remove", name: "Remove from the library…", danger: true }], { row: "Overmono – So U Kno", id: "r12" });
SongNodes.suggestionTips(); SongNodes.rowMenus(function (act, item, kebab) { … });   // once per page
```

## Accessibility

- **A11Y-137** A row action whose visible label repeats on every row shall carry an `aria-label` that starts with the visible words and adds the row's name.
- **A11Y-138** The in-row ask shall be a named group, and the result of a row action shall be announced in a polite live region.

## Responsive

- **RAC-067** A RowActions group shall never shrink below its labels; in a table the box shall scroll sideways.
- **RAC-068** Under 768px the in-row ask's question shall take its own line above the two buttons.
- **RAC-069** On a SetSlot under 768px the slot's icon actions and kebab shall join the slot's 2 × 2 control cluster.

## Print

- **PRT-085** The kebab, its panel and the in-row ask shall not print.

## Form by count

| Count | Where | Form |
|---|---|---|
| 1 to 3 | Control shown once (a card shown once, a toolbar, a form or dialog foot) | `sn-ract sn-ract--col`, labelled buttons |
| 4 to 6 | Control shown once | `sn-ract sn-ract--grid` (two columns, row by row), labelled buttons |
| 1 to 4 | Row that repeats down a list (suggestion, crate, library, set-slot, log rows) | Icon actions with a Tooltip (`SongNodes.rowActions`), no kebab |
| 5 or more | Row that repeats down a list | Four icon actions, the rest in a kebab |
| Any that asks first or cannot be undone | Row that repeats down a list | In the kebab, last, after a separator |

## Destructive action pattern

| The action | On press | Label |
|---|---|---|
| Can be undone | Acts at once; `Toast` with Undo | "Remove" |
| Removes one saved row for good, one sentence | In-row ask (`sn-rask`) | "Remove…" |
| Destroys a set, connection or key, or needs more | `ConfirmDialog` | "Delete set…" |

## In-row ask

```html
<span class="sn-rask" role="group" aria-label="Remove the saved filter “Garage 128–134” for good?">
  <span class="sn-rask__q">Remove the saved filter “Garage 128–134” for good?</span>
  <button type="button" class="sn-btn sn-btn--sm" data-rask="no">Cancel</button>
  <button type="button" class="sn-btn sn-btn--sm sn-btn--danger" data-rask="yes">Remove filter</button>
</span>
```

```js
SongNodes.rowAsk(button, { question, confirm, onConfirm, row, heading })
```

- **A11Y-136** When a row is removed, a polite live region shall say what was removed.
- **RAC-065** The in-row ask's confirm button shall have no leading icon.
- **RAC-066** The in-row ask shall be made with `SongNodes.rowAsk(button, { question, confirm, onConfirm, row, heading })` and shall not use `window.confirm`.

## SongNodes rows

| Row or card | Counted actions | Form |
|---|---|---|
| Crate row (`LibraryPage`, `DataTable`) | Add to set, Preview, Find in graph, Edit key and energy…; Find similar tracks, Add to target tracks, Copy artist and title, Send to TIDAL on the weekly run, Remove from the library… (9) | Four icon actions, the other five in a kebab |
| `SetCard` | Duplicate, Send to TIDAL, Copy tracklist, Export as CSV, Rename…, Delete set… (6) | Labelled grid in the card foot |
| `SetSlot` | Remove from the set, Replace…, Find similar tracks, Copy artist and title (4) | Slot controls (lock, move), then four icon actions |
| Target track row (`LogPage`) | Edit…, Search now, Pause or Resume, Archive; Delete… (5) | Four icon actions, Delete… in a kebab |
| Saved filter row | Apply, Rename; Remove… (3) | Two icon actions, Remove… in a kebab that asks in the row |
| Tracklist import shown once on a card | Match tracks, Import again, Remove… (3) | Labelled column |

- **RAC-070** A crate row on LibraryPage shall show "Add to set" as its first icon action, up to three more icon actions, and a kebab holding the rest of its actions.
- **RAC-071** Removing a SetSlot shall act at once with Undo; Replace…, Find similar tracks and Copy artist and title shall sit in the slot's kebab after its icon actions.

## Counting and form

- **RAC-001** The actions a row or card offers shall be counted as the set its row type can offer to anyone, enabled and disabled alike, and the RowActions form shall be decided per row type by that count, so every row in one list has the same form; a row that cannot use an action shall keep it listed, disabled, with its reason. *Review: Every row of one list uses the same RowActions form.*
- **RAC-003** Labelled RowActions (`.sn-ract`) shall be used only on controls shown once (a card shown once, a toolbar, a form, a dialog foot); six actions or fewer shall all be shown as buttons in one `.sn-ract` group with no kebab.
- **RAC-008** On a card, one to three actions shall be a column (`.sn-ract--col`) and four to six a two-column grid (`.sn-ract--grid`).
- **RAC-032** An action shall be a visible button or a kebab item, never both. *Review: No kebab item repeats a visible button's action.*
- **RAC-050** A repeated row (a DataTable row, a SetSlot, a crate, library or log row) shall show its actions with `SongNodes.rowActions`: up to four icon actions with Tooltips, the rest in a kebab, without changing the row's height.
- **RAC-051** Links, toggles and reorder controls (open a set, lock a slot, move a slot) shall not be counted as row actions and shall not be drawn in a RowActions group. *Review: SetSlot keeps lock and move as its own icon controls; a set opens from the link on its name.*

## Visible group

- **RAC-031** The first action of a row shall be the action a person is most likely to do next on that row, never a destructive one, one per row, and it shall not be styled sn-btn--primary. *Review: Each row has at most one `.sn-btn--primary` and it is not the destructive action.*
- **RAC-033** Visible row actions shall sit in one `div.sn-ract` grid; a row or card shall not hold a loose line of buttons that wraps by chance.
- **RAC-034** Every button in a RowActions group shall have the same width and the same height: the widest label sets the width, and the height is `control-md`, or `control-sm` in a row of small controls.
- **RAC-035** The gap between buttons in a RowActions group shall be `space-2`, the same across and down.
- **RAC-036** A RowActions label shall be on one line and centred; a label too long for its column shall be shortened, and a button shall not grow taller.
- **RAC-037** In a RowActions group the row's main action shall be first, drawn as a default .sn-btn (never .sn-btn--primary), and a destructive action last; the destructive action shall be a plain .sn-btn whose label ends in "…" when it asks first, and sn-btn--danger shall appear only on the confirm step.
- **RAC-038** After the primary, row actions shall run in the order a person is likely to use them. *Review: Review the order against how the row is used.*
- **RAC-039** A labelled RowActions group shall not hold a split button, a caret button or an icon-only button.

## Kebab

- **RAC-015** The row kebab shall be the trigger of an OverflowMenu: one button.sn-ract-kebab holding the vertical three-dot icon (ellipsis-vertical) and no text, with aria-haspopup="menu", aria-expanded, aria-controls and an aria-label that names the row, and no title attribute; a page OverflowMenu shall keep the horizontal ellipsis.
- **RAC-041** A row's kebab (`.sn-ract-kebab`) shall be a `control-sm` square in a repeated row and a `control-md` square on a card, and shall be the last control of the actions area (`.sn-ract-zone`).
- **RAC-042** The kebab's panel shall be an OverflowMenu menu (`.sn-overflow-menu__menu.sn-ract-panel`, `role="menu"`), right-aligned under its kebab, opening upwards near the bottom of the screen, and never wider than the screen less 32px.
- **RAC-043** A destructive kebab item shall be last, after a separator, in status-bad with the `trash-2` icon; when it asks before acting its label shall end in "…", and when it can be undone it shall act at once and offer Undo, with no ellipsis.
- **RAC-044** A kebab item the person cannot use shall stay listed with `aria-disabled="true"` and its reason in words under the label.
- **RAC-045** In an open kebab panel, Escape shall close it and return focus to the kebab, a press outside shall close it, Up and Down shall move between items, and Home and End shall jump.
- **RAC-046** After a kebab action, focus shall return to that row's kebab; if the row has left the view, to the next row's first action. *Review: Run an action from the kebab and check `document.activeElement`.*
- **RAC-047** Under 768px the kebab's panel shall stay a menu under its kebab; it shall not become a full-width sheet and shall not open a SideSheet over a SideSheet. *Review: At 390px the panel is anchored to the kebab.*
- **RAC-048** A row kebab shall hold actions on its own row only: no link to another page and no nested menu. *Review: No kebab item navigates away or opens a submenu.*
- **RAC-064** An open row kebab shall take `surface-3` and a `line-strong` edge.

## Destructive actions and the in-row ask

- **RAC-052** A destructive row action that can be undone shall act at once and offer Undo in a Toast, with no ellipsis in its label; one that removes a single saved row for good shall ask in the row; one that destroys a set, a connection or a key, or needs more than one sentence or a typed name, shall open a ConfirmDialog. *Review: Check each destructive row action against the three cases.*
- **RAC-053** The in-row ask (`span.sn-rask`) shall appear in place of the row's actions, in the same cell, and nothing else in the row shall move.
- **RAC-054** An in-row ask shall be one sentence and two buttons, Cancel first and the action second. *Review: `.sn-rask` holds one `.sn-rask__q` and two buttons in that order.*
- **RAC-055** The ask's action button shall name its outcome as verb and object ("Remove filter") and shall be the only `sn-btn--danger` in the list.
- **RAC-056** The question of an in-row ask or a ConfirmDialog opened from a row shall name the thing it acts on in curly quotes, shall not say "this", and shall say when the action cannot be undone. *Review: The question contains the row's name.*
- **RAC-057** Cancel shall have focus when an in-row ask or a row's ConfirmDialog opens.
- **RAC-058** Escape shall cancel an in-row ask; after Cancel the row's actions shall come back and focus shall return to the control that opened the ask.
- **RAC-059** When the answer removes the row, focus shall go to the first action of the next row, or of the previous row when the last one went; with no row left it shall go to the list's heading, which carries `tabindex="-1"` and labels the list.
- **RAC-060** When the answer needs a typed value or more than a sentence of context, the ask shall be a ConfirmDialog, not an in-row ask. *Review: No `.sn-rask` holds an input or more than one sentence.*

## Page rules and print

- **RAC-049** A page shall not draw its own row-action layout or ask: the `.sn-ract` and `.sn-rask` classes shall take no page rules.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
