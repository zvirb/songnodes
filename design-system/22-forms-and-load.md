# Forms and load

Field row alignment, first-screen load limits, next-press button order, and explanation and tab rules.

## Form alignment

- **DATA-163** A table that is the only child of a card shall take the card's corners through the card's clipping; a page shall add no radius to header cells.
- **INP-150** A page shall not set `align-items`, `align-self` or `place-items` on `.sn-field-row` or on a field; the row aligns to the top.
- **INP-151** Fields that sit side by side shall be the children of one `.sn-field-row`, and a row shall hold only fields and one `.sn-field-row__action`; a page shall not lay fields out with its own flex, grid, inline-block or table.
- **INP-152** In one row of fields every label shall start at the same height, within 1.5px.
- **INP-153** In one row of fields every input, select, stepper box and slider number box shall start at the same height and be control-md tall, within 1.5px.
- **INP-154** A textarea in a row of fields shall start at the same height as the other controls; only its height may differ.
- **INP-155** An error, a range line, a count or a live readout shall hang below its own field and shall not move the label or control of any other field in the row.
- **INP-156** A label in a row of fields shall stay on one line at tablet width and above; a longer label shall be shortened or its detail moved into the InfoTip.
- **INP-157** A field that needs more room shall span grid columns with `sn-field-row__span-2` or `sn-field-row__span-all`; a page shall not give a field its own width inside a row.
- **INP-158** A button beside a row of fields shall sit in `.sn-field-row__action` and shall start at the same height as the controls beside it.
- **INP-159** Below 768 px the fields of a row shall stack in one column, each full width, with the same left edge.
- **INP-160** A three-part or calendar `DateField` shall take a row to itself or share it only with other `DateField`s; a `RangeSlider` in a row shall use `control-md` number boxes.
- **INP-161** A label that shares its line with an InfoTip shall keep the type of a label on its own (weight 600, `body-s` size, `fg-2`), and every label line in a row shall be `space-6` tall.
- **INP-164** The status line beside a form's buttons shall be a plain `InlineMessage`; a form shall have no message class of its own. *Review: No page defines a form message class; the line beside Save is `.sn-inline-message`.*
- **INP-201** `.sn-field-row` shall be a grid aligned to the top (`align-items: start`) with auto-fit columns at least `field-min` (14rem, capped at 100%) wide, a column gap of `space-3` and a row gap of `space-4`.
- **INP-202** `.sn-field-row--2`, `.sn-field-row--3` and `.sn-field-row--4` shall fix the row to 2, 3 and 4 equal columns from 768px.
- **INP-203** A `RangeSlider` in a field row shall centre its track on its number boxes and put its readout on the label line.
- **INP-204** A three-part or calendar `DateField` shall carry its part labels (Day, Month, Year; or From, To) between its legend and its inputs.
- **INP-205** Below 768px the `.sn-field-row__action` button shall have no top offset, and a label in a field row shall be allowed to wrap.
- **INP-206** A field alignment fault shall be fixed in the page markup, never by nudging a field with margin or padding and never by changing the check's tolerance. *Review: Review the diff of an alignment fix: no margin or padding added on a field or `.sn-field-row` child and no tolerance change in `check_alignment.js`.*

## Load budget

