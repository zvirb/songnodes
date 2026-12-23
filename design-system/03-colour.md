# Colour

Colour tokens for surfaces, text, brand, modules, statuses, charts, now marker and contrast.

## Surface layers

- **COL-003** Token bg shall be #222222 in dark, #f4f4f1 in light and #000000 in booth.
- **COL-004** Token surface-1 shall be #2d2d2d in dark, #ffffff in light and #0f0f0f in booth.
- **COL-005** Token surface-2 shall be #373737 in dark, #ecece8 in light and #1c1c1c in booth.
- **COL-006** Token surface-3 shall be #414141 in dark, #e1e1dc in light and #2a2a2a in booth.
- **COL-007** Token sunk shall be #1b1b1b in dark, #e9e9e5 in light and #000000 in booth.
- **COL-008** Token overlay shall be 55% black in dark, 40% ink in light and 80% black in booth.
- **COL-009** Surfaces shall use bg for the page background; surface-1 for cards, panels, table body, drawer and dialog backgrounds; surface-2 for raised parts inside a panel (table header, hovered row, .sn-seg track); surface-3 for pressed or selected neutral fills, progress track and skeleton base; and sunk for inputs, code wells and the transition strip between set rows.
- **COL-014** The overlay token shall be used for the scrim behind NavDrawer, SideSheet on phones and Dialog.
- **COL-015** Surfaces shall step up one layer at a time: bg, surface-1, surface-2, surface-3.
- **COL-016** surface-1 shall not be placed on surface-2.
- **COL-017** The line token shall be used only for decorative dividers between rows and sections, and edges that define a control (input, chip, secondary button, checkbox) shall use line-strong, which holds 3:1 contrast.

## Text emphasis

- **COL-019** Text shall use fg for primary text, titles and icons; fg-2 for secondary text (metadata lines, supporting table cells, quiet buttons); and fg-3 for tertiary text (the dimmed lead-in of thin–bold titles, captions, column headers).
- **COL-020** The fg token shall hold 4.5:1 contrast on bg, surface-1, surface-2, surface-3 and brand-soft, and 7:1 in booth.
- **COL-022** The fg-2 token shall hold 4.5:1 contrast on bg, surface-1 and surface-2, and 7:1 in booth.
- **COL-024** The fg-3 token shall hold 4.5:1 contrast on bg, surface-1 and surface-2.
- **COL-025** The fg-disabled token shall be used for disabled labels only.
- **COL-026** fg-3 shall not be used on surface-3; fg-2 shall be used there.
- **COL-027** Text emphasis shall be limited to the three levels fg, fg-2 and fg-3 and a fourth level shall not be created by lowering opacity.

## Brand

- **COL-028** Token brand shall be #9b85cb in dark, #6a52a6 in light and #c9b9f0 in booth.
- **COL-029** Brand shall be used only for the wordmark, the one primary button of a view, the focus ring, selection (brand-soft fill, ::selection, checked checkboxes and radio dots, an on Switch) and the current drawer item, and never for status.
- **COL-037** Brand shall not be used for a chart series.
- **COL-038** Brand shall not be used for module identity.
- **COL-039** Brand shall not be used for decorative headers or large fills, and shall be a background behind text only as brand-soft.

## Module colours

- **COL-040** Each of the eight modules (Graph, Library, Set builder, Pathfinder, Key & mood, Sources, Pipeline, Services) shall own one hue for its drawer icon, links that lead to it and their go icons, its tonal cards (.sn-card--tonal inside .sn-m-<key>) and its PageHeader band, exposed as mod-<key> and mod-<key>-bg.
- **COL-041** Graph module tokens shall be #6fa8dc / #22313e in dark, #2b679a / #e5f2fe in light and #acd6fe / #081725 in booth under scope class sn-m-graph.
- **COL-042** Library module tokens shall be #c9a85c / #362e1b in dark, #7d5e01 / #f9efda in light and #e9ce92 / #1d1502 in booth under scope class sn-m-library.
- **COL-043** Set builder module tokens shall be #e08a5f / #3f291e in dark, #9b4816 / #ffece3 in light and #fec1a4 / #250f05 in booth under scope class sn-m-sets.
- **COL-044** Pathfinder module tokens shall be #d27aa8 / #3e2732 in dark, #964070 / #ffe9f3 in light and #feb9db / #240d19 in booth under scope class sn-m-paths.
- **COL-045** Key & mood module tokens shall be #5fb8b0 / #1e3432 in dark, #00736c / #def6f3 in light and #9ce0d9 / #031a18 in booth under scope class sn-m-harmony.
- **COL-046** Sources module tokens shall be #8fbf6b / #27331e in dark, #447214 / #e8f5e0 in light and #b8df9c / #0e1a05 in booth under scope class sn-m-sources.
- **COL-047** Pipeline module tokens shall be #7fa1b3 / #283135 in dark, #46687a / #e7f2f8 in light and #bad6e5 / #0f171c in booth under scope class sn-m-pipeline.
- **COL-048** Services module tokens shall be #a5a07b / #312f26 in dark, #6a6440 / #f2f1e5 in light and #d6d2b4 / #18160d in booth under scope class sn-m-services.
- **COL-049** A module hue shall mean identity only and shall not mean good, bad, new or selected. *Review: Module tokens are not used to signal state.*
- **COL-050** Each page shall be dominated by its own module's hue, and other modules shall appear only as links (text colour) and small LauncherCard icons.
- **COL-051** Inside a tonal card (sn-card sn-card--tonal), every part shall be a shade of the card's module hue (--m-bg fill, --m-line border, --m-ink and --m-muted text, --m-raised chips and secondary buttons), and only status colours (status pills) shall break out.
- **COL-053** Module hues shall not be used as chart series, except to mark a chart that compares modules; otherwise chart-* shall be used. *Review: Chart series colours are chart-* unless chart compares modules.*

