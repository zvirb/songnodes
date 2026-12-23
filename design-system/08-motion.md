# Motion

Durations, easing, reduced motion, layout stability, live changes, scroll and progress animation.

## Motion allowance

| What moves | Max duration | Easing | Animates |
|---|---|---|---|
| Hover, press, focus, chip toggle, switch | `duration-fast` 120 ms | `ease-standard` | colour, opacity |
| Disclosure, tab indicator, toast | `duration-base` 200 ms | `ease-standard` in, `ease-exit` out | transform, opacity |
| Side sheet, dialog, detail from the control that opened them | `mo-expand` 240 ms, `mo-collapse` 200 ms, then `mo-settle` 180 ms | `ease-standard` | transform and opacity; opacity only under reduced motion |
| Chart transitions, graph camera moves | `duration-slow` 320 ms | `ease-standard` | data marks |
| Graph physics | until settled, separate budget | – | – |

- **MOT-001** Motion shall explain a change of place or state and shall not decorate. *Review: Every animation corresponds to a state or position change.*
- **MOT-002** Hover, press, focus, chip toggle, switch and other state transitions shall last at most duration-fast (120 ms) with ease-standard, animating colour and opacity only; disclosure, tab indicator and toast transitions at most duration-base (200 ms), ease-standard in and ease-exit out, animating transform and opacity only; a side sheet, dialog or detail view shall use mo-expand, mo-collapse and mo-settle instead; and chart transitions and graph camera moves at most duration-slow (320 ms) with ease-standard, animating data marks only.
- **MOT-005** The graph ring layout shall run once per anchor change and when new tracks arrive, not every frame.
- **MOT-006** Width, height, top and left of layout boxes shall not be animated: movement shall use transform and opacity, state changes colour and opacity, and the Disclosure its grid-template-rows reveal.
- **MOT-008** Nothing shall loop except a real busy indicator (`.sn-spinner`), the slow pulse of a loading skeleton (`.sn-skel`), the now-playing ring on the graph and the decision flag's slow fade (`.sn-cflag--ask`, MOT-090), and each of them shall loop only while motion is on.
- **MOT-009** The ↻ glyph in a running `StatusPill` shall be static.
- **MOT-010** Parallax, bounce or overshoot, animated gradients and attention-seeking pulses on badges shall not be used; the only pulses are the graph travel pulse (MOT-065), the now-playing ring while motion is on and the one saved pulse of a pressed Button (QuickSave).
- **MOT-011** Nothing shall flash more than 3 times per second, including beat-synced visuals. *Review: Flash frequency of any element is <=3 Hz.*
- **MOT-081** Motion shall never carry meaning alone: every change it shows shall also have a visible marker or words and a line in the page's polite live region. *Review: With motion off, every change that glides, fades or pulses on screen is still told by a marker or words and is announced once.*
- **MOT-090** The decision flag's slow fade (CardFlag CFL-033 to CFL-036) shall be the one blink the system allows: a choice only a person can make is waiting on this page. A warning, an error, a late run or a state shall never blink. *Review: No animation other than .sn-cflag--ask fades in and out to draw the eye.*
- **MOT-091** A link arrival highlight (ArrivalHighlight) shall hold for `live-arrive-hold` (1 s) and fade once over `live-arrive-fade` (3 s) by `box-shadow` only; it shall never repeat or blink, shall hold a still outline for 4 s under reduced motion and shall not print.

## Reduced motion

- **MOT-012** Under prefers-reduced-motion: reduce or "Reduce motion" in PreferencesPanel, CSS durations shall become duration-instant (0 ms), except a spatial open or close which shall fade at duration-fast; real progress shall still show its value.
- **MOT-013** Under reduced motion, drawers, sheets and dialogs shall appear in place without a slide, using only the duration-fast opacity fade.
- **MOT-014** Under reduced motion, chart changes shall jump to the final state.
- **MOT-015** Under reduced motion, graph camera moves shall cut instead of glide, and "Focus in graph" shall centre the node instantly.
- **MOT-017** Dragging a graph node shall move only that node, which takes the free seat nearest the drop point and keeps it until the anchor changes; neighbours shall not move.
- **MOT-019** Under reduced motion, the spinner shall be a static ring next to the busy label.
- **MOT-079** Every looping animation (the spinner, the skeleton pulse, the now-playing ring) shall stop under `prefers-reduced-motion: reduce` and under Preferences › Reduce motion, so Reduce motion is the person's pause for looping motion.
- **MOT-080** Every reduced-motion style shall be written for both triggers: once under `@media (prefers-reduced-motion: reduce)` scoped to `html:not([data-motion="full"])`, and once under `html[data-motion="reduce"]`.

