# ListEditor

The one editor of a short list other pages choose from, such as genres or mood words: add, rename, retire, put back, merge and reorder, each change dated with who and why, and a table of settings with their defaults.

## When to use

- **INP-482** A short list a person may want to change (genres, mood words, skip reasons) shall be kept in one shared file, edited on one owner page with a ListEditor and read by every other page; no page shall keep its own copy of the list in code. *Review: Search the page code for arrays of list names; each such list has one owner page with a ListEditor and the other pages read its file.*
- **INP-483** The list that was in code shall become the starting rows (`SongNodes.listEditor.seed`), each with the id or words its records already use, so no record is lost when the page changes over. *Review: Compare the seed with the old list: every old value finds its row through `SongNodes.listEditor.find`.*
- **INP-484** Until the first save makes the file, every page shall read the same starting rows, kept in the module the pages share. *Review: Before any save, the owner page and a reading page offer the same rows.*
- **INP-485** The owner page shall be the page whose work the list belongs to (genres on the Library), and every page that offers or explains the list shall link to it by name. *Review: Each reading page that offers the list carries a TextLink to the owner page.*
- **INP-486** Words set by an outside standard (Camelot keys, the remix types of MUS-094) shall not be a ListEditor list, and a row the software acts on shall be `locked`: it can be renamed but never retired or merged. *Review: No ListEditor holds a standard vocabulary; rows the code acts on carry `locked`.*
- **INP-487** A change shall show on a reading page the next time that page reads its data, with no rebuild. *Review: Change a row on the owner page, reload a reading page: the change shows.*

## Consumer provides

Ported from Bean Alliance in 2.4.0 (19 Dec 2026). Built by `SongNodes.listEditor` (in `components/bundle.js`); styles are `bundle.css` (`.sn-list-editor`, `.sn-list-editor__*`). It draws with the system's own parts: a fitted DataTable (`SongNodes.tableFit`), RowActions icon actions and kebab (`SongNodes.rowActions`), OrderList-style Move buttons, Dialog, TextField, SelectField, InlineMessage, EmptyState and Toast.

The file the list is kept in and its starting rows (the list that was in code), the signed-in person's name, whether they may change the list, the fields a row carries beside its name, how many records use a row when the page can count them, and `onSave`, which reads the file again, applies the change and writes it. OrderList only reorders a fixed set; ChipInput and Checklist pick from a list, they do not keep it.

## Markup

```html
<div class="sn-section-heading"><h2 class="sn-title title-s"><span class="sn-lead">Library:</span> Genres</h2></div>
<div id="genres"></div>
```

```js
SongNodes.listEditor.mount(document.getElementById("genres"), {
  noun: "genre", file: stored || SongNodes.listEditor.seed(GENRES), person: () => me.name, canEdit: me.canEdit,
  fields: [{ key: "pillar", label: "Pillar", type: "select", required: true, options: [["house", "House"], ["techno", "Techno"], ["ukg", "UK garage"], ["other", "Other"]] }],
  uses: (row) => tracksTagged(row.id), unit: "track|tracks", usesTip: "Tracks in the crate tagged with this genre, merged ones included.",
  onSave: async (change) => { const f = SongNodes.listEditor.apply(await readGenres() || SongNodes.listEditor.seed(GENRES), change); await writeGenres(f); return f; }
});
```

A field may carry `p`, its column's priority for `SongNodes.tableFit` (INP-521): `p: 1` keeps the column on a phone, a higher number steps it out sooner, and a field without `p` keeps 2 and steps out after Last change (4) and Used by (3); the name and the actions always stay.

Drawn: `div.sn-list-editor` > `.sn-list-editor__bar` (Add a genre…, Show retired (n), or the sign-in line `.sn-list-editor__note`), `.sn-list-editor__msg` (a failed one-press change), and a `.sn-data-table` holding `.sn-tablebox` > `table.sn-table.sn-table--fit.sn-list-editor__table` or a compact EmptyState. A row's actions cell holds `.sn-list-editor__acts`: `.sn-list-editor__move` (Move up, Move down) and the RowActions zone (Change, or Put back on a retired row; the kebab with Merge into another… and Retire…). A retired row is `tr.sn-list-editor__old` with `.sn-tag.sn-list-editor__tag`. The dialogs are `dialog.sn-dialog.sn-list-editor__dialog` with `.sn-list-editor__fields`, `.sn-list-editor__lede`, `.sn-list-editor__history` and `.sn-list-editor__who` in the foot.

