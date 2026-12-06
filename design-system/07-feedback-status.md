# Feedback and status

Empty, loading, error, success, freshness and connection feedback idioms and their limits.

## Empty, loading and error states

- **FBK-001** Every empty area, an empty Card included, shall use the EmptyState component, stating what the area holds, why it is empty and how to fill it, and offering one action (for a first-use area, the action that fills it).
- **FBK-002** A no-match result shall use a compact `EmptyState` inside the table box showing the filters that hide everything as `sn-tag`s in `__meta` and offering a secondary "Clear filters".
- **FBK-004** Long or staged loading shall use StagedProgress with named steps (for example Fetch, Match, Enrich, Save) and real progress.
- **FBK-005** A failed region shall use ErrorState and a failed whole page shall use ErrorPage, each stating what happened and what to do; ErrorState shall offer Retry only where retrying can help and set data-helps="no" where it cannot, and ErrorPage shall offer a plain link to Home and no buttons.
- **FBK-006** A partial failure shall show an `InlineMessage` above the affected content together with the content that did load.
- **FBK-007** An empty state shall not be blank and shall not be a spinner that never ends.
- **FBK-008** Errors shall use ErrorState in place of the failed region or slot only (a heavy step that fails included), so the rest of the page keeps working and the other slots load on.
- **FBK-093** A message that says something was left out, excluded, skipped or is missing shall use the `warn` or `info` status and shall never use `ok`. *Review: No element with `data-status="ok"` or the ok colour holds the words excluded, left out, skipped, missing or without.*
- **FBK-094** A panel with nothing to show shall draw its EmptyState in place of the content and keep its frame (header and filters) visible, and shall not draw cards, chart frames, lists or canvases for content that is not there.
- **FBK-224** Retry shall never be the page's primary button, except Try again on the AuthCallbackPage error card.

## Loading

- **FBK-009** Full-page loading overlays shall not be used.
- **FBK-011** `.sn-spinner` shall be the only spinner; custom spinners, a `loading-spinner` class and animated logos shall not be used.
- **FBK-012** For an expected wait under 0.1 s, nothing shall be shown, except the Saving state of a pressed save control. *Review: Responses under 100 ms show no loading indicator.*
- **FBK-013** A first load shall draw its skeleton in the first paint; for an action expected to take 0.1 to 1 s the busy button shall appear after 300 ms and be held for at least 500 ms, and a save control run by SongNodes.save shall show its Saving state at once.
- **FBK-014** For an expected wait of 1 to 10 s, a skeleton or busy button shall be shown with text saying what is happening.
- **FBK-015** For an expected wait over 10 s, `StagedProgress` shall show steps, percentage or count, time so far, and Cancel or "Run in background".

## Long and staged loads

- **FBK-016** `StagedProgress` shall be used for set build, tracklist import, the weekly run and enrichment jobs.
- **FBK-017** Each StagedProgress step shall show one of done (● "Done" in status-ok), running (↻), waiting (–), failed (✕ in status-bad), stalled (▲ "No progress for 60 s" in status-warn, naming the step and where it stopped, after 60 s with no progress) or cancelled.
- **FBK-018** The current `StagedProgress` step shall show a count when known, e.g. "Matching 18 of 42".
- **FBK-020** Long jobs shall keep running when the person navigates away; when one finishes it shall report the result with a Toast that names the job and links to its result, and shall update the FreshnessStamp.
- **FBK-210** A StagedProgress load shall have no total-time limit; elapsed time alone shall never fail a load.
- **FBK-211** When a StagedProgress step stalls, the steps already done shall stay shown as done.
- **FBK-212** Try again on a stalled StagedProgress step shall resume from that step and shall not restart from step 1.
- **FBK-213** A stalled step shall stay a warning, not a failure, until the person tries again or cancels, and shall return to running if progress arrives first.
- **FBK-214** A StagedProgress step that answers with an error shall turn failed (✕) at once.
- **FBK-215** A step whose one unit of work can be long shall report progress inside the step (rows, bytes, tracks). *Review: Reviewer checks long single-unit steps emit intra-step progress events.*
- **FBK-216** When a staged load finishes, its step list shall be removed and its counts and timings shall move to a 'How this was read' Disclosure under the FreshnessStamp.
- **FBK-217** A background job's card on Pipeline monitoring shall keep its steps as the job's record after it finishes.

## Refresh

- **FBK-021** Refreshing data already on screen shall not blank it or show a skeleton, a StagedProgress or an 'Updating' Banner; old values shall stay readable and clickable and be swapped in place when new ones arrive.
- **FBK-022** During a refresh of data on screen the region shall show the slim top line (.sn-loading-state__bar), and its FreshnessStamp shall carry data-refreshing and show __busy (a small .sn-spinner and "Updating…"), keeping the old stamp until the new data lands and then swapping everything in one step.

## Message types

