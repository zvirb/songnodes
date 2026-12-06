# ProgressRing

A compact neutral ring showing how much of a goal is done.

## Markup

```html
<span class="sn-progress-ring sn-progress-ring--40" role="progressbar" aria-label="Library keyed"
      aria-valuemin="0" aria-valuemax="100" aria-valuenow="48" aria-valuetext="48%, 616 of 1,284 tracks">
  <span class="sn-progress-ring__box">
    <svg class="sn-progress-ring__svg" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
      <circle class="sn-progress-ring__track" cx="20" cy="20" r="18" stroke-width="4"/>
      <circle class="sn-progress-ring__fill" cx="20" cy="20" r="18" stroke-width="4" stroke-dasharray="113.1" stroke-dashoffset="58.81"/>
    </svg>
    <span class="sn-progress-ring__value" aria-hidden="true">48</span>
  </span>
  <span class="sn-progress-ring__text"><b>Library keyed</b><span>616 of 1,284 tracks</span></span>
</span>
```

r = (size − stroke) ÷ 2; C = 2πr; `stroke-dashoffset` = C × (1 − value).

## Anatomy

- **DATA-255** `ProgressRing` geometry shall use r = (size − stroke) ÷ 2 and `stroke-dashoffset` = 2πr × (1 − value), with the SVG rotated −90° so the arc starts at 12 o'clock and runs clockwise.
- **DATA-256** A `ProgressRing` arc shall have round caps, and at 0% the fill circle shall be omitted.

## Sizes

| Size | Stroke | Centre value | Use |
|---|---|---|---|
| 24 | 3 | none; percent in the text beside | list rows, table cells, inline |
| 40 | 4 | number only, data font 11px | cards |
| 64 | 6 | number + %, data font 14px | hub tiles, empty-state progress |

- **DATA-257** `ProgressRing` sizes shall be 24 (stroke 3, no centre value), 40 (stroke 4, number only in data font 11px) and 64 (stroke 6, number and % in data font 14px).
- **DATA-258** At size 24 the `ProgressRing` percent shall go in the text beside it ("72% · 36 of 50").

## Held scale

| Part | Drawn as | Words |
|---|---|---|
| Planned | `__fill` from 12 o'clock, square ends, capped at full circle | "1 h 32 min of 2 h planned" |
| Still to fill | open `__track` | "28 min still to fill · 5 slots empty" |
| Removed since last save | `__removed` in card ground + two dashed `__removed-edge` arcs (`line-strong`, `dash` / `dash-gap`) | "2 tracks removed since the last save (11 min)" |
| Over length | full circle; figure passes 100% | "8 min over the set length" |

```html
<span class="sn-progress-ring sn-progress-ring--64 sn-progress-ring--held" role="progressbar" aria-label="Warm-up opener: set length filled"
      aria-valuemin="0" aria-valuemax="90" aria-valuenow="61"
      aria-valuetext="68%, 61 of 90 min planned, 29 min still to fill · 5 slots empty, 2 tracks removed since the last save (11 min)">
  <span class="sn-progress-ring__box">
    <svg class="sn-progress-ring__svg" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
      <circle class="sn-progress-ring__track" cx="32" cy="32" r="29" stroke-width="6"/>
      <circle class="sn-progress-ring__fill" cx="32" cy="32" r="29" stroke-width="6" stroke-dasharray="123.50 182.21"/>
      <circle class="sn-progress-ring__removed" cx="32" cy="32" r="29" stroke-width="6" stroke-dasharray="22.27 182.21" stroke-dashoffset="-123.50"/>
      <path class="sn-progress-ring__removed-edge" d="…"/><path class="sn-progress-ring__removed-edge" d="…"/>
    </svg>
    <span class="sn-progress-ring__value" aria-hidden="true">68%</span>
  </span>
  <span class="sn-progress-ring__text"><b>Warm-up opener</b><span>61 of 90 min planned</span><span>29 min still to fill · 5 slots empty</span><span>2 tracks removed since the last save (11 min)</span></span>
</span>
```

