# Data display

How tracks, energy, keys, BPM, sources, graphs, scores, tables, charts and progress are shown.

## Component index

- **DATA-016** Card, SetCard and SetSlot shall be used for grouped objects and shall not be used as page layout boxes. *Review: Fail if Card wraps page layout regions.*
- **DATA-017** Charts shall be built with ChartFrame and a chart component (EnergyWave, Sparkline, WaveformStrip, CamelotWheel) and not used for single numbers.
- **DATA-018** ProgressBar, ProgressRing and StagedProgress shall be used for completion and not for health or quality. *Review: Pass if progress components show completion only.*
- **DATA-020** Disclosure and ShowMore shall be used to hide secondary detail and not primary content. *Review: Pass if collapsed content is secondary.*
- **DATA-021** Every section inside a page shall be headed by a SectionHeading rendered as h2, SectionHeading shall not be used for page titles, and card titles shall be h3.

## Track identity

- **DATA-024** Multiple artists shall be joined with ", " and with "&" before the last.
- **DATA-025** A displayed track title shall keep "feat." as the source writes it. *Review: Pass if feat. text is unchanged from source.*
- **DATA-029** A track title shall link to TrackDetailPage in .sn-link.sn-m-library only when the row has no other click target.
- **DATA-030** Remix and version names shall stay in parentheses as written. *Review: Pass if remix names are parenthesised and unchanged from source.*

## Energy

- **DATA-034** Missing values, in KeyValueGrid and elsewhere, shall be rendered as an en dash inside <span class="sn-none">–</span> and never as "N/A", "null", "undefined", "0", "---", "Unknown" or an invented default such as energy 5.
- **DATA-038** Energy colour shall be used as a mark and never as text colour.
- **DATA-041** Energy stored as legacy_0_1 (0 < x ≤ 1) shall be shown as round(x × 10) clamped to 1–10 with a dotted underline and a "Converted from X (old 0–1 scale)" tooltip.
- **DATA-042** Energy with no scale and 0 < x ≤ 1 shall be treated as legacy_0_1 with the same mark and the row flagged "Needs an energy check".
- **DATA-043** Energy with no scale and an integer 1–10 shall be assumed to be on the DJ scale and shown as the integer.
- **DATA-044** Energy of 0, null, NaN or greater than 10 shall be shown as "–".
- **DATA-045** Energy shall be written "energy 7" and shall not be drawn as a percentage, as "7/10" or "level 7" text or as a blue-to-red meter.
- **DATA-046** The text "0 (scale not recorded)" shall never be shown to people.
- **MUS-091** Energy displays shall show only the tiers Low, Building and High and shall not show the stored energy contract band names Warm and Peak.

## Camelot keys