## Graph simulation

- **MOT-022** Graph tracks shall be re-seated only when the anchor changes; a live update shall re-seat nobody, and new tracks shall take free seats near their neighbours at once.
- **MOT-025** In Play mode the camera shall follow the now-playing track only when the person turns on "Follow now playing".

## Reveal and entrance

- **MOT-026** Nothing shall animate in on load: data (table rows, cards, set slots, figure values, chart marks) shall appear in place with no entrance animation, staggered fade-ins or count-up numbers.
- **MOT-027** `NavDrawer` and `SideSheet` shall slide in 200 ms from their edge.

## Layout stability

- **FBK-025** Live updates (WebSocket) shall patch rows and values in place, shall not reorder rows under the pointer, and shall announce status changes in one polite live region.
- **MOT-032** Every slot shall have its final height before its data arrives (a Skeleton of the same shape within one row, a fixed token height or the height it had last time on this device), images and charts shall have fixed aspect ratios, and FigureTile shall reserve the figure line.
- **MOT-034** Counts, BPM, energy and freshness stamps shall update their text in place without moving neighbours, using tabular numerals.
- **MOT-035** Rows shall not be reordered, moved or inserted above the pointer or focus by a background update while the person is hovering, focused in or dragging.
- **MOT-036** While the person is pointing at, focused in or dragging a sorted table, live inserts shall wait behind an "N new tracks – Show" Button at the top of the table, applied on click.
- **MOT-038** On set rebuild, slots shall keep their positions and their row-two-line height, and changed slots shall swap content in place.
- **MOT-041** Removing a slot shall grey it in place and make it inert for its Undo window, then let it fade with its neighbours gliding into the gap, and the Undo toast shall restore it in the same place.

## Layout stability when data changes

- **MOT-083** Before a slot re-renders with data on screen (a filter, sort, tab or view change), the page shall hold the slot at its current height as `min-height` and release it once the new content is drawn.

## LiveChange

- **LIV-022** Under reduced motion, LiveChange markers, tags, the waiting border and the not-saved InlineMessage shall still be shown unchanged.

## Scroll position

- **MOT-042** Back and Forward shall restore the exact scroll position and the open `SideSheet`.
- **MOT-043** Changing a filter shall keep the page in place if the results header is in view, otherwise move to the results header so the first matching row is visible.
- **MOT-044** Changing sort shall keep the results header in place while rows re-sort beneath it.
- **MOT-045** Switching `Tabs` shall restore each tab's own scroll position.
- **MOT-046** Opening and closing a `SideSheet` or `Dialog` shall not move the page underneath.
- **MOT-047** Changing density or text size shall keep the first visible row at the top.
- **MOT-048** The app shall set `history.scrollRestoration = 'manual'` and store `scrollY` per history entry (`location.key`) in `sessionStorage`.
- **MOT-049** Scroll restoration shall run in a layout effect after the first render with data, not after the skeleton. *Review: Restore happens after data render, not skeleton.*
- **MOT-050** For density, text size and live updates, scroll shall anchor to the first visible row's id by recording its `getBoundingClientRect().top` before the change and correcting with `scrollBy` after. *Review: Code records row top before and calls scrollBy delta after change.*
- **MOT-051** CSS scroll anchoring shall stay on (`overflow-anchor: auto`) and shall not be disabled on tables.
- **MOT-052** While a modal layer is open, page scroll shall be locked with `overflow: hidden` on `html` plus `scrollbar-gutter: stable`.

## Preserving scroll position

- **MOT-082** When the row a re-sort, re-filter, density change or live update was anchored to is gone after the change, the page shall anchor to the nearest surviving row above it. *Review: Delete or filter out the anchored first visible row during a change: the nearest earlier row that remains is at the anchored offset afterwards (within 1 px).*
- **MOT-084** A long list the person reads down (crate table sections, set slots, library groups, log days) shall mark each item it keeps the reader on with `data-focus-item` holding the item's stable id (track id, slot id, section key), never its position, index or a value that changes with the data.
- **MOT-085** The page shall remember the focus item's id and how far into it the person had read, per page and per view (crate, filter, sort), on this device only, taken when the person's own scroll comes to rest and cleared when they are back at the top. *Review: Scroll to the third item, reload: the same item and offset return; scroll to top, reload: the page opens at the top; a programmatic scroll writes nothing.*
- **MOT-086** After a reload, a redraw, a skeleton that fills, a lazy section built above it or a live change, the focus item's top shall be back within 1 px of where it was, scrolled to whole pixels, and any scroll the person starts shall end the restore at once.
- **MOT-087** When the remembered focus item is gone, the nearest item that followed it shall take its place; with none left, the page shall open at the top. *Review: Remove the remembered item and reload: the next surviving item is at the top line; remove all following items: the page opens at the top.*
- **MOT-088** A page with focus items shall snap by proximity, never mandatory, to the line just below the AppHeader, only while the first focus item can be scrolled up to that line; under reduced motion the snap shall be off and a restore shall never be a smooth scroll.
- **MOT-089** Rules, code and page text shall say "focus item" or "keyboard focus", never "focus" alone; the focus item shall never move keyboard focus, set `tabindex`, `aria-current` or `aria-selected`, or be announced. *Review: Read the rule text and the module: no bare 'focus' for the focus item; the module sets none of the listed attributes and writes no live-region line.*

