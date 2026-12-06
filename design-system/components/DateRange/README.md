# DateRange

DateRange is a two-month calendar popover for choosing a from–to span with presets.

## When to use

- **INP-298** DateRange shall be used for a span to export or print (behind that button) and, through DateField's calendar button, for a filter or form span; PeriodNav shall be used to move through periods and DateField for one date. *Review: Review each date-span control against the use table.*
- **INP-299** In DateRange, a typed path (DateField) shall always be available beside the calendar; the calendar shall never be the only way to enter dates. *Review: Review every DateRange use for an accompanying typed path.*

## Markup

```html
<div class="sn-popover sn-date-range" id="dr" role="dialog" aria-labelledby="dr-t">
  <div class="sn-popover__head"><h3 class="sn-popover__title" id="dr-t" tabindex="-1">Plays to export</h3>
    <button class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet" aria-label="Close">…x…</button></div>
  <div class="sn-date-range__body">
    <div class="sn-date-range__months">
      <div class="sn-date-range__month">
        <div class="sn-date-range__head">
          <button class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet" aria-label="Previous month" title="Previous month">…chevron-left…</button>
          <h4 class="sn-date-range__title" id="m0">November 2026</h4>
          <button class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-date-range__next" aria-label="Next month">…chevron-right…</button>
        </div>
        <table class="sn-date-range__grid" role="grid" aria-labelledby="m0">
          <thead><tr><th class="sn-date-range__dow" scope="col" abbr="Monday">Mo</th>…</tr></thead>
          <tbody><tr>…<td role="gridcell" aria-selected="true">
            <button class="sn-date-range__day" data-iso="2026-11-09" data-range="start" tabindex="0"
              aria-label="Monday 9 November 2026, start of range"><span class="sn-date-range__n">9</span></button></td>…</tr></tbody>
        </table>
      </div>
      <div class="sn-date-range__month">… December 2026, with only a Next month button …</div>
    </div>
    <div class="sn-date-range__presets" role="group" aria-label="Preset dates">
      <button class="sn-chip" aria-pressed="false" data-preset="last-7-days">Last 7 days</button> …
    </div>
  </div>
  <ul class="sn-date-range__key" aria-label="Key"><li><span class="sn-date-range__code">PH</span> Public holiday</li> … <li><span class="sn-date-range__now-bar"></span> Today</li></ul>
  <div class="sn-date-range__foot">
    <p class="sn-date-range__sum"><b>Mon 9 – Fri 13 Nov 2026</b> · 5 days</p>
    <button class="sn-btn sn-btn--quiet">Clear</button><button class="sn-btn sn-btn--primary">Download CSV</button>
  </div>
  <p class="sn-sr" role="status" aria-live="polite"></p>
</div>
```

`SongNodes.dateRange(el, opts)` renders and runs it; React mirrors the markup and classes. Styles: `source/css/25-date-range.css`.

## Anatomy

- **INP-300** A page shall render DateRange with `SongNodes.dateRange(el, opts)`, and React shall mirror its markup and classes.
- **INP-301** The DateRange popover shall be a non-modal `role="dialog"` named by its title, on `surface-1` with a `line` border, `radius-card` and `shadow-2` (1px outline in booth), sized to its content.
- **INP-302** DateRange shall show two months, Monday first, each headed by the full month and year between Previous month and Next month (`chevron-left`, `chevron-right`, quiet small icon buttons), with Previous on the first month and Next on the second.
- **INP-304** At 1100px and wider the DateRange presets shall sit beside the months, separated by a `line` rule.
- **INP-305** In DateRange, the key under the months shall list one item per mark kind the page passes, then Today; a page with no marks shall show no key.
- **INP-306** In DateRange, the footer shall hold the range in words with the day count, then Clear (`sn-btn--quiet`) and the outcome button (`sn-btn--primary`).

## Picking

- **INP-168** The `DateRange` popover shall stay open until the outcome button, close, Escape or a click outside, and shall not close on a preset or the second pick, in DateField too.
- **INP-307** In DateRange, the first pick shall set From and the second To; a second pick before From shall swap them; a third pick shall start again from From.
- **INP-308** In DateRange, while only From is picked the footer shall read "<Ddd D Mon YYYY> · pick the end date", and the outcome button shall use a one-day range.
- **INP-309** A DateRange preset shall set both ends and show them in the months.
- **INP-310** In DateRange, range changes shall be reported through `onChange` as they happen, and the outcome button shall call `onApply`.
- **INP-311** In DateRange, an outcome that downloads or opens a tab shall run synchronously inside the outcome button's click handler.