## The file

- **INP-488** A row's `id` shall never change and never be used again; records shall store the id, and a record that stored the name shall still find its row through the row's earlier names (`aka`). *Review: Rename a row: its id stays, the old name is in `aka`, and `find(file, oldName)` returns the row.*
- **INP-489** Nothing shall be deleted: Retire stops a row being offered, and records that use it shall keep it and show its name. *Review: Retire a row: it stays in the file with `retired`, and `label(file, id)` still gives its name.*
- **INP-490** Merge shall be for one thing entered twice; records shall not be rewritten, the merged row shall point to the other (`into`) and every page shall read it as that one. *Review: Merge a row: no record changes, and `find(file, mergedId)` returns the row it was merged into.*
- **INP-491** A name that another row has, had, or has in the retired rows shall not be taken again, whatever its capitals and spaces. *Review: `apply` with such a name throws code `duplicate`, and the dialog says why under the Name field.*
- **INP-492** The last row in use shall not be retired or merged. *Review: `apply` on the last live row throws code `last`; its Merge and Retire items are disabled with the reason.*
- **INP-493** Every change shall add one entry to the file's `log`: when, who, what it was, what it is and why. *Review: After each change the log grows by one entry with at, by, was, now and why.*
- **INP-494** A save shall read the file again, make the one change on what it finds (`SongNodes.listEditor.apply`) and write that, so two people saving at once both keep their change. *Review: Review `onSave`: it reads the stored file, applies the event and writes the result.*

## What is drawn

- **INP-495** The editor shall be a `div.sn-list-editor` filled by `SongNodes.listEditor.mount`, under a SectionHeading that names the list; the page shall write no row, button or dialog of its own for it.
- **INP-496** The bar above the table shall hold one primary button, “Add a genre…” with the list's noun, then “Show retired (3)” when there are retired rows.
- **INP-497** The table shall be a `table.sn-table.sn-table--fit` in a `.sn-tablebox`: the name first as a row header, then the list's fields, “Used by” when the page can count, “Last change” (date, time and who, through `SongNodes.format`) and the actions.
- **INP-498** When the order matters, each row in use shall have Move up and Move down as its own `control-sm` icon buttons before its row actions, not counted as row actions (RAC-051); its row actions shall be Change as an icon action and “Merge into another…” and “Retire…” in its kebab (RAC-050), and a retired row's icon action shall be Put back.
- **INP-499** An action that cannot be taken shall stay listed with `aria-disabled` and its reason in its tip, in its name or under its menu label (RAC-044).
- **INP-500** Retired rows shall be hidden until asked for, then shown last in `fg-2` with a `.sn-list-editor__tag` reading “Retired”, or “Merged into” and the name.
- **INP-501** A list whose order means nothing to the reading pages shall be mounted with `order: false` and shall have no Move buttons. *Review: Each ListEditor whose list is shown sorted elsewhere is mounted with `order: false`.*
- **INP-502** An empty list shall show a compact EmptyState that says there are none yet and that the first one can be added.
- **INP-521** A ListEditor list with more fields than a narrow screen holds shall give each field the priority of its column with `p` in `fields`, for `SongNodes.tableFit`; a field the reader needs on a phone shall take `p: 1` and never step out, a field left without `p` shall step out as before, and the name and the actions shall stay.

## Changing it

