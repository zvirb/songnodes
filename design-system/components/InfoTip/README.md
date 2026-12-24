# InfoTip

InfoTip is an info button holding explanatory notice words in a tooltip or panel.

## When to use

- **FBK-085** Anything the person must act on or must not miss shall never be an InfoTip and shall stay as visible text, an InlineMessage or a Banner: a warning, an error, a clash, a locked slot's reason, a state or error line inside a dialog or side sheet, the consequence line of a ConfirmDialog, anything with role="alert", an ErrorState, a stalled StagedProgress step, a Toast, StatusPill, FreshnessStamp, count, CompatibilityBadge word, one-line page or section subtitle, skeleton, field error, a Connect or Choose folder prompt that is the page's only action, text already inside a closed Disclosure (which stays there), and anything needed to avoid a mistake in the booth. *Review: No InfoTip in a dialog holds a state, an error, a conflict or a consequence.*
- **FBK-088** A legend or key whose marks are colour, shape or position without a word (Camelot key colours, energy tiers, the graph legend, a heatmap scale) shall stay on the page, on phones folded behind a "Legend" button at most; a key that only says what the words already written on every item mean may be an InfoTip. *Review: No colour, shape or position key is reachable only through an InfoTip.*
- **FBK-090** Text a person reads once and then knows (a caveat that always holds, or method text on how a figure is worked out or how a set is built) shall be an InfoTip after the SectionHeading title, column header, FigureTile label or figure it explains; method text longer than 40 words shall be the InfoTip's panel form, moved verbatim, and never an open block or a section of its own. *Review: No explanatory block longer than 40 words is shown open on the page.*

## Format

- **FBK-084** An InfoTip button shall carry no `title` attribute and no separate Tooltip; its tooltip form shall open after 500 ms of mouse hover and at once on keyboard focus and on a tap.
- **FBK-086** An InfoTip panel inside a heading shall be built from `span` elements only, with a paragraph as `.sn-infotip__p` and a short closing line as `span.sn-infotip__note` in `fg-3`; bold moved verbatim shall stay inline in its line.
- **FBK-087** A subject that has no heading or label of its own shall be named in a `p.sn-infotip-line` that holds the subject's words and then its InfoTip.
- **FBK-153** The InfoTip button (.sn-infotip__btn) shall be a 24px square (space-6) with a 44px (touch-min) hit area on touch, holding the 16px Lucide info icon in fg-2 with no border at rest.
- **FBK-154** On hover or open the InfoTip button shall take `surface-1`, a `line-strong` edge and `fg`.
- **FBK-155** In InfoTip, the tooltip form shall use the Tooltip look (`fg` ground, `bg` text, `radius-chip`, `shadow-2`, `z-tooltip`), be at most 16rem wide, sit under the button left-aligned, and flip above or right-aligned when it would leave the viewport.
- **FBK-156** In InfoTip, a hover-opened tip shall not open if the pointer leaves within 500 ms, and Escape during the wait shall cancel the open.
- **FBK-157** In InfoTip, a tip opened by hover or focus shall stay open until the pointer or focus leaves and hide 300 ms after, so the pointer can cross onto it; a tap or click shall pin it until a second tap, a tap outside or Escape.
- **FBK-158** Only one InfoTip shall be open on a page at a time.
- **FBK-159** In InfoTip, the panel form shall use the Popover look (`surface-1`, `line`, `radius-card`, `shadow-2`, `z-popover`), be at most 24rem wide, scroll inside after 60% of the screen height, and have a head with the old block's title or "About …" and an `x` Close button.
- **FBK-160** In InfoTip, the panel form shall open on click, tap, Enter or Space only and never on hover; on open focus shall go to Close, and Escape, Close or a click outside shall close it and return focus to the button.

## Words

- **WRT-117** An InfoTip button's name shall name the subject ("About the energy tiers", "How rotation is worked out") and shall never be "Info" or "Help" alone.
- **WRT-118** The words of an InfoTip shall be moved verbatim from the notice it replaces; only a printed file or folder path shall be taken out. *Review: Each tip's text equals the old notice text.*

## Behaviour

- **FBK-167** A page shall call `SongNodes.infoTips()` once, build InfoTips with `SongNodes.infoTip(...)` or the React `InfoTip`, and the React shell shall call `infoTips()` once.

## Accessibility

- **FBK-161** In InfoTip, the panel form shall be `role="dialog"` named by its head, and the tooltip form's words shall reach a screen reader through `aria-describedby` whenever the button has focus.

## Tooltip form

```html
<span class="sn-infotip"><button type="button" class="sn-infotip__btn" aria-label="About the energy tiers" aria-expanded="false" aria-controls="tip-tiers" aria-describedby="tip-tiers"><svg class="sn-icon">…info…</svg></button><span class="sn-tooltip sn-infotip__tip" id="tip-tiers" role="tooltip" hidden>Low is 1–4, building 5–7, high 8–10, on Mixed In Key's scale.</span></span>
```

