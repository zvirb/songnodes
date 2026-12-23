# ADR-093: Design System 2.2.0 to 2.7.0, Row Actions, Set Builder and Graph Frame Decisions

- **Status:** Accepted
- **Date:** 2026-12-23
- **Code references:**
  - `design-system/linters/check_fit.js`
  - `design-system/linters/check_hover.js`
  - `design-system/source/check_hover.py`
  - `design-system/source/js/50-fit.src.js`
  - `design-system/source/js/60-tree.src.js`
  - `design-system/source/js/61-one-box.src.js`
  - `design-system/source/js/62-list-editor.src.js`
  - `design-system/source/js/63-tip-hold.src.js`
  - `design-system/source/js/64-select-full.src.js`
  - `design-system/source/types/73-flags-actions.d.ts`
  - `design-system/source/types/74-fit-arrive.d.ts`
  - `design-system/source/types/75-tree-one-box.d.ts`
  - `design-system/source/types/76-list-editor.d.ts`
  - `design-system/source/types/77-select-full.d.ts`
  - `design-system/source/validate.py`
  - `design-system/tests/list-editor.spec.ts`
  - `design-system/tests/select-full.spec.ts`
  - `design-system/tests/tip-frame.spec.ts`
  - `documentation/data-flow-analysis/build/build.py`
  - `frontend/src/components/GraphVisualization.tsx`
  - `frontend/src/components/TargetTracksManager.tsx`
  - `frontend/src/components/ds/AutocompleteSearchField.test.tsx`
  - `frontend/src/components/ds/AutocompleteSearchField.tsx`
  - `frontend/src/components/ds/index.tsx`
  - `frontend/src/features/auth/LoginPage.tsx`
  - `frontend/src/features/musicLibrary/BuyListPage.rows.test.tsx`
  - `frontend/src/features/musicLibrary/BuyListPage.tsx`
  - `frontend/src/features/musicLibrary/CueSheet.tsx`
  - `frontend/src/features/musicLibrary/KeyClashPanel.tsx`
  - `frontend/src/features/musicLibrary/LibraryPage.rows.test.tsx`
  - `frontend/src/features/musicLibrary/LibraryPage.tsx`
  - `frontend/src/features/musicLibrary/LibraryPage.views.test.tsx`
  - `frontend/src/features/musicLibrary/SetBuilderPage.tsx`
  - `frontend/src/features/musicLibrary/components/ui.tsx`
  - `frontend/src/features/musicLibrary/cueSheet.ts`
  - `frontend/src/features/musicLibrary/data.ts`
  - `frontend/src/features/musicLibrary/keyClash.test.ts`
  - `frontend/src/features/musicLibrary/keyClash.ts`
  - `frontend/src/features/musicLibrary/setBuilder.ts`
  - `frontend/src/features/musicLibrary/tracklist.test.ts`
  - `frontend/src/features/pipeline/RunsPage.rows.test.tsx`
  - `frontend/src/features/pipeline/RunsPage.tsx`
  - `frontend/src/features/pipeline/usePipelineTelemetry.ts`
  - `frontend/src/hooks/useDataLoader.ts`
  - `frontend/src/hooks/useKeyboardShortcuts.ts`
  - `frontend/src/lib/graphFrame.test.ts`
  - `frontend/src/lib/graphFrame.ts`
  - `frontend/src/lib/graphTravel.ts`
  - `frontend/src/lib/packedSpatialIndex.test.ts`
  - `frontend/src/lib/packedSpatialIndex.ts`
  - `frontend/src/lib/songnodes.tsx`
  - `frontend/src/shell/AppShell.tsx`
  - `frontend/tests/e2e/features/set-slot-actions.spec.ts`
  - `frontend/tests/e2e/stale-slot.spec.ts`

## Context

The laptop's queue runs of December 2026 added design-system modules, shared row actions, the set builder's key-clash and print pages, and the graph's ring guides and spatial index. Their reasons were written as comments, which the comment ratchet does not allow in these modules.

## Decision

The notes below were moved here from the named files. Each file keeps a one-line pointer to this record where a reader needs it.

### `design-system/linters/check_fit.js`

