# DataTable

The table for every list of records people scan, sort and compare.

## When to use

- **DATA-014** DataTable shall be used for sortable selectable rows and not for fewer than four items.
- **DATA-310** DataTable shall not be used for label/value pairs or running orders. *Review: Review: label/value pairs use KeyValueGrid and running orders SetSlot.*

## Anatomy

- **A11Y-199** Every DataTable table shall have a caption.
- **DATA-112** DataTable shall be built on .sn-tablebox .sn-table.
- **DATA-122** A flagged DataTable row shall carry data-flag with flag-bg and a CardFlag in its Flags cell giving the ▲ warn glyph and the reason in words, so flag-bg is never the only cue.
- **DATA-123** The now-playing DataTable row (tr[data-now]) or now SetSlot (data-now) shall carry a 3px amber now inset bar from its own token, never brand or brand-soft, and a "Now playing" label for screen readers; a now SetSlot shall also have a surface-2 fill, its slot number in now and "Now" in its TrackCell.
- **DATA-311** The DataTable track cell shall take the spare width and truncate.
- **DATA-312** Every DataTable td other than the select, track and actions cells shall carry data-label.
- **LAY-153** The DataTable scroll box shall have max-height 480px and position: relative.

## Anatomy and markup

- **LAY-051** `DataTable` header row shall be sticky (`th` is `position: sticky`) at all widths.

## Behaviour

- **A11Y-200** The DataTable caption shall say headers are sortable and a polite live region shall announce the sort, such as "Sorted by BPM, ascending, then by artist".
- **A11Y-201** Escape shall close the column chooser and return focus to its button, and column choices shall be saved per person.
- **A11Y-202** Keyboard row navigation shall be opt-in via data-keyboard on a focusable scroll box with aria-keyshortcuts="J K Enter Space T".
- **A11Y-203** A polite live region shall name the active row, such as "4 of 120: Bicep – Glue".
- **A11Y-204** DataTable row keys shall be listed in the ShortcutSheet.
- **DATA-116** DataTable default sort shall be the most useful one for the page and shall be shown with aria-sort.
- **DATA-121** A selected DataTable row shall carry `data-selected` and `aria-selected="true"` and use brand-soft.
- **DATA-299** In DataTable keyboard row navigation J or ArrowDown shall move the active row to the next row and K or ArrowUp to the previous, scrolling the active row into view.
- **DATA-300** The keyboard-active DataTable row shall carry data-active and a 2px focus outline, separate from selection.
- **DATA-313** DataTable shall sort on one column at a time; activating the sorted column shall flip direction and a new column shall start ascending.
- **DATA-314** DataTable sort ties shall break by artist, then title.
- **DATA-315** Unsorted sortable headers shall show a faint ↕ and sort arrows shall be hidden from the accessible name.
- **DATA-316** With rows selected the DataTable bar shall show the count, such as "11 selected", and the bulk action, such as "Add 11 to set".
- **DATA-317** DataTable group rows shall be tr.sn-group, sticky under the header, grouping by energy tier (High, Building, Low, not set) or pillar, each with a count.
- **DATA-318** The Track column shall not be hideable.
- **DATA-319** In keyboard row navigation Enter shall open the active track, Space shall play or pause its MiniAudioPreview, T shall add it to target tracks and X shall toggle its checkbox.

## Alignment

- **DATA-114** DataTable numbers, durations included, shall be right-aligned with td.num, their th.num header aligned the same way, and text left-aligned.
- **DATA-115** DataTable energy, key and BPM columns shall have fixed width.
- **DATA-321** DataTable dates shall be written as D Mon YYYY (for example "24 Oct 2026") with the full stamp in title, and missing values shall be "–".

## Responsive

- **DATA-322** Only wide numeric tables where columns must be compared shall leave out --stack. *Review: Review tables without --stack: each is a wide numeric comparison table.*

## Structure

```
.sn-data-table.sn-data-table--stack
  .sn-data-table__bar      count, bulk action, group sn-seg, density sn-seg, __chooser
  .sn-tablebox.sn-data-table__box   (scroll box, max-height 480px, position: relative)
    table.sn-table > caption
      th/td.num            right-aligned mono
      td.sn-data-table__sel     checkbox
      td.sn-data-table__track   TrackCell
      td.sn-cflags-cell         CardFlags
      td.sn-data-table__actions row end
      td[data-label]       every other cell
    tr.sn-group            group rows
```

## Keyboard row navigation

| Key | Action |
|---|---|
| J / ArrowDown | Next row |
| K / ArrowUp | Previous row |
| Enter | Open active track |
| Space | Play or pause its MiniAudioPreview |
| T | Add to target tracks |
| X | Toggle its checkbox |

Scroll box: `tabindex="0"`, `data-keyboard`, `aria-keyshortcuts="J K Enter Space T"`.

## States

- **DATA-125** An empty DataTable shall show EmptyState inside the box and keep the header row.
- **DATA-162** In a `DataTable` an empty-list line or a value that is not known shall be `.sn-dim` (`fg-3`); a page shall write no colour of its own for it.
- **DATA-320** In loading, empty and error states the DataTable header shall stay visible and select-all shall be disabled.
- **FBK-188** A failed DataTable shall say what failed and what to do, offer Try again and use role="alert".

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