- **COG-090** The first screen shall hold no more than 40 controls, the `AppHeader` counted.
- **COG-091** The first screen shall hold no more than 285 words.
- **COG-092** No more than 65 of the first screen's words shall sit in sentences of twelve words or more; the rest of the explaining shall be behind an InfoTip.
- **COG-093** The first screen shall hold no more than 12 bordered or shadowed boxes.
- **COG-094** A box shall sit no more than two deep: a card shall never hold a card, and inside a card the parts shall be set apart by a rule or by space.
- **COG-095** A page shall use no more than nine type sizes.
- **COG-096** A row or card shall carry one state pill and up to two tags; `KeyBadge`, `BpmReadout` and `EnergyBar` are values and shall not be counted; in a matrix, where the pill is the cell's value, the limit shall be one pill in each cell.
- **COG-097** The default view of a table shall show no more than eight columns; the others shall be optional columns.
- **COG-098** The default view of a page shall be no more than three screens high at 1440 × 900.
- **COG-099** A value that is the same on every row shall be said once above the list and not on each row. *Review: No tag or word repeats on every row of a list.*
- **COG-100** A page over a load-budget limit shall be recorded as a deviation; the limits shall be refitted only by a release, by running `python3 linters/run_page_checks.py --fit` over the page previews as they then are, using the median, maximum, 90th percentile and median + 1.5 × IQR methods. *Review: The limits in `linters/load_budget.js` equal those in the guideline, and the guideline shows the measured table and the methods.*
- **COG-105** Above the first row of data a page shall hold only its `PageHeader`, one filter row, up to four `FigureTile`s and at most one `Banner`; a second message shall be a `TaskNotice` under the content or an icon. *Review: Count the blocks above the first table row or list item.*
- **COG-106** A table whose every row is live inputs shall show the values as text instead; editing one row shall open it in a `SideSheet` or `Dialog` with one Save. *Review: No table has an input in every row.*
- **COG-110** For the load budget, filter chips and chip inputs shall count as controls, not tags.
- **COG-111** A matrix's columns shall not count toward the eight-column table limit.
- **COG-112** `SliderGroup` and `OrderList` shall count as controls, not as tables of live inputs. *Review: Reviewer confirms the live-inputs table rule is not raised against a SliderGroup or OrderList.*

## The next press

- **COG-101** Where buttons run in order, every button shall keep its place in every state: one that cannot be pressed yet shall be disabled with its reason, and none shall be removed, hidden or swapped for another.
- **COG-102** Among buttons that run in order, the next valid press shall be the one primary and the others shall be secondary or quiet; when no press is the next step there shall be no primary; on SetBuilderPage "Build set" shall stay the primary in every state, in the EmptyState instead of the header while a new empty set shows it.
- **COG-104** On `SetBuilderPage` "Build set" shall be the primary in every state and "Save set" shall keep its place beside it as a secondary, disabled with its reason while there is no built set; saving shall not create a second primary.
- **FBK-103** A button in an ordered flow that is working shall be busy in place with `aria-busy` and a verb label (e.g. "Importing…").
- **INP-207** In TracklistPaste, Import shall be disabled with its reason beside it while nothing parses, and once something parses shall be the primary labelled "Import N tracks" with N the in-library plus new count; Clear shall be quiet.
- **INP-208** A typed confirmation shall enable the danger button in place.
- **INP-209** `SetSlot` Lock, Move up, Move down and Remove shall all be quiet buttons, with Move up and Move down disabled in place at the ends of the list.
- **PAT-098** `AuthCallbackPage` shall show no button while checking, no primary once connected, and Try again as the primary beside the Back to Settings link when refused or offline.

## Explaining and switching

- **COG-103** No page shall have a section, disclosure or tab headed "How it works", "How this works" or "How this page works"; an explanation shall be an InfoTip where the thing it explains is, and linters/check.py shall report such a heading as COG-HOWWORKS.

## Field row markup

```html
<div class="sn-field-row">
  <div class="sn-field sn-text-field">
    <div class="sn-text-field__head"><label class="sn-text-field__label" for="name"><span>Set name</span></label>…InfoTip…</div>
    <input class="sn-input" id="name"><span class="sn-field__error" id="name-err">Enter a set name.</span></div>
  <div class="sn-field sn-number-field"><label for="len" id="len-l">Length</label>
    <div class="sn-number-field__box">…</div><span class="sn-number-field__range">30–360 min</span></div>
  <div class="sn-field sn-select-field"><label for="shape">Shape</label><select class="sn-select" id="shape">…</select></div>
  <div class="sn-field-row__action"><button class="sn-btn sn-btn--primary" type="button">Build set</button></div>
</div>
```

## Field row classes

| Class | Use |
|---|---|
| `.sn-field-row` | grid, `align-items: start`, columns ≥ `field-min` (14rem), gap `space-3` columns / `space-4` lines |
| `.sn-field-row--2` / `--3` / `--4` | fixed column count |
| `.sn-field-row__span-2` / `__span-all` | field spanning columns |
| `.sn-field-row__action` | the one button in a row |
| `.sn-field`, `.sn-range-slider`, `.sn-date-field` | allowed row children |
| `.sn-field__head`, `.sn-text-field__head` | label line with InfoTip, `space-6` tall |
| `.sn-field__error`, `.sn-number-field__range` | hang below their own field |

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