- **INP-503** Add and Change shall open a medium Dialog; Retire and Merge shall open a small Dialog whose body says in visible words how many records use the row and what happens to them (FBK-085). *Review: Open each dialog: Add and Change are `sn-dialog--m`, Retire and Merge `sn-dialog--s` with the count and the outcome in the body.*
- **INP-504** Change, Retire and Merge shall need a reason (“Why”); Add may have one.
- **INP-505** The Change dialog shall end with the row's history, newest first, each entry with what it was and what it became.
- **INP-506** Move up, Move down, Put back and Put back the default shall save at one press, and the opposite press shall undo them. *Review: Press each once: one log entry; press the opposite: the row is as before.*
- **INP-507** A save that fails shall keep the dialog open with every word typed and say so in an InlineMessage in the dialog; a refused name shall be said under the Name field with the focus on it (FBK-114). *Review: Make onSave throw, then save: the dialog stays with its words and says the save failed.*
- **INP-508** After a change the focus shall be on the same control of the same row, or on the next live control when that one is gone. *Review: Run each action and check `document.activeElement`.*
- **INP-509** While a save runs, its button shall take `aria-busy` and “Saving…” (FBK-113) and a second press shall do nothing. *Review: Make onSave slow, press Save twice: one change is saved.*

## Who may

- **INP-510** For a person who may not change the list (a viewer with a shared link, IA-028) no button shall be drawn; the list itself shall be shown.
- **INP-511** With nobody signed in, the Add button shall be disabled, a line shall ask the person to sign in, and no change shall be saved.

## Settings (fixed)

- **INP-512** A table of settings shall be mounted with `fixed: true`: its rows shall be changed and put back to their default, never added, moved, retired or merged.
- **INP-513** Each setting shall have its unit, the lowest and highest value the pages can use, and the default it began with (`def`); Put back the default shall be one press. *Review: Each fixed field has unit, min and max, and each row a `def`.*
- **INP-514** A table of settings shall hold three to thirty rows; a longer set shall be split under SectionHeadings by what it steers. *Review: Count the rows of each fixed ListEditor.*

## Reading the list

- **INP-515** A reading page shall offer `SongNodes.listEditor.choices(file, held)`: the rows in use, in order, and the value the record already holds when that one is retired. *Review: Open a record that holds a retired row: its value is still offered and shown.*
- **INP-516** A reading page shall show and count by `SongNodes.listEditor.label` and `SongNodes.listEditor.find`, never by its own table of names, so a rename or a merge shows everywhere, in older records too. *Review: No reading page maps ids to names itself.*
- **INP-517** A stored value the list does not know shall be shown as it was stored, and shall never be dropped or counted as something else. *Review: `label(file, unknown)` returns the stored value; counts keep it as its own line.*
- **INP-518** A page shall write no rules for `.sn-list-editor` or its parts.

## Module

```js
const L = SongNodes.listEditor;            // 1.1.0
L.seed(["Deep house", { id: "ukg", name: "UK garage" }]);   // the file made from a list that was in code
L.choices(file, track.genre);            // the rows to offer, in order, and the held value when it is retired
L.find(file, "Garage");                  // the row a stored id or name means today, after renames and merges; null when unknown
L.label(file, stored);                   // its name, else the stored value itself
L.apply(file, change);                   // the file with one change; throws Error.code duplicate, gone, last, locked or empty
const ed = L.mount(host, options);       // { draw(file), file(), el }
```

The file: `{ v: 1, rows: [{ id, name, retired, into, aka, locked, def, …fields }], log: [{ at, by, type, id, name, was, now, why }] }`. Options and types: `components/index.d.ts` (`ListEditorOptions`, `ListFile`). Nothing is kept on the device and nothing is fetched: the page reads and writes the file.

## Not ported

Bean Alliance opens Add and Change in a side drawer and picks the person in a WhoIsUsing box. In SongNodes the SideSheet is a non-modal panel beside the content (A11Y-141), so Add and Change open a Dialog (INP-212), and the person is whoever is signed in. Bean Alliance draws all five row actions as icons; SongNodes keeps Move up and Move down as the row's own controls (RAC-051) and puts Merge into another… and Retire…, which ask first, in the row's kebab. Bean Alliance's dates are always Melbourne time; SongNodes dates go through `SongNodes.format` like every other date.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