## Status vocabulary

| Status | Token | Glyph | Words |
|---|---|---|---|
| ok | `status-ok` | ● | Done, Healthy, OK, Saved, Normal, High confidence |
| fair | `status-fair` | ◐ | Medium confidence, compatible |
| warn | `status-warn` | ▲ | Degraded, Partly done, Cooling down, Testing, Low confidence, Stale |
| bad | `status-bad` | ✕ | Failed, Error, Timed out, Down, Critical, Paused after errors |
| info | `status-info` (grey) | i | Neutral notes |
| running | `fg` on `surface-3` | ↻ | Running, Processing, In progress, Saving… |
| idle | `fg-3`, outlined | – | Queued, Idle, Off, Skipped, Cancelled, Not tested, Not set up |

- **COL-054** Every raw backend status enum shall be mapped to a status through SongNodes.status(raw), and the raw value shall never be printed.
- **COL-055** Status colours (status-ok, fair, warn, bad, info) shall only ever mean state and shall always be paired with a glyph and a word in every theme, booth included.
- **COL-056** Status ok shall use token status-ok, glyph ● and words Done, Healthy, OK, Saved, Normal, High confidence; the SaveMark's passing "Saved" mark is not a status and keeps an fg-2 tick.
- **COL-057** Status fair shall use token status-fair, glyph ◐ and words Medium confidence, compatible.
- **COL-058** Status warn shall use token status-warn, glyph ▲ and words Degraded, Partly done, Cooling down, Testing, Low confidence, Stale.
- **COL-059** Status bad shall use token status-bad, glyph ✕ and words Failed, Error, Timed out, Down, Critical, Paused after errors.
- **COL-060** Status info shall use token status-info (grey), glyph i and neutral notes, and shall not be blue.
- **COL-061** Status running shall use fg on surface-3, glyph ↻ and words Running, Processing, In progress, Saving….
- **COL-062** Status idle shall use fg-3 outlined, glyph – and words Queued, Idle, Off, Skipped, Cancelled, Not tested, Not set up.
- **COL-063** Booth status colours shall use the same traffic-light hues as dark (green ok, amber warn, red bad) lifted to 7:1 on black.

## Domain statuses

- **COL-064** Transition compatibility shall map perfect ●, compatible ◐, possible ○ and clash ✕ to compat-* tokens with their words, shown via CompatibilityBadge and TransitionNote, and no other compatibility palette shall be used.
- **COL-065** Energy check shall map a step of +1, a hold or a drop of 2–4 to perfect, a single −1 to compatible, a second −1 in a row to possible, and a rise of +2 or more or a drop of 5 or more to clash, via SongNodes.energyStep, shown in TransitionNote.
- **COL-069** Scraper circuit shall map closed to ok 'Normal', half_open to warn 'Testing' and open to bad 'Paused after errors', shown in StatusPill.
- **COL-070** Proxy health shall map healthy to ok, degraded to warn, failed to bad and untested to idle, shown in StatusPill.
- **COL-071** Validation severity shall map error to bad, warning to warn "Warning" and info to info "Note", shown in StatusPill.

## Categories

- **COL-074** Genres, pillars, sources, shows, tags, rotation and edge types shall be shown as neutral CategoryTag (.sn-tag.sn-category-tag: radius-chip, surface-2 fill, fg-2 text).
- **COL-076** Categories shall not be coloured with a status or module token.

## Flag tint