- SongNodes layout-fit check (2.2.0): DATA-428, INP-481, LAY-204 to LAY-206. Run in the rendered page (console, or Playwright page.evaluate after add_script_tag) at 1440 x 900 and 390 x 844, with each dialog, side sheet and popover the page has open in turn: window.__snFit(). Returns [] when the page does not scroll sideways, no date or time field is narrower than its value, no text is cut by a hidden overflow (a TrackCell's planned truncation, DATA-311, excepted), no fitted table is wider than its box and no popover, form or button runs past the screen or the dialog or side sheet body that holds it. Reads only. 2.3.0 (19 Dec 2026): also LAY-207, nothing runs past the edge of its card or column, and DATA-436, DATA-440, DATA-446, a TreeTable is drawn by SongNodes.tree, indents each sub-item and gives way to its cards under 768px. 2.5.0 (20 Dec 2026): also INP-519, a SelectField narrower than its chosen option shows the option's full words on its sn-select-field__full line (SongNodes.selectFull). 2.6.0 (20 Dec 2026): also FBK-233, an open short InfoTip stays between the left and right edges of its Card or page column, and never makes its table wider (SongNodes.tipHold).
- LAY-206: the page never scrolls sideways
- INP-481: a date or time field is never narrower than its value
- INP-519: a SelectField select narrower than its chosen option has the option's full words on the line right after it
- LAY-206: text is never cut by a hidden overflow or an ellipsis, except a TrackCell's planned truncation
- DATA-428: a fitted table is no wider than its box (a table the person set to show all columns is skipped)
- LAY-205: nothing in a dialog or side sheet body is wider than the body
- LAY-204: a popover is inside the screen and inside the dialog or side sheet body that holds it
- LAY-207: nothing runs past the edge of its card or page column (.sn-page__cols), also when that box does not cut it; a tip, popover or badge placed on purpose is left out
- FBK-233: an open short InfoTip stays between the left and right edges of its Card or page column and never makes its table wider; one wider than its box stays inside the screen
- DATA-436, DATA-440, DATA-446: a TreeTable is drawn by SongNodes.tree, indents each sub-item under its parent and gives way to its cards under 768px

### `design-system/linters/check_hover.js`

- SongNodes one-hover check (2.3.0): FBK-230. Run in the rendered page (console, or Playwright page.evaluate after add_script_tag) at 1440 x 900, dark and light, with each dialog, side sheet and popover the page has open in turn: window.__snHover(). Returns [] when no control with its own tip (an InfoTip or CardFlag button, an icon action, a Tooltip trigger named by aria-describedby, a chart or key read-out) would also show the browser's own box: no title on it or further up (an empty title ends the search), no SVG &lt;title> inside it, and it sits inside no other tip. Else one line per control. The browser's box is in no screenshot and not in the DOM, so it is worked out from the attribute the browser would use. SongNodes.oneBox takes a trigger's title off on its first hover or focus, so run this before moving the pointer. Reads only.
- what the browser would draw for a pointer on e: the nearest title up the tree, or an SVG &lt;title>
- a Tooltip trigger or read-out: its describedby must name a tip that is not shown yet, else it is a field's help line

### `design-system/source/check_hover.py`

- The guard sits in :where() so that skipping disabled controls never outranks a pressed, selected or checked state.

### `design-system/source/js/50-fit.src.js`

- SongNodes 2.2.0 (19 Dec 2026); 2.3.0 (19 Dec 2026): SongNodes.tableFit 1.1.0, whose row opener reads More in a TreeTable. SongNodes.tableFit (DataTable --fit), SongNodes.fit (popovers kept in their frame), SongNodes.arrive (ArrivalHighlight) and the in-step start of the CardFlag --ask fade. No styles of their own (bundle.css, 68-fit-arrive.css), no network, no storage.
- SongNodes.tableFit: DataTable --fit (DATA-428 to DATA-435) ------------------------------------------------------ table.sn-table.sn-table--fit is found by itself, also when the page draws it later. thead th[data-p] 1 (or none) never steps out; a higher number steps out sooner; on a tie the rightmost goes first a select, track, flags or actions cell, a column holding a control, and a column the person hid never step out table[data-detail="page"] the page shows the stepped-out columns itself (a SideSheet); no row opener is added A --stack DataTable under 600px is drawn as cards by bundle.css and shows every field: nothing steps out there. A table with a cell across part of the columns, or down several rows, is never changed (skipped: true).
- width 0: the person hid it with Choose columns
- 2.3.0: a TreeTable row (DATA-454)
- 2.3.0 (DATA-454): in a TreeTable the opener reads More and sits after the row's name, so a row never shows two chevrons
- measuring changes the page height for a moment: keep the reader's place
- not shown yet: fitted when it is
- Text size and Density change every column's width
- SongNodes.fit: an open popover stays inside the screen and inside the dialog or side sheet that holds it (LAY-204)
- a bottom sheet on a phone: placed by its own rules
- SongNodes.arrive: ArrivalHighlight (NAV-238 to NAV-247)
- CardFlag --ask: every decision flag fades in step, whenever it was drawn or shown again (CFL-035)

### `design-system/source/js/60-tree.src.js`

- SongNodes 2.3.0 (19 Dec 2026): SongNodes.tree draws TreeTable, a DataTable whose rows have sub-items (a track and its versions, a release and its tracks), as banded groups, and its card view (DATA-436 to DATA-453). No styles of its own (bundle.css, 69-tree-one-box.css), no network. Kept on this device (localStorage "sn-tree:&lt;data-tree>"): the view and what is closed. &lt;div class="sn-treeview" data-tree="library-versions" data-unit="version|versions"> .sn-seg[data-tree-view] > button[data-view=table|cards] the Table / Cards switch, when the page offers Cards button[data-tree-act=expand|collapse] Expand all, Collapse all .sn-tablebox.sn-data-table__box > table.sn-table.sn-table--tree one tbody a top-level item; its rows carry data-level 0, 1, 2, data-id and data-name; the first cell is a th holding the name only thead th[data-card="1"] a key field of the item's card [data-card="2"] also of its sub-items [data-card="act"] row actions The script adds the toggle, the count, the indent, the parent path, the scopes and the cards; the page writes none of them. SongNodes.tree.filter(table, fn) show the rows fn(tr) accepts, with their parents, opened; null shows all; returns { shown, total } SongNodes.tree.sort(table, cmp) cmp(trA, trB), within each level; kept when the page redraws its rows SongNodes.tree.all(table, open) Expand all (true) or Collapse all (false) SongNodes.tree.view(table, name) 'table' or 'cards'; without a name, the view shown now SongNodes.tree.draw(table) draw now; rows the page adds, removes or redraws are drawn by themselves
- SongNodes.tableFit's detail row
- not kept on this device: the page still works
- every row as an item with its parent and sub-items; a row is never more than one level below the row above it
- SongNodes.tableFit's More stays after the name
- our own writes never ask for another drawing
- the card view: built from the table's rows, so both views always hold the same data
- the row's own button does the work
- SongNodes.tableFit's own rows and buttons

### `design-system/source/js/61-one-box.src.js`

- SongNodes 2.3.0 (19 Dec 2026)): SongNodes.oneBox, one hover shows one box (FBK-230, FBK-231). The browser draws its own small box from a title attribute, on top of a tip, also from a title further up the page. When the pointer or keyboard focus reaches a control with its own tip (an InfoTip or CardFlag button, an icon action), its title goes: words the tip does not have move into the tip, the name stays in (or moves to) aria-label, and an empty title on the control's wrapper stops one further up. No styles, no network, no storage. SongNodes.oneBox.quiet(control) does the same at once; linters/check_hover.js finds the rest.

