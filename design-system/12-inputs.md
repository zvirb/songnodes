# Inputs and actions

Rules for buttons, toggles, filters, form fields, sliders, files, copy, modal surfaces and saving.

## Choosing a toggle

- **INP-027** To show rows matching one of several values, a FilterChip group with aria-pressed shall be used. *Review: Pass if multi-value filters are FilterChip groups.*
- **INP-028** To include rows matching a condition, a Checkbox shall be used. *Review: Pass if condition filters are checkboxes.*
- **INP-029** For a setting that applies at once, a Switch with role="switch" shall be used.
- **INP-030** A SegmentedControl shall be used to pick one mode or view of the same content, and no tab or segment shall change what the page is about. *Review: Pass if mode pickers are SegmentedControl.*
- **INP-031** To pick one of more than four options, a SelectField shall be used.
- **INP-032** To agree or confirm in a form, a Checkbox shall be used. *Review: Pass if form agreements are checkboxes.*
- **INP-033** A Switch shall not be used inside a form that has a Save button.
- **INP-034** A Checkbox shall not be used for a setting that applies instantly outside a filter. *Review: Fail if a checkbox outside a filter triggers an immediate save.*

## Form fields

- **INP-053** Form labels shall sit above the field in .sn-field > label, always visible, in sentence case with no colon.
- **INP-054** Placeholders shall show only an example format and never the label.
- **INP-055** Optional fields shall be marked "(optional)" in the label (sn-text-field__optional), required fields shall not be marked, and asterisks shall not be used. *Review: Optional fields carry "(optional)" in the label; required fields carry no marker; no label uses an asterisk.*
- **INP-057** Field help shall be an InfoTip after the label; .sn-field__help, linked to the input with aria-describedby, shall hold only a value the field reports back.
- **INP-058** Validation shall run on blur and on submit and not on every keystroke.
- **INP-059** A field error shall clear as soon as the value becomes valid.
- **INP-060** Field errors shall be in .sn-field__error with a ✕ glyph and text.
- **INP-061** Field errors shall say what is wrong and how to fix it and shall not say "Invalid input" or use exclamation marks. *Review: Pass if the message states the problem and the correction.*
- **INP-063** Forms with more than five fields shall show an error summary InlineMessage (bad) at the top on submit.
- **INP-064** The error summary shall list each error as a link to its field and receive focus.
- **INP-065** Field width shall match the expected value: 6ch for BPM, 8ch for set length and full width for set name. *Review: Pass if BPM fields are 6ch and set length 8ch, and the set name full width.*
- **INP-066** NumberField shall be a text input with inputmode numeric or decimal and role="spinbutton", never type="number".
- **INP-067** NumberField shall place its unit outside the input, and the unit shall be part of the field's accessible name via aria-labelledby.
- **INP-069** NumberField shall accept both "124.0" and "124".
- **INP-071** DateField shall take a date as three short boxes in en-AU order (day, month, year), with the native date input allowed only in dense desktop forms.
- **INP-072** DateField shall open a picker from a calendar icon.
- **INP-073** SelectField shall use a native select (.sn-select) for up to about 15 options and a searchable list above that.
- **INP-074** SelectField options shall be in a meaningful order and not alphabetical by default. *Review: Pass if order follows meaning such as energy shape.*
- **INP-075** Checkbox shall use .sn-checkbox and the whole label shall be clickable.
- **INP-076** Checkbox groups shall be wrapped in fieldset with legend.
- **INP-248** A field's input shall include its InfoTip tip id in `aria-describedby`, whether or not the tip is open.
- **INP-481** A date, time or date-and-time field shall never be narrower than its whole value: at least `w-date`, `w-time` or `w-datetime`, which follow the text size.

## Copy to clipboard

- **INP-100** CopyButton shall use the copy icon with the label "Copy tracklist" or an icon-only variant such as "Copy Spotify ID".

## Modal surfaces