- **COL-078** flag-bg shall be the only tint for 'look at this row' (needs an energy check, duplicate, stale).
- **COL-081** Flagging shall not use status-*-bg.

## Chart palette

| Token | Dark (and booth) | Light |
|---|---|---|
| `chart-1` | #56b4e9 | #0072b2 |
| `chart-2` | #e69f00 | #b36b00 |
| `chart-3` | #3fc29a | #007a5a |
| `chart-4` | #cc79a7 | #b0477f |
| `chart-5` | #e8d95a | #8a7d00 |
| `chart-6` | #5aa0e0 | #005a8c |
| `chart-7` | #f08a4b | #b34700 |
| `chart-8` | #999999 | #6b6b6b |

## Chart palettes

- **COL-082** Categorical chart colours shall be chart-1 to chart-8 in order, based on the Okabe-Ito palette (sky blue, orange, bluish green, reddish purple, yellow, blue, vermilion, grey).
- **COL-083** Charts with more than 8 categories shall show the top 7 and group the tail as 'Other' in chart-8 (grey).
- **COL-084** chart-1 to chart-8 shall be #56b4e9, #e69f00, #3fc29a, #cc79a7, #e8d95a, #5aa0e0, #f08a4b, #999999 in dark and #0072b2, #b36b00, #007a5a, #b0477f, #8a7d00, #005a8c, #b34700, #6b6b6b in light.
- **COL-085** Booth chart colours shall use the dark values.
- **COL-086** Light chart values shall hold 3:1 contrast on white for lines and labels.
- **COL-087** Chart colours shall be assigned to an entity and not to a rank, and the order shall be fixed. *Review: Same entity gets same chart-N across charts.*
- **COL-088** Chart series shall be labelled directly at the line end when there are 3 or fewer and named in a legend row above the plot when there are more than 3, so colour is never the only cue.
- **COL-089** Ordered classes (energy, tiers) shall use energy-1 to energy-10.
- **COL-090** A count ramp (Heatmap) shall be a single-hue ramp from surface-2 to chart-1, other ordered data shall use one chart-* at stepped opacity, and a rainbow shall not be used. *Review: Ramp is one hue with varying opacity.*
- **COL-092** Reference lines (target wave, average, threshold) shall use chart-ref, 1px dashed with dash array 5 4, labelled in words in fg-2 at 11px.
- **COL-093** Charts shall draw horizontal grid lines only, 1px solid `chart-grid`, with no vertical grid and no chart border, and axis text shall use `chart-axis`.
- **COL-094** Charts shall have no background other than the surface they sit on.

## Now marker

- **COL-096** The now marker shall indicate now playing, the current slot, the running step of a StagedProgress or the current time only. *Review: --now used only for now-playing/current slot/current time.*
- **COL-098** A now marker on a ChartFrame shall be a 2px amber now line with a "Now" tag, and on a Sparkline a 1px amber now tick without a tag.
- **COL-099** The now-playing graph node shall have a 3px amber now ring at r + 4 and a 30×14 "Now" tag above it (now fill, on-brand 700 text), with one now-playing node at a time; its ring shall pulse (scale 1 to 1.9 and fade over 1.8 s, looping) while motion is on and stay still under reduced motion unless Motion is set to full.
- **COL-100** The now marker shall be the amber now token and shall not be used for selection; selection shall stay brand lavender, so now is never confused with selected.
- **COL-101** The now token shall never appear without the word "Now" or "Today", a time label, or the running step's own state words beside it, except the Sparkline now tick, whose meaning is in the sparkline's accessible text.

## Simulated data

- **COL-102** Simulated (proposed but not real) data shall be hatched in the sim token, as a 45° hatch of 1px `--sim` lines every 6px at 45% opacity, and labelled "Preview" in the chart or slot.
- **COL-103** The sim hatch shall be removed as soon as the data is saved.

## Token naming

- **COL-104** Neutral tokens shall be named <role>[-<variant>] (e.g. surface-2, fg-3).
- **COL-105** Module tokens shall be named mod-<module>[-bg|-raised|-line|-ink|-muted] and on-mod-<module>.
- **COL-106** Status tokens shall be named status-<state>[-bg] and on-status-bad.
- **COL-107** Compatibility, energy, key and chart tokens shall be named compat-<level>, energy-<1–10>, key-<n><a|b>, chart-<n> and chart-grid|axis|ref.
- **COL-108** Service tokens shall be named svc-<service> and on-svc-<service>.
- **COL-109** Tokens prefixed on-* shall always be used for text on that fill.

## Contrast

