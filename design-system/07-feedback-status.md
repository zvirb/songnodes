# Feedback and status

How the interface says "nothing here", "working on it", "done" and "that went wrong", and how it shows whether data is fresh and sources are reachable. One idiom per situation; never invent a new one.

## Empty, loading and error states

| State | Component | Content |
|---|---|---|
| Nothing yet (first use) | `EmptyState` | What this area holds + one action: "No saved sets yet. Build a set from the library and save it here." → "Build a set" |
| Nothing matches | `EmptyState` (compact, inside the table box) | The filters that hide everything + "Clear filters" |
| Loading, first time | `LoadingState` | Skeleton (`.sn-skel`) in the shape of the content, in the first paint: table rows, `FigureTile`s, chart frame |
| Loading, long or staged | `StagedProgress` | Named steps and real progress |
| Failed | `ErrorState` (region) or `ErrorPage` (whole page) | What happened, what to do, Retry |
| Stalled (a staged load, 60 s without progress) | `StagedProgress` step `stalled` (▲, warn) | The step that stopped, what is kept, Try again from that step |
| Partly failed | `InlineMessage` above the affected content + the content that did load | "Spotify data didn’t load. BPM and key from SongNodes are shown." |

- An empty state is never blank and never a spinner that never ends.
- Errors replace only the region that failed. The rest of the page keeps working.

## The one loading idiom

- **Loading shows from the first paint** (1.4.0, imported from BeanAlliance AsyncState v4.15): a region's first render already holds its `LoadingState` skeleton (or its `StagedProgress`, when the load runs in steps), in the place the data will appear. A panel never opens blank and never waits to see whether the data is quick. Data the page already holds this session (a tab switched back to, Back, a filter) appears at once and checks for changes as a refresh.
- First load of a region: skeleton in the shape of the final content (`LoadingState`). No full-page overlays ("Loading DJ Interface..." in `App.tsx` and "Loading your music library..." in `DJInterface.tsx` become skeletons).
- Inline busy (a button or a row action): the button's own `aria-busy` + `.sn-spinner`, label "Saving…".
- `.sn-spinner` is the only spinner. No custom spinners, no `loading-spinner` class, no animated logos.
- Timing, from NN/g response-time limits:

