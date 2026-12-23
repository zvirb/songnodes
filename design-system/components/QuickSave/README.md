# QuickSave

The SongNodes.save helper: paint first, slice heavy start-up work, queue saves per target.

## Markup

```html
<button class="sn-btn sn-btn--primary" type="button">Save set</button>
<button class="sn-btn sn-btn--primary" type="button" aria-busy="true"><span class="sn-spinner" aria-hidden="true"></span>Saving</button>

<p class="sn-inline-message sn-save-said" data-status="warn" role="alert">
  <span>Couldn’t save the set order: SongNodes refused it. Nothing was lost on this page. <a class="sn-link sn-link--src" href="/pipeline/health" target="_blank" rel="noopener">…go icon…Open Pipeline · Health</a> </span>
  <button class="sn-btn sn-btn--sm sn-inline-message__action" type="button">Try again</button>
  <button class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-inline-message__dismiss" type="button" aria-label="Dismiss">…x…</button>
</p>

<p class="sn-inline-message sn-save-said" data-status="warn" role="status">
  <span>Kept on this device: the rating will be saved when TIDAL can be reached again. </span>…dismiss…
</p>
```

## Events

| Event | When | Extra |
|---|---|---|
| `queued` | job in its lane | – |
| `sending` | job in flight | – |
| `attempt` | second or later try | `attempt`, `tries` |
| `passed` | `ctx.passed()` called | – |
| `waiting` | unwritten 1 s after sending | `passed` |
| `saved` | written (terminal) | `attempt` |
| `kept` | target away (terminal) | `why: "away"`, `attempt`, `error`, `area` |
| `fail` | did not land (terminal) | `why`, `attempt`, `error`, `area` |
| `step` | start-up step finished | `name`, `ms` |
| `setting` | storage refused a view setting | `key`, `kept: true`, `error` |

Payload always `{ id, uid, lane, key, name, label, state, quiet }`.

## Behaviour

- **QSV-031** A save that is not quiet shall give a button or a near element, so its words are not sent to the live region only.
- **QSV-037** When a save that is not quiet is written, its pressed Button shall take `.is-saved` for 1.2 s: one `duration-fast` pulse (a transform to scale 1.04 and back) and a `check` icon in place of its leading icon, or before its label when it has none.
- **QSV-038** Under `prefers-reduced-motion` or Preferences › Reduce motion the saved tick shall show with no pulse.
- **QSV-039** The saved pulse and tick shall never stand alone: the "Saved <what>" toast or live-region line still says what was saved, a save that fails, is kept or is quiet gives no pulse, and a Button with another save still running waits for it. *Review: A failed, kept and quiet save each leave the button without .is-saved; two queued saves on one button pulse once, after the second.*
- **QSV-040** A page shall draw the saved moment only with `SongNodes.save` and `.is-saved` from the bundle, never with a pulse, tick or "Saved" label of its own.

## Content

- **INP-480** The busy save control shall read 'Saving', then 'Still saving' after 1 s, with no dots and no percentage.
- **QSV-032** A failed save message shall read 'Couldn’t save <what>: <why>. Nothing was lost on this page.' with why 'SongNodes refused it', 'no answer from <service> after 5 tries', 'no answer from <service> in <n> s' or 'it could not be saved'.
- **WRT-159** In save messages <what> shall start lower case with 'the' (e.g. 'the set order') and service names shall be written as the service writes them.

## Accessibility

- **A11Y-252** Try again and Dismiss shall be buttons in the save message reached by Tab straight after the control, and Dismiss shall return focus to the control.
- **MOT-075** The save spinner shall stand still under reduced motion.
- **QSV-033** The busy save control shall keep focus, its place and its width so the row does not shift.
- **QSV-034** 'Still saving' and 'Saved' shall each be announced once through a polite live region.

## Responsive

- **LAY-184** The save message shall take its own line under the control at every width, with glyph, sentence and Dismiss on the first line and Try again under the sentence; the sentence wraps and nothing is cut.

## In SongNodes

- **QSV-035** A Spotify or TIDAL playlist push from SetBuilderPage shall use its service lane with a timeout, and its message shall sit under the header actions.
- **QSV-036** SettingsPage API keys and service settings shall save on the api lane.

## API

| Call | Use |
|---|---|
| `SongNodes.save.start([{ name, run, fail }])` | start-up steps after first paint |
| `SongNodes.save.chunk(list, fn, { slice, progress })` | loop in ≤ 30 ms slices |
| `SongNodes.save({ … })` | a save; returns `{ id, uid, lane, state, done }` |
| `SongNodes.save.again(job)` | resend a kept or failed job with the same id |
| `SongNodes.save.pending([lane])` | writes waiting or in flight |
| `SongNodes.save.setting(key, value)` / `.settingValue(key)` | view setting in browser storage |
| `SongNodes.save.on(event, fn)` | listen; returns an unsubscribe |
| `SongNodes.save.setToast(fn)` | the app's Toast for "Saved …" |
| `SongNodes.save.stats()` | `{ firstPaint, steps, longest, busy, saves, failed, kept }` |