## Panel form

```html
<span class="sn-infotip"><button type="button" class="sn-infotip__btn" aria-label="How the set is built" aria-expanded="false" aria-controls="tip-build" aria-haspopup="dialog">…info…</button><span class="sn-popover sn-infotip__panel" id="tip-build" role="dialog" aria-label="How the set is built" hidden><span class="sn-popover__head"><b class="sn-popover__title">How the set is built</b><button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-infotip__close" aria-label="Close">…x…</button></span><ol><li>…</li></ol></span></span>
```

## Inside a heading

```html
<h2 class="sn-title title-s"><span class="sn-lead">Graph stats:</span> Link strength<span class="sn-infotip">…button…<span class="sn-popover sn-infotip__panel" role="dialog" aria-label="How link strength is worked out" hidden>…head…
  <span class="sn-infotip__p">Link strength counts how often two tracks are played one after the other in the setlists SongNodes has read.</span>
  <ol><li><b>Very strong</b>: at or above the top cut.</li>…</ol>
  <span class="sn-infotip__note">Cuts are worked out on each weekly run.</span></span></span></h2>
```

## Subject with no heading

```html
<p class="sn-infotip-line">Mix-in point<span class="sn-infotip">…</span></p>
```

## Helpers

`SongNodes.infoTips()` once per page; `SongNodes.infoTip({ id, about, text })` or `SongNodes.infoTip({ id, about, panel: { title, html } })` returns the markup; React `InfoTip` renders the same markup.

## What moves into an InfoTip

| Notice | Becomes |
|---|---|
| Subtitle longer than one line | One-line subtitle (or none) + InfoTip after the page title |
| `SectionHeading` caveat (method, column meaning, data source) | InfoTip after the section title or column header |
| Field help (`.sn-field__help`) | InfoTip after the field's label |
| Caveat on a figure | InfoTip after the figure's label (warn `Banner` / `InlineMessage` if the person must act) |
| Method block shown open | Panel form after the heading it serves |
| `EmptyState` with steps | Partial: fact and button stay, steps move |
| Free-standing instruction sentence | InfoTip after the list's heading |

## Inside a dialog or side sheet

- **FBK-083** In a `Dialog`, `ConfirmDialog` or `SideSheet` an InfoTip shall go after the title; while a tip is open the first Escape shall close the tip and the second shall close the dialog or sheet.
- **FBK-089** An InfoTip inside a `Dialog` or `SideSheet` shall open inside that box, and its panel form shall scroll inside itself after 60% of the viewport height.

## Escape

- **A11Y-109** The InfoTip Escape handler shall run in the capture phase and shall consume the key (prevent the default and stop propagation), so one press closes one layer.
- **FBK-082** Escape on an InfoTip opened by hover shall close it, and it shall stay closed until the pointer has left the InfoTip; focus shall return to the button only when focus was inside the InfoTip.

## Responsive

- **FBK-162** In InfoTip, under 768px a tap shall open either form fixed at the bottom of the screen, full width inside the 16px gutter and above the safe-area inset.

## Placement

- **FBK-163** An InfoTip shall go straight after the words it explains, on their line, with a `space-1` gap.
- **FBK-164** An InfoTip shall never be inside a button, link, summary or label element; it shall go straight after it.
- **FBK-165** There shall be at most one InfoTip per heading, label or item; two notices about one thing shall join in one tip in their original order.
- **FBK-166** The InfoTip button shall sit on the text's centre line and never change a row's height.

## One hover, one box

- **FBK-230** One hover shall show one box: a control with its own tip (an InfoTip or CardFlag button, an icon action, a Tooltip trigger), a chart read-out or a hover card shall carry no `title`, hold no SVG `<title>`, sit inside no element with a `title` and inside no other tip; its short name shall stay in `aria-label`.
- **FBK-231** `SongNodes.oneBox` shall take a `title` left on an InfoTip, CardFlag or icon-action button off on its first hover or keyboard focus, put words the tip lacks at the start of the tip, move the name to `aria-label` when the button has none, and set an empty `title` on the button's wrapper so a title further up shows no box.

## In a scrolling box

- **FBK-232** In a box that cuts or scrolls what it holds (a DataTable's scrolling box), an open InfoTip shall stay whole: at 768px and wider `SongNodes.tipHold` shall hold its tooltip or panel by the window, under its button and between the box's left and right edges, over the box's lower edge when it must be, moving with its button, and the box shall never scroll for it.
- **FBK-233** An open short InfoTip shall stay between the left and right edges of its Card or page column (`.sn-page__cols`), also when that box cuts nothing, and shall never make its table wider: at 768px and wider `SongNodes.tipHold` shall hold a tip that would run past them by the window, under its button and between those edges; a tip wider than its box shall stay inside the screen, and a tip in a Dialog or SideSheet is kept by FBK-089.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
