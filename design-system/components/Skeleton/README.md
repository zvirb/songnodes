# Skeleton

Skeleton holds the exact shape of a known-layout slot while its data loads.

## When to use

- **SKL-001** A skeleton shall be the loading state only of a slot whose layout is known before its data: a table, a tile row, a list of cards, a chart, a block of text lines. *Review: Each skeleton stands in a slot of one of these shapes.*
- **SKL-002** A skeleton shall not be used for a first load with counted steps (that stays a StagedProgress and a Skeleton shall not replace a count the page can give), for a refresh or re-query with data on screen, or where the layout depends on the data. *Review: Those cases show StagedProgress, the LoadingState refresh, `.sn-stale` or the LoadingState message.*
- **SKL-004** Data already held this session (a tab switched back to, Back, a filter) shall appear at once with no skeleton, and any check for changes shall run as a refresh. *Review: Switch back to a loaded tab: no `.sn-skeleton` appears.*
- **SKL-018** A slot shall fill as a whole; where a slot's parts arrive at different times each part shall be its own skeleton. *Review: No slot is half placeholder, half data.*

## Markup

```html
<div class="sn-figure-tile-row sn-skeleton sn-skeleton--grid" role="list" aria-busy="true" data-slow>
  <p class="sn-skeleton__say" role="status">Loading the library figures…</p>
  <div class="sn-figure-tile sn-figure-tile--skeleton" role="listitem">
    <span class="sn-skel" aria-hidden="true"></span>
    <span class="sn-figure-tile__label">Tracks in the library</span>
    <span class="sn-skel sn-skeleton__bar" data-w="3" aria-hidden="true"></span>
  </div>…
</div>

<tbody class="sn-skeleton" aria-busy="true" data-slow>
  <tr class="sn-skeleton__sayrow"><td colspan="4"><p class="sn-skeleton__say" role="status">Loading 1,284 tracks…</p></td></tr>
  <tr class="sn-skeleton__row sn-data-table__skel" aria-hidden="true">
    <td><span class="sn-skel sn-skeleton__bar" data-w="2"></span></td>
    <td><span class="sn-skeleton__lines"><span class="sn-skel sn-skeleton__bar" data-w="3"></span><span class="sn-skel sn-skeleton__bar" data-w="1"></span></span></td>
    <td class="num"><span class="sn-skel sn-skeleton__bar" data-w="1" data-end></span></td>…
  </tr>…
</tbody>
```

## Anatomy

