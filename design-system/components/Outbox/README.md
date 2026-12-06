# Outbox

List of this device's unsaved changes, kept in browser storage, counted in ConnectionStatus.

## Markup

```html
<span class="sn-connection-status" data-state="offline" role="status">Offline <span class="sn-connection-status__sub">data from 21:30</span>
  <button type="button" class="sn-btn sn-btn--sm sn-btn--quiet sn-outbox__count" aria-haspopup="dialog" data-attn>…triangle-alert… 1 waiting, 3 not saved</button>
</span>

<aside class="sn-side-sheet sn-outbox" aria-labelledby="sn-outbox-title">
  <span class="sn-side-sheet__handle" aria-hidden="true"></span>
  <div class="sn-side-sheet__head"><h2 class="sn-title title-s sn-side-sheet__title" id="sn-outbox-title" tabindex="-1">Changes waiting</h2>
    <button class="sn-btn sn-btn--icon sn-btn--quiet" type="button" aria-label="Close changes waiting">…x…</button></div>
  <div class="sn-side-sheet__body">
    <p class="sn-outbox__lede">Changes made on this device that SongNodes has not saved yet. They stay here until they are saved or you discard them.</p>
    <ul class="sn-outbox__list">
      <li class="sn-outbox__row" data-state="notsaved">
        <span class="sn-pill sn-status-pill" data-status="warn">Not saved</span>
        <span class="sn-outbox__what">Energy for Bicep – Glue</span>
        <span class="sn-outbox__val">6 to 8</span>
        <span class="sn-outbox__when">12 Nov 2026, 22:14</span>
        <div class="sn-outbox__acts"><button class="sn-btn sn-btn--sm" type="button">…refresh-cw… Try again</button><button class="sn-btn sn-btn--sm sn-btn--quiet" type="button">Discard</button></div>
      </li>
    </ul>
  </div>
</aside>
```

## Anatomy

- **ICO-062** Outbox icons shall be Lucide upload, refresh-cw, undo-2, triangle-alert and x.

## States

- **OBX-034** When changes kept while offline or while the service could not be reached are saved, one Toast shall say so for 4 s ("Rating for “Sunflower” saved, kept while offline", or "3 changes saved that were kept while offline" when saved together); a change saved at its first send shall raise none.

## Content

- **OBX-007** The outbox shall keep what the change was (kind, item, old and new value, when) and shall not keep a credential, an API key, a token or a file's contents. *Review: Stored rows hold only those fields and an optional payload without secrets.*
- **WRT-156** Outbox copy shall say 'this device' and 'SongNodes' or 'the server', not 'this computer', 'the shared folder' or 'the writer'.

## Accessibility

- **A11Y-249** On desktop the outbox sheet shall be a complementary landmark named by its title; on phones it shall be role='dialog' aria-modal='true' with focus kept inside.
- **OBX-021** Opening the outbox shall move focus to its title; Escape, the close button and, on phones, the scrim shall shut the sheet and return focus to the count button.

## Responsive

- **LAY-180** On phones the outbox shall be a bottom sheet with rows in one column and wrapping buttons.
- **LAY-181** When the count does not fit beside the status words it shall wrap under them.
- **OBX-031** When the helper makes the sheet itself it shall use sn-side-sheet--overlay.

## API

```js
SongNodes.resp.outbox.init({ page: "set-builder", mount: connectionStatusEl, sheet: sideSheetEl, notice: noticesEl });
SongNodes.resp.kind("energy", { send: sendEnergy, show: showEnergy, find: findEnergy });
SongNodes.resp.outbox.resume();
socket.on("open", SongNodes.resp.outbox.flush);
SongNodes.resp.outbox.list(); SongNodes.resp.outbox.count();
```
`init` options: `page`, `mount`, `sheet`, `layout`, `notice`, `fmt` (default `SongNodes.format.dateTime`).

## Row states

| `data-state` | Pill | Buttons |
|---|---|---|
| `sending` | info "Sending" | none |
| `waiting` | idle "Waiting" | Send now, Discard |
| `notsaved` | warn "Not saved" | Try again, Discard |
| `refused` | bad "Not applied" | Try again, Discard |
| `superseded` | warn "Superseded" | Reapply, Discard |
| `written` | ok "Saved" (4 s) | none |
| discarded | idle "Discarded", `sn-lc-gone` (8 s) | Undo |

## Behaviour