### `design-system/source/js/62-list-editor.src.js`

- SongNodes 2.4.0 (19 Dec 2026): SongNodes.listEditor, the one editor of a short list that other pages choose from (genres, mood words, skip reasons), and the functions every reading page uses on the same file (INP-482 to INP-518). 2.6.0 (20 Dec 2026)): SongNodes.listEditor 1.1.0, a field may carry p, its column's data-p for SongNodes.tableFit (INP-521): 1 keeps it on a narrow screen, a higher number steps it out sooner; left out, it stays 2. No styles of its own (bundle.css, 70-list-editor.css), no network, no storage: the page reads and writes the file. THE FILE { v: 1, rows: [{ id, name, retired, into, aka, locked, def, ...the page's own fields }], log: [{ at, by, type, id, name, was, now, why }] } rows are in the list's order; id never changes; retired keeps a row for old records; into is the id a merged row now reads as; aka holds earlier names, so a record that stored a name still finds its row; locked: a row the software acts on (renamed, never retired or merged), true or the reason in words; def: a setting's default values ({ value: 30 }). FOR A READING PAGE (no DOM) SongNodes.listEditor.seed(list) the file made from a list that was in code: ['UK garage', …] or [{ id, name, … }, …] SongNodes.listEditor.choices(file, held) the rows to offer, in order; held = the value a record holds, offered too when it is retired SongNodes.listEditor.find(file, value) the row a stored id or name means today, after renames and merges; null when unknown SongNodes.listEditor.label(file, value) its name, else the stored value itself SongNodes.listEditor.apply(file, event) the file with one change made; throws an Error with .code (duplicate, gone, last, locked, empty) FOR THE OWNER PAGE SongNodes.listEditor.mount(host, o) -> { draw(file), file(), el } o: noun, nouns 'genre', 'genres' file the file read, or seed(...) when there is none yet person() the signed-in person's name; '' when nobody is signed in (then nothing can be saved) canEdit false for someone who may not change the list (a viewer with a shared link): no button is drawn onSave(event) read the file again, apply(thatFile, event), write it, and return it (or a Promise of it). A throw or a rejection keeps the dialog open with its words; an error from apply is said in words fields [{ key, label, type: 'text' | 'number' | 'select' | 'check', options: [[value, words]], unit, min, max, required, tip, p }] p: the column's data-p for SongNodes.tableFit (1 never steps out; left out, 2) (INP-521) uses(row) how many records use the row (a number), or words; left out, no Used by column unit 'track|tracks', the records uses() counts; 'record|records' when left out usesTip words for an InfoTip after the Used by header order false when the list's order means nothing: no Move up, Move down fixed true for a table of settings: rows are changed and put back to their default (row.def), never added, moved or retired now() the time as an ISO string; left out, the device's clock
- the file: pure functions, the same on every page
- a name another row has, or had: records that stored it would move to the new row
- the owner page
- a field's value in words; '' when it is not set
- Move up and Move down are the row's own controls, not row actions (RAC-051); the rest come from SongNodes.rowActions (RAC-050)
- focus goes back to the same control of the same row, else the row's first live control, else the bar (INP-508)
- one dialog for every change: its fields, the reason, the history; what was typed stays when the save fails (INP-503 to INP-509)
- the field's error under the field, focus on it (FBK-114)
- what the dialog changes: every field for a new row, only the changed ones otherwise
- who uses the row, in words: "The 23 tracks with “Bassline”"
- a move, Put back and the default need no dialog: one press, saved and said; the opposite press undoes it (INP-506)