| Surface | Layer / tokens |
|---|---|
| `Dialog` | `z-dialog`, `radius-sheet`, title `title-m` |
| `ConfirmDialog` | confirm `--danger`, Cancel focused first |
| `SideSheet` | right, `z-drawer`, URL `?track=` |
| `Popover` / `OverflowMenu` / `ContextMenu` | `z-popover` |
| `MediaViewer` | `z-dialog` |
| `Tooltip` | `z-tooltip` |
| `Toast` | `z-toast`, 4 s, or 8 s with an action; timer pauses on hover or focus |

- **INP-105** A Dialog shall be modal with focus trapped, Escape to cancel, its title in title-s, radius-sheet and z-dialog.
- **INP-107** A SideSheet shall open at the right on z-drawer, non-modal beside the content from 768px, and below 768px a modal bottom sheet at most 85% high with a grab handle and scrim; the URL shall carry ?track= for a track.
- **INP-108** Popover, OverflowMenu and ContextMenu shall use z-popover, light dismiss, arrow-key navigation and return focus.
- **INP-109** MediaViewer shall use z-dialog, full screen, arrows, Escape and a counter such as "3 of 12".
- **INP-110** Tooltip shall use z-tooltip, open on hover and focus, and never hold actions; the only link allowed in a tooltip shall be the one source link that may end a flag's tip.
- **INP-111** SongNodes shall have one toast system, Toast, which shall use z-toast and hold at most one action such as "Undo"; useToast or sonner shall not both be present.
- **INP-112** Dialogs shall never be stacked and a dialog may open a Popover but not another Dialog; two SideSheets shall not be stacked, and a second shall replace the content of the first.

## Saving

- **INP-114** Set drafts shall autosave locally on every change, offline included, debounced 1 s, to sn-set-draft-<id>.
- **INP-115** Draft autosave shall show a status such as "Draft saved on this device 21:30" in fg-3.
- **INP-116** A saved draft shall be restored on reload with a Banner "Restored your unsaved draft from HH:MM. Discard draft".
- **INP-117** Shared sets, target tracks and attribution fixes shall use an explicit save Button ("Save set" for sets, a secondary beside the primary "Build set" on SetBuilderPage).
- **INP-118** Explicit saves shall show a StatusPill going saving then saved.
- **INP-119** Unsaved changes shall mark the title with "· Unsaved"; the browser shall be asked to confirm leaving only while a change could not be kept on the device.
- **INP-120** Preferences (theme, density, text size, reduce motion) shall apply and persist immediately on choice, each change announced in a status message (e.g. "Theme set to Light"), with no save button.
- **INP-121** Settings touching other services shall save explicitly per section, test the connection and show ServiceStatus.
- **INP-122** Review queue decisions shall save at once and offer "Undo" in a Toast.
- **INP-123** Autosave and a Save button shall not be mixed on one surface.
- **INP-124** Ctrl/Cmd+S shall trigger the explicit save where one exists and do nothing elsewhere, with no browser save dialog.

## Input components

| Component | Purpose |
|---|---|
| `Button` | Do something now (`.sn-btn` + variants) |
| `TextLink` | Go somewhere (`.sn-link`) |
| `CopyButton` | Copy a value and confirm in place |
| `FilterChip` | Toggle one filter value (`.sn-chip[aria-pressed]`); preset variant applies a saved filter view |
| `SearchField` / `AutocompleteSearchField` | Free-text search / search with completions |
| `FilterRail` | Column of filters beside a table (`rail-w`) |
| `TextField`, `NumberField`, `SelectField`, `DateField`, `SecretField` | Single values |
| `DateRange` | From–to span on a two-month calendar popover |
| `Checkbox` / `Switch` | Include a condition / setting that applies at once |
| `RangeSlider` / `SliderGroup` / `OrderList` | Bounded value or span / two to six weights / ordered short list |
| `ChipInput`, `KeyPicker`, `FileDrop`, `PhotoCapture`, `TracklistPaste` | Many values, Camelot keys, file import, photo, pasted tracklist |

## Button variants

