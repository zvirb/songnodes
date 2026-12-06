# Music domain

DJ vocabulary, energy tiers, set shapes, transition verdicts, rotation, sources, graph states, scores and statuses.

## Vocabulary

- **MUS-002** UI copy shall say "Track" for one recording and not Song, item or node.
- **MUS-003** UI copy shall say "Crate" for the music library's full track list and not Database or collection.
- **MUS-004** UI copy shall say "Set" for an ordered list of tracks for one performance and not Playlist, which is the TIDAL/Spotify object.
- **MUS-005** "Setlist" shall be used only for imported real-world sets. *Review: Setlist appears only for imported real-world sets.*
- **MUS-006** UI copy shall say "Slot" for one position in a set and not Row or index.
- **MUS-007** UI copy shall say "Running order" for the slots of a set in order and not Queue.
- **MUS-008** "Tracklist" shall mean a list of what was played in a real set or show (imported) and shall not mean Set. *Review: Tracklist only used for imported played lists.*
- **MUS-009** UI copy shall say "Transition" for the move from one slot to the next and not Mix or link.
- **MUS-010** UI copy shall say "Energy" for the 1-10 intensity rating and not Vibe or mood.
- **MUS-011** UI copy shall say "Key" for the Camelot code and shall use scale or musical key only in detail views (e.g. "A minor"). *Review: Key means Camelot code; key names only in detail.*
- **MUS-012** UI copy shall say "Show" for a radio programme and not Station.
- **MUS-013** UI copy shall say "Weekly run" for the scheduled job that builds the library and sends sets to TIDAL and not Sync or cron.

## Energy tiers

- **MUS-014** Energy tiers shall be named Low, Building and High, with ranges Low 1–4, Building 5–7 and High 8–10 written with an en dash from TIER_LABEL.
- **MUS-085** Energy move verdicts shall not depend on the energy tier bands.

## Set shapes

| Shape | Target wave (energy by position) | Typical length |
|---|---|---|
| Journey (two peaks) | 4 rising to peak 8 at ~40%, trough 5–6, peak 9–10 at ~80%, ease to 7 | 120–180 min |
| Peak time (three waves) | start 6, three waves 6→9 with 2–3 point drops, last wave highest | 60–120 min |
| Warm-up opener | 2–3 rising slowly to 6, never above 7 | 60–120 min |
| Closing | start 8–9, step down to 4–5 with one late lift | 60–90 min |
| Steady groove | hold 5–7, ±1 moves only | any |

## Transitions

- **MUS-027** A TransitionNote shall judge energy, key, BPM and genre and show the worst verdict as its overall CompatibilityBadge.
- **MUS-028** A TransitionNote shall show each dimension as text in the form "energy +1 · +1 key · +2 BPM · House → Techno".
- **MUS-029** Key compatibility shall be perfect for the same key or relative A↔B, compatible for ±1 on the same letter, possible for +2, −2 or +7 on the same letter, and clash otherwise.
- **MUS-030** BPM compatibility, judged by SongNodes.bpmStep, shall be perfect for a step of 2 or less, compatible for 3 to 4, possible for 5 to 8 and clash for more than 8.
- **MUS-031** Genre compatibility shall be perfect for the same genre, compatible for a switch in the Building tier after 3+ tracks, possible for a switch elsewhere, and genre alone shall never clash.
- **MUS-032** In TransitionNote and compatibility reasons, missing key, BPM or energy shall read "key ?", "BPM ?" or "energy ?" and shall not count as a clash.
- **MUS-033** Unknown values shall be shown in fg-3 with an "Add key" action where editable.
- **MUS-034** Every verdict shall show a glyph and a word.
- **MUS-035** Verdict colour shall come from compat-* tokens and be the same traffic light in every theme.
- **MUS-086** `bpmStep` shall return `relation` (`direct`, `half_time` or `double_time`) and `gap` with the verdict.
- **MUS-087** `energyStep` shall return `move`, one of `hold`, `step_up`, `lift`, `jarring`, `reset_drop`, `step_down` or `unknown`, as the energy move table defines.
- **MUS-088** A stored energy move shall be displayed with `SongNodes.energyMove(move)` using the words of the energy move table.