| Type | Component | Limit |
|---|---|---|
| Page message | `Banner` | 1 per page; most severe wins ("and 2 more") |
| Inline message | `InlineMessage` | 1 per region |
| Field message | `.sn-field__error` / `.sn-field__help` | 1 per field |
| Transient confirmation | `Toast` | 1 visible; ≥ 6 s or until dismissed when it has an action |
| Blocking question | `ConfirmDialog` | 1 |

## Success confirmation

- **FBK-052** Toggle, filter, sort and a keyboard slot move shall confirm through the change itself and a polite announcement with no visible message, and every drop of a dragged slot or crate track shall confirm with a Toast naming what happened, with Undo.
- **FBK-053** Lock slot shall update the row with no toast; add to set shall update the row and header count, and an add from a suggestion shall also confirm with a Toast "Added <track> to slot N" offering Undo.
- **FBK-054** Save set, import tracklist and send to TIDAL shall confirm with a `Toast` (e.g. "Saved “Peak time Friday”.", "Sent 24 tracks to TIDAL. 2 had no TIDAL ID.").
- **FBK-056** Settings saved with an explicit Save shall be confirmed once with "Saved <what>" through SongNodes.save, and autosaved settings shall show the SaveMark.
- **FBK-229** Moving a slot with Move up / Move down or Alt+↑ / Alt+↓ shall be confirmed by a polite announcement naming the track and slot (e.g. "Slow Burner moved to slot 4") and no toast.

## Destructive actions

- **FBK-057** Reversible removal (remove from set, archive target track, clear a slot) shall act immediately with no dialog and offer Undo in a Toast.
- **FBK-058** A low-stakes local action that loses nothing saved (clear the current draft, reset filters, reset cues) shall use an armed Button instead of a ConfirmDialog, whose first press arms it for 3 s with the question as its label ("Clear the current draft?") and whose second press acts.
- **FBK-061** Bulk actions shall state the count (e.g. "Archive 12 target tracks?").

## Data freshness

- **FBK-062** `FreshnessStamp` shall sit under the `PageHeader` title or at the top right of the region it qualifies.
- **FBK-064** Music library freshness shall be fresh at <= 8 d, stale (warn ▲) above 8 d, and very stale (bad ✕) above 15 d.
- **FBK-065** Radio plays and ARIA Club Chart freshness shall be fresh at <= 8 d, stale above 8 d, and very stale above 15 d.
- **FBK-066** Scrape jobs and scraper status freshness shall be fresh at <= 1 h, stale above 1 h, and very stale above 6 h.
- **FBK-067** Live graph (WebSocket) freshness shall be fresh within 60 s of the last message or heartbeat, stale above 60 s, and very stale when the connection is closed.
- **FBK-068** Service connection (Spotify, TIDAL token) shall be fresh when valid, stale when expiring in under 24 h, and very stale when expired.
- **FBK-069** Audio analysis per track shall not show staleness.
- **FBK-070** Stale data shall be a warning on the stamp, not a `Banner`, unless the page's main data is very stale.
- **FBK-071** Simulated or preview data shall not show a freshness stamp and shall show "Preview" instead.

## Connection and source status

- **FBK-072** The compact ConnectionStatus in the AppHeader shall always show the connection state with glyph and word: ● Live when updates flow, ↻ Reconnecting, ✕ Offline, or ▲ a named source unreachable.
- **FBK-073** Connection messages shall name the unreachable source (e.g. "Can’t reach TIDAL") and shall not say "A service is unavailable".
- **FBK-074** ServiceStatus shall be used only for music service connections (Spotify, TIDAL, Beatport), each with its StatusPill, last success stamp and next attempt, and not for scraper or data-source health or for where a track was heard.
- **FBK-075** When a source is down, everything that does not depend on it shall keep working, and dependent features shall be disabled with the reason.

## States and components

| State | Component |
|---|---|
| Nothing yet | `EmptyState` + one action |
| Nothing matches | compact `EmptyState` inside the table box + "Clear filters" |
| Loading, first time | `LoadingState` (`.sn-skel`) |
| Loading, long or staged | `StagedProgress` |
| Stalled (60 s without progress) | `StagedProgress` step `stalled` (▲, warn) |
| Failed | `ErrorState` (region) / `ErrorPage` (page) |
| Partly failed | `InlineMessage` above the content that did load |

## Wait times

| Expected wait | Show |
|---|---|
| under 1 s, first load of a region | skeleton from first paint, replaced in place |
| under 0.1 s, action on screen | nothing |
| 0.1–1 s, action on screen | busy button after 300 ms, held ≥ 500 ms |
| 1–10 s | skeleton or busy button + what is happening |
| over 10 s, or in steps | `StagedProgress`: steps, count, time so far, Cancel or "Run in background" |
| refresh with data on screen | slim top line + "Updating…" in `FreshnessStamp` |

## Freshness thresholds

