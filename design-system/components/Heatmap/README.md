# Heatmap

Heatmap is a grid of cells shaded by count on one chart-1 ramp.

## Markup

```html
<figure class="sn-chart-frame sn-heatmap" aria-labelledby="t">
  …ChartFrame head…
  <span class="sn-heatmap__ramp">0 <span class="sn-heatmap__ramp-steps"><i></i>×7</span> 43 <span class="sn-heatmap__ramp-none">No episode</span></span>
  <div class="sn-chart-frame__plot"><svg role="grid">
    <g role="row"><text role="columnheader">Key</text><text role="columnheader" aria-label="Energy 1">1</text>…</g>
    <g role="row"><g role="rowheader" aria-label="8A A minor">● 8A</g>
      <rect class="sn-heatmap__cell" data-step="4" role="gridcell" tabindex="-1" aria-label="8A A minor, energy 7: 31 tracks"/>…</g>
  </svg></div>
  <p class="sn-heatmap__readout" aria-live="polite">● 8A A minor · energy 7: 31 tracks</p>
</figure>
```

## Not measured

- **FIG-035** A heatmap cell whose count could not be taken shall be `data-unmeasured`: a solid line-strong outline with one diagonal slash; it shall not be drawn as zero or as the dashed no-data cell, and nothing shall be estimated across it.
- **FIG-036** A not-measured cell shall say "not measured" and why in its `aria-label` and in the readout.
- **FIG-037** When a heatmap has a not-measured cell, the key's last entry shall read "Not measured" and the ramp's `aria-label` shall name it; without such a cell the entry shall be left out.
- **FIG-038** A not-measured cell shall take no part in the bins or the ramp maximum and shall show no count on hover or focus. *Review: Changing a cell to not measured leaves the bins of the other cells unchanged.*
- **FIG-039** The heatmap's subtitle shall count the not-measured cells.

## States

- **DATA-233** A selected filter shall redraw the Heatmap and recompute the ramp maximum.

## Accessibility

- **A11Y-125** The Heatmap shall be an ARIA grid with one roving `tabindex="0"` cell; arrow keys move by cell and Home and End go to row ends.
- **A11Y-126** Each Heatmap cell's `aria-label` shall read row, column and count in words, and the readout line shall repeat it visibly.
- **A11Y-127** The Heatmap ramp shall carry an `aria-label` with min, max and the no-data meaning.
- **DATA-134** Heatmap shall provide a table fallback.

## Responsive

- **LAY-116** Heatmap cells shall keep a fixed size with the SVG as wide as the cells; on a phone the SVG shall scale down to the card (`max-width: 100%`).
- **LAY-117** Below 360px a Camelot heatmap shall show A rows only with a "Show major keys" chip.

## Not-measured cell

```html
<rect class="sn-heatmap__cell" data-unmeasured role="gridcell" tabindex="-1"
      aria-label="Fri 4 Sep 2026: not measured, the tracklist was not scraped"/>
<line class="sn-heatmap__slash" x1="…" y1="…" x2="…" y2="…" aria-hidden="true"/>
<span class="sn-heatmap__ramp">0 <span class="sn-heatmap__ramp-steps">…</span> 18
  <span class="sn-heatmap__ramp-none">No episode</span><span class="sn-heatmap__ramp-unmeasured">Not measured</span></span>
```

## Ramp steps

| `data-step` | Fill |
|---|---|
| 0 | `surface-2` |
| 1–5 | `color-mix(in oklab, var(--chart-1) 18% / 34% / 50% / 66% / 83%, var(--surface-2))` |
| 6 | `chart-1` |

Default bins: 0, 1–3, 4–7, 8–12, 13–18, 19–25, 26+.

## Cells

| Cell | Value |
|---|---|
| Key × energy | 30 × 17px |
| Calendar | 22 × 22px |
| Gap / radius | 2px in `--chart-surface` / 2 |
| Zero | step 0 fill |
| No data | transparent, 1px dashed `line` |
| Not measured | `data-unmeasured`, solid `line-strong` outline, `line.sn-heatmap__slash` |

- **DATA-227** Heatmap key × energy cells shall be 30 × 17px and calendar cells 22 × 22px, with a 2px gap in `--chart-surface` and radius 2.
- **DATA-228** A zero count shall be the step 0 fill; no data shall be transparent with a 1px dashed `line`; future days shall be blank.

## Do and don't

- **A11Y-128** A not-measured state shall not be given only in a `title` attribute.

## When to use

- **DATA-015** Heatmap shall be used for counts over two dimensions and not for exact values. *Review: Pass if Heatmap is paired with a table for exact values.*

## Ramp

- **DATA-131** Heatmap counts shall use one single-hue ramp of 7 classed steps (data-step 0–6) from surface-2 to chart-1: 0 surface-2, 1–5 chart-1 mixed in oklab at 18, 34, 50, 66 and 83% with surface-2, and 6 chart-1, with no rainbow, energy, status or other colours, so a higher count is always stronger chart-1, further from the card colour, in every theme.
- **DATA-226** Heatmap bins shall be set per chart and stated in the table view.

## Hover and focus

- **DATA-133** Every measured Heatmap cell shall show its count only on hover and focus, never at rest: a 2px fg ring on hover or a 2px focus ring on focus, with the count inside in data font 10px in the colour token `heatmap-count-<step>` that gives at least 4.5:1 on that step's fill.

## Labels

- **DATA-135** Heatmap axes shall order keys by Camelot number with A before B, energy 1 to 10 and weekdays Monday to Sunday.
- **DATA-229** Heatmap row headers shall be data font 11px `fg-2`, and key rows shall carry the `key-*` dot then the code.
- **DATA-230** Heatmap energy columns 1–10 shall have 4px gaps after 4 and 7 and tier words above.
- **DATA-231** A calendar heatmap shall show the month above the first week, day numbers every 2nd week, and rows Monday to Sunday.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