| Variant | Class | Limit |
|---|---|---|
| Primary | `.sn-btn--primary` | One per view |
| Default | `.sn-btn` | Up to two beside the primary |
| Module | `.sn-btn--mod` in `.sn-m-<key>` | Tonal cards and launcher areas |
| Quiet | `.sn-btn--quiet` | Any |
| Danger | `.sn-btn--danger` | One, in a destructive `ConfirmDialog` |
| Danger quiet | `.sn-btn--danger-quiet` | One per section |
| Sizes | `--sm` 32px, default 40px, `--lg` 48px | |

## Slider, number and order controls

| Need | Use |
|---|---|
| One exact number | `NumberField` |
| One bounded value | `RangeSlider` single thumb + number box |
| A span on a bounded scale | `RangeSlider` two thumbs + two number boxes |
| Related weights | `SliderGroup` (relative) |
| Parts of a fixed whole | `SliderGroup[data-total]` (linked) |
| A few named values | `SegmentedControl` |
| A short list in priority order | `OrderList` |

## Principles

- **INP-001** Every control shall say what it does. *Review: Pass if each control has a visible or accessible name describing its action.*
- **INP-002** Every control shall show its state without relying on colour alone. *Review: Pass if each state differs by more than colour.*
- **INP-003** Every control shall be reachable and operable by keyboard.
- **INP-004** Native elements (button, input, select, a) shall be used first and ARIA only to fill gaps.

## Buttons and links

- **INP-006** FilterChip shall be .sn-chip and toggle one filter value using aria-pressed.
- **INP-008** At most two default Buttons (.sn-btn) shall be visible beside the primary action, in PageHeader and in any other action group, and the rest shall go in an OverflowMenu.
- **INP-009** The module Button (.sn-btn--mod) shall mean going to or acting in that module, shall be used in .sn-m-<key> only inside tonal cards, launcher areas and a not-connected EmptyState, and shall use --m-on text.
- **INP-010** The quiet Button (.sn-btn--quiet) shall be used for toolbar actions and "Cancel" in dialogs; row actions shall follow RowActions. *Review: Pass if toolbar, row and Cancel buttons are quiet.*
- **INP-011** The danger Button (.sn-btn--danger) shall be used only on the confirm step of a destructive action (the confirm button of a destructive ConfirmDialog or the action button of an in-row ask), one per dialog or ask.
- **INP-012** The danger-quiet Button (.sn-btn--danger-quiet) shall be used for "Delete set" in settings or detail pages, one per section.
- **INP-013** Button sizes shall be --sm 32px for tables and dense toolbars, default 40px, and --lg 48px for empty states, booth and touch-first.
- **INP-015** Button and action labels shall begin with a verb, name the object, use sentence case and be 1 to 3 words. *Review: Pass if labels match verb + object form such as "Save set".*
- **INP-016** Button labels shall not be "OK", "Submit", "Yes" or "Click here".
- **INP-017** A Button icon shall precede the label, be 18px and be aria-hidden.
- **INP-018** Icons shall not replace words on primary or destructive actions.
- **INP-019** Icon-only Buttons (.sn-btn--icon) shall be used only for close, more actions, drawer menu, move up and move down, lock, remove, copy and the icon-only controls a component card specifies (add to set plus, reveal, calendar pick, graph zoom, fit and reset, suggestion actions).
- **INP-025** A control shall stay enabled with an explanation of what it needs, in preference to being disabled. *Review: Pass if blocked actions explain why rather than disappearing.*
- **INP-026** A Button that is unavailable and must say why shall use aria-disabled="true", stay focusable and give its reason through aria-describedby or a Tooltip; the disabled attribute shall be used only where no reason needs to be reached.

## Filters and search