### `design-system/source/js/63-tip-hold.src.js`

- SongNodes 2.4.0 (19 Dec 2026)): SongNodes.tipHold keeps an open InfoTip whole when its button sits in a box that cuts or scrolls what it holds, such as a DataTable's scrolling box (FBK-232). There an InfoTip's tooltip or panel would be cut off, or would give the box a scroll bar of its own. At 768px and wider the tip is then held by the window instead (data-held, placed by --sn-tip-x and --sn-tip-y): under its button, between the box's left and right edges, over the box's lower edge when it must be, above the button when the window has no room below, and it moves with its button as the page or the box scrolls. CardFlag and icon-action tips are held by the window already (SUG-026); a tip in a Dialog or SideSheet stays in that box (FBK-089); under 768px every tip sits at the foot of the screen (FBK-162). No network, no storage. SongNodes.tipHold.place(tip) places one now. 2.6.0 (20 Dec 2026)): SongNodes.tipHold 1.1.0 also keeps a short tip between the left and right edges of its Card or page column (.sn-page__cols) when that box cuts nothing, and never lets a tip make its table wider (FBK-233): a tip that would run past them is held by the window the same way. A tip wider than its box stays inside the screen.
- 1.1.0 (FBK-233)
- the nearest box above the InfoTip that cuts or scrolls its content; none when a Dialog or SideSheet comes first
- 1.1.0 (FBK-233): the Card or page column around the InfoTip; none inside a Dialog or SideSheet, which keeps its own tips (FBK-089)
- relative to where it is drawn at 0,0, so a transformed parent's own corner is allowed for

### `design-system/source/js/64-select-full.src.js`

- SongNodes 2.5.0 (20 Dec 2026)): SongNodes.selectFull shows a SelectField's chosen option in full when the select is narrower than it, such as a long crate or playlist name in a SelectField on a phone or in sn-select-field__narrow (INP-519, INP-520). The select keeps its place and width; the option's full words stand on a span.sn-select-field__full line right after it, aria-hidden because a screen reader reads them from the select. The line comes and goes as the choice, the width, the text size and the fonts change; the inline toolbar variant (sn-select-field--inline) sizes to its options and is left alone. No network, no storage. SongNodes.selectFull.measure() measures every select again now: call it after a script sets a select's value with nothing else changing on the page.
- the chosen option's text when the select cannot show all of it, else ''

### `design-system/source/types/73-flags-actions.d.ts`

- 2.2.0: a choice only a person can make is waiting on this page (CFL-033)

### `design-system/source/types/74-fit-arrive.d.ts`

- 2.2.0 (19 Dec 2026): DataTable --fit, layout fit and ArrivalHighlight.
- wait for ready() before looking up the item named in the URL
- URL parameter names to read, `item` first
- open the tab, filter, Disclosure or SideSheet that hides the item; resolve with the item or nothing

### `design-system/source/types/75-tree-one-box.d.ts`

- 2.3.0 (19 Dec 2026): TreeTable (SongNodes.tree), the More opener of a fitted TreeTable (SongNodes.tableFit 1.1.0) and one hover, one box (SongNodes.oneBox).
- draw now; rows the page adds, removes or redraws are drawn by themselves
- show the rows fn accepts, with their parents, opened; null shows all
- order the items within each level; kept when the page redraws its rows
- Expand all (true) or Collapse all (false)
- "table" or "cards"; with no name, the view shown now
- take the title off the control with its own tip that holds el (an InfoTip, CardFlag or icon action); false when el is none of them

### `design-system/source/types/76-list-editor.d.ts`

