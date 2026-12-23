# FigureTile

A headline number with its label, in Sora with tabular figures, neutral by default.

## Markup

```html
<div class="sn-figure-tile-row" role="list" aria-label="Library at a glance">
  <div class="sn-figure-tile" role="listitem">
    <span class="sn-figure-tile__figure">47</span>
    <span class="sn-figure-tile__label">Need an energy check</span>
    <div class="sn-figure-tile__foot"><span class="sn-pill sn-status-pill" data-status="warn">To check</span>
      <a class="sn-link sn-m-library" href="/library?check=energy">Review</a></div>
  </div>
</div>
```

## Anatomy

- **DATA-108** FigureTile shall show the figure first and its label below it in fg-2, read in that order.
- **DATA-110** The FigureTile change line shall be mono in fg-3 and shall not be coloured good or bad unless the direction has a fixed meaning, such as a rise in failed jobs in status-bad. *Review: Pass if change colour is var(--fg-2) except for fixed-meaning metrics such as failed jobs.*
- **DATA-111** A FigureTile row (sn-figure-tile-row) shall hold at most four tiles in an auto-fit grid with a 160px minimum column, so four sit on one row on desktop and two on phones.
- **FIG-055** A FigureTile shall hold __figure, an optional __unit, a __label in fg-2, an optional __delta in mono fg-3, and an optional __foot holding a StatusPill and/or one sn-link.
- **FIG-056** A figure tile shall put the figure, its unit and its label where they can be read at a glance, with the figure in the display face and tabular numerals.

## Anatomy and markup

- **LAY-069** `FigureTile` labels shall align on the top line and values shall align on the baseline across the row.

## Link form

```html
<section class="sn-figure-band" aria-label="Library this week">
  <div class="sn-figure-tile-row" role="list">
    <div class="sn-figure-band__item" role="listitem">
      <a class="sn-figure-tile sn-figure-tile--link" href="#missing">
        <span class="sn-figure-tile__figure">673</span>
        <span class="sn-figure-tile__label">Missing key or BPM</span>
        <span class="sn-figure-tile__delta">52% of the library</span>
        <span class="sn-figure-tile__go">Missing data <svg class="sn-icon">…chevron-right…</svg></span>
      </a>
    </div>
  </div>
  <p class="sn-figure-band__read">…</p>
  <p class="sn-figure-band__rest">Not connected: TIDAL plays. Awaiting the weekly run: Vault.</p>
</section>
```

- **FIG-001** On a summary band, or where a figure has its own detail page, the whole tile shall be the link (`a.sn-figure-tile.sn-figure-tile--link`) and nothing inside it shall be a link or button; a link tile shall jump to its section or open the figure's detail page in the same tab and shall not filter the list beneath.
- **FIG-002** A link tile shall not contain a link, a button or an InfoTip.
- **FIG-003** A tile shall be a link as a whole or carry one link in its footer, never both; a tile that does neither shall be a `div`.
- **FIG-004** A link tile shall name its destination in `.sn-figure-tile__go` with words and the chevron-right icon, so the link is not carried by the edge alone.
- **FIG-006** The detail page of a figure shall repeat that figure once, as its first figure, from the same calculation as the tile. *Review: The detail page's first figure equals the tile's figure for the same period.*
- **FIG-007** A link tile inside a list row shall sit in a `.sn-figure-band__item` list item, so the anchor keeps its link role.

## State tiles

| State | Markup | Icon | Words | Note |
|---|---|---|---|---|
| not connected | `data-state="not-connected"`, `surface-2` ground | `plug` | "Not connected" | what connecting adds |
| awaiting | `data-state="awaiting"` | `clock` | "Awaiting the weekly run" | next run |
| implausible | `data-state="implausible"` | `triangle-alert` in `status-warn` | "Implausible" | figure and reason; left out of totals |

```html
<div class="sn-figure-tile" role="listitem" data-state="awaiting">
  <span class="sn-figure-tile__state"><svg class="sn-icon">…clock…</svg>Awaiting the weekly run</span>
  <span class="sn-figure-tile__label">High rotation</span>
  <span class="sn-figure-tile__delta">Next run Sat 14 Nov, 06:00 AEDT</span>
</div>
```