## Rotation

- **MUS-036** Rotation High shall mean heard on 2 or more different shows in the run window, or on the ARIA Club Chart for 4 weeks or fewer. *Review: Rotation calculation applies the stated High rule.*
- **MUS-037** Rotation shall be a category and never a status, with no status colours (no green, amber or red): High shall display as `.sn-category-tag--high` (brand-soft fill, fg text, 600 weight, a brand border in a selected table row), used for High rotation only; Standard as a neutral CategoryTag; and Vault as `.sn-category-tag--vault` (transparent, line-strong border, fg-3 text) sorted last.
- **MUS-038** Rotation Standard shall mean everything else that has been heard. *Review: Heard tracks not High/Vault are Standard.*
- **MUS-039** Rotation Vault shall mean not heard for longer than the learned gap threshold. *Review: Tracks beyond threshold are Vault.*
- **MUS-040** Rotation (High and Vault) shall be calculated by the weekly run from the library's own play data and never hard-coded, and copy shall never print a fixed rotation threshold, only quote the values the latest run computed. *Review: No hard-coded rotation values.*
- **MUS-041** The library page shall show the rotation values the run used in a "How rotation is worked out" Disclosure under the Rotation chips.
- **MUS-042** The High/Standard rule shall be refitted if the owner's own rotation calls stop matching it. *Review: Rule reproduces the owner's rotation calls.*
- **MUS-043** The Vault threshold shall be learned, once 8 or more weeks of history exist, as the larger of the 90th percentile of repeat-play gaps and 3× the median show cadence, and nothing shall move to Vault before then. *Review: Fewer than 8 weeks gives no Vault; otherwise threshold = max(p90, 3×median).*
- **MUS-089** Rotation `Vault` shall sort last in rotation-sorted lists.

## Pillars

- **MUS-048** Charts split by pillar shall use chart-1 (House), chart-2 (Techno) and chart-3 (UK garage) in that order, and "Other" shall always be chart-8.
- **MUS-080** The genre mix control shall be a SliderGroup of relative weights 0.00–1.00 in steps of 0.05 with two decimals and each pillar's share shown beside its slider (e.g. "House 45% of the mix"); the weights are not required to sum to 1.00.

## Sources

| Source group | Sources | Shown as |
|---|---|---|
| Radio | PBS, 3RRR, triple j | `SourceBadge` with show name; plays per show |
| Charts | ARIA Club Chart | `SourceBadge` "ARIA Club Chart #12" |
| Tracklists | 1001tracklists, MixesDB, Setlist.fm, WatchTheDJ, Reddit | `SourceBadge`, link to the set |
| Video / audio | YouTube, SoundCloud | `SourceBadge`, external link |
| Stores and services | Spotify, Apple Music, Beatport, TIDAL, Deezer | `SourceBadge` + IDs in `KeyValueGrid` |
| Metadata | MusicBrainz, Discogs | IDs only |

## Sources and the weekly run

- **MUS-049** Sources shall be shown by group as the sources table specifies (SourceBadge for radio, charts, tracklists, video/audio and stores; IDs only for metadata). *Review: Source display matches table.*
- **MUS-050** "Heard on" shall count distinct shows, not plays. *Review: Heard on count equals distinct shows.*
- **MUS-051** "Last heard" shall be the latest play date in Melbourne time. *Review: Last heard equals latest play date (Melbourne).*
- **MUS-052** The weekly run's last and next time shall be shown with FreshnessStamp using the run's real schedule.
- **MUS-053** The weekly run steps shall be shown in StagedProgress as Collect plays, Match tracks, Enrich, Score, Build library, Send sets to TIDAL.
- **MUS-090** A Radio `SourceBadge` shall carry the show name, and plays shall be counted per show.

