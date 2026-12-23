# Responsive pages

Budgets and patterns for instant feedback, stable layout, lazy drawing, optimistic changes and the outbox.

## Budgets

| Budget | Value |
|---|---|
| Press acknowledged | 100 ms |
| Press event on a 4× slower device | 200 ms |
| Longest task | 50 ms |
| Result named | after 1 s |
| Result counted | after 10 s |
| Stall | 60 s with no progress (`live-stall`) |
| Layout shift | ≤ 0.1 |
| Typing redraw | at most every 150 ms |
| Lazy margin | one screen ahead |
| Slices | 200 rows, 30 ms (`SongNodes.save.chunk`) |
| Kept change resent | every 30 s, and at once on reconnect |

## Every press is answered

- **RSP-001** Every press, tick, choice and keystroke shall change something the person can see in the same task: the pressed control takes its pressed, selected or busy state before any request, save or calculation starts.
- **RSP-002** A press shall be answered within 100 ms and its event shall take at most 200 ms on a device four times slower than the build machine. *Review: With 4x CPU throttling, the worst event duration in `SongNodes.resp.stats().worstEvent` is 200 or less.*
- **RSP-003** A result that takes longer than 100 ms shall be worked out after the acknowledgement has painted, in slices, and shall not be worked out inside the press's own task. *Review: Long work is started through `SongNodes.save.afterPaint` and sliced with `SongNodes.save.chunk`; no task over 50 ms follows a press.*
- **RSP-004** A stale slot (`.sn-stale`) shall keep its text at full contrast, draw only its charts, icons and swatches at `opacity-stale` with an opacity transition of `duration-fast`, and show a visible "Stale" mark.
- **RSP-005** A `.sn-stale` slot shall take no presses that would act on rows or figures about to change; scrolling and reading shall stay possible.
- **RSP-006** A result that has not arrived after 1 s shall name what is being worked out in the control or the status line, and after 10 s shall count; a wait shall not be silent or an unlabelled movement. *Review: Hold a request 12 s: words name the work from 1 s and a count shows from 10 s.*
- **RSP-007** A later press of the same kind shall replace a result still being worked out: the older work is dropped, only the newest result is drawn, and results shall not arrive out of order. *Review: Answer two searches in reverse order: the list shows the results of the newer one.*
- **RSP-009** A list or table of more than 200 rows shall be drawn in slices, the first screen first, with the rest keeping their height by skeleton rows or `.sn-cv-auto`. *Review: Load 1,000 rows: the first screen paints before the rest and no task exceeds 50 ms.*
- **RSP-010** A timer, poll or live update shall not redraw a slot whose data did not change, and shall not move or reset what the person is typing in, has open or has scrolled to. *Review: Let a poll return unchanged data while typing and scrolled: no node is replaced and the caret and scroll position are unchanged.*
- **RSP-058** While a new neighbourhood is fetched, the GraphExplorerPage canvas shall keep the last layout and the side panel the last track's facts as `.sn-stale` until the new ones arrive.
- **RSP-060** While the person's own press changes what a slot shows and data is on screen, the old content shall stay in place as `.sn-stale` with `aria-busy="true"`, the control that started it shall be busy, and the slot shall not be emptied first.

## Nothing jumps

- **RSP-012** The page's cumulative layout shift while loading and after any press shall be below 0.1, and nothing above or beside what the person is reading shall move.
- **RSP-013** A Banner, TaskNotice or Toast that arrives after the first paint shall not push content down: it takes space kept for it or sits over the page.
- **RSP-061** A static page or artifact whose start script draws its skeletons or header shall hold its first paint for that draw with a `<link rel="expect" href="#<id>" blocking="render">` as the last element of the head, naming the element placed straight before the start script.

## Which loading state

| Situation | Pattern | Component |
|---|---|---|
| First load with counted steps, or usually over 10 s | step list | `StagedProgress` |
| First load, known layout | skeleton with loading sentence | `Skeleton` |
| First load, no known layout | loading message | `LoadingState` |
| Below first screen, unopened tab or `SideSheet` | drawn lazily behind a skeleton | `Skeleton` |
| Person's own filter, search, tab or period change | control busy, slot `sn-stale` | – |
| Background refresh | top line and "Updating…" stamp | `LoadingState`, `FreshnessStamp` |
| One new item being made | item placeholder | `LiveChange` |
| Person changes one item | shown at once with its mark | `SaveMark` |
| Person moves, re-orders or removes an item | waiting border, Undo | `DragDrop`, `LiveChange` |
| Save, Send or Apply | busy button, ordered queue, confirmation `Toast` | `SongNodes.save` |
| Delete set, remove service, save API keys, write to Spotify/TIDAL playlist | busy until answered, never optimistic | `ConfirmDialog`, busy `Button` |
| Change waiting or not saved | kept and listed | `Outbox` |
| Failed load | what failed, same height, Try again | `Skeleton` (slot), `ErrorState` (panel/page) |

