# CardFlag

CardFlag is an icon-only InfoTip button for one generated line on a row.

## When to use

- **CFL-007** A state (locked, now playing, the TIDAL send state, rotation) shall stay its own mark and shall not be drawn as a flag. *Review: No flag repeats a state already shown by a lock button, the Now marker, a StatusPill or a CategoryTag.*
- **CFL-013** A generated line on a track row, set slot or set card shall be a card flag; it shall not be a CategoryTag or a text line such as `.sn-track-cell__flag`. *Review: No page draws "Check energy" or a like line as text or as a tag.*
- **CFL-016** The transition flags (Key clash, BPM jump, Energy jump) shall be used only where no TransitionNote is drawn between the two tracks, and shall sit on the later slot. *Review: A SetSlot list with TransitionNote strips carries no transition flag.*
- **CFL-021** A card flag shall not be used for a page-wide fact, a field error or anything in a PrintSheet; a page-wide fact shall be a warn Banner or InlineMessage. *Review: Review flags for page-wide facts and field errors.*
- **CFL-022** A card flag shall be removed when its cause is fixed, the set is rebuilt or the next weekly run arrives.
- **CFL-031** On TrackDetailPage the generated lines shall be shown in full as InlineMessages and not as card flags.

## Markup

```html
<span class="sn-cflags" role="group" aria-label="Flags for Fred again.. – Delilah (pull me out of this)">
  <span class="sn-infotip sn-cflag" data-tone="warn" data-flag="no-key">
    <button type="button" class="sn-infotip__btn sn-cflag__btn" aria-label="No key" aria-expanded="false" aria-controls="cf-t3-key" aria-describedby="cf-t3-key">…piano…</button>
    <span class="sn-tooltip sn-infotip__tip sn-cflag__tip" id="cf-t3-key" role="tooltip" hidden>
      <b class="sn-cflag__head">No key</b><span class="sn-cflag__line">No key yet, so transitions into and out of this track show “key ?”.</span>
      <span class="sn-cflag__src">…SongNodes.sourceLink: Add the key in Key & mood…</span></span>
  </span>
  <!-- several lines under one flag: a count after the icon, the lines in an ordered list -->
  <span class="sn-infotip sn-cflag" data-tone="warn" data-flag="duplicate">
    <button type="button" class="sn-infotip__btn sn-cflag__btn sn-cflag__btn--n" aria-label="Twice in this set, 2" …>…copy…<span class="sn-cflag__n">2</span></button>
    <span class="sn-tooltip sn-infotip__tip sn-cflag__tip" id="…" role="tooltip" hidden><b class="sn-cflag__head">Twice in this set</b><ol><li>Also in slot 2.</li><li>Also in slot 11.</li></ol>…source link…</span>
  </span>
  <!-- a bad flag keeps its words beside the icon -->
  <span class="sn-infotip sn-cflag sn-cflag--words" data-tone="bad" data-flag="key-clash">
    <button type="button" class="sn-infotip__btn sn-cflag__btn" aria-label="Key clash" …>…piano…<span class="sn-cflag__w">Key clash</span></button>…
  </span>
</span>
```

## Anatomy

- **CFL-001** A card flag shall be an icon-only InfoTip button (`.sn-infotip__btn.sn-cflag__btn`) inside `span.sn-infotip.sn-cflag`, in its tone's colour with no border at rest, and there shall be one flag for each generated line.
- **CFL-005** When one flag stands for several lines, a count shall follow the icon (`.sn-cflag__n`) and the tip shall list the lines in order in an ordered list.
- **CFL-006** Flags shall sit in one .sn-cflags row in the group order Set, Transition, Track, Service and shall never be capped or hidden; the row shall wrap by whole lines in a Flags cell, and inside a TrackCell it shall not wrap and the mix name shall shorten first.
- **CFL-015** In a DataTable, a row's flags shall sit in one Flags cell (`td.sn-cflags-cell`); the row's TrackCell shall then carry no flags and no other cell shall repeat a flag's words.
- **CFL-017** On a SetCard one flag shall stand for every line of its kind in the set, with the count, and each line in its tip shall name its slot. *Review: A SetCard shows at most one flag per `data-flag` value.*
- **CFL-023** A page shall build flags with `SongNodes.cardFlags` or `SongNodes.cardFlag` from `SongNodes.CARD_FLAGS` and shall call `SongNodes.infoTips()` once for their behaviour.
- **CFL-024** On a TrackCell the card flag row shall sit at the end of the second line (`.sn-track-cell__meta`), after the duration.
- **CFL-025** On a SetCard the flag row shall be its own `__meta` line under the stats, before the TIDAL pill.