- **INP-035** Filters shall apply live as they change, with no "Apply" button except the phone filter sheet.
- **INP-036** The phone filter sheet button shall show the result count, for example "Show 214 tracks".
- **INP-037** The filter result count shall update with every change and be announced politely (role="status", aria-live="polite") in the form "214 of 1,284 tracks".
- **INP-038** "Clear filters" shall be shown as a quiet button whenever any filter differs from the default.
- **INP-039** "Clear filters" shall reset filters only, not search text, sort or selection.
- **INP-040** Active filters on phones and tablets shall appear as removable chips above the table.
- **INP-041** Filters shall be held in the URL query and persist per person in local storage key sn-filters-<page>.
- **INP-042** A shared URL shall win over stored filters.
- **INP-043** SearchField shall show the search icon and a placeholder naming what is searched.
- **INP-044** SearchField shall show an x clear button when not empty, and `data-empty` on the form shall hide it when empty.
- **INP-045** Typing in a SearchField, a filter box, the LibraryPage search, an AutocompleteSearchField or the CommandPalette shall show each typed character at once and redraw the result list at most once every 150 ms (SongNodes.resp.debounce), without rebuilding rows that did not change.
- **INP-047** FilterRail order in the music library shall be Search, Pillar, Energy tier, Rotation, Heard on, Tags, then the condition checkboxes.
- **INP-048** FilterRail (rail-w, 248px) shall stay visible at the left beside the table from 1024px up; below 1024px it shall become a "Filters (n)" button with the list-filter icon and the active-filter count in its label, at the left of the toolbar, opening the filters in a SideSheet.
- **INP-050** Energy tier chips shall carry a mini bar of three 4px segments rising 6, 9 and 12px tall in the tier range's colours: Low energy-1 energy-3 energy-4, Building energy-5 energy-6 energy-7, High energy-8 energy-9 energy-10.
- **INP-051** The energy tier chip bar shall be an aria-hidden mark and never a fill, and the label shall carry the meaning and the range.
- **INP-052** Rotation chip counts shall come from the latest weekly run, Vault shall show 0 until the run has learned its threshold, and a threshold shall never be written into a chip label or help text.

## Specialised fields

- **INP-082** ChipInput shall add the highlighted suggestion, or else the typed text trimmed with spaces collapsed and in the person's casing, on Enter or comma; remove the last chip on Backspace when empty; and split pasted lists on commas and new lines.

## Files, photos and tracklists

- **INP-087** FileDrop shall be a dashed line-strong box reading "Drag files here, or choose them" that states the accepted types and the size limit.
- **INP-090** FileDrop shall validate type and size before uploading, and after a file is chosen the UI shall show file name, size and a parsed preview before anything is written.
- **INP-091** A Button label shall name the count when it matters, for example the import button "Import 39 tracks".
- **INP-098** Upload progress shall use ProgressBar with bytes in the form "2.1 of 4.8 MB".
- **INP-099** A failed upload shall keep the file chosen and offer "Try again".

## Sliders, number fields and order lists