- **DATA-048** Keys shall be shown as Camelot codes via `camelot`, in KeyBadge in the data (monospace) style, in every key display (crate Key column, running order, track detail, Key & mood, transition notes), and never as raw notation such as "Am" or "F#m".
- **DATA-049** The key name (for example "A minor") shall appear only in tooltips, TrackDetailPage and CamelotWheel.
- **DATA-050** An unknown key shall render as a hollow dot and an en dash with data-unknown and screen-reader text "Key not set".
- **DATA-051** Each Camelot key shall be shown as its code with a wheel-colour dot in the token key-<code in lowercase> (key-1a to key-12b; A codes, minor, darker and B codes, major, lighter), using the standard Camelot mapping from SongNodes.camelot (1A = A♭ minor, 8A = A minor, 8B = C major); the code shall always be printed beside the colour, and mood words shall not be used.
- **DATA-052** Camelot code to key-name pairs shall follow the design-system table.
- **DATA-053** A codes (minor) shall be drawn with a darker inner ring and B codes (major) with a lighter outer ring.
- **DATA-054** Enharmonic key input shall be normalised through SongNodes.camelot().
- **DATA-055** Key names shall use the ♯ and ♭ signs (never # or b) and shall use flats except F♯, with A meaning minor and B major.
- **DATA-056** A move between identical Camelot codes shall be a perfect ● verdict labelled "same key".
- **DATA-057** A move to the same number with the other letter shall be a perfect ● verdict labelled "relative A↔B".
- **DATA-058** A move of ±1 on the same letter shall be a compatible ◐ verdict labelled "+1 key" or "−1 key".
- **DATA-059** A move of +2 on the same letter shall be a possible ○ verdict labelled "+2 energy boost".
- **DATA-060** A move of +7 on the same letter shall be a possible ○ verdict labelled "+7 lift".
- **DATA-061** Any other key move shall be a clash ✕ verdict labelled "key clash".
- **DATA-293** A move of −2 on the same Camelot letter shall be a possible ○ verdict labelled "−2 energy drop".

## BPM and durations

- **DATA-064** BPM shall be written as the bare number with "BPM" in column headers and "N BPM" in prose. *Review: Pass if table cells omit the unit and prose includes it.*
- **DATA-066** BPM changes shall be shown as a signed integer with a true minus via bpmStep, written "+N BPM", "−N BPM" or "same BPM", and half- or double-tempo moves shall be written "half time" or "double time".
- **DATA-071** Track durations shall be shown via format.duration(sec) as m:ss, or h:mm:ss over one hour.
- **DATA-072** Set lengths shall be shown in hours and minutes rounded to minutes via format.span(sec), in the form "1 h 52 min", and in minutes in inputs; on figure pages and for a set against its length a total under 120 minutes shall read in minutes ("92 min").
- **DATA-294** bpmStep shall judge the BPM gap after rounding its absolute value half up.
- **DATA-295** A half- or double-time BPM move shall be judged on the halved or doubled gap and shall never be rated better than compatible.

## Graph edge types

| Edge type | Meaning | Stroke |
|---|---|---|
| `adjacency` | Played next to each other in real sets | Solid |
| `similarity` | Audio/metadata similarity | Dash 6 4 |
| `collaboration` | Shared artists | Double line |
| `genre` | Same genre | Solid |
| `key_compatibility` | Harmonic neighbours | Round dots, key layer only |

## Tables

- **DATA-117** The crate DataTable shall default to sort by Energy descending.
- **DATA-119** Last heard, Links and ID columns shall be optional and added through the column chooser.
- **DATA-301** Row headers (tbody th scope="row") and footer labels (tfoot th) shall take the body cell's padding, height, font size, case and background, with weight 600.
- **DATA-302** Only thead th shall get the small uppercase sticky column-header style.
- **DATA-303** A `.sn-tablebox` or DataTable box that is the only child of a Card shall drop its border and radius.

## Charts

- **DATA-141** Every chart shall sit in ChartFrame with a title-s title stating the finding, direct labels for up to three series or a legend row above the plot for more, a "View as table" toggle, the source and a FreshnessStamp.
- **DATA-143** Module meaning in charts shall use mod-* tokens and energy shall use energy-* tokens.

## Progress

- **DATA-152** Progress text shall read "312 of 500 · 62%", with aria-valuetext naming the unit ("312 of 500 tracklists, 62%").

## Cover page

- **DATA-160** The design-system cover shall show the wordmark "SongNodes" in Sora 800 brand, the line "Design system for SongNodes and the music library", the version and date, and one EnergyWave sample with KeyBadges.
- **DATA-161** The design-system cover shall have no illustration, gradient or mark.

## Only what the source supplied

- **DATA-164** A freshness stamp shall be shown only when its time is known; when it is not, the stamp shall be left out or shall say what has not happened yet ("Not built yet"), and a stamp verb followed by "–" shall not be shown.
- **DATA-165** A table column, figure or pill shall show only a value that the data source supplied for that row; a value the source does not supply shall be the en dash, except in a FigureTile, which shall use its state tile; a column with no supplied value in any row shall be left out, and a constant written in page code shall never stand in for data.

## Camelot codes, keys and tokens

| Code | Key | Token | Code | Key | Token |
|---|---|---|---|---|---|
| 1A | A♭ minor | `key-1a` | 1B | B major | `key-1b` |
| 2A | E♭ minor | `key-2a` | 2B | F♯ major | `key-2b` |
| 3A | B♭ minor | `key-3a` | 3B | D♭ major | `key-3b` |
| 4A | F minor | `key-4a` | 4B | A♭ major | `key-4b` |
| 5A | C minor | `key-5a` | 5B | E♭ major | `key-5b` |
| 6A | G minor | `key-6a` | 6B | B♭ major | `key-6b` |
| 7A | D minor | `key-7a` | 7B | F major | `key-7b` |
| 8A | A minor | `key-8a` | 8B | C major | `key-8b` |
| 9A | E minor | `key-9a` | 9B | G major | `key-9b` |
| 10A | B minor | `key-10a` | 10B | D major | `key-10b` |
| 11A | F♯ minor | `key-11a` | 11B | A major | `key-11b` |
| 12A | D♭ minor | `key-12a` | 12B | E major | `key-12b` |

## Key move verdicts

| Move | Example | Verdict | Label |
|---|---|---|---|
| Same code | 8A → 8A | perfect ● | same key |
| Same number, other letter | 8A → 8B | perfect ● | relative A↔B |
| ±1, same letter | 8A → 9A | compatible ◐ | +1 key / −1 key |
| +2, same letter | 8A → 10A | possible ○ | +2 energy boost |
| −2, same letter | 10A → 8A | possible ○ | −2 energy drop |
| +7, same letter | 8A → 3A | possible ○ | +7 lift |
| Anything else | 8A → 11B | clash ✕ | key clash |
| Either unknown | – | unknown ? | key ? |

## EnergyBar markup

```html
<span class="sn-energy"><!-- from SongNodes.html.energy(e) --></span>
<span class="sn-none">–</span> <!-- missing energy -->
```

## Principles

- **DATA-001** Every colour used to carry meaning shall have a non-colour twin (number, glyph, word, position or pattern). *Review: Pass if each colour-coded mark also carries text, glyph, position or pattern.*
- **DATA-002** Data shall be shown in the order value, unit, meaning, in the same form everywhere. *Review: Pass if the same datum renders identically on every page.*

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