- **COL-110** Body text (fg, fg-2, fg-3, link, mod-*, status-*) shall hold 4.5:1 on its listed grounds, and `status-info`, `status-warn` and `status-bad` shall hold 4.5:1 on `bg`, `surface-1`, `surface-2` and `sunk` in dark, light and booth.
- **COL-111** In booth, fg, fg-2, fg-3, mod-* and mod-*-ink shall hold 7:1 on their grounds.
- **COL-112** on-brand on brand, on-mod-* on mod-*, and on-status-bad on status-bad shall hold 4.5:1 in all themes.
- **COL-113** Control edges line-strong, the focus ring brand and key dots on surface-1 shall hold 3:1.
- **COL-114** mod-*-line on mod-*-bg shall hold 1.4:1 as a decorative edge.
- **COL-116** A failing contrast pair in the generator contrast report shall block the change, and nothing shall ship with one.
- **COL-117** Only colour pairs listed in the token usage notes (tokens.json) shall be used.
- **COL-118** A new colour pair shall be added to the generator before it is used. *Review: New pair has a line in source/build_tokens.py before use.*
- **COL-167** Control borders shall meet 3:1 non-text contrast. line-strong against bg, surface-1 and surface-2 shall do so in Dark, Light and Booth.

## Surface tokens

| Token | Dark | Light | Booth | Use |
|---|---|---|---|---|
| `bg` | #222222 | #f4f4f1 | #000000 | Page background |
| `surface-1` | #2d2d2d | #ffffff | #0f0f0f | Cards, panels, table body, drawer, dialog |
| `surface-2` | #373737 | #ecece8 | #1c1c1c | Table header, hovered row, `.sn-seg` track |
| `surface-3` | #414141 | #e1e1dc | #2a2a2a | Pressed/selected neutral fills, progress track, skeleton base |
| `sunk` | #1b1b1b | #e9e9e5 | #000000 | Inputs, code wells, transition strip |
| `overlay` | 55% black | 40% ink | 80% black | Scrim behind `NavDrawer`, phone `SideSheet`, `Dialog` |

## Module tokens

| Module | Scope class | Dark `mod` / `bg` | Light | Booth |
|---|---|---|---|---|
| Graph | `sn-m-graph` | `#6fa8dc` / `#22313e` | `#2b679a` / `#e5f2fe` | `#acd6fe` / `#081725` |
| Library | `sn-m-library` | `#c9a85c` / `#362e1b` | `#7d5e01` / `#f9efda` | `#e9ce92` / `#1d1502` |
| Set builder | `sn-m-sets` | `#e08a5f` / `#3f291e` | `#9b4816` / `#ffece3` | `#fec1a4` / `#250f05` |
| Pathfinder | `sn-m-paths` | `#d27aa8` / `#3e2732` | `#964070` / `#ffe9f3` | `#feb9db` / `#240d19` |
| Key & mood | `sn-m-harmony` | `#5fb8b0` / `#1e3432` | `#00736c` / `#def6f3` | `#9ce0d9` / `#031a18` |
| Sources | `sn-m-sources` | `#8fbf6b` / `#27331e` | `#447214` / `#e8f5e0` | `#b8df9c` / `#0e1a05` |
| Pipeline | `sn-m-pipeline` | `#7fa1b3` / `#283135` | `#46687a` / `#e7f2f8` | `#bad6e5` / `#0f171c` |
| Services | `sn-m-services` | `#a5a07b` / `#312f26` | `#6a6440` / `#f2f1e5` | `#d6d2b4` / `#18160d` |

## Principles

- **COL-001** Colour shall be used only to layer surfaces, rank text, identify the module and convey status. *Review: Each colour usage maps to one of surface, text rank, module identity or status.*
- **COL-002** Every colour shall be a token from tokens.css: app code outside styles/design-system/ shall not contain a hex, rgb() or named colour literal, except third-party brand assets and the other listed exceptions.

## Progress

- **COL-072** Progress (ProgressBar, ProgressRing, StagedProgress) shall always use progress-fill on progress-track, both neutral.
- **COL-073** A health judgement about progress, such as a failed or degraded job, shall be shown by its StatusPill beside the bar and never by the bar colour; the bar shall never turn red.

## Allowed hard-coded values

- **COL-119** svc-spotify, svc-tidal and their on-* tokens shall be used only on the Connect and Reconnect Spotify and TIDAL buttons.
- **COL-120** PIXI graph rendering shall read colour tokens at runtime with getComputedStyle(document.documentElement).getPropertyValue and convert to a hex number.
- **COL-121** PIXI graph rendering shall re-read colour tokens on theme change so switching theme recolours the graph canvas without reload, and GraphVisualization.tsx shall not contain hex colour literals.
- **COL-124** Gradients shall be used only for image placeholders and, in print, the repeating-linear-gradient tier patterns.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