## Spatial continuity

Side sheets, dialogs and detail views open from the control that triggered them (`SongNodes.spatial`). Popovers and menus set `transform-origin` from that anchor. Graph canvas motion stays on the graph.

| Token | Value | Use |
|---|---|---|
| `--mo-expand` | 240 ms | Expand from the origin |
| `--mo-collapse` | 200 ms | Collapse back toward the origin |
| `--mo-settle` | 180 ms | Settle after the transform lands |
| `--scale-popover` | 0.96 | First scale at the origin |
| `--scroll-restore-behavior` | auto | Back, Forward and per-tab restore |

Under reduced motion the same layers fade with `--duration-fast` (120 ms) and do not transform. Scroll memory, `inert` locking and focus return (`preventScroll: true`) stay on.

- **MOT-094** A side sheet, dialog or detail view shall expand and collapse with an origin-traceable FLIP from the control that opened it, using mo-expand, mo-collapse and mo-settle, and graph canvas motion shall stay on the graph.
- **MOT-095** A popover or menu shall set its transform-origin from the anchor that opened it and shall scale from scale-popover.
- **MOT-092** Back, Forward and each tab shall restore the exact scroll position, and focus returned after a layer closes shall use preventScroll so that restore is not moved.
- **MOT-093** Under reduced motion a spatial open or close shall be a duration-fast opacity fade with no transform, and shall still store and restore every scroll position, lock the page with inert, and return focus.

## Programmatic scrolling

- **MOT-053** Scrolling shall happen only in response to an explicit action ("Focus in graph", "Jump to slot 7", "Show in library", a `CommandPalette` result, a validation error link). *Review: Every scrollTo/scrollIntoView call is reachable only from a user action handler.*
- **MOT-054** Auto-scroll shall not occur on data refresh, WebSocket updates, job completion or timers.
- **MOT-055** A list shall not scroll to follow the now-playing track unless "Follow now playing" is on.
- **MOT-056** Programmatic scrolls shall use `scrollIntoView({ block: 'nearest' })`, smooth only when reduced motion is off.
- **MOT-057** Programmatic scrolls shall move focus to the target.

## Animated progress

- **FBK-019** Progress bars shall move and be animated only with real measured progress, and an unknown total shall be described as what is being done and how many so far, not a fake percentage. *Review: Progress value derives from measured counts; no timer-driven percentage.*
- **MOT-061** The indeterminate progress form shall be used only when the total is truly unknown, switching to determinate as soon as a total is known. *Review: Indeterminate used only before a total exists.*
- **MOT-062** Spinners shall not be used decoratively: not on an idle page, on a "Live" indicator, beside a value that is not loading, or as branding. *Review: Every `.sn-spinner` is paired with an in-flight request.*
- **MOT-063** Progress shall not show 100% before the work is confirmed done. *Review: Progress reaches 100% only upon completion confirmation.*
- **MOT-064** Progress shall not move backwards except on a labelled real reset (e.g. "Restarted: 0 of 42"). *Review: Decreasing progress values only accompany a "Restarted" label.*

## LiveChange motion

| Change | Motion (full) | Reduce motion |
|---|---|---|
| Moved elsewhere | glide `live-glide-short` / `-mid` / `-max` by distance, `live-ease`; `status-info` outline `live-mark-w`, tag, held `live-mark-hold` | jump; outline and tag same |
| My move waiting | none; still dashed border after `live-pending-after`, "Saving" | same |
| Not saved after `live-tries` | glide back; `status-warn` outline "Not saved: put back" | jump |
| Being generated | placeholder bars (`.sn-lc-shape`), `aria-busy`; fill with `live-fade-in`; failed after `live-stall` | no fade |
| Removed | grey, inert, then fade; neighbours glide | jump |

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