- **SKL-003** The skeleton shall be in the page's first render or appear in the same task as the press that asks for the slot.
- **SKL-005** The slot shall carry `.sn-skeleton` and `aria-busy="true"` and shall hold only the loading sentence and the placeholder shapes, which shall be `aria-hidden`.
- **SKL-006** The loading sentence shall be a `p.sn-skeleton__say` with `role="status"` at the top of the slot (in a table, a first row spanning every column), in the page's own words, with its line kept from the start and its words shown from 1 s.
- **SKL-007** A table skeleton shall hold `tr.sn-skeleton__row` rows at the table's row height, one bar per column at the column's usual length (`w1` 30%, `w2` 48% or `w3` 72% of the cell, `end` aligning a number column's bar to the end, `two` drawing a two-line track cell), with the real `thead` drawn from the start and the sentence row counted as one of the rows.
- **SKL-008** A tile skeleton shall be a `.sn-figure-tile--skeleton` with the tile's real label where it is known, a block where the figure will be and a bar where the delta will be.
- **SKL-009** A card skeleton shall be `.sn-skeleton__card` boxes at `skeleton-card-h` or the remembered height, with a tag bar, a title bar and a text bar and no energy wave.
- **SKL-010** A chart skeleton shall be one `.sn-skeleton__chart` at `skeleton-chart-h` or the chart's remembered height, with the horizontal grid and the zero line and no bars, lines or points.
- **SKL-014** A page shall draw a slot skeleton with `SongNodes.resp.skeleton` and the `sn-skeleton` and `sn-skel` classes of the bundle, with every skeleton block `.sn-skel` so every skeleton on the page looks and pulses alike, and shall not draw a skeleton, shimmer or pulse of its own.
- **SKL-031** `ui/Skeleton.tsx` shall draw `sn-skel` blocks, and slot-level skeletons in React shall use the same shapes as `SongNodes.resp.skeleton`.
- **SKL-035** A skeleton shall hold the height of the slot it stands in, including a row of figure tiles, until the content is drawn.

## States

- **SKL-012** The placeholder's height shall equal the filled slot's height to within one row, so filling it moves nothing below.
- **SKL-015** Under reduced motion skeleton blocks shall stand still as static surface-2 blocks with no pulse or shimmer.
- **SKL-017** When the data is ready the content shall replace the placeholder in place with no entrance animation, `.sn-skeleton` and `aria-busy` shall be removed, and the live region should say the slot is ready once.
- **SKL-019** A skeleton still showing after 10 s shall add a count to its sentence when the page can give one. *Review: Hold a countable load 12 s: the sentence carries a count.*
- **SKL-020** A load that fails or stalls shall turn the slot into the failed state at the same height: a warn InlineMessage with `role="alert"`, the ▲ glyph, words saying what failed and a real Try again Button, not an `ErrorState`; a skeleton shall not be left pulsing.

## Content

- **SKL-011** A skeleton shall not show a made-up figure, word, bar height, wave or trend: nothing in it can be read as data. *Review: No placeholder varies in a way that suggests values.*
- **SKL-013** The number of rows, tiles or cards shall be the number this slot last showed on this device, else the number that fills the slot's first screen, and shall not exceed 12. *Review: With `remember` set, the second load draws the count of the first, capped at 12.*
- **SKL-029** A failed skeleton slot's sentence shall say what failed and what is safe. *Review: Review failed skeleton messages.*

## Accessibility

- **SKL-016** A skeleton shall use no state colour, no accent and no spinner.
- **SKL-021** A skeleton shall take no pointer events and hold no focusable element.

## Responsive

- **SKL-030** A stacked DataTable skeleton shall show only the track cell's bars.

## Helper

```js
var sk = SongNodes.resp.skeleton(tbody, { shape: "rows", cols: ["w2", "w3 two", "w1 end", "w1"], n: 8, say: "Loading 1,284 tracks…", remember: "crate" });
sk.fill(function (slot) { drawRows(slot); }, rows.length);          // or
sk.fail("The crate could not be loaded: the server did not answer within 15 s.", retry);
```

Options: `n`, `cols`, `labels` (tiles), `say`, `ready`, `remember`, `height` (px), `slow`.

## Shapes

| Shape | Drawn | Height |
|---|---|---|
| `rows` (`tbody`) | Sentence row + `n − 1` `sn-skeleton__row`; bars `w1` 30%, `w2` 48%, `w3` 72%, `end` (number column), `two` (two-line cell); real `thead` | `n` × `--row-h` |
| `tiles` | `sn-figure-tile--skeleton`: figure block, real label, delta bar | tile height or remembered |
| `cards` | `sn-skeleton__card`: tag, title and text bars | `skeleton-card-h` or remembered |
| `chart` | `sn-skeleton__chart`: grid and zero line | `skeleton-chart-h` or remembered |
| `lines` | Text-line bars | lines' own |

## Which wait

| The wait | Use |
|---|---|
| First load of a known-layout slot | Skeleton |
| Lazy section, tab or `SideSheet` opened first time | Skeleton |
| Layout depends on data | `LoadingState` |
| Background refresh with data on screen | `LoadingState` |
| Own filter, search, tab or period change | old content as `sn-stale` |
| Counted steps or usually over 10 s | `StagedProgress` |
| One item still being made | `LiveChange` placeholder |
| Whole panel or page failed | `ErrorState` |
| Data already held this session | the data at once |

## Print

- **SKL-022** Print shall show no skeleton: a slot not yet filled is built first.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
