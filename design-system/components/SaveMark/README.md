# SaveMark

Mark on one changed item showing whether it is saving, waiting, saved or put back.

## Markup

```html
<td>
  <input class="sn-input" type="number" aria-label="Energy for Bicep – Glue" value="6" data-save="back" title="Not saved: put back to 6. You entered 8">
  <span class="sn-save-mark" data-state="back" role="alert">
    <svg class="sn-icon">…triangle-alert…</svg>
    <span class="sn-save-mark__words">Not saved: put back to 6. You entered 8</span>
    <span class="sn-save-mark__acts"><button class="sn-btn sn-btn--sm" type="button">…refresh-cw… Try again</button><button class="sn-btn sn-btn--sm sn-btn--quiet" type="button">Discard</button></span>
  </span>
</td>
```
```js
SongNodes.resp.kind("energy", {
  send: function (item, ctx) { return api.setEnergy(item.key, item.to); },   // reject { refused: true, reason } or { offline: true }
  show: function (item, value) { inputFor(item.key).value = value; },
  find: function (item) { return inputFor(item.key); }
});
SongNodes.resp.edit({ kind: "energy", key: track.id, what: "Energy for " + track.title, from: track.energy, to: +input.value });
```

## Anatomy

- **SVM-001** A changed control, cell or row shall show the person's value in the same task as the press or the field's change event, before anything is saved.
- **SVM-002** The mark shall be one `span.sn-save-mark` directly after the changed control (in a table, inside the changed cell), and an item shall have at most one mark.
- **SVM-022** A page shall mark a changed item with `SongNodes.resp.edit` and the `sn-save-mark` and `data-save` hooks of the bundle, and shall not use a saving mark, spinner or colour of its own.

## States

| `data-state` | Words | Icon / edge | Control `data-save` | Leaves |
|---|---|---|---|---|
| `saving` | "Saving" · "Saving · try 2 of 5" | dashed `status-info` | `pending` | when saved |
| `waiting` | "Waiting to be sent · since 22:14" | `clock`, dashed `line-strong` | `pending` | when saved |
| `saved` | "Saved" | `check` in `fg-2` | – | after 4 s |
| `back` (failed) | "Not saved: put back to 6. You entered 8" | `triangle-alert`, `status-warn` | `back` | Try again, Discard, new change |
| `back` (refused) | "Not applied: <reason>. Put back to 6" | same | `back` | same |

- **ICO-063** SaveMark icons shall be Lucide check, clock, triangle-alert and refresh-cw.
- **SVM-003** An optimistic value shall carry its SaveMark (for a move, the LiveChange waiting border instead) from 1 s after the change until it is saved: the mark is data-state="saving" with the word "Saving" and a dashed status-info edge, and the changed control carries data-save="pending" with a dashed status-info outline; a change saved within 1 s shall show no mark, and a value on screen with no mark is saved.
- **SVM-004** A retried save shall count its tries in the mark: "Saving · try 2 of 5".
- **SVM-005** A change that cannot be sent now (offline, or the service cannot be reached) shall be `data-state="waiting"` with the clock icon, a dashed line-strong edge and "Waiting to be sent · since" and the time, kept on the device and sent when the connection returns.
- **SVM-006** A change that was visibly waiting shall show `data-state="saved"` "Saved" for 4 s when it is saved and then the mark shall leave; its tick shall be `fg-2`, not `status-ok`.
- **SVM-007** A change that fails for good shall go back to the saved value and be data-state="back": the mark shows the triangle-alert icon with a status-warn edge, the control shows the saved value again with data-save="back", the mark reads "Not saved: put back to" the old value and "You entered" the new one, with Try again and Discard, the person's value is kept in the mark and in the Outbox, and nothing on the page shall still show the unsaved value as if it were saved.
- **SVM-008** A `back` mark shall stay until the person presses Try again or Discard or changes the item again; it shall not leave on a timer. *Review: A `back` mark is still present after 60 s.*
- **SVM-009** A refused change shall say why in the server's words after the fixed words: "Not applied:", the reason, "Put back to" the old value.
- **SVM-010** Where the page's rule is that a change is not put back while offline, the item shall keep the person's value as `waiting` and be sent again every 30 s; it shall be put back only when it is refused. *Review: With `keep: true` and no answer, the value stays and the mark is `waiting`.*
- **SVM-014** A newer change to the same item shall not be overwritten by an older change's result or put-back: the newest value the person entered stays, and each change that failed keeps its own Outbox row; a put-back shall not move focus, close a dialog or anything else the person has open, or scroll the page. *Review: Fail change one after making change two: the control shows change two and the outbox lists change one.*
- **SVM-023** An away result (offline, or the service cannot be reached) shall not be marked or reported as refused or as a failure: the change waits as a Waiting Outbox row, never a not-applied one, and only the server's own refusal is "Not applied". *Review: Reject with `{offline: true}`: no text says "Not applied" and no fail event has `why: refused`.*
- **SVM-028** A write the page makes on its own (a seed at start-up, a background sync write) shall go through `SongNodes.resp.edit({ quiet: true })`: kept and listed in the Outbox like any change, with no Saving or Saved mark, no live-region line and no saved toast; a quiet write that fails shall be said as any other failed change. *Review: Start a page that seeds a record: no mark, no announcement, no toast; block the write: the Outbox row and the put-back message appear as for a person's change.*
- **QSV-042** A library edit shall show Waiting on its SaveMark while the write has not landed and Saved once it has, and the pressed control shall take the saved pulse.

## Content

- **SVM-016** A total, state, figure or chart worked out from a value that is not yet saved shall carry the tag "Includes unsaved changes" until every value in it is saved.
- **SVM-026** SaveMark values shall be shown as the page shows them (fromText, toText).

## Accessibility

- **SVM-017** Every state shall be said once in the page's polite live region, a put-back mark shall be `role="alert"` and every other mark `role="status"`, and a failed or put-back change shall not raise a toast.
- **SVM-018** Colour shall not be the only cue: each state has its words, and the changed control's `title` repeats them.
- **SVM-025** Each SaveMark state other than plain 'Saving' shall carry an icon.

## Usage

- **SVM-011** A change to one item shall show at once, before it is saved, when it can be put back exactly and nothing irreversible follows from it: set order, tags, notes, ratings, energy and key corrections, ticks, switches and other settings, and a choice in a list. *Review: These controls use `SongNodes.resp.edit`.*
- **SVM-012** Deleting a set, removing a streaming service, saving API keys and any write to a Spotify or TIDAL playlist shall not be optimistic, shall not use a SaveMark and shall never enter the outbox: after its ConfirmDialog where one applies, the control shall be a busy Button (aria-busy, sn-spinner and an ongoing verb such as "Sending to TIDAL…"), the new state shows only when the server or the service has answered, and a failure shall be an InlineMessage beside the button. *Review: None of these calls `SongNodes.resp.edit`.*
- **SVM-013** A move or re-order of a slot or row shall be DragDrop with the LiveChange waiting border, not a SaveMark, and should be registered with the outbox through a kind that has no target. *Review: Running-order moves show the waiting border and appear in the Outbox when they fail.*
- **SVM-027** A Switch's own 'Saved <time>' line shall stay as the record of the last save, with the SaveMark showing only the wait before it.

## Look and responsive

- **SVM-020** The mark shall be `surface-3` ground with a one-pixel edge in its state's colour, text in `fg` or `fg-2`, caption size, and shall wrap under its control rather than widen a table column.
- **SVM-021** The mark's buttons shall be small Buttons on the mark's second line, so a row grows only while a change is not saved.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
