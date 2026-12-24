# TreeTable

A DataTable whose rows have sub-items, such as a track and its versions or a release and its tracks, drawn as one band a group, with a card view.

## When to use

- **DATA-436** A DataTable whose rows have sub-items (a track and its versions, a release and its tracks) shall be a TreeTable: `table.sn-table.sn-table--tree` in a `.sn-treeview`, drawn by `SongNodes.tree`; a page shall write no indent, toggle, band or card of its own.
- **DATA-449** A page shall offer Cards as a second TreeTable view at 768px and wider only when people look up one item and its parts; a table read down its columns to compare items shall offer the table only, and the table shall be the default. *Review: Each page with .sn-seg[data-tree-view] is one where people look up one item and its parts; the table is shown first.*
- **DATA-451** A TreeTable shall show at most three levels; deeper parts shall be on the item's detail page or SideSheet. *Review: No --tree table row has data-level above 2.*

## Consumer provides

Ported from Bean Alliance in 2.3.0 (19 Dec 2026). Built by `SongNodes.tree` (in `components/bundle.js`); styles are `bundle.css` (`.sn-treeview`, `.sn-table--tree`, `.sn-tree__*`, `.sn-tree-cards`, `.sn-tree-card*`, `.sn-tree-partof`). Everything else of a DataTable (caption, sort, selection, row actions, states) holds as its card says.

The rows in order, one `tbody` a top-level item, each row with `data-level`, `data-id` and `data-name`; `data-card` on the header cells a card should show; the unit in `data-unit` ("version|versions"); a page key in `data-tree` so what is closed is remembered; and, for search, filters and sort, calls to `SongNodes.tree.filter` and `SongNodes.tree.sort`. The script adds the toggle, the count, the indent, the parent path, the scopes and the cards.

## Anatomy

- **DATA-437** Each top-level item of a TreeTable shall be one `tbody`: its row, then all its sub-items in order; every row shall carry `data-level` (0, 1 or 2), a `data-id` unique in the table and `data-name`, and its first cell shall be a `th` holding the name only.
- **DATA-438** In a TreeTable a group with sub-items shall be one band: `surface-2` across its rows, no lines between its rows and a `space-2` gap above and below, with no coloured edge (BRD-044); an item without sub-items shall be a plain row.
- **DATA-439** A TreeTable parent row shall keep its own data and show a `control-sm` toggle (chevron right when closed, down when open; `aria-expanded`, `aria-controls`, named like "3 versions of Overmono – So U Kno") and a count pill naming the unit, such as "3 versions" (`data-unit`).
- **DATA-440** In a TreeTable only the name column shall be indented, `space-5` a level; a row without a toggle shall keep the toggle's width empty, so the names of one level line up.
- **DATA-452** A sub-item shown away from its group (a SideSheet, a toast, a list of search results) shall carry a `.sn-tag.sn-tree-partof` reading "Part of" and its parent's name.

## Markup

```html
<div class="sn-data-table sn-treeview" data-tree="library-versions" data-unit="version|versions">
  <div class="sn-data-table__bar">
    <span class="sn-data-table__count">4 tracks · 8 versions</span>
    <div class="sn-data-table__bar-end">
      <button class="sn-btn sn-btn--sm" type="button" data-tree-act="expand">Expand all</button>
      <button class="sn-btn sn-btn--sm" type="button" data-tree-act="collapse">Collapse all</button>
      <div class="sn-seg" role="group" aria-label="View" data-tree-view>
        <button type="button" data-view="table" aria-pressed="true">Table</button><button type="button" data-view="cards" aria-pressed="false">Cards</button>
      </div>
    </div>
  </div>
  <div class="sn-tablebox sn-data-table__box">
    <table class="sn-table sn-table--tree sn-table--fit">
      <caption class="sn-sr">Crate tracks with their versions</caption>
      <thead><tr><th scope="col">Track</th><th scope="col" class="num" data-card="2">BPM</th><th scope="col" data-card="2">Key</th>
        <th scope="col" data-card="1" data-p="3">Label</th><th scope="col" class="sn-data-table__actions" data-card="act"><span class="sn-sr">Actions</span></th></tr></thead>
      <tbody>
        <tr data-level="0" data-id="So U Kno" data-name="Overmono – So U Kno"><th scope="row">Overmono – So U Kno</th><td class="num" data-label="BPM">130</td>…</tr>
        <tr data-level="1" data-id="So U Kno extended" data-name="Extended mix"><th scope="row">Extended mix</th>…</tr>
      </tbody>
      <tbody>…one top-level item…</tbody>
    </table>
  </div>
</div>
<!-- drawn: <th scope="rowgroup"><span class="sn-tree__line"><span class="sn-tree__slot"><button class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-tree__toggle" aria-expanded="true" aria-controls="…" aria-label="3 versions of Overmono – So U Kno">…chevron-right…</button></span>
     <span class="sn-tree__name"><span class="sn-tree__label">Overmono – So U Kno</span><span class="sn-tree__count">3 versions</span></span></span></th>
     a sub-item: <span class="sn-tree__path" aria-hidden="true">So U Kno ›</span> before its name and <span class="sn-sr sn-tree__of">, version of Overmono – So U Kno</span> after it -->
<span class="sn-tag sn-tree-partof">Part of Overmono – So U Kno</span>   <!-- a version shown away from its track -->
```