| Expected wait | Show |
|---|---|
| under 1 s, first load of a region | The skeleton from the first paint, replaced in place by the data (it has the content's shape, so nothing moves) |
| under 0.1 s, an action on screen (toggle, sort, filter) | Nothing; the result is the feedback |
| 0.1–1 s, an action on screen | The busy button after 300 ms, held for at least 500 ms so it doesn't flash |
| 1–10 s | Skeleton or busy button; text says what is happening ("Building set…") |
| over 10 s, or in steps | `StagedProgress` with steps, count, time so far, and Cancel or "Run in background". No total-time limit: it stops only when the current step sends no progress for 60 s (`stalled`, below) |
| a refresh with data on screen, any length | The slim top line and "Updating…" in the `FreshnessStamp`; never a skeleton, a `StagedProgress` or a blank region |

## Long and staged loads

- Use `StagedProgress` for the set build ("Filtering crate → Scoring transitions → Ordering slots"), tracklist import ("Parsing → Matching 42 tracks → Saving"), the weekly run and enrichment jobs.
- Each step shows done ●, current ↻ or waiting –, and the current step shows a count when known: "Matching 18 of 42".
- **Stall, not elapsed time, stops a staged load** (1.4.0, imported from BeanAlliance AsyncState v4.15). Elapsed time alone never fails anything. If the current step reports no progress for **60 s**, it turns `stalled` (▲ "No progress for 60 s", `status-warn`), naming the step and where it stopped; the done steps stay. **Try again** resumes from that step, never from step 1. Stalled stays a warning, not a failure, until the person tries again or cancels; if progress arrives first, the step goes back to running. A step that answers with an error is `failed` (✕) at once, as before.
- A step whose one unit of work can be long (a big file, a long query) reports progress inside the step (rows, bytes, tracks), so a healthy slow step is never called stalled.
- When a staged **load** finishes, the step list goes with it; its finished counts and timings move to a "How this was read" `Disclosure` under the `FreshnessStamp`. A background job's card (Pipeline monitoring) keeps its steps as the job's record.
- Progress bars move only with real progress (08-motion). If the total is unknown, say what is being done and how many so far, not a fake percentage.
- Long jobs survive navigation: leave the page, the job keeps running, a `Toast` reports the result.

## Refresh versus first load

- **A refresh with data on screen is never a loading screen** (rule since 1.4.0; the pattern was already `LoadingState`'s). Keep the old values readable and clickable, show the slim top line (`.sn-loading-state__bar`) along the region and "Updating…" in the `FreshnessStamp`, and swap values in place when they arrive. No skeleton, no `StagedProgress`, no blank region, no "Updating" `Banner`. (1.0 said a spinner and "Refreshing…" beside the stamp; `LoadingState` and `FreshnessStamp` always drew the top line and "Updating…", and that is the rule.)
- If a refresh fails, keep the old data, mark the stamp warn ("▲ Couldn’t refresh, showing 24 Oct, 06:00 AEDT") and offer Retry. Do not replace good data with an `ErrorState`.
- Live updates (WebSocket) patch rows in place and never reorder rows under the pointer (08-motion).

## Timeouts, retries and specific errors

- Client timeout: 15 s for reads, 30 s for writes, then show the timeout error. Background jobs have their own server timeouts and report "Timed out".
- Retry automatically only for idempotent reads on network errors and 502–504: up to 3 times with backoff 1 s, 3 s, 9 s, silently. After that, show the error with a Retry button.
- Never retry writes automatically. Keep the person's input so Retry needs one click.

| Error | Message | Retry helps? |
|---|---|---|
| Offline | "You’re offline. Changes are kept on this device and saved when you reconnect." | Yes, automatically on reconnect |
| Request timed out | "SongNodes took too long to answer. Try again; if it keeps happening, check Pipeline." | Yes |
| 401 service token expired | "Your TIDAL connection has expired. Reconnect TIDAL in Settings." | No; link to Settings |
| 403 | "You can view this set but not change it." | No |
| 404 track or set | "This set was deleted or moved. Go to Saved sets." | No |
| 409 conflict | "“Peak time Friday” changed on another device. Reload to see the latest, or keep yours and overwrite." | No; choose |
| 422 validation | Field-level message under the field: "Length must be between 30 and 360 minutes." | No; fix the field |
| 429 rate limited | "Spotify is limiting requests. Try again after 21:45 AEDT." | Yes, after the time shown |
| 500 | "Something went wrong saving the set. Your changes are kept; try again." + Technical details | Sometimes |
| 502, 503, 504 | "The graph service is unreachable. The rest of SongNodes still works." | Yes |
| Scraper circuit open | "1001tracklists is paused after 5 failed requests. It tries again at 21:45 AEDT." | Not by the person; wait |
| Partial enrichment | "Enriched 38 of 42 tracks. 4 have no match on Beatport." + list | For the 4 only |

"Kept on this device" is literal: the change is in the Outbox, counted in the ConnectionStatus, and sent when the connection is back (20-responsive-pages). A save that fails is shown by its SaveMark and the Outbox, never by a toast.

## Message types and limits

| Type | Component | Use | Limit |
|---|---|---|---|
| Page message | `Banner` | Affects the whole page: offline, service down, view only, retired page | 1 per page; the most severe wins, others collapse into it ("and 2 more") |
| Inline message | `InlineMessage` | Affects one region, card or form | 1 per region |
| Field message | `.sn-field__error` / `__help` | One field | 1 per field |
| Transient confirmation | `Toast` | Result of an action the person took; optional Undo | 1 visible at a time; queue the rest; at least 6 s, or until dismissed when it has an action (today `useToast` uses 3 s) |
| Blocking question | `ConfirmDialog` | Destructive or irreversible action | 1 |

- Never `alert()`, `confirm()` or `prompt()` (`DJInterface.tsx` `clearQueue`).
- A notice that only explains is not a message at all: it is an `InfoTip` (1.6.0). Banners, inline messages, errors and toasts are never InfoTips.

## Every warning links to its source and can be put away (1.6.0)

Imported from BeanAlliance v4.19, v4.19.1 and v4.20–v4.20.2 (Markus, 1 Nov 2026), fitted to SongNodes. The full rules are in `Banner`.

| Rule | What it means here |
|---|---|
| Source link | Every warn and bad `Banner` and `InlineMessage`, a stale `FreshnessStamp`'s phrase, a flagged row's reason and a data-caused `ErrorState` end with one `sn-link--src` naming the page and place where the cause is changed. Another module opens in a new tab, led by its go icon; a place on this page is a same-page link that focuses the control. A banner whose own button fixes it here ("Reconnect TIDAL") needs no link |
| Dismiss | Every banner, and every boxed warn or bad `InlineMessage`, has an `x` button. A warning shrinks to its status icon in place (`.sn-dismissed`); info and ok banners go entirely |
| How long | Until the next day (Melbourne) or until the fact changes; a bad banner also returns when the blocked action is tried again. Kept on this device (`SongNodes.dismissal`); nothing is recorded and nobody else is affected |
| Never dismissable | `LoadingState`, `StagedProgress`, an `ErrorState` that is the region, a `ConfirmDialog` |
| Toasts | Unchanged: confirmations only, with their own dismiss and a timer that pauses on hover and focus. A warning is never a toast in SongNodes, so BeanAlliance's warn and crit toasts are not adopted |
- Messages never contain emoji, "Success!", or stacked bullet lists of internals. The clear-queue result becomes one toast: "Cleared 37 queued jobs." with a "Details" `Disclosure` in Pipeline → Jobs.

## Success confirmation is proportional

| Action | Confirmation |
|---|---|
| Toggle, filter, sort; move a slot with Move up / Move down or Alt+↑ / Alt+↓ | The change itself and the polite announcement ("Slow Burner moved to slot 4"); no toast |
| Drop a dragged slot or crate track (`DragDrop`, 1.4.0) | `Toast` naming what happened, with Undo: "Moved Bicep – Glue to slot 4". A drag can land somewhere the person did not mean, so every drop confirms |
| Add to set, lock slot | The row updates; count in the header updates; no toast |
| Save set, import tracklist, send to TIDAL | `Toast`: "Saved “Peak time Friday”." / "Sent 24 tracks to TIDAL. 2 had no TIDAL ID." |
| Long background job finished | `Toast` + `FreshnessStamp` update |
| Settings saved | `InlineMessage` next to the save button for 6 s, or autosave with "Saved" `StatusPill`; a single setting changed in place shows at once with a SaveMark while it is not yet saved |

## Saving (1.14.0)

Every save goes through `SongNodes.save` (QuickSave). The pressed control shows "Saving" at once and stays usable; the write joins one ordered queue for its target (the SongNodes API, Spotify, TIDAL or browser storage) and is tried up to five times. After 1 s unwritten the control reads "Still saving". What happens next depends on why it did not land:

| Class | Means | The person sees |
|---|---|---|
| Saved | written | a Toast "Saved the set order" (confirmation only) |
| Kept (away) | offline, or the service cannot be reached | a warn InlineMessage after the control: "Kept on this device: … will be saved when you are back online." No Try again: it is sent again by itself. A warning, not an error |
| Refused | the target said no | a warn InlineMessage with `role="alert"`: "Couldn’t save …: SongNodes refused it. Nothing was lost on this page." and **Try again** |
| Unanswered | no answer in 10 s on each of five tries, or in the save's own deadline | the same, "no answer from Spotify after 5 tries" |
| Failed | anything else | the same, "it could not be saved" |

A failed or kept save is never a toast. Budgets: interface painted within 1,000 ms, "Saving" within 100 ms of the press, no main-thread task over 50 ms while loading, input answered within 100 ms during a heavy step. See `QuickSave`.

## Destructive actions

- Reversible removal (remove from set, archive target track, clear a slot): do it immediately and offer Undo in a `Toast` for at least 10 s. No dialog.
- Low-stakes single-item delete inside a working view: an armed `Button` (first click turns it `danger` with "Click again to delete", resets after 4 s).
- Irreversible or wide-reaching actions (delete a saved set, clear the scraping queue, revoke an API key, overwrite a TIDAL playlist): `ConfirmDialog` with the object name and count in the title, the consequence in the body, a `.sn-btn--danger` button repeating the verb, Cancel focused by default.
- Bulk actions state the count: "Archive 12 target tracks?"
- One saved row removed for good (a saved filter, a tracklist import): the in-row ask of `RowActions`. No dialog.

## Data freshness

`FreshnessStamp` sits under the `PageHeader` title or at the top right of the region it qualifies: "Library as of 24 Oct 2026, 06:00 AEDT". Relative time ("3 h ago") is allowed with the absolute stamp in a `Tooltip`.

| Data | Fresh | Stale (warn ▲) | Very stale (bad ✕) |
|---|---|---|---|
| Music library (weekly run) | ≤ 8 d | > 8 d | > 15 d (two runs missed) |
| Radio plays, ARIA Club Chart | ≤ 8 d | > 8 d | > 15 d |
| Scrape jobs and scraper status | ≤ 1 h | > 1 h | > 6 h |
| Live graph (WebSocket) | ≤ 60 s since last message or heartbeat | > 60 s | connection closed |
| Service connection (Spotify, TIDAL token) | valid | expires in < 24 h | expired |
| Audio analysis per track | any age (static) | – | – |

- Stale is a warning on the stamp, not a `Banner`, unless the page's main data is very stale. The stale phrase ends with its source link (1.6.0): "▲ 11 days old. Open Pipeline · Weekly run".
- Simulated or preview data never shows a freshness stamp; it shows "Preview" (03-colour).

## Connection and source status

- `ConnectionStatus` in the `AppHeader` shows only when something is wrong: "● Live" is implied, so the header shows "▲ Reconnecting…" or "✕ Offline" and is otherwise empty.
- Name the source that is unreachable: "Can’t reach TIDAL", "Graph updates paused: live connection lost", "MusicBrainz is slow (8 s)". Never "A service is unavailable".
- `ServiceStatus` lists each source on `MonitoringPage` and `SettingsPage` with its `StatusPill` (Healthy, Degraded, Down, Paused after errors, Not set up), last success stamp and next attempt.
- When a source is down, everything that does not depend on it keeps working, and features that do are disabled with the reason (02-information-architecture, permissions).


## Toast wrap (1.12.0)

A toast wraps only when it must (BAN-130): the sentence keeps the first line beside its icon; a short toast stays on one line; the action and dismiss that do not fit take the next line, end-aligned; a button never wraps inside itself.

## Honest status and empty panels (1.18.0)

From the interface review of 5 Dec 2026 (FBK-091, FBK-092, FBK-093, FBK-094).

- **The header status is earned, not assumed.** `ConnectionStatus` reads the app's own requests. The browser having a network is not "Live": with the REST and graph APIs answering 502 the header showed a green "Live" on every page. While the latest API request failed and none has succeeded since, the state is partial: "▲ SongNodes API unreachable". When things are healthy the status is empty (FBK-072 stands).
- **An ErrorState looks the same everywhere.** Icon in `__icon` at one size, title, what happened in plain words (no "HTTP 502: Bad Gateway", WRT-108), the retry hint, then a default button. Retry is never the page's primary button.
- **Left out is never green.** "294 tracks excluded due to missing keys" is `warn` (or `info` when nothing can be done about it), never `ok`.
- **An empty panel shows its EmptyState and nothing else.** No empty card or frame under "Nothing playing yet".
