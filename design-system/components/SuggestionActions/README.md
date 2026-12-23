# SuggestionActions

SuggestionActions shows a suggestion row's actions as up to four icon buttons with tips.

## When to use

- **SUG-001** Every row that repeats down a list (suggestion, crate, library, set-slot and log rows) shall show its actions as icon buttons with a Tooltip that leads with the action's name, at most four visible and the rest in a kebab OverflowMenu; labelled buttons shall be kept for controls shown once (cards shown once, toolbars, forms and dialog feet). *Review: Suggestion, crate, library, set-slot and log rows show `.sn-sugact` icon actions with Tooltips (at most four) and the rest in a kebab; cards shown once, toolbars, forms and dialog feet use labelled buttons.*
- **SUG-005** An icon action shall act on the press and shall not open a confirmation; an action that changes data shall confirm with a Toast that offers Undo, and an action that cannot be undone shall not be an icon action. *Review: Add to set and Dismiss act at once and show a Toast with Undo; no icon action opens a dialog.*
- **SUG-027** On SetBuilderPage the "Next track" suggestions under the selected slot shall use icon actions beside the slot's three spares, which stay as they are.
- **SUG-030** Suggestion actions inside a review queue shall act on the one current focus item and shall not offer the same actions on a hidden item. *Review: Reviewer checks the queue shows one item and its suggestion actions, then the next item only after this one is decided.*

## Markup

```html
<li class="sn-sugrow">
  <span class="sn-sugrow__track">…TrackCell…</span>
  <span class="sn-sugrow__data">…134 · 9A · Perfect…</span>
  <div class="sn-sugact" role="group" aria-label="Actions for Sammy Virji – If U Need It">
    <span class="sn-sugact__item"><button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-sugact__btn" data-act="add" aria-label="Add Sammy Virji – If U Need It to the set" aria-describedby="s1-add">…plus…</button>
      <span class="sn-tooltip sn-sugact__tip" id="s1-add" role="tooltip" hidden>Add to slot 6 of Peak time Friday, after Overmono – So U Kno.</span></span>
    <span class="sn-sugact__item"><button … data-act="preview" aria-pressed="false" aria-label="Play preview of Sammy Virji – If U Need It" aria-describedby="s1-pv">…play…</button>…</span>
    <span class="sn-sugact__item"><a class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-sugact__btn" href="…" target="_blank" rel="noopener" aria-label="Open Sammy Virji – If U Need It in the graph (opens in a new tab)" aria-describedby="s1-graph">…go icon…</a>…</span>
    <span class="sn-sugact__item"><button … data-act="dismiss" aria-label="Dismiss Sammy Virji – If U Need It" aria-describedby="s1-x">…x…</button>…</span>
  </div>
</li>
```

`SongNodes.suggestionActions(list, { label })` returns the group; `SongNodes.suggestionTips()` once per page.

## Anatomy

- **SUG-002** Icon actions shall sit in one `div.sn-sugact` at the end of the row, each as one `span.sn-sugact__item` holding a `control-sm` (32px) icon control `.sn-btn.sn-btn--sm.sn-btn--icon.sn-btn--quiet.sn-sugact__btn` with a 44px hit area on touch, and its `span.sn-sugact__tip` with `role="tooltip"` and an `id`.
- **SUG-009** A repeated row shall show at most four icon actions, in a fixed order per row type (for suggestions: add to set, preview, open in graph, dismiss), with the rest in the row's kebab.
- **SUG-010** Each icon action shall use the icon the SuggestionActions action table gives for its meaning; a new action shall be added to the table first. *Review: Icons match the table: plus, play or pause, the Graph go icon, x.*
- **SUG-016** A page shall not write rules of its own for the `.sn-sugact` or `.sn-sugrow` classes.
- **SUG-017** `div.sn-sugact` shall be `role="group"` with `aria-label` "Actions for <track>".
- **SUG-018** A suggestion row shall be `li.sn-sugrow` in `ul.sn-sugrow-list` with `__track` (TrackCell), `__data` (BPM, key, CompatibilityBadge) and then the actions.
- **SUG-019** A page shall build icon actions with `SongNodes.suggestionActions` and call `SongNodes.suggestionTips()` once.