- 2.4.0 (19 Dec 2026): ListEditor (SongNodes.listEditor) and an InfoTip held by the window inside a box that cuts or scrolls (SongNodes.tipHold). 2.6.0 (20 Dec 2026): ListField.p (INP-521); tipHold also keeps a tip inside its Card or page column (FBK-233).
- Never changes and is never used again; records store it.
- No longer offered; records that use it keep it.
- The id a merged row now reads as.
- Earlier names, so a record that stored a name still finds its row.
- A row the software acts on: renamed, never retired or merged. A string is the reason shown.
- A setting's default values, for Put back the default.
- The column's data-p for SongNodes.tableFit: 1 never steps out; left out, 2 (INP-521).
- "genre"; the plural is noun + "s" unless nouns is given.
- The signed-in person's name; "" when nobody is signed in.
- false for someone who may not change the list: no button is drawn.
- Read the file again, apply the change to it, write it and return it. A throw keeps the dialog open.
- How many records use the row, or words; left out, no Used by column.
- "track|tracks"; "record|records" when left out.
- Words for an InfoTip after the Used by header.
- false when the order means nothing: no Move up, Move down.
- A table of settings: changed and put back to the default only.
- Throws an Error with code "duplicate", "gone", "last", "locked" or "empty".
- Place one open InfoTip now; true when it is held by the window.

### `design-system/source/types/77-select-full.d.ts`

- 2.5.0 (20 Dec 2026): a SelectField's chosen option shown in full under a select that is narrower than it (SongNodes.selectFull, INP-519, INP-520).
- Measure every SelectField again now; call it after a script sets a select's value with nothing else changing.

### `design-system/source/validate.py`

- the claude.ai artifact's file has no version key

### `design-system/tests/list-editor.spec.ts`

- ListEditor (SongNodes.listEditor) and the InfoTip held in a scrolling box (SongNodes.tipHold), 2.4.0.

### `design-system/tests/select-full.spec.ts`

- A SelectField's chosen option shown in full under a select narrower than it (SongNodes.selectFull, check_fit INP-519), 2.5.0.

### `design-system/tests/tip-frame.spec.ts`

- 2.6.0: a short InfoTip kept inside its Card (SongNodes.tipHold 1.1.0, check_fit FBK-233), a long SegmentedControl taking a second row on a phone (NAV-248), and a ListEditor field's column priority (INP-521).

### `documentation/data-flow-analysis/build/build.py`

- The print sheet loads bundle.js like every page (BRD-001, BRD-048) but stays a light, compact PrintSheet (PAT-080):
- after the user's preferences are applied, its own theme and density are set back.

### `frontend/src/components/GraphVisualization.tsx`

- GraphControls → View (DATA-178): the anchor's neighbourhood (default) or the whole library, remembered per device.
- Neighbourhood ring guides (GraphStyles DATA-169): one Graphics under every link, redrawn only when its key changes.
- Ring guides sit on the canvas ground, under links and nodes, and take no pointer events (DATA-169, DATA-347).
- track", DATA-171, DATA-172), not pulled apart by forces. The d3 simulation only carries the seats to the renderer: every
- Neighbourhood ring guides (GraphStyles DATA-169, DATA-338, DATA-347): one faint dashed ellipse per link step that holds a seated track, round the anchor's seat, stroked `line` 1 px dashed 2 4 on screen; none in Whole library.
- Seat the tracks on rings (GraphStyles, DATA-171, DATA-172). Seats already taken are kept; new tracks take free seats.
- A11Y-078: no graph shortcut while typing or inside a dialog.
- A11Y-258: the D debug toggle exists only in development builds; never with a modifier (A11Y-076).
- A11Y-076: Ctrl/Cmd A and Tab are left to the browser (no select-all or Tab override here).

### `frontend/src/components/TargetTracksManager.tsx`

- SongNodes.rowActions, rowMenus and suggestionTips are in the design-system bundle but not in its SongNodesHelpers type (ADR-064 cast).
- The raw ID stays off the row (DATA-165) and is copied from More actions (WRT-071 "Copy &lt;identifier>"); the result is announced in the polite Toast region (A11Y-195). Where the browser refuses the clipboard the Toast carries the ID.
- SUG-001, SUG-009: a suggestion card's actions are icon actions with Tooltips, add first and dismiss last.
- RSP-060: a reload after the person's own change keeps the list on screen as a stale slot instead of blanking it.
- RAC-050, SUG-001: target track rows and suggestion cards draw their actions with SongNodes.rowActions (icon actions with Tooltips, the rest in a kebab); one delegated listener runs them.

### `frontend/src/components/ds/AutocompleteSearchField.test.tsx`

- Mouse down only keeps focus in the field; moving away before release cancels the choice.

### `frontend/src/components/ds/AutocompleteSearchField.tsx`

- keyboard choice is on the combobox input (aria-activedescendant, Enter); options are never focused

### `frontend/src/components/ds/index.tsx`

- Set (true or false) on each choice of a one-of group: the item renders as role menuitemradio with aria-checked and the check icon, shown only on the checked one (AppHeader card, NAV-237).

### `frontend/src/features/auth/LoginPage.tsx`

- Sign in stays enabled at full strength; a press with an empty field shows the error under that field and moves focus to the first one (Button card states, INP-058 validation on submit and blur, FBK-114).

### `frontend/src/features/musicLibrary/BuyListPage.rows.test.tsx`

