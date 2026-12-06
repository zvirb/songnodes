# ChartFrame

ChartFrame is the shared anatomy every SongNodes line, bar or column chart uses.

## Markup

```html
<figure class="sn-chart-frame" aria-labelledby="t">
  <div class="sn-chart-frame__head">
    <div class="sn-chart-frame__titles">
      <h3 class="sn-title title-s" id="t"><span class="sn-lead">Library:</span> Plays per week by pillar</h3>
      <p class="sn-chart-frame__sub">Radio plays · 12 weeks, 3 Aug – 24 Oct 2026</p>
    </div>
    <div class="sn-chart-frame__actions"><button class="sn-btn sn-btn--sm sn-btn--quiet">View as table</button></div>
  </div>
  <ul class="sn-chart-frame__legend">…only when more than 3 series…</ul>
  <div class="sn-chart-frame__plot"><svg tabindex="0" role="group" aria-roledescription="line chart">…</svg><div class="sn-chart-frame__tip"></div></div>
  <div class="sn-chart-frame__table" hidden><div class="sn-tablebox"><table class="sn-table">…</table></div></div>
  <p class="sn-sr" aria-live="polite"></p>
</figure>
```

## Anatomy

- **COL-126** `--chart-surface` (default `surface-1`) shall be the colour of mark rings and label backgrounds.
- **DATA-185** A ChartFrame shall be a `figure.sn-chart-frame` with `aria-labelledby` its title, sitting inside an `sn-card`, with no border of its own.

## States

- **FBK-098** An empty chart shall show `sn-chart-frame__state` on `sunk` saying what happened and what to do, with one button.
- **SKL-033** A loading ChartFrame shall show the Skeleton chart form (`.sn-skeleton__chart` with grid and zero line, no bars) with `aria-busy="true"` and a loading sentence such as "Loading plays…".

## Accessibility

- **A11Y-113** The chart plot shall be one tab stop with `tabindex="0"`, `role="group"`, `aria-roledescription`, `aria-labelledby` the title and a `<desc>` one-sentence takeaway.
- **A11Y-114** In a focused chart, Left and Right shall move between points or bars, Home and End shall jump to the ends, and Escape shall hide the tooltip.
- **A11Y-115** Each chart keyboard move shall be announced in the `aria-live` line.
- **DATA-198** Chart tooltip content shall be inserted with `textContent`, never `innerHTML`.
- **DATA-426** "View as table" shall swap the plot for a captioned sn-table holding every value, with preview rows tagged "Preview", and the toggle shall then read "View as chart".

## Responsive

- **DATA-199** Charts shall redraw at the container width at 1 SVG unit per CSS px and shall never scale text.
- **LAY-108** On phones, chart x ticks shall thin out and the header actions shall wrap under the title.

## Series colours

| Token | Dark / booth | Light | Pillar |
|---|---|---|---|
| `chart-1` | #56b4e9 | #0072b2 | House |
| `chart-2` | #e69f00 | #b36b00 | Techno |
| `chart-3` | #3fc29a | #007a5a | UK garage |
| `chart-4` | #cc79a7 | #b0477f | |
| `chart-5` | #e8d95a | #8a7d00 | |
| `chart-6` | #5aa0e0 | #005a8c | |
| `chart-7` | #f08a4b | #b34700 | |
| `chart-8` | #999999 | #6b6b6b | Other |

## Spec values

| Part | Value |
|---|---|
| Tick text | 0.6875rem `--font-data`, `chart-axis` |
| Grid / zero line | 1px `chart-grid` horizontal / 1px `line-strong` |
| Line | 2px, round join and cap; end marker r 4, 2px `--chart-surface` ring |
| Bar | ≤ 24px wide, 4px radius at data end, gap ≥ 2px |
| Legend keys | line 14×2, rect 10×10 |
| Reference | 1px `chart-ref`, dash `5 4`, label `fg-2` 11px |
| Now | 2px `--now` line; tag 1.2rem, `on-brand` 700 |
| Preview | 45° hatch, 1px `--sim` every 6px at 45% opacity; projected dash `4 4` |
| Tooltip | `surface-1`, 1px `line-strong`, `radius-control`, `shadow-2` |
| Crosshair | 1px `fg-3` |

## Labels

- **COL-127** Chart text shall never take a series colour.
- **COL-164** A chart legend row (.sn-chart-frame__legend) shall sit above the plot and draw line keys 14×2 and rect keys 10×10.
- **DATA-425** Chart direct labels shall sit at the line end in fg-2 12px, nudged apart with a 1px fg-3 leader, and label text shall never take the series colour.

## Do and don't

- **COL-128** A chart shall not colour by status.
- **DATA-200** Chart units shall be stated in the subtitle and not on every tick. *Review: Reviewer checks tick labels carry no unit.*
- **DATA-201** A chart shall not use two y axes.
- **DATA-202** A pie chart shall not be used; a distribution shall be a sorted bar chart. *Review: Reviewer checks no pie charts exist.*

## Title

- **DATA-186** The ChartFrame title shall be `title-s` thin–bold, and its subtitle `body-s` `fg-3` naming unit, period and source.

## Axes

- **DATA-187** The chart zero line shall be 1px `line-strong`.
- **DATA-188** A chart y axis shall have 3–5 clean ticks.

## Lines

- **DATA-189** Chart lines shall be 2px with round join and cap, ending in an r 4 marker with a 2px `--chart-surface` ring.
- **DATA-190** Each line series shall carry a second cue by marker shape: circle, square, diamond.

## Bars

- **DATA-191** Chart bars shall be at most 24px wide, rounded 4px at the data end, square at the baseline, with gaps of at least 2px.
- **DATA-192** A bar value label shall appear only on the one bar the story is about. *Review: Reviewer checks at most one bar carries a value label.*

## Now

- **DATA-193** The chart now line's tag shall be 1.2rem high, filled `--now`, reading "Now" in `on-brand` weight 700.

## Preview

- **DATA-194** Projected chart lines shall be dashed `4 4`.

## Tooltip

- **DATA-195** The chart tooltip shall be `surface-1` with 1px `line-strong`, `radius-control` and `shadow-2`; title `fg-2` 12px; rows of line key, value in data font 600 `fg`, and name `fg-2`.
- **DATA-196** One chart tooltip shall list every series at the hovered x, sorted by value.
- **DATA-197** The chart crosshair shall be 1px `fg-3` on the hovered or focused x, and hover and focus shall show the same crosshair and tooltip.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