## Graph node states

| Node state | Treatment |
|---|---|
| Default | "Colour by": Neutral `fg-2` (default), Energy `energy-1…10`, Key `key-*`, Genre `chart-1…8` |
| Hovered | 2px `fg` ring, label shown |
| Selected | 3px `brand` ring + label |
| Now playing | 3px amber `now` ring + "Now" tag; one at a time |
| In path | `mod-paths` ring |
| Waypoint / start / finish | `mod-paths` fill, `map-pin` label; "Start", "Finish" |
| Outside filter or selection | `opacity-faded` |

## Recommendation scores

- **MUS-064** Recommendation scores shall be on a 0-100 scale, normalising 0-1 scores by ×100.
- **MUS-065** Recommendation score bands shall be Excellent match (perfect), Good match (compatible), Workable with care (possible) and Hard mix (clash), with edges at 80, 60 and 40 until enough accepted suggestions exist and then fitted to the owner's own accepted picks; band names, glyphs and order shall not change.
- **MUS-066** Lists shall show the recommendation score band word first, and only detail views shall show the number and its breakdown (harmonic, BPM, energy, genre, played together).
- **MUS-067** Recommendations shall be sorted by score with ties broken by "played together" count.

## Data confidence

- **MUS-068** Data confidence high shall map to status ok ● "High confidence", medium to fair ◐ "Medium confidence" and low to warn ▲ "Low confidence", shown in StatusPill.
- **MUS-069** Confidence shall be shown as the word first, with the number in detail (e.g. "Medium confidence (0.64)").
- **MUS-070** Low confidence rows shall be flagged and sent to the review queue. *Review: Low-confidence rows flagged and queued.*
- **MUS-071** Confidence numbers shall be 0.00-1.00 with two decimals.
- **MUS-072** The backend shall assign the confidence band and the UI shall never re-band a number. *Review: UI uses backend band when provided.*
- **MUS-073** Where only a confidence number arrives, ≥ 0.80 shall be high, 0.50-0.79 medium and < 0.50 low until thresholds are fitted to review-queue decisions.

## Backend statuses

- **MUS-075** The status mapping shall follow STATUS_MAP in the backend statuses table (raw enum → status, glyph, label).
- **MUS-076** An unmapped raw status shall map to info with glyph i and the raw value until a mapping for it is added.
- **MUS-078** TaskPriority labels shall come from SongNodes.status(p, "priority"), and Low, Medium and High shall be shown as neutral CategoryTags, never in status colours.
- **MUS-079** A critical priority shall be shown as a StatusPill bad ✕ "Critical".

## Transition verdicts

| Dimension | Perfect ● | Compatible ◐ | Possible ○ | Clash ✕ |
|---|---|---|---|---|
| Energy (`energyStep`) | +1, hold, drop 2–4 | single −1 | second −1 in a row | +2 or more; drop 5 or more |
| Key (`compat`) | same key; relative A↔B | ±1 same letter | +2 same letter ("+2 energy boost"); +7 same letter ("+7 lift") | anything else |
| BPM (`bpmStep`) | gap ≤ 2 | 3–4; half/double time gap ≤ 4 | 5–8 (direct or half/double time) | > 8 |
| Genre | same genre | switch in Building after 3+ | switch elsewhere | never alone |

## Energy moves

| `move` | Delta (rounded) | Words | Verdict without set context |
|---|---|---|---|
| `hold` | 0 | "hold" | perfect ● |
| `step_up` | +1 | "step up" | perfect ● |
| `lift` | +2, +3 | "push" | clash ✕ |
| `jarring` | ≥ +4; ≤ −5 | "jarring" | clash ✕ |
| `reset_drop` | −2 to −4 | "trough reset" | perfect ● |
| `step_down` | −1 | "step down" | compatible ◐ |
| `unknown` | either energy missing | "energy ?" | unknown ? |

## Edge strength bands