## Actions

| Action | `data-act` | Icon | Feedback |
|---|---|---|---|
| Add to set | `add` | `plus` | `Toast` with Undo; button turns done |
| Preview | `preview` | `play` / `pause` | toggle (`aria-pressed`) |
| Open in graph | link | Graph go icon | new tab |
| Dismiss | `dismiss` | `x` | `Toast` with Undo |

## States

| State | Markup | Look |
|---|---|---|
| Ready | none | `fg-2`, quiet |
| Playing | `aria-pressed="true"`, `pause` | filled `fg` on `bg` |
| Queued | `data-state="queued"` | `fg-3` dot top right |
| Not available | `data-state="unavailable"`, `aria-disabled="true"` | `opacity-disabled` |
| Done | `data-state="done"`, `circle-check` | `status-ok` |

- **SUG-007** An action that cannot be taken shall stay in its place with `aria-disabled="true"` and `data-state="unavailable"`, keep its focus stop, and give the reason in its tip, starting "Not available:"; a press on it shall open the tip.
- **SUG-008** A done action shall show circle-check in status-ok with data-state="done" and a tip that says what was done, when, and where to reverse it; a queued action shall carry data-state="queued", an fg-3 dot and a tip that says it is waiting and will not be lost.
- **SUG-011** The preview action shall be a toggle with `aria-pressed` that plays through the same shared player as MiniAudioPreview, so only one preview plays at a time; with no clip it shall be not available.
- **SUG-012** The open-in-graph action shall be a link drawn with the Graph module's go icon that opens the graph centred on the row's track (`?track=`) in a new tab, and its name shall say so.
- **SUG-020** A ready action shall be `fg-2` quiet; a playing preview shall be filled `fg` on `bg` with the tip "Pause the preview."; an unavailable action shall be dimmed to `opacity-disabled`.
- **SUG-021** A press on a done icon action shall open its tip and do nothing else.
- **SUG-022** A suggestion row whose add is done shall take `data-state="done"` with a `sunk` fill.
- **SUG-028** On TrackDetailPage "Plays well after this" Add shall target the open set's next free slot and be not available with "Not available: open a set in the set builder first." when no set is open.
- **SUG-029** Add to set on a suggestion shall add the track to the slot the suggestion was made for and show a Toast "Added <track> to slot N" with Undo.

## Content

- **SUG-003** An icon action shall carry an `aria-label` that gives the action and the track, and `aria-describedby` naming its tip; it shall not carry a `title` attribute.
- **SUG-004** An icon action's tip shall say exactly what a press will change, in the row's own figures (slot, set, time), as plain text of 40 words or fewer. *Review: Each ready tip names the slot or set it changes and holds no link or button.*
- **SUG-023** A done or queued icon action's accessible name shall say so, for example "<track> is in slot N".

## Responsive

- **SUG-025** Under 768px BPM, key and fit shall move under the track with actions staying at the right, and the tip shall draw at the bottom of the screen full width inside the gutter.
- **SUG-026** At 768px and wider an icon action's tip shall be drawn fixed under its button with right edges in line, flipping above near the bottom of the window.

## Behaviour

- **SUG-006** An icon action's tip shall open after 500 ms of hover, at once on keyboard focus and on a long press on a touch screen; a tap shall act without opening the tip, Escape shall close it, and a page shall not write a handler of its own for it.
- **SUG-013** After an add, focus shall stay on the same action; after a dismiss, focus shall go to the first action of the next row, or the previous row, or the list's heading when no row is left; Undo shall return focus to the action it reversed. *Review: Keyboard through add, dismiss and Undo: focus is never lost to the page body.*
- **SUG-014** A failed icon action shall not be reported in a toast; the row shall show an InlineMessage with a way to try again. *Review: Force an add to fail: an InlineMessage appears on the row and no toast.*
- **SUG-024** Only one suggestion tip shall be open at a time, and Escape shall close it leaving focus where it is.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