## Marks

| Mark | Attribute | Treatment |
|---|---|---|
| Range ends | `data-range="start"`, `"end"`, `"single"` | `brand-soft` fill, 2px `brand` edge, `fg` bold numerals, outer corners rounded |
| Days between | `data-range="in"` | `brand-soft` fill, square corners |
| Today | `data-today`, `aria-current="date"` | 16 × 3px `now` bar along the top, bold numeral |
| Coded mark | `data-mark` | code in `fg-2` small data type under the number (`fg` in range), number underlined `line-strong` |
| Two coded marks | `data-mark`, `data-marks="2"` | both codes stacked, packed, cell stays `control-md` |
| Data dot | mark with no code | 4px `fg-2` dot under the number |
| Hover | | `hover-bg` |
| Focus | | 2px `focus` ring, 2px offset (3px booth) |

## Colour and marks

- **COL-144** In DateRange, a range shall never be a solid `brand` fill and today shall never be brand.
- **COL-145** In DateRange, day marks shall use neutral `fg-2` and `line-strong` and never a status colour.
- **INP-170** A DateRange day with more than one coded mark shall show two stacked codes in the order the page passed them.
- **INP-172** DateRange shall set no `max` on future days, and days after the last data shall not be greyed, in exports too.
- **INP-312** In DateRange, weekends shall not be greyed and days shall not be disabled to show working days.
- **INP-327** In DateRange, the page shall pass marks as `{date, code?, name, kind}` data and only the marks it uses.

## Presets

- **INP-313** DateRange presets shall be `sn-chip` toggles with `aria-pressed`, and the pressed preset shall be drawn as a pressed FilterChip.
- **INP-314** In DateRange, the preset order shall be Last 7 days, Last 30 days, This year, then the page's own named spans; a page shall offer only the presets that suit it and never reorder them.
- **INP-316** "Last 7 days" shall be today and the 6 days before, "Last 30 days" today and the 29 before, and "This year" 1 January to today.

## Keyboard

| Key | In the grid |
|---|---|
| ← / → | Previous / next day |
| ↑ / ↓ | Same day previous / next week |
| Home / End | Monday / Sunday of the week |
| Page Up / Page Down | Same day previous / next month |
| Shift + Page Up / Page Down | Same day previous / next year |
| Enter or Space | Set From, then To |
| Escape | Close, focus to opener |
| Tab | Out of the grid |

- **INP-317** In DateRange, the months shall have one tab stop with roving `tabindex` on the focused day, else From, else today; moving past the shown months shall move the months.

## Content

- **INP-171** Every DateRange day mark shall be in the day's accessible name and `title`.
- **INP-318** In DateRange, each day's accessible name shall be the full date, any mark names, and ", today", ", start of range", ", end of range", ", in range" or ", start and end of range" as they apply.
- **INP-320** In DateRange, the live region shall announce after each pick, preset and Clear: "From <date>. Now pick the end date.", "<range>, N days picked.", "<preset>: <range>, N days." and "Dates cleared."
- **INP-321** In DateRange, the outcome button shall be named for what it does ("Use these dates", "Download CSV", "Print") and never "OK" or "Apply".
- **INP-322** In DateRange, dates shall be date-only ISO values never converted through a time zone, and today shall be `SongNodes.calendar.today()` (Melbourne), never the device's UTC date.

## Responsive

| Width | Layout | Modifier |
|---|---|---|
| ≥ 1100px | Two months, presets beside | — |
| 768–1099px | Two months, presets under | `sn-date-range--stacked` |
| < 768px | One month, first month has `__next` | `sn-date-range--one` |
| < 480px | Full-width bottom sheet (`radius-sheet` top, `shadow-3`, ≤ 90dvh) | `sn-date-range--sheet` |
| Docs only | In flow | `sn-date-range--static` |

- **INP-324** DateRange layout shall follow viewport breakpoints: two months with presets beside at ≥1100px, presets under at 768–1099px, one month under 768px and a full-width bottom sheet under 480px.
- **INP-325** In DateRange, under 480px the footer's range line shall take its own row and Clear and the outcome button shall share the next row at equal widths.
- **INP-326** `sn-date-range--static` shall be used only in documentation and previews.

## Accessibility

- **INP-303** In DateRange, each month shall be a `table role="grid"` with `th abbr` weekday names, `aria-selected` on range cells and `aria-current="date"` on today.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