| Band | Width | Opacity |
|---|---|---|
| Weak | 1px | 0.35 |
| Fair | 2px | 0.55 |
| Strong | 3.5px | 0.8 |
| Very strong | 6px | 1 |

## Backend status map (`STATUS_MAP`)

| Raw enum | Status | Glyph | Label |
|---|---|---|---|
| `pending`, `queued` | idle | – | Queued |
| `running` | running | ↻ | Running |
| `processing` | running | ↻ | Processing |
| `in_progress` | running | ↻ | In progress |
| `validating` | running | ↻ | Validating |
| `completed`, `success` | ok | ● | Done |
| `skipped` | idle | – | Skipped |
| `partial` | warn | ▲ | Partly done |
| `cancelled` | idle | – | Cancelled |
| `timeout` | bad | ✕ | Timed out |
| `failed` | bad | ✕ | Failed |
| `error` | bad | ✕ | Error |
| `idle` | idle | – | Idle |
| `disabled` | idle | – | Off |
| `circuit_open` | bad | ✕ | Paused after errors |
| `cooldown` | warn | ▲ | Cooling down |
| `healthy`, `ok` | ok | ● | Healthy, OK |
| `degraded` | warn | ▲ | Degraded |
| `unhealthy` | bad | ✕ | Down |
| `critical` | bad | ✕ | Critical |
| `untested` | idle | – | Not tested |
| `not_configured` | idle | – | Not set up |
| `not_initialized` | idle | – | Starting |
| `closed` | ok | ● | Normal |
| `half_open` | warn | ▲ | Testing |
| `open` | bad | ✕ | Paused after errors |
| `high` / `medium` / `low` | ok / fair / warn | ● ◐ ▲ | High / Medium / Low confidence |
| `saving` / `saved` | running / ok | ↻ ● | Saving… / Saved |
| `warning` (ValidationSeverity) | warn | ▲ | Warning |
| `info` (ValidationSeverity) | info | i | Note |
| anything else | info | i | the raw value |

## Thresholds

- **MUS-001** The thresholds in SongNodes.energyStep, SongNodes.bpmStep and SongNodes.compat and the music-domain document shall be changed together. *Review: Threshold changes touch bundle.src.js and 18-music-domain.md in one change.*

## Set shapes and wave rules

- **MUS-017** Set shape names shall be Journey (two peaks), Peak time (three waves), Warm-up opener, Closing and Steady groove.
- **MUS-019** SongNodes path builder presets shall be refitted to reproduce the Naarm Set Builder numeric curves and shall not be tuned by hand. *Review: Preset outputs equal the Naarm curves.*
- **MUS-020** Within a set, energy shall climb by +1 at a time and may hold (+0) for any number of slots. *Review: Generated sets climb at most +1 per transition.*
- **MUS-021** A climb of +2 or +3 in one transition shall be flagged as a clash worded "too steep" ("energy +2: too steep, step up one at a time"), and +4 or more shall be a clash worded "jarring" ("energy +5: jarring, step up one at a time"). *Review: +2 energy transition returns clash with that message.*
- **MUS-022** After a peak, a drop of 2-4 points at once shall be rated perfect ("drop −3: trough reset"), and a drop of 5 or more shall be a clash ("drop −6: jarring, drop 2–4 at once"). *Review: Drop of 2+ returns perfect.*
- **MUS-023** A single -1 energy drop shall be rated compatible. *Review: -1 once returns compatible.*
- **MUS-024** A second -1 in a row shall be flagged possible with the message "second −1 in a row: drop 2–3 at once instead". *Review: Second consecutive -1 returns possible with that message.*
- **MUS-025** Genre switches shall happen in the Building tier after a run of three or more tracks in the current genre. *Review: Generated genre switches occur at energy 5-7 after 3+ same-genre tracks.*
- **MUS-026** Locked slots shall never move or change, and set rebuilds shall fill around them. *Review: Rebuild leaves locked slots in place.*

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