- **FIG-008** A figure from a service that is not connected shall be a `data-state="not-connected"` tile: the state line "Not connected" with the plug icon, the label, and a note that says what connecting adds.
- **FIG-009** A state tile shall show no figure: never 0, never an en dash, never an estimate and never an earlier period's number.
- **FIG-010** A figure the weekly run has not worked out yet shall be a `data-state="awaiting"` tile: the state line "Awaiting the weekly run" with the clock icon and a note that gives the next run.
- **FIG-011** A figure outside its plausible range shall be a data-state="implausible" tile (the state line "Implausible" with the triangle-alert icon and a note that gives the figure and the reason) or, in a table, the warn StatusPill "Implausible" in place of the figure, with the figure and the reason in visible words.
- **FIG-012** A state tile shall not carry a StatusPill or a status ground: a missing service or reading is not a result.
- **FIG-013** The state words shall be fixed: "Not connected", "Awaiting the weekly run", "Implausible", "Not measured" and "Still running"; a page shall use no other words for these states. *Review: State lines use only the three fixed phrases.*
- **FIG-014** A state tile shall be the same height as the figure tiles beside it.
- **FIG-015** The state icon shall be hidden from assistive technology; the fixed words shall carry the state.
- **FIG-016** The plausible range of a figure shall be fitted per figure from the library's own history and arrive with the data; a component or page shall not hard-code one. *Review: No numeric plausibility bound is a literal in page or component code.*
- **FIG-017** Loading shall remain the skeleton variant; "Awaiting the weekly run" shall not be used while a request is in flight. *Review: During a fetch the tile is `.sn-figure-tile--skeleton`, not a state tile.*
- **FIG-043** A not-connected state tile (`data-state="not-connected"`) outside tonal tiles shall use the `surface-2` ground.
- **FIG-044** The implausible state icon `triangle-alert` shall be drawn in `status-warn`, except in a tonal tile where it takes the text colour.

## Estimate tag

- **FIG-018** The "Estimate" tag shall sit inside the tile's label as `.sn-tag.sn-figure-tile__tag`.

## Variants

| Class | Use |
|---|---|
| `sn-figure-tile` | neutral (`surface-1`, `line`) |
| `sn-figure-tile--tonal` in `sn-m-<module>` | module hub pages; label, delta, unit in `--m-muted` |
| `sn-figure-tile--skeleton` | loading; `sn-skel` for the figure, `aria-busy="true"` |
| `sn-tag sn-figure-tile__tag` | "Estimate" tag in the label |

- **FIG-045** The neutral `FigureTile` (`surface-1`, `line`) shall be used everywhere except module hubs; `sn-figure-tile--tonal` inside an `sn-m-<module>` scope shall be used only on module hub pages, with label, delta and unit in `--m-muted`.

## Content

- **FIG-046** `FigureTile` figures shall be formatted with `SongNodes.format.count`, and signed deltas shall use true plus and minus signs.
- **FIG-047** A `FigureTile` footer link shall be a verb ("Show these", "Review") and go to the list filtered to exactly that number.
- **WRT-128** A `FigureTile` label shall say what is counted, in sentence case, and its delta shall name the period ("+38 added last run"). *Review: Reviewer checks every label names the counted thing and every delta names its period.*

## Accessibility

- **FIG-042** A `FigureTile` row shall be `role="list"` with each tile (or `sn-figure-band__item`) a `listitem`.
- **FIG-048** A link tile shall be one tab stop read as one link (figure, label, delta, destination), with the page's `focus` outline on the tile.

## Tile forms

| Tile does | Element |
|---|---|
| jumps to its section or opens the figure's detail page | `a.sn-figure-tile--link` |
| leads to the list filtered to that number | `div` with one `sn-link` in `__foot` |
| neither | `div` |

## Do and don't

- **COL-138** A `FigureTile` figure shall not be coloured by status; status shall go in the pill.
- **FIG-049** A `FigureTile` shall hold one figure; context shall go in the delta.
- **RAC-062** A FigureTile that is not a link tile shall be a static element; only the one link in its footer shall take a press.

## Usage

- **DATA-012** FigureTile shall be used for one headline figure with label and change and not for long lists of numbers. *Review: Pass if each FigureTile holds one figure.*
- **FIG-040** `FigureTile` shall not be used for a single status (use `StatusPill`) or for numbers compared across rows (use `DataTable`). *Review: Reviewer checks no FigureTile holds only a status and no tile row repeats a per-row comparison.*

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