- **RSP-014** A page shall choose each slot's loading state from the Which loading state table, and the same slot shall not show two of them. *Review: No slot holds a skeleton together with a StagedProgress, a LoadingState top line or `.sn-stale`.*

## Lazy drawing

- **RSP-016** Only drawing shall be put off, never a figure: the data for every figure a page shows is read with the page's load, so a lazily drawn section shows the same numbers the moment it is drawn. *Review: A lazily drawn section makes no request for a figure when it is drawn.*
- **RSP-017** The first screen, the AppHeader, the NavDrawer, the PageHeader with its FigureTile row and the ConnectionStatus shall not be lazy. *Review: None of these is passed to `SongNodes.resp.lazy`.*
- **RSP-018** A section, chart or long table that starts more than one screen below the first shall be drawn when it comes within one screen of view (`SongNodes.resp.lazy`) and until then shall hold its height with a Skeleton.
- **RSP-019** Everything lazy shall also be drawn in the browser's idle time after the load, in page order, so that after idle time SongNodes.resp.stats().lazySeen is 0 when the page is scrolled to the end. *Review: After idle, `SongNodes.resp.stats().lazySeen` is 0 on a page left alone for 5 s.*
- **RSP-020** A tab, a Disclosure body, a SideSheet or a Dialog shall be drawn the first time it is opened and kept afterwards, and shall open at once with a Skeleton when drawing it takes longer than 100 ms.
- **RSP-021** The graph engine and any packed data shall be started the first time they are needed or in idle time, whichever comes first, and shall not be started before the first paint. *Review: No engine start or unpack appears in the trace before first paint.*
- **RSP-022** A long section that is drawn but off screen may take `.sn-cv-auto`; the browser's find and anchors shall still reach it.
- **RSP-023** Print, an export, a PrintSheet, select-all and a link to a section shall first build every lazy section (`SongNodes.resp.buildAll`) and wait for it; paper and files shall not hold a placeholder. *Review: Print straight after load: the output holds no `.sn-skeleton`.*
- **RSP-024** Data shall be read lazily only for something the person has not asked for yet; the slot then shows a Skeleton with its sentence, and a page shall not read lazily behind a scroll. *Review: No request is triggered by scroll position alone.*
- **RSP-025** A lazily drawn section that fails shall show what failed in its place at the same height with Try again, and the rest of the page shall be unaffected.

## Nothing is lost quietly

- **RSP-033** A page shall not drop, overwrite or re-order a waiting change on its own; changes to the same target (lane) shall be saved in the order they were made. *Review: Three changes made offline are sent in the order made when the connection returns.*
- **RSP-036** An error from a save, a request or a calculation shall not be swallowed: every `catch` around one shows a state or passes the error on, and an empty `catch` is allowed only around an optional convenience, with a comment saying which. *Review: Every `catch` block around a save or request sets a visible state, rethrows, or calls a fail hook.*
- **RSP-037** Print, an export and anything sent to Spotify or TIDAL shall use saved values only and show no SaveMark and no Outbox, and shall say how many changes are waiting when there are any. *Review: Print with a row waiting: the sheet shows the saved value and the count of waiting changes.*
- **RSP-038** A page shall say the same thing in the item's mark, the Outbox row and the announcement, in plain words: what was changed, to what, when, and what happened to it. *Review: The three texts for one failed change name the same item, values and outcome.*
- **SVM-024** A failed save in a list with no single item to mark shall be said by an InlineMessage.

## Measuring

- **RSP-039** A page shall test its budgets with `SongNodes.resp.stats()` and `SongNodes.save.stats()` on real data: a slow server (every save delayed 1,500 ms), a server that refuses saves, offline, and a device four times slower. *Review: The page's test record lists the four conditions with the stats read under each.*
- **RSP-040** A page shall be checked with a refused save for every kind of change it can make: the value goes back, the mark and the Outbox row say so, and after a reload the row is still there. *Review: One refused-save case per registered kind passes.*

## Helper API

`SongNodes.resp`: `skeleton`, `lazy`, `stale`, `debounce`, `edit`, `outbox`, `buildAll()`, `on("fail", …)`, `stats()`; `SongNodes.save.afterPaint`, `SongNodes.save.chunk`, `SongNodes.save.stats()`.

## Narrow screens

- **RSP-062** Table cells, cards, tags and empty-state text shall use overflow-wrap break-word, so a word too long for its line cannot widen the page, including on a narrow screen, and an ordinary word shall never split.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