Options: `run(ctx)` (`ctx.id`, `attempt`, `lane`, `tries`, `timeout`, `passed()`; reject `{refused}`, `{offline}`, `{unreachable}`), `lane` (`api` default, `spotify`, `tidal`, `storage`), `name`, `label`, `button` / `near`, `source` `{ href, text, module }`, `timeout`, `uid`, `retry(id)`, `words` `{ saved, kept, failed }`, `quiet`.

## Failure classes

| Class | Read from | Tries | Message role |
|---|---|---|---|
| away | `{offline}`, `{unreachable}`, browser offline | 1, then kept | `status`, no Try again |
| refused | `{refused}` (1 try); `NotAllowedError`, `SecurityError`, `NoModificationAllowedError`, `QuotaExceededError` (5 tries) | see left | `alert`, Try again |
| unanswered | no answer in 10 s or own `timeout` | 5; 1 with `timeout` | `alert`, Try again |
| failed | anything else | 5 | `alert`, Try again |

Backoff: 0.5–1, 1–2, 2–4, 4–8 s.

## Example

```js
SongNodes.save.start([
  { name: "read the library", run: function () { return api.tracks(); } },
  { name: "fold the plays", run: function () { return SongNodes.save.chunk(plays, fold); } },
  { name: "draw the graph", run: draw, fail: function (err) { showFailed("graph", err); } }
]);
SongNodes.save({ name: "set order", label: "the set order", button: saveBtn,
  source: { href: "/pipeline/health", text: "Open Pipeline · Health", module: "pipeline" },
  run: function (ctx) { return api.saveSet(set, { requestId: ctx.id }); },
  retry: function (id) { return saveCurrent(id); } });
SongNodes.save({ name: "playlist push", label: "the playlist on Spotify", lane: "spotify", timeout: 120000, button: pushBtn,
  run: function (ctx) { return spotify.replaceItems(playlistId, uris, ctx.id).then(function (r) { ctx.passed(); return r; }); } });
SongNodes.save.setting("sn-theme", "booth");
```

## Start-up

- **QSV-001** A page shall paint its interface (AppHeader, navigation, PageHeader and the LoadingState in each data slot) before any heavy step runs: reads, folds, layouts and calculations shall start through `SongNodes.save.start(steps)`, after the first paint. *Review: The first frame shows the shell and the loading states; `SongNodes.save.stats().firstPaint` is set before the first step runs.*
- **QSV-002** The interface shall be painted within 1,000 ms of opening the page.
- **QSV-003** No task of a page shall block the main thread longer than 50 ms while it loads: a loop over many items shall run through `SongNodes.save.chunk`, which yields to the browser between slices of at most 30 ms.
- **QSV-004** While a heavy step runs the page shall scroll, open its navigation and answer a press within 100 ms. *Review: A press during a 200,000-item step is answered within 100 ms.*

## Saving

- **QSV-006** A press of a save control shall show the Saving state on that control at once (`aria-busy="true"`, the spinner and the word "Saving"), within 100 ms and before anything is written.
- **QSV-007** `SongNodes.save()` shall put the write in its lane's ordered queue and return the job `{ id, uid, lane, state, done }` at once, `done` rejecting (already caught) when the save is kept or fails; the page shall stay usable while the queue runs. *Review: `SongNodes.save` returns a job before `run` is called; the page scrolls and takes presses while a 3 s write is in flight.*
- **QSV-008** One write shall be in flight in a lane at a time and writes in a lane shall run in the order they were pressed: none shall be dropped or reordered.
- **QSV-009** A write that is not answered in 10 s shall be tried again, five tries in all, with the LiveChange backoff (0.5–1 s, 1–2 s, 2–4 s and 4–8 s between tries); a write rejected with `{refused: true}` shall not be tried again, and a save with its own deadline shall be tried once.
- **QSV-010** A save shall not lock the page or disable the pressed control: the control is busy, the person may keep working and may press it again, and the later save shall be written after the earlier one.
- **QSV-011** A write still unwritten 1 s after it began shall change the control to "Still saving" and raise the `waiting` event; it shall not raise a toast.
- **QSV-020** A save may state its own deadline (`timeout`, in ms) when the write is known to take longer than 10 s (a long playlist push). Such a save shall be tried once, never re-sent by the helper, and its message shall say it had no answer in that time.
- **QSV-021** Every save shall have a job id (`ctx.id`, and `uid` on the job) that stays the same across the helper's own tries and across Try again; a page's `retry(id)` shall be handed it, and a page that writes to a service shall send the id with the request so a retry can be told from a new write.
- **QSV-022** A save shall name its target as its lane: `api` (the SongNodes API; the default), `spotify`, `tidal` or `storage` (browser storage). Saves in one lane shall run one after another; saves in different lanes shall not wait for each other. A page shall not give a lane to each save.
- **QSV-023** A save whose `run(ctx)` sends a request itself (`fetch` or `XMLHttpRequest` inside the `SongNodes.save` call) shall send `ctx.id` with it.
- **QSV-024** A page shall not race its own timer against a save (`Promise.race` with a `setTimeout` inside the `SongNodes.save` call): a longer write shall state `timeout`.