- **OBX-001** Every change made on this device that is not yet saved shall be in the outbox from the moment it is made: being sent, waiting, not saved, not applied or superseded. *Review: `SongNodes.resp.outbox.list()` holds the change straight after `edit`.*
- **OBX-002** A row shall be kept in the browser's storage under the page's key as soon as the change is made, and shall be read back when the page next opens. *Review: The storage key `sn-outbox:` plus the page holds the row before the save resolves.*
- **OBX-003** A change that is waiting, not saved, put back or refused shall stay in the Outbox until it is saved or the person discards it; no timer, toast leaving, reload, closed tab, new day or weekly run shall remove it. *Review: A waiting row survives a reload and a date change.*
- **OBX-004** When the page opens with rows kept from before, the waiting ones shall be sent again in their original order and the others listed; "Kept from earlier" shall be a toast only when no row needs the person, and no warning toast shall be raised when kept rows are found or storage is refused. *Review: Reload with one not-saved row: no toast, the count shows with `data-attn`.*
- **OBX-005** A waiting change shall be sent again when the connection returns and every 30 s until then, one at a time in the order made. *Review: Offline rows are retried at 30 s and flushed in order on reconnect.*
- **OBX-006** A change that cannot be kept on the device shall be said at once in a warn InlineMessage in the notice area and at the top of the outbox list, the count shall end with ", not kept on this device", and while one exists the page shall ask the browser to confirm before it is closed; this shall be the only use of the browser's leave prompt. *Review: With storage refused the warn InlineMessage shows and closing the page prompts.*
- **OBX-022** The outbox shall have no "Discard all" and no "Send all": Send now on a waiting row sends the queue in order.

## Count

- **OBX-008** While any change is waiting or not saved the ConnectionStatus (role="status") shall hold one small quiet button.sn-outbox__count (sn-btn--sm sn-btn--quiet, aria-haspopup="dialog", named by its words), added and removed only by SongNodes.resp.outbox.init({ mount }) and never written by hand, with the upload icon and the count in words ("3 changes waiting", "1 change not saved", "3 waiting, 1 not saved"); it shall take data-attn, with a status-warn edge and the triangle-alert icon, when any row is not saved, not applied or superseded, shall open the Outbox, and shall not be drawn with no rows.
- **OBX-010** The count shall be of this device's own changes; changes from another device or the weekly run are LiveChange. *Review: A remote change does not alter the count.*

## Sheet and rows

- **OBX-011** The outbox shall be a SideSheet (`aside.sn-side-sheet.sn-outbox`) named "Changes waiting", with the SideSheet head and close button and a body holding one lede sentence and the list.
- **OBX-012** The list shall be `ul.sn-outbox__list` with one `li.sn-outbox__row` per change, the changes needing the person first, then waiting, each group oldest first.
- **OBX-013** A row shall show its state as a StatusPill (sending info "Sending", waiting idle "Waiting", not saved warn "Not saved", refused bad "Not applied", superseded warn "Superseded", written ok "Saved", discarded idle "Discarded"), what was changed in words, the old and new value, and when in the page's date format.
- **OBX-014** A not-saved or not-applied row shall have Try again and Discard, a superseded row Reapply and Discard, a waiting row Send now and Discard, and a row being sent no buttons.
- **OBX-015** A not-applied row shall give the server's reason in the server's words.
- **OBX-016** Try again shall send the change again and, if it is still the newest change to its item, shall show the person's value on the item again with its SaveMark. *Review: Try again on the newest failed change restores the entered value on the control.*
- **OBX-017** Discard shall grey the row in place (`sn-lc-gone`) with one Undo button for 8 s and then remove it, and the item shall show the saved value.
- **OBX-018** A superseded row shall say which device's change or that the weekly run's change stands, naming a device or the weekly run and never a person, with no "by", and shall offer Reapply and Discard. *Review: The row's reason names a device or the weekly run, not a person.*
- **OBX-019** With no rows left the sheet shall say "Every change from this device is saved." and the count button shall go.
- **OBX-020** The sheet's rows shall update in place as changes are saved; a row saved while the sheet is open shall show "Saved" for 4 s and then leave.

## Implementation

- **OBX-024** A page shall keep and list its waiting changes with `SongNodes.resp.outbox` and the `sn-outbox` classes of the bundle, and shall not use a queue, panel or storage key of its own.

## Usage

- **OBX-030** The outbox shall not hold job progress or a list of past saves. *Review: Reviewer checks outbox rows are only unsaved changes.*
- **OBX-033** SetBuilderPage, LibraryPage, TrackDetailPage and SettingsPage shall use the outbox with the ConnectionStatus in the AppHeader.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