- **INP-125** A slider shall be drawn as RangeSlider markup (role="slider" with aria-valuemin, aria-valuemax, aria-valuenow and aria-valuetext); a page shall not use or style a native input[type=range].
- **INP-126** A slider that lacks aria-valuemin or aria-valuemax shall not be mounted, and the console shall say so; it shall never be given a range of its own.
- **INP-127** Every slider shall be paired on the page with a typed value (a number box or NumberField) of the same range and step; moving one shall set the other at once.
- **INP-128** A slider track shall be drawn at slider-track-h with a 1px line-strong edge on progress-track, its fill in brand, its thumb a fg disc of slider-thumb diameter with a slider-thumb-ring brand ring, and a hit area of at least touch-min.
- **INP-129** Slider keys shall be Left and Down one step down, Right and Up one step up, Page Up and Page Down the big step, Home and End the limits; a press on the rail shall move the nearest thumb there and dragging shall snap to the step.
- **INP-130** The thumbs of a two-thumb slider shall not cross; each thumb's aria-valuemax or aria-valuemin shall be the other thumb's value.
- **INP-131** A disabled slider shall use aria-disabled="true" at opacity-disabled and give its reason in a Tooltip or InfoTip.
- **INP-132** A slider shall be used only for a bounded value whose place in its range matters; a choice among a few named values shall be a SegmentedControl and an unbounded value a NumberField. *Review: Pass if each slider sets a bounded numeric value.*
- **INP-133** Related weights set together shall be a SliderGroup: role="group" named by its title, two to six rows, each a label, a single-thumb RangeSlider and its number box.
- **INP-134** A SliderGroup without data-total shall hold relative weights: rows are independent, each shows its share of the sum in whole percent that adds to exactly 100% by largest remainder, and no total line is drawn.
- **INP-135** A SliderGroup without data-total whose weights are all 0 shall show "–" for every share and an error line "Set at least one weight above 0", with aria-invalid="true" on the group.
- **INP-136** A SliderGroup with data-total shall keep its total: moving a row shall rebalance the others in proportion to their values (equally when all are 0), keep every row on its step and give the rounding remainder to the row that held the most. *Review: Pass if the rows sum to data-total after every change and remainders go to the largest row.*
- **INP-137** A SliderGroup with data-total shall show its total with a glyph and words: "● Total 1.00 of 1.00" in `status-ok` (`data-state="ok"`) when it sums and "✕ Total 1.10 of 1.00" in `status-bad` (`data-state="bad"`) with aria-invalid when it does not; the page's Save shall use aria-disabled with the reason in a Tooltip (for example "The parts add up to 100 min, not 90 min") while it does not sum.
- **INP-138** After a change to a SliderGroup commits (pointer released, key pressed or number box left) the page's one polite live region shall read each row's name and new value once (for example "House 0.50, Techno 0.30, UK garage 0.20") and shall not read each tick of a drag. *Review: Pass if one announcement follows each committed change and none during a drag.*
- **INP-139** An OrderList shall be ol.sn-order-list named by its heading with two to six li.sn-order-list__row[data-key] rows, each holding in order the drag handle, the rank, the words and the Move up and Move down buttons; rows shall not be added or removed there.
- **INP-140** An OrderList rank shall be drawn from the row's place and never typed; its words shall be sentence case and the page shall store keys, not words. *Review: Pass if ranks change with the order and stored values are keys.*
- **INP-141** An OrderList drag shall start only from the handle after 4px of movement, and every drag shall have the Move up and Move down buttons and the DragDrop keyboard path.
- **INP-142** OrderList Move buttons shall use the arrow-up and arrow-down icons, aria-label "Move up: <row>" or "Move down: <row>", and a Tooltip with the same words; at the ends the button shall use aria-disabled with a Tooltip ("Already first", "Already last").
- **INP-143** Each OrderList move shall be announced once in the page's polite live region as "<row> moved to N of M. Order: <rows in order>.", and a pointer drag shall also announce pick-up and cancel. *Review: Pass if one announcement of the form "<row> moved to <n> of <m>. Order: …" follows each move.*
- **INP-144** An OrderList shall change the setting on the page at once and shall follow the surface's own saving rule; it shall not add a Save of its own. *Review: Pass if the list contains no Save button and saves as its surface does.*
- **INP-145** A NumberField's min, max and step shall come from the page; a bound the page leaves out is no bound, and steps count from the minimum, or from 0 when there is none. *Review: Pass if no bound or step is invented by the component.*
- **INP-146** A NumberField value typed off the step or outside the bounds shall keep what was typed, show an error that says what is wrong and how to fix it, and shall not be silently snapped.
- **INP-147** The equivalent line of a NumberField (sn-number-field__equiv), an optional line for a value that has another unit people think in, shall be plain text tied to the input with aria-describedby, worked out exactly by the page, left out when it cannot be worked out and never shown as 0. *Review: Pass if an equivalent line is exact or absent.*
- **INP-148** A page shall not build its own stepper: no icon-only minus or plus button, and no button reading "−", "+", "−1" or "+1", beside a number input outside NumberField.
- **INP-149** A page shall not write rules for .sn-range-slider, .sn-slider-group, .sn-order-list or .sn-number-field classes of its own.
- **INP-249** Committed changes to a SliderGroup or OrderList shall be announced through `SongNodes.announce`.
- **INP-250** An OrderList shall not use a select per row to set the order.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