## Flag table

| Group | Flag (`data-flag`) | Icon | Meaning (button name, tip head) | Tone | Tip words | Source link |
|---|---|---|---|---|---|---|
| Set | `duplicate` | `copy` | Twice in this set | warn | Also in slot {other}. | "Go to slot {other}" (this page) |
| Set | `locked-off-target` | `lock` | Locked off target | warn | Locked at energy {energy}; the shape asks for {target} here. A rebuild fills around it. | "Unlock slot {slot}" (this page) |
| Transition | `key-clash` | `piano` | Key clash | bad, words kept | {from} to {to} after slot {prev}: these keys clash. | "Change slot {slot} in the set builder" |
| Transition | `bpm-jump` | `timer` | BPM jump | bad, words kept | {from} to {to} BPM after slot {prev}: a gap of {gap}, more than 8. | "Change slot {slot} in the set builder" |
| Transition | `energy-jump` | `gauge` | Energy jump | bad, words kept | {step} after slot {prev}. ({step} is the `SongNodes.energyStep` label: "energy +3: too steep, step up one at a time") | "Change slot {slot} in the set builder" |
| Track | `no-key` | `piano` | No key | warn | No key yet, so transitions into and out of this track show “key ?”. | "Add the key in Key & mood" |
| Track | `no-bpm` | `timer` | No BPM | warn | No BPM yet, so transitions into and out of this track show “BPM ?”. | "Add the BPM in track detail" |
| Track | `check-energy` | `flag` | Check energy | warn | Energy {energy} is an estimate from BPM and source. | "Set the energy in Key & mood" |
| Track | `check-match` | `clipboard-check` | Check {service} match | info | Matched to {service} by name only. | "Review the match in Sources" (optional) |
| Track | `analysis-pending` | `audio-waveform` | Analysis pending | info | Waiting for the weekly run on {date} to work out key, BPM and energy. | none: nothing to change |
| Service | `not-on-service` | `plug` | Not on {service} | warn | Not available on {service}, so the weekly run leaves it out of the playlist. | "Match it by hand in track detail" |

## Content

- **CFL-002** A flag's tip shall hold the flag's meaning in bold and then the line's words verbatim, and shall open and close as an InfoTip tooltip; a flag shall not open a panel. *Review: The tip text equals the flag table's words with its figures filled in; hover, focus and tap behave as InfoTip.*
- **CFL-010** The tip of a `warn` or `bad` flag shall end with its source link, written with `SongNodes.sourceLink`, after the words; the source link shall be the only link in a tip.
- **CFL-019** A flag's tip shall hold 40 words or fewer; a longer finding should be an InlineMessage on the detail page. *Review: Count the words of each tip.*
- **CFL-027** An info flag shall carry a source link only where there is something to change. *Review: Review info flags: analysis-pending has no link; check-match may.*
- **CFL-030** Flag tip dates shall read "Sat 14 Nov 2026", keys shall be Camelot codes and "TIDAL" shall be in capitals.

## Accessibility

- **CFL-011** A flag button's `aria-label` shall be the flag's meaning (with its count), shall not be "Flag", "Info" or "Warning" alone, and the button shall not carry a `title` attribute.
- **CFL-012** A flag button shall name its tip with `aria-describedby` and `aria-controls`, and that tip shall be a `.sn-cflag__tip` with `role="tooltip"` in the same `.sn-cflag`.
- **CFL-020** With a flag's tip open, Tab shall reach its source link, and Escape shall close the tip and return focus to the flag.
- **CFL-028** The flag row shall be `role="group"` with an `aria-label` naming its track, slot or set.

## Decision flag

Ported from Bean Alliance in 2.2.0 (19 Dec 2026). A flag whose choice only a person can make, on this page, takes `ask: true`: a still edge in its tone and a glyph that fades slowly and returns, all in step, until the choice is saved. It is the one blink the system allows (MOT-090).