| Data | Fresh | Stale (▲) | Very stale (✕) |
|---|---|---|---|
| Music library (weekly run) | ≤ 8 d | > 8 d | > 15 d |
| Radio plays, ARIA Club Chart | ≤ 8 d | > 8 d | > 15 d |
| Scrape jobs, scraper status | ≤ 1 h | > 1 h | > 6 h |
| Live graph (WebSocket) | ≤ 60 s since message/heartbeat | > 60 s | connection closed |
| Service token (Spotify, TIDAL) | valid | expires < 24 h | expired |
| Audio analysis per track | any age | – | – |

## Timeouts, retries and errors

- **FBK-026** Client timeouts shall be 15 s for reads and 30 s for writes made outside SongNodes.save, after which the timeout error is shown; a write through SongNodes.save is given 10 s a try unless it states its own deadline.
- **FBK-027** Background jobs that time out on the server shall report "Timed out". *Review: Server-timeout job status text reads "Timed out".*
- **FBK-028** Automatic retry of reads shall be limited to idempotent reads failing on network errors or 502-504, up to 3 times with backoff of 1 s, 3 s and 9 s, silently, before showing the error with a Retry button.
- **FBK-029** Writes shall not be retried automatically except by SongNodes.save and SongNodes.live, which retry an unanswered write with the same job id.
- **FBK-030** A failed write shall keep the person's input so Retry needs one click.
- **FBK-031** When offline, a save shall be kept on the device and said with "Kept on this device: <what> will be saved when you are back online.", and shall be sent again automatically on reconnect.
- **FBK-032** A request timeout shall show "SongNodes took too long to answer. Try again; if it keeps happening, check Pipeline." with Retry.
- **FBK-033** A 401 expired service token shall show "Your TIDAL connection has expired. Reconnect TIDAL in Settings." with a link to Settings and no Retry.
- **FBK-034** A 403 shall show "You can view this set but not change it." with no Retry.
- **FBK-035** A 404 on a track or set shall show "This set was deleted or moved. Go to Saved sets." with no Retry.
- **FBK-036** A 409 conflict shall show a message offering to reload the latest or keep the person's version and overwrite, with no Retry.
- **FBK-037** A 422 validation error shall show a field-level message under the field, e.g. "Length must be between 30 and 360 minutes.", with no Retry.
- **FBK-038** A 429 rate limit shall show "Spotify is limiting requests. Try again after 21:45 AEDT." with a Retry allowed only after the time shown.
- **FBK-039** A 500 shall show "Something went wrong saving the set. Your changes are kept; try again." with Technical details.
- **FBK-040** A 502, 503 or 504 shall show "The graph service is unreachable. The rest of SongNodes still works." with Retry.
- **FBK-041** An open scraper circuit shall show "1001tracklists is paused after 5 failed requests. It tries again at 21:45 AEDT." with no person-triggered retry.
- **FBK-042** Partial enrichment shall show "Enriched 38 of 42 tracks. 4 have no match on Beatport." with a list, and Retry for the failed items only.

## Messages

- **BAN-130** A toast shall wrap only when it must; the sentence shall keep the first line and actions that do not fit shall take the next line, end-aligned; a button shall never wrap inside itself.
- **FBK-043** A page-wide message shall use `Banner`, limited to one per page, with the most severe winning and others collapsing into it (e.g. "and 2 more").
- **FBK-044** A message affecting one region, card or form shall use `InlineMessage`, limited to one per region.
- **FBK-045** A single-field message shall use .sn-field__error, or .sn-field__help only for a value the field reports back, limited to one per field; field guidance shall be an InfoTip after the label.
- **FBK-046** A transient confirmation of an action the person took shall use `Toast` with optional Undo, one visible at a time and the rest queued (at most 3 waiting, oldest dropped), the visible toast showing "+N more".
- **FBK-047** A Toast shall stay 4 s, or 8 s when it has an action, and its timer shall pause while it is hovered or focused.
- **FBK-048** A blocking question about a destructive or irreversible action shall use `ConfirmDialog`, one at a time.
- **FBK-050** Messages shall not contain emoji, "Success!", or stacked bullet lists of internals.
- **FBK-051** A bulk result such as clearing the queue shall be one toast (e.g. "Cleared 37 queued jobs.") with a "Details" `Disclosure` in Pipeline -> Jobs. *Review: Clear-queue produces one Toast; details live in a Disclosure on Pipeline Jobs.*

## Warning links and dismissal

- **FBK-218** A banner whose own button fixes the cause on the page (e.g. 'Reconnect TIDAL') shall not carry a source link.
- **FBK-220** A dismissed warning shall shrink to its status icon in place (.sn-dismissed), and dismissed info and ok banners shall be removed entirely.
- **FBK-221** A dismissal shall last until the next day in Melbourne time or until the fact changes, whichever comes first.
- **FBK-222** A dismissed bad banner shall return when the blocked action is tried again.
- **FBK-223** LoadingState, StagedProgress, an ErrorState that is the region, and a ConfirmDialog shall not be dismissable.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