- WQ03117 (SR5a for /library/buy): buy-list rows show Mark bought and Search on Beatport as icon actions with Tooltips (SongNodes.rowActions; RAC-050, SUG-001, SUG-009).

### `frontend/src/features/musicLibrary/BuyListPage.tsx`

- SongNodes.rowActions and rowMenus are in the design-system bundle but not in its SongNodesHelpers type (ADR-064 cast).
- RAC-050, SUG-001, SUG-009: a buy-list row shows Mark bought and Search on Beatport as icon actions with Tooltips, drawn by SongNodes.rowActions (at most four icons, any further action in its kebab).
- Icon actions: one delegated listener on the page (the buttons are drawn by SongNodes.rowActions).

### `frontend/src/features/musicLibrary/CueSheet.tsx`

- PrintSheet for a saved set (WQ00164): the print-ready route /sets/:id/print, opened from "Print set" in the Set builder's More actions (PRT-006, the PrintSheet card). It prints itself once after the fonts are ready.

### `frontend/src/features/musicLibrary/KeyClashPanel.tsx`

- The Spares row of a slot that clashes with a neighbour (WQ00169): it names each clash in words and offers up to three library swaps that clash with neither neighbour (SetSlot __spares, DATA-138, DATA-274, INP-245: a spare swaps into the slot on click).

### `frontend/src/features/musicLibrary/LibraryPage.rows.test.tsx`

- WQ03092 (SR2: energy-check CardFlag in the Flags cell) and WQ03095 (SR5a: crate-row icon actions and kebab).

### `frontend/src/features/musicLibrary/LibraryPage.tsx`

- SongNodes.rowActions and rowMenus are in the design-system bundle but not in its SongNodesHelpers type.
- Decision views (COG-117), named as on the DecisionViews card for the library; Everything is added last by the helper.
- The view SongNodes.decisionViews remembered for this page (sn-view:library), read before the first paint (COG-118).
- RSP-060: while a reload the person started (import, Try again) is out, the crate on screen stays as a stale slot.
- Decision views (COG-117, COG-118): a view only hides columns; hidden cells keep their place in the DOM.
- Match existing targets by id, then by artist and title (as TargetActionButton does, ADR-080).
- RAC-050, RAC-070, SUG-001, SUG-009: SongNodes.rowActions draws up to four icon actions with Tooltips ("Add to set" first) and the rest in a kebab; one delegated handler on the tbody runs them.
- Icon actions: one delegated listener on the tbody (the buttons are drawn by SongNodes.rowActions).
- DataTable keyboard table: Enter opens the active track, T adds it to target tracks, A adds it to the set.
- CFL-015, DATA-122: the row's flags sit in one Flags cell; the TrackCell carries none.

### `frontend/src/features/musicLibrary/LibraryPage.views.test.tsx`

- WQ03102 (SR6): Decision views on /library (COG-117, COG-118).
- The sorted column (Energy) stays shown even when the view would hide it.

### `frontend/src/features/musicLibrary/SetBuilderPage.tsx`

- SongNodes.rowActions and rowMenus are in the design-system bundle but not in its SongNodesHelpers type.
- RAC-050, RAC-071, SUG-001: a filled slot's row actions are drawn by SongNodes.rowActions: Remove from the set as an icon action with a Tooltip (it acts at once with Undo), then Replace…, Find similar tracks and Copy artist and title in the kebab. Lock and move stay the slot's own controls (RAC-051). One delegated listener runs them (RAC-069 layout is CSS).

### `frontend/src/features/musicLibrary/components/ui.tsx`

- CardFlag helpers live on window.SongNodes but are typed apart from SongNodesHelpers (CFL-023).
- CardFlag row for a library track (CFL-013, CFL-023): '' when the track has no generated line.
- Copy text to the clipboard, with the textarea fallback for pages outside a secure context.
- fall through
- CFL-013, CFL-024: the energy check is a CardFlag at the end of the second line; a DataTable passes flag={false} and draws it in its Flags cell (CFL-015)

### `frontend/src/features/musicLibrary/cueSheet.ts`

- Rows of the printable set (PrintSheet, /sets/:id/print, WQ00164). Time in is cumulative from 0:00 using each track's mixed play time (playSecs), the same time the Set builder sums as "about N mixed" and Copy tracklist writes (PRT-029, PRT-069). Track values come from the library when it has the track, else from the copy kept in the saved set; a missing value stays null and prints "–" (PRT-092).
- Up to 24 tracks fit one A4 page; 25 to 48 take two, with the header repeated (PRT-026).
- The words of one verdict as printed: a real minus sign and "same BPM" for no change (PrintSheet preview).
- locks: slot lock flags from the open draft of this same set, when there is one (saved sets do not store locks).

### `frontend/src/features/musicLibrary/data.ts`

- Single source of truth for tracks flagged for metadata/energy review across Home, Library and Review queue.
- Single count shared by Library, Home and Review queue.