```html
<span class="sn-infotip sn-cflag sn-cflag--ask" data-tone="warn" data-flag="duplicate">
  <button type="button" class="sn-infotip__btn sn-cflag__btn" aria-label="Twice in this set" aria-expanded="false" aria-controls="cf-s4-dup" aria-describedby="cf-s4-dup">…copy…</button>
  <span class="sn-tooltip sn-infotip__tip sn-cflag__tip" id="cf-s4-dup" role="tooltip" hidden><b class="sn-cflag__head">Twice in this set</b><span class="sn-cflag__line">Also in slot 11.</span>…source link “Go to slot 11”…</span>
</span>
<!-- SongNodes.cardFlag({ flag: "duplicate", id: "cf-s4-dup", data: { other: 11 }, href: "#slot-11", ask: true }) -->
```

- **CFL-033** A flag shall take `ask: true` (`.sn-cflag--ask`) only while a choice only a person can make is waiting on this page, such as which of two duplicates to keep; it shall go when the choice is saved and return if the choice is undone. *Review: Every --ask flag stands for a choice still open on this page; none for a warning, error, state or late run.*
- **CFL-034** A decision flag shall keep a still 1px edge in its tone's colour while only its glyph fades to 0.25 and back once every `live-ask-cycle` (2 s); no other flag shall loop.
- **CFL-035** Every decision flag on a page shall fade in step, whenever it was drawn or shown again (`SongNodes` restarts each `sn-ask` animation from the page clock).
- **CFL-036** A decision flag shall be still under prefers-reduced-motion and under Reduce motion (`data-motion="reduce"`), and shall not print.

## Print

- **CFL-009** Flags shall not print; a PrintSheet shall carry the words it needs as words.

## API

`SongNodes.cardFlags(list, { label })` returns the row in group order; `SongNodes.cardFlag({ flag, id, data, lines, count, href, words })` returns one flag; `SongNodes.CARD_FLAGS` is the flag table; behaviour is `SongNodes.infoTips()`.

## Placement

| On | Place |
|---|---|
| `TrackCell` | End of the second line (`__meta`), after the duration |
| `DataTable` row | Flags column `td.sn-cflags-cell` |
| `SetSlot` | In the slot's `TrackCell` |
| `SetCard` | Its own `__meta` line under the stats, before the TIDAL pill |

## Classes

`sn-cflags`, `sn-cflag`, `sn-cflag--words`, `sn-cflag__btn`, `sn-cflag__btn--n`, `sn-cflag__n`, `sn-cflag__w`, `sn-cflag__tip`, `sn-cflag__head`, `sn-cflag__line`, `sn-cflag__src`, `td.sn-cflags-cell`; tone in `data-tone`, flag in `data-flag`.

## Flag table and tones

- **CFL-003** Every flag's icon and meaning shall be a row of the CardFlag flag table; a new meaning shall be added to the table before a page uses it. *Review: Each `data-flag` value is a key of `SongNodes.CARD_FLAGS` and its icon matches the table.*
- **CFL-004** A flag's tone shall be `info`, `warn` or `bad` in `data-tone`, drawn in `status-info`, `status-warn` or `status-bad`; colour shall not be the only cue to its meaning.
- **CFL-008** A `bad` flag shall keep its words beside the icon (`.sn-cflag--words`) in every theme; any other flag should be icon only unless a person must read it to avoid a mistake. *Review: Key clash, BPM jump and Energy jump show their words; other flags show the icon alone.*

## States and layout

- **CFL-014** An empty flag row shall add no height, and a flag row shall not push the row's RowActions out of their place.
- **CFL-018** An open flag tip shall not be clipped by its row, table box or list: at 768px and wider it shall be drawn fixed beside its button and follow it on scroll, and under 768px it shall be drawn at the bottom of the screen, full width inside the gutter.
- **CFL-026** On hover, focus or open a flag button shall take the InfoTip button look (`surface-1` fill, `line-strong` edge) and keep its tone colour.
- **CFL-029** Where a phone layout drops the Flags column, the flags shall move to the TrackCell's second line.

## Kinds

- **CFL-037** A track row shall flag a missing key, a missing BPM and a duplicate with the card-flag kinds no-key, no-bpm and duplicate, and a destructive row action shall stay quiet until its confirm step.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