| Header cell | The card shows it |
|---|---|
| no `data-card` | never (the name is always shown) |
| `data-card="1"` | on the item's card |
| `data-card="2"` | on the item's card and on each sub-item |
| `data-card="act"` | the row's actions, on the item and each sub-item |

## Behaviour

- **DATA-443** TreeTable groups shall start open at 768px and wider and closed under 768px; Expand all and Collapse all (`[data-tree-act]`) shall sit in the table's bar, and what was closed shall be remembered on that device for that page (`data-tree`).
- **DATA-444** Sorting a TreeTable shall order the items within each level (`SongNodes.tree.sort`); a sub-item shall never leave its group.
- **DATA-445** A search or filter on a TreeTable (`SongNodes.tree.filter`) shall keep the parents of every match in view and open and hide what does not match, and the parent's count shall then read like "1 of 3 versions".
- **DATA-453** A row action or an edit in a TreeTable shall open in a SideSheet or Dialog, never in the cell or in a popover tied to the row's button. *Review: Each TreeTable row action opens a SideSheet or Dialog.*

## Cards

- **DATA-446** Under 768px a TreeTable shall give way to its cards: one card a top-level item, its sub-items behind a full-width button at least `touch-min` tall that names the count.
- **DATA-447** In the card view a TreeTable top-level item shall be one `.sn-card.sn-tree-card` in `.sn-tree-cards` (a grid of `card-grid-min` columns) with its name, count and key fields, on `surface-2` when it has sub-items, and its sub-items in an inset list; the third level shall sit one step further in.
- **DATA-448** A TreeTable's header cells shall choose what a card shows: `data-card="1"` a key field of the item, `"2"` one of its sub-items too, `"act"` the row's actions, which shall stay reachable on every item and sub-item; a card's button shall press the row's own.
- **DATA-450** A page with both TreeTable views shall have a SegmentedControl Table / Cards (`.sn-seg[data-tree-view]`); the choice shall be remembered on that device, and search, filters and sort order shall apply in both.

## Fitted

- **DATA-454** In a fitted TreeTable (`sn-table--tree sn-table--fit`) the row opener shall be a quiet text button reading "More" after the row's name, with no chevron, so a row never shows two chevrons; it shall open the row's stepped-out columns as DATA-430 says.

## Accessibility

- **DATA-441** A TreeTable sub-item's name shall follow its parent's id in `fg-3` ("So U Kno ›") and carry screen-reader words naming the unit and its parent (", version of Overmono – So U Kno"), so its place is never told by indent or colour alone.
- **DATA-442** A TreeTable shall stay a native table: a parent's name cell `scope="rowgroup"`, every other name cell `scope="row"`, closed rows `hidden`, and nothing `role="treegrid"`.

## Print

- **DATA-455** A TreeTable shall print as shown, its bands kept whole on a page; the toggles, the card buttons, Expand all, Collapse all and the Table / Cards switch shall not print.

## Module

```js
const t = document.querySelector("table.sn-table--tree");
SongNodes.tree.filter(t, (tr) => tr.dataset.name.toLowerCase().includes(q));   // null shows all; returns { shown, total }
SongNodes.tree.sort(t, (a, b) => a.dataset.bpm - b.dataset.bpm);           // within each level, kept when rows are redrawn
SongNodes.tree.all(t, true);       // Expand all (true) or Collapse all (false)
SongNodes.tree.view(t, "cards");   // "table" or "cards"; with no name, the view shown now
SongNodes.tree.draw(t);            // draw now; rows the page adds or redraws are drawn by themselves
```

Kept on this device: `localStorage` `sn-tree:<data-tree>` (the view and what is closed). A fitted TreeTable also takes `SongNodes.tableFit` 1.1.0 (DataTable, Fitted table).

## Not ported

Bean Alliance draws an accent rule down the left edge of each band and each group card. SongNodes leaves it out: BRD-044 forbids a coloured left-border accent, and a row's inset bar is the now-playing bar (DATA-123). The band, the gap and the count carry the grouping.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