### `frontend/src/features/musicLibrary/keyClash.test.ts`

- The design system calls -2 on the wheel a possible "energy drop"; keyMove scores it as a clash.
- The checker follows the design system (the transition note's own verdict); the 24 pairs are the whole difference.
- same key as before, +1 after: fits
- +1 then same: fits
- clashes both sides
- relative of 8A, but 8B -> 9A clashes
- BPM +16 from 124: clash
- energy 3 from target 6: outside the Spares window
- key unknown: never offered as a fix
- fits, one point off target
- fits
- already in the set
- one energy point off costs more than the three exact fits

### `frontend/src/features/musicLibrary/keyClash.ts`

- Key-clash checker for the set builder running order (WQ00169). * A pair of neighbouring tracks clashes when the design system's verdict for the key move (SongNodes.compat) or the BPM step (SongNodes.bpmStep) is "clash"; an unknown key or BPM is never a clash (it is shown as "key ?" / "BPM ?" in the transition note). The verdict functions are passed in, so the page and the tests use the same design-system helpers. Swaps for a clashing slot are library tracks that sit with both neighbours with no clash and a known key and BPM, within one energy point of the slot (the same window the Spares use, so the energy wave keeps its shape), best fit first, at most three (DATA-138: up to three __spare).
- The clash between two neighbouring tracks, or null when the pair does not clash or a track is missing.
- Clashes of slot i with the slot before and the slot after it; null when slot i clashes with neither.
- Indexes i (1-based pair end) of every clashing neighbour pair (row[i-1], row[i]).
- How well t sits between its neighbours: lower is better; null when it clashes or a key or BPM is unknown.
- Up to three library tracks that replace slot i and clash with neither neighbour. pool: tracks the set may draw from; used: ids already in the set; target: the energy to stay within one point of.

### `frontend/src/features/musicLibrary/setBuilder.ts`

- See PRT-067, PRT-069: the filled slots in running order, each timed by its mixed play time (playSecs, the same time the page sums as "about N mixed"), so SongNodes.tracklistText writes the cumulative start times.
- See PRT-069: Copy tracklist copies exactly what the design system's tracklistText writer returns.

### `frontend/src/features/musicLibrary/tracklist.test.ts`

- See PRT-067, PRT-069: Copy tracklist copies SongNodes.tracklistText output for the running order.
- play times: 400 s -> 240 s, 300 s -> 180 s, 450 s -> 270 s (playSecs); starts 0:00, 4:00, 7:00; total 690 s

### `frontend/src/features/pipeline/RunsPage.rows.test.tsx`

- WQ03097 (SR5c): run rows show their action as an icon action with a Tooltip (SongNodes.rowActions; RAC-050, SUG-001).

### `frontend/src/features/pipeline/RunsPage.tsx`

- SongNodes.rowActions and suggestionTips are in the design-system bundle but not in its SongNodesHelpers type (ADR-064 cast).
- RAC-050, SUG-001: a run row's one action is an icon action with a Tooltip, drawn by SongNodes.rowActions.
- RSP-060: a person's Refresh keeps the runs on screen as a stale slot until the answer lands.
- Icon actions: one delegated listener (the buttons are drawn by SongNodes.rowActions); it stops the row's own open handler.

### `frontend/src/features/pipeline/usePipelineTelemetry.ts`

- Settle each endpoint independently so slow outbox reconciliation never blocks run history.

### `frontend/src/hooks/useDataLoader.ts`

- How much of the library is in the graph store (GX8, Markus WQ03111 option a): - partial: the Neighbourhood payload has painted; the whole library is still loading in the background - complete: the whole library is in the store - failed: the Neighbourhood painted but the whole library did not load (error names the cause)
- Tracks in the graph store now.
- The DJ track list, QuickSearch and Pathfinder read this to say honestly that the library is still loading.
- Spatial index of the whole library's positions, built in graphIndex.worker.ts; item i is ids[i].
- Tracks with a valid artist and at least one link (ADR-062), with links between kept tracks only.
- The store keeps its first payload as the filter base (originalGraphData) and applyFilters rebuilds graphData from it, so the whole library has to replace the neighbourhood there as well.
- 1. Neighbourhood first paint: a bounded payload around the anchor (the most-linked track), sized by the current design system (graph-hood-steps, graph-hood-max).
- The neighbourhood only speeds up the first paint; the whole-library load below decides the error.
- 2. The whole library, into the same store, so the DJ list, QuickSearch and Pathfinder see every track.
- fallback edges were always typed 'mix'

### `frontend/src/hooks/useKeyboardShortcuts.ts`

- A11Y-078: never while typing or inside a dialog.

### `frontend/src/lib/graphFrame.test.ts`

- Method 1: the seat lies on the guide's ellipse. Method 2: its measured vertical radius equals the ring's.
- Every dash but the one closing the loop at 12 o'clock is a full 2 long.

### `frontend/src/lib/graphFrame.ts`

- One Neighbourhood ring guide: an ellipse round the anchor's seat (GraphStyles DATA-169, DATA-338).
- Ring guide dash in screen px: `sn-graph-styles__ring-guide` strokes `line` at 1 px, dashed 2 4 (DATA-347).
- Most dashes drawn on one ring; past it the pattern stretches so a deep zoom stays cheap.
- The ring guides for the seats in view: one per link step that holds a track, centred on the anchor's seat (ring 0). Ring n has vertical radius first + (n - 1) step and horizontal radius × aspect, the radii SN.ringLayout seats on. Whole library draws none (DATA-169).
- Dashes along an ellipse, starting at 12 o'clock and running clockwise: each dash `on` long with `off` between, both in the ellipse's own units (world units = screen px / zoom). Returns [start, end] point pairs for straight strokes.
- Perimeter by Ramanujan's second approximation; the walk below measures it again from the samples.
- phase: distance walked into the current dash period, reset exactly at each boundary so long rings cannot drift.

### `frontend/src/lib/graphTravel.ts`

- Who carries the Previous anchor ring after a re-seat (GraphStyles DATA-170): the former anchor once the anchor changes, kept until the anchor changes again; a re-seat that keeps the anchor (or the first anchor) changes nothing.

### `frontend/src/lib/packedSpatialIndex.test.ts`

- Small seeded generator so every run checks the same layout.
- Second method for every query: check every point directly.

### `frontend/src/lib/packedSpatialIndex.ts`

- Packed static spatial index for the graph (GX8). * A static Hilbert-packed R-tree held in ONE ArrayBuffer, so a Web Worker can build it and hand it to the main thread with postMessage(buffer, [buffer]) at no copy cost. The layout and query API follow Flatbush (8-byte header, Float64 boxes, Uint32 indices; add / finish / search / neighbors / from), so an index built here reads the same way as a Flatbush index and the library can replace it later without callers changing. Items are the graph's tracks; boxes are their positions (a point is a zero-size box).
- Flatbush array-type code for Float64Array, kept so the header matches Flatbush's.
- The whole index; transfer it with postMessage(data, [data]).
- Reads an index that was built elsewhere (for example in the worker) from its buffer.
- Adds one item's box and returns its index (0, 1, 2 ... in the order added).
- Sorts the items along a Hilbert curve and builds the tree levels above them.
- Indices of every item whose box meets the query box (for example the visible viewport).
- Indices of the items nearest to (x, y), closest first, up to maxResults and within maxDistance.
- Packs track positions as [x0, y0, x1, y1, ...]; tracks without a finite position are left out.
- Builds an index of points given as [x0, y0, x1, y1, ...]; item i is the i-th point.
- The worker's job, kept here so it can be tested without a Worker: build, then name the buffer to transfer.
- Builds the index in graphIndex.worker.ts and receives it back as a transferred buffer. The points buffer is transferred to the worker too, so the caller must not read it afterwards. Without Worker support (tests, old browsers) it builds on this thread instead.
- Position of (x, y) along a 16-bit Hilbert curve (the same curve Flatbush uses).
- Binary min-heap of (id, value) pairs, smallest value first.

### `frontend/src/lib/songnodes.tsx`

- The three Motion choices shared by PreferencesPanel and the AppHeader More menu (PLT-089, NAV-237).

### `frontend/src/shell/AppShell.tsx`

- More menu items: Display preferences, then the three Motion choices as menuitemradio, the current one checked (AppHeader card, NAV-237).
- Settings and PreferencesPanel change motion too: follow html[data-motion] so the check stays on the current choice.
- Ctrl/⌘ K, and / outside text fields while Single-key shortcuts is on, jump to search (AppHeader contract, A11Y-079).

### `frontend/tests/e2e/features/set-slot-actions.spec.ts`

- Feature check WQ03096 (SR5b; SUG-001, RAC-069, RAC-071): set slots show Remove from the set as an icon action with a Tooltip and Replace…, Find similar tracks and Copy artist and title in a kebab; removing a slot acts at once with Undo. * API responses come from test fixtures through page.route (fixtures live only in this test code). The e2e rebuild task re-runs this spec against the live stack.

### `frontend/tests/e2e/stale-slot.spec.ts`

- WQ03099 (SR8; RSP-004, RSP-005, RSP-060): when a person's own press reloads data that is on screen, the old content stays in place as a stale slot (.sn-stale, aria-busy="true", a 'Stale' mark, no presses) until the answer lands. Each test holds the API answer open, checks the mark, then releases it and checks the mark goes. API answers come from the fixtures below (page.route); no mock data in source.
- A held answer: requests wait until release() is called; before hold() they answer at once.
- The slot turns stale (RSP-004, RSP-005, RSP-060), then, once the answer is released, returns to normal.

## Consequences

- A change to one of these files that alters a decision listed here updates this record in the same pull request.