Key: `ul.sn-progress-ring__key` with `__swatch[data-part="filled|open|removed"]`.

- **FIG-019** A ring or bar that shows a set against its length shall use the set length as its full scale and shall not use the current planned total. *Review: Removing a track leaves the scale unchanged and the fill smaller.*
- **FIG-020** The held scale shall change only when the person changes the set length. *Review: Adding or removing tracks never changes aria-valuemax.*
- **FIG-021** The arc or fill shall be capped at the full scale while the displayed percentage is not, so a set over its length reads above 100%.
- **FIG-022** A set over its length shall say the minutes over in words beside the figure and in `aria-valuetext`.
- **FIG-023** Tracks removed since the last save shall be drawn on a held ring as a cut-out after the fill: the card's ground with a dashed line-strong edge inside and out, never a status colour.
- **FIG-024** The percentage and "x of y" shall stay on the set as it stands; the removed amount shall be said in words in the text, the `aria-valuetext` and the key, never folded into either figure.
- **FIG-025** The removed amount shall be worked out from the saved set and the set on screen; a track added shall take up the removed space first and saving the set shall clear it. *Review: Add after a removal shrinks the cut-out; Save removes it.*
- **FIG-026** Time left to fill shall be said in words with the count of empty slots, in the form "28 min still to fill · 5 slots empty".
- **FIG-027** "Set is full" shall need every slot filled and the length met; a ring at or over 100% with an empty slot shall say how many slots are empty. *Review: With planned at length and an empty slot the text does not read Set is full.*
- **FIG-028** A held ring shall be the 64 size; a list of held rings or bars shall carry one key under the list, not one per item, and a held-bar key (`ul.sn-progress-bar__key`) shall list Planned, Still to fill and, only when a row has a removed part, Removed since the last save.
- **FIG-029** The key entry for removed tracks shall appear only when something is removed.
- **FIG-050** The held-scale ring shall use class `sn-progress-ring--held` and draw its planned fill with square ends.
- **FIG-051** `aria-valuenow` of a held ring shall stop at `aria-valuemax`, while `aria-valuetext` carries the real percentage and minutes over.
- **FIG-052** Where a 64 held ring does not fit (saved-set lists, phone rows) the held `ProgressBar` shall be used under the same rules. *Review: Reviewer checks saved-set lists and phone rows use the held ProgressBar.*

## Content

- **DATA-259** At 100% the `ProgressRing` shall stay full and say "Done for all <n>".
- **WRT-131** A `ProgressRing` label shall name the goal, and its detail shall give the count and what is left or the next step. *Review: Reviewer checks rings read like "Target tracks found" with "36 of 50 · 14 still missing".*

## Accessibility

- **A11Y-178** `ProgressRing` shall be `role="progressbar"` with `aria-label` naming the goal and `aria-valuetext` giving percent and counts; the centre number shall be `aria-hidden`.
- **A11Y-179** `ProgressRing` shall not be focusable unless the whole card is a link.

## Responsive

- **DATA-260** `ProgressRing` shall use fixed pixel sizes and never scale past 64; booth shall keep the 40 ring and enlarge the text beside it.

## Do and don't

- **COL-139** The `ProgressRing` arc shall not be coloured by how good the number is.
- **DATA-261** Every `ProgressRing` shall be paired with words.
- **DATA-262** Several `ProgressRing`s shall not be stacked to compare things; a bar chart shall be used. *Review: Reviewer checks no comparison is made with a group of rings.*

## Usage

- **DATA-254** `ProgressRing` shall be used on hub and module cards, beside a list row or in a stat tile, and not for a staged or estimated running job, for energy or confidence levels, or as a spinner. *Review: Reviewer checks each ring shows completion of a goal in one of the listed places.*

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