## Results

- **QSV-012** A written save that is not quiet shall be confirmed once with "Saved <what>": through the app's Toast when the page has given one with `setToast`, otherwise through the polite live region only.
- **QSV-013** A save that was refused, not answered or failed shall be said by one warn InlineMessage with `role="alert"` (`.sn-save-said`) straight after the pressed control: what was not saved and why, one **Try again** button and a dismiss button. It shall stay until Try again, dismissal or a later save from the same control lands.
- **QSV-014** A save that did not land shall not be reported by a toast, a Banner or a dialog, and shall not have a second retry control. *Review: Review of every save failure path finds only the InlineMessage or a SaveMark.*
- **QSV-015** A save that did not land shall never be lost silently: it shall raise its message (or, when quiet, the caller's SaveMark), the `fail` event (`SongNodes.save.on("fail", fn)`, area `save-queue`), and one Diagnostics line when `SongNodes.diag` is present.
- **QSV-025** A save job shall emit exactly one terminal event: `saved`, `kept` or `fail` with `why` (`refused`, `unanswered` or `failed`) and `attempt`. `why` shall be read from the error itself and the browser's online flag (`{refused: true}` or a refusal error name — NotAllowedError, SecurityError, NoModificationAllowedError or QuotaExceededError — is refused; `{offline: true}`, `{unreachable: true}` or an offline browser is away; no answer in time is unanswered), never from the code that caught it.
- **QSV-026** A save whose target is away (offline, or the service cannot be reached) shall not be tried again and shall not be a failure: the helper shall raise `kept`, not `fail`, count it in `stats().kept`, and a save that is not quiet shall show one warn InlineMessage with `role="status"` and no Try again ("Kept on this device: <what> will be saved when you are back online." offline, or "… when <service> can be reached again." when the service is away). The caller shall keep the change and send it again with the same job id.
- **QSV-030** A kept or failed save message shall end with a source link to where the target's state is shown (`source`, drawn by `SongNodes.sourceLink`). *Review: Save messages on pages that have a service status page end with `.sn-link--src`.*

## Quiet saves and settings

- **QSV-018** `SongNodes.save({ quiet: true })` shall queue a write in the same ordered queue with no busy control, no message and no confirmation of its own: the caller (SaveMark) reports it from the events.
- **QSV-019** A change to one item that can fail (a rating, a tag, a note, a slot) shall be sent through `SongNodes.resp`, which saves it with `quiet: true` in this queue, so the change keeps its mark after any confirmation has left. *Review: Item edits on TrackDetailPage and LibraryPage use `SongNodes.resp`.*
- **QSV-027** A view setting (theme, text size, density, reduce motion, a dismissed warning, a remembered tab) shall be written through SongNodes.save.setting, which SongNodes.prefs and SongNodes.dismissal call; when browser storage refuses the write the choice shall still take effect for the visit (kept in memory and read before storage), the refusal shall be logged once per setting at warn in storage (through SongNodes.diag when present, console.warn otherwise), and a later write that storage accepts shall clear the memory copy.

## Implementation

- **QSV-016** A page shall queue its saves with `SongNodes.save` (`SongNodes.live.send` for a move, `SongNodes.resp` for a change to one item) and shall not write its own save queue, retry loop, saving label or save-failed message.
- **QSV-017** The helper shall make no network request and keep no storage of its own, and shall never change what is written, only when.
- **QSV-028** The `name` of a save shall be the kind of change ("set order", "track rating"), never a title; events and Diagnostics lines shall carry ids, the lane, the name and the label only, never the saved value. *Review: No `name:` in a `SongNodes.save` call holds a track, artist, set or playlist title.*
- **QSV-029** `SongNodes.save` shall work the same with or without `SongNodes.diag`; when it is present each start-up step shall be logged in `start`, a kept save at warn and a failed save at error in `save-queue`, and a healthy save shall write no `save-queue` line.

## States

- **QSV-041** A change this page has just written shall not be marked or announced as a change from elsewhere.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
