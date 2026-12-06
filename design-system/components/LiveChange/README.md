# LiveChange

How a list, set or table changes on its own without losing the person's place.

## Markup

```html
<table class="sn-table"><tbody id="order">
  <tr data-key="t4" class="sn-lc-remote" title="Moved on Phone · 22:14">
    <td class="sn-lc-host">1<span class="sn-lc-tag remote" aria-hidden="true">Moved on Phone · 22:14</span></td>…</tr>
  <tr data-key="t9" class="sn-lc-gen" aria-busy="true" aria-disabled="true">
    <td><span class="sn-lc-bar w1"></span></td><td><span class="sn-lc-bar w3"></span></td>…</tr>
</tbody></table>
<p class="sn-inline-message sn-lc-said" data-status="warn" role="alert">Couldn’t save moving “Sunflower”: it is back in slot 1. <button class="sn-btn sn-btn--sm sn-inline-message__action">Try again</button></p>
<p class="sn-lc-say sn-sr" aria-live="polite"></p>
```

## Behaviour

- **LIV-029** A move from this device whose waiting border or tag was shown shall carry the tag "Saved" with a `check` icon in `fg-2` for `live-mark-hold` when the server confirms it; a move confirmed within `live-pending-after` shall show nothing.
- **LIV-030** A change that arrives during a glide shall finish the running glide at once and start from there; changes shall never queue behind a glide. *Review: Send a second remote move 100 ms into a 400 ms glide: the first glide ends at its final place at once and the second starts from there; total time ≤ one glide.*
- **LIV-031** The page shall lay out the final state first and play the glide over it as a transform after layout, so scroll anchoring has already kept the reader's place and data never waits on motion. *Review: During a remote insert above the reader the reader's row moves 0 px, and the new data is in the DOM before the first animation frame.*

## `SongNodes.live`

| Call | Use |
|---|---|
| `remote(list, mutate, [{key, on, at}], {onQueued})` | change from another device (`on`) or the weekly run (`by: "weekly run"`); waits while the list is in use; `onQueued(n, apply)` |
| `send(list, key, save, back, {words, retry})` | after my move: Saving, tries, saved or put back; returns a promise that rejects when put back |
| `generating(list, insert, {key, label})` / `filled(el, fill, {label})` | item still being made; filled in place |
| `remove(list, key, {on, at, label})` | grey, inert, fade, close gap |
| `limits` | the `live-*` token values |

## `live-*` tokens

| Token | Value |
|---|---|
| `live-pending-after` | 1000ms |
| `live-tries` | 5 |
| `live-try-timeout` | 10000ms |
| `live-stall` | 60000ms |
| `live-glide-short` / `-mid` / `-max` | 150 / 240 / 400ms |
| `live-glide-limit` | 12 |
| `live-mark-hold` | 4000ms |
| `live-mark-w` | 2px |
| `live-fade-in` / `live-fade-out` | 160 / 120ms |
| `live-ease` | cubic-bezier(0.2, 0, 0.38, 0.9) |

## Scope

- **LIV-001** Only five changes shall move on their own in a list, set or table: an item changed on another device or by the weekly run, a move from this device waiting on the server or put back, an item being generated, a removed item, and the neighbours closing or opening the gap. *Review: Review finds no other self-moving change.*
- **LIV-002** A page shall draw these changes with `SongNodes.live` and the `.sn-lc-*` classes and shall not write its own move, placeholder or removal animation.
- **LIV-023** LiveChange shall not be used for the person's own drag, for numbers changing in place, or for page-wide problems. *Review: Reviewer checks LiveChange is used only for remote, pending, generating and removed items.*
- **LIV-024** Every item in a LiveChange list shall carry `data-key`.

## Remote changes

- **LIV-003** A change from another device or the weekly run shall not move an item while the person is pointing at, focused in or dragging the list; it shall wait and the page shall offer it as "N changes – Show".
- **LIV-004** An item moved elsewhere shall glide from where it was and carry a `live-mark-w` `status-info` outline and a tag naming where and when ("Moved on Phone · 22:14", "Re-ordered by weekly run · 03:00").
- **LIV-005** The outline and tag shall stay `live-mark-hold` once the item is on screen and the person has touched the page since the change, then fade over `live-glide-max`. *Review: Marker timing matches the tokens in `SN_LIVE.limits`.*
- **LIV-027** LiveChange tags shall name a device or the weekly run, never a person.

## My moves

- **LIV-006** A move from this device shall stay where the person put it while it is sent; after `live-pending-after` unconfirmed it shall carry a still dashed `status-info` border and the tag "Saving".
- **LIV-007** A failed send shall be tried `live-tries` times in all, each given `live-try-timeout`, with exponential backoff and equal jitter between tries, and the tag shall count the tries.
- **LIV-008** After the last failed try the item shall glide back to where the server has it, carry a `status-warn` outline and "Not saved: put back", and a warn-tone InlineMessage with `role="alert"` and **Try again**, placed straight after the list, shall say what was not saved and where the item is now ("Couldn’t save moving “Sunflower”: it is back in slot 1."); never a warning toast.
- **LIV-009** A move that does not save shall never be lost silently and never be left in a place the server does not hold. *Review: After the put-back the order equals the server's order.*
- **LIV-025** A page shall catch the promise returned by `SongNodes.live.send`, which rejects when the move is put back.
- **LIV-026** The `live-pending-after` token shall be 1000ms, `live-tries` 5, `live-try-timeout` 10000ms and `live-stall` 60000ms.

## Generating items

- **LIV-010** An item that has landed and is still being generated (an imported track being analysed, a set slot being filled) shall show as still placeholder bars in its own shape and height, `aria-busy`, taking no input until filled.
- **LIV-011** A filled placeholder shall take its content in place with a `live-fade-in` fade and the live region shall say "<what> ready".
- **LIV-012** A placeholder not filled within `live-stall` shall become a failed item with the reason in `status-bad`, **Try again** and **Remove**.
- **LIV-021** When the content of a generating item is known, its placeholder shall hold that content invisibly (`.sn-lc-shape`) so it is exactly as tall as the item it becomes at every width; plain bars only for content of unknown length.

## Removed items

- **LIV-013** A removed item shall first grey in place and become inert: a removal on this device for its Undo window, a removal elsewhere until the person is back at the page; then it shall fade and its neighbours glide into the gap.

## Motion

- **LIV-014** Gliding items shall move by `transform` and `opacity` only, for `live-glide-short`, `live-glide-mid` or `live-glide-max` by distance on `live-ease`, and only while on screen.
- **LIV-015** When one update would glide more than `live-glide-limit` (12) items on screen, nothing shall glide and each changed item shall carry its marker.
- **LIV-016** Under reduced motion (the device setting without Full motion, or Preferences › Reduce motion) nothing shall glide or fade; Preferences › Full motion shall keep motion on whatever the device setting.
- **LIV-017** Placeholder bars and the waiting border shall stand still in every motion setting; text, not motion, says that work is happening.

## Accessibility and print

- **A11Y-166** LiveChange tags shall be `aria-hidden` and repeated in the item's `title`.
- **LIV-018** The page shall carry one polite live region (`p.sn-lc-say.sn-sr`) and the changes of one update shall be said once, together.
- **LIV-019** Colour shall never be the only cue: every marker shall have its tag, its `title` and its announcement. *Review: Greyscale screenshot still shows tag words.*
- **LIV-020** Print shall show the final state only: no tag, no outline and no removed item.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
