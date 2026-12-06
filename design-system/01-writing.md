# Writing and content

Voice, capitalisation, spelling, number, date, label, message and glossary rules for all UI copy.

## Voice and tone

- **WRT-001** Copy shall lead with the fact and then state what to do next, not the feeling. *Review: Message opens with a concrete fact; next step follows; no leading sentiment.*
- **WRT-002** Copy shall name the specific track, set, source or number rather than using generic wording. *Review: Message contains a named object or a number instead of phrases like 'some items'.*
- **WRT-003** Copy shall use DJ vocabulary (set, crate, slot, key, BPM, drop, peak). *Review: Domain nouns match DJ vocabulary; no generic substitutes.*
- **WRT-004** Copy shall use the glossary terms (Energy, Tier, Pillar, Rotation, Crate, Set, Slot, Spare, Transition, Camelot key, Adjacency, Waypoint, Target track, Source, Run) exactly with their defined meanings.
- **WRT-005** Copy shall not contain hype or jokes in system messages. *Review: System messages contain no promotional or humorous phrasing.*
- **WRT-006** Copy shall not contain apologies.
- **WRT-007** Voice shall be plain, direct and specific like a knowledgeable booth-mate, never cute, never apologetic, and copy shall not contain exclamation marks.
- **WRT-009** Copy shall address the person as 'you' only where it removes ambiguity. *Review: Each 'you' in UI copy is needed to disambiguate actor.*
- **WRT-010** Copy shall not refer to the product as 'we'.
- **WRT-011** Success messages shall be one short line. *Review: Success toast/message is a single sentence.*
- **WRT-012** Error messages shall be calm and exact. *Review: Error copy states specifics without alarm words or blame.*
- **WRT-013** Voice shall remain constant across message severities; only tone shall vary. *Review: Same vocabulary and register at success, warning and error levels.*

## Capitalisation

- **WRT-014** Copy shall use sentence case everywhere, including page titles, section headings, buttons, tabs, menu items, column headers, CSV header rows, chart titles and toasts, and shall not use Title Case.
- **WRT-015** Capitalisation in prose shall be limited to proper nouns (artists, labels, shows, services, places, months, days). *Review: Capitalised words mid-sentence are proper nouns.*
- **WRT-016** Service names shall be written as the service writes them (TIDAL, Spotify, Beatport, MusicBrainz, Discogs, Deezer, SoundCloud, YouTube, Setlist.fm, 1001tracklists, MixesDB, ARIA Club Chart, triple j, 3RRR, PBS).
- **WRT-017** Genres and pillars shall be written as common nouns in sentences. *Review: Genre in a sentence is lowercase (e.g. 'a house set').*
- **WRT-018** Genres and pillars shall be capitalised when shown as category values in tags and filters.

## Spelling and locale

- **WRT-022** Copy shall use en-AU spelling (colour, analyse, centre, catalogue, licence as noun, license as verb, organise, behaviour, favourite, programme for radio, program for software).
- **WRT-023** The locale shall be en-AU and the time zone Australia/Melbourne, defined as constants SongNodes.locale and SongNodes.timeZone.
- **WRT-024** Code shall not pass a locale other than SongNodes.locale to Intl.
- **WRT-025** Track names shall be written "Artist – Title": an en dash shall separate artist and title and a hyphen shall not.

## Numbers

- **WRT-026** Counts shall be formatted with grouped thousands and no decimals via format.count.
- **WRT-029** Energy (stored as the dj_1_10 integer) shall be shown as an integer from 1 to 10 and never as a decimal, via html.energy.
- **WRT-030** Energy changes shall be shown as a signed integer.
- **WRT-034** Percentages shall be shown as integers by default and with 1 decimal place only when the difference matters, via format.percent.
- **WRT-035** Weights, ratios and scores shall be shown to 2 decimal places.
- **WRT-037** The unit shall follow the number after a space, except '%' which shall be closed up.
- **WRT-038** Signed changes shall always carry a sign, and zero shall be written as a word ('energy hold', 'same key', 'same BPM').
- **WRT-039** Durations received in milliseconds shall be converted to seconds once at the API boundary (duration_ms / 1000).
- **WRT-040** Components shall not format milliseconds and shall pass seconds to format.duration.

## Dates and times

- **WRT-043** The UI shall convert stored UTC (ISO 8601 with Z) to Australia/Melbourne on display and shall not show UTC or a server string.
- **WRT-044** Every date, time, duration, count and BPM shown on screen shall be formatted through SongNodes.format or lib/format.ts that mirrors it, with a date-only value passed as its "YYYY-MM-DD" string so it is formatted from its parts without a time-zone shift.
- **WRT-045** Times shall be shown in the Australia/Melbourne time zone on the 24-hour clock, with no am/pm and a leading zero on hours.
- **WRT-046** Midnight shall be written 00:00 and shall start the day, and end of day shall be written 23:59.
- **WRT-047** Dates shall not use ordinals.
- **WRT-048** Days of the month shall not have a leading zero.
- **WRT-049** Dates shall be formatted as D Mon YYYY via format.date, except the weekday-led forms of DateField (short weekday, then D Mon YYYY) and PeriodNav day labels (full weekday, then D Mon YYYY).
- **WRT-050** Days within the current week or a run shall be formatted as Ddd D Mon via format.day.
- **WRT-051** Times shall be formatted as HH:mm via format.time.
- **WRT-052** Dates with times shall be formatted as D Mon YYYY, HH:mm via format.dateTime.
- **WRT-053** Stamps for freshness, logs and exports shall include the zone abbreviation via format.stamp.
- **WRT-054** Relative times (e.g. "3 h ago") shall be shown only together with the absolute stamp in a Tooltip, via format.relative.
- **WRT-055** Numeric ranges shall use an en dash with no spaces and date ranges shall use a spaced en dash.
- **WRT-056** Stamps shall show the zone abbreviation AEST or AEDT computed per date via format.zone and shall not hard-code it.
- **WRT-057** File names containing dates shall use ISO dates in the export file name pattern songnodes-<what>-<yyyy-mm-dd>-<hhmm>.<ext>.
- **WRT-058** ISO dates shall not appear in the interface other than in file names; CSV and JSON exports shall carry ISO 8601 times.

## Action labels

- **WRT-060** Action labels shall say what is affected when it is not obvious from the place (e.g. 'Remove from set', 'Delete set'). *Review: Bare 'Remove' or 'Delete' without an object fails.*
- **WRT-061** Action labels shall say who is affected when the action reaches beyond this device or this person. *Review: Shared/remote actions name the audience (e.g. 'Save set for everyone').*
- **WRT-062** The button that confirms a dialog shall repeat the action verb and shall not read 'OK' or 'Yes'.

## Caveats and method text

- **FBK-204** An InfoTip shall use the tooltip form for text of 40 words or fewer and the panel form for longer text or a list.
- **WRT-064** A caveat that always holds, or that says how a figure is worked out, what a column means or where data comes from, shall be an InfoTip after the SectionHeading title, column header or FigureTile label it qualifies; the SectionHeading caveat line shall hold only a one-sentence fact about the data right now that the person must see without asking.
- **WRT-066** Method text shall not be placed as an open block above the data or on a separate help page.
- **WRT-067** Footnotes shall reference a column by its header text and not by colour. *Review: Footnote text names the column header; no colour words.*

## Warnings

- **FBK-207** A warning shall be shown as a Banner or InlineMessage, except a stale-data warning, which stays on the FreshnessStamp.
- **FBK-208** Every warn and bad Banner and InlineMessage, a stale FreshnessStamp phrase, a flagged row's reason and a data-caused ErrorState shall end with one sn-link--src naming the page and the place on it where the cause is changed, unless its own button fixes the cause on the page.
- **FBK-209** A warning whose cause is outside SongNodes shall name the service and link to the page where that service's data comes in. *Review: Reviewer checks external-cause warnings name the service and link to its source page.*
- **NAV-229** A warning link to another page shall open in a new tab and be led by that page's go icon.
- **WRT-150** A warning sentence shall run in the order fact, consequence, link. *Review: Reviewer reads each warning and checks it states fact, then consequence, then the fix link.*
- **WRT-151** A warning's link text shall not be 'Click here', 'Details' or a bare icon.

## External identifiers

- **WRT-068** External identifiers shall be named exactly as their source does (ISRC, Spotify ID, Spotify URI, Beatport ID, TIDAL ID, MusicBrainz ID, Discogs release ID, Deezer ID, 1001tracklists ID).
- **WRT-069** External identifier values (Spotify ID, ISRC and others, KeyValueGrid included) shall be rendered in data-s mono (.sn-mono).
- **WRT-070** External identifier values shall not be truncated in the middle when they fit.
- **WRT-071** Each external identifier, in a KeyValueGrid or elsewhere, shall have a CopyButton labelled "Copy <identifier name>" (e.g. "Copy ISRC").
- **WRT-072** External identifiers shall be shown with the label in a KeyValueGrid row.
- **WRT-073** External identifiers shall link out with .sn-link--ext only where the source has a public page. *Review: a.sn-link--ext present only for identifier types with public pages.*

## System locations

- **WRT-074** A page shall never print a file or folder location (Mac, Linux, Windows, container or cloud-drive paths and share links): a place, folder name included, shall be named in words, not mono and with no CopyButton, a file by its file name in data-s, and a URL in data-s, middle-truncated.
- **WRT-075** A listed file's row shall carry in its last cell an icon-only CopyButton (sn-btn--icon sn-btn--quiet sn-btn--sm, copy icon, aria-label "Copy the path of <file name>"), and the file's full path shall appear only in that button's tooltip (title in static artifacts; the Tooltip component in the app, shown on keyboard focus, path on a second line in sn-tooltip__data, not linked by aria-describedby) and in its fallback box when copying fails; a truncated URL shall give its full value in a Tooltip and a CopyButton.
- **WRT-076** Non-admin views shall not show container paths, hostnames, ports, queue names or stack traces.
- **WRT-077** Technical system messages shall be rewritten as plain human statements (e.g. 'The scraping service is unreachable.'). *Review: Message states the user-facing condition, not the system identifier.*
- **WRT-078** Hostnames and ports shall appear only in admin views (MonitoringPage), in data-s inside a Disclosure labelled "Technical details".

## Glyphs

| Glyph | Meaning | Where |
|---|---|---|
| ● | ok / perfect | `StatusPill`, `CompatibilityBadge` |
| ◐ | fair / compatible | `StatusPill`, `CompatibilityBadge` |
| ○ | possible | `CompatibilityBadge` |
| ✕ | bad / clash / field error | `StatusPill`, `.sn-field__error` |
| ▲ | warn | `StatusPill`, flagged rows |
| ↻ | running | `StatusPill` |
| – | idle, missing value, ranges | `.sn-none`, `StatusPill` |
| ↑ ↓ | sort direction, move slot | `DataTable` headers, `SetSlot` |
| ↗ | opens outside the app | `.sn-link--ext` |
| × | multiplication and dimensions only | never a close icon |
| → | from-to transitions, steps | `TransitionNote` |
| · | meta line separator | "124 BPM · 8A · 6:12" |

## Symbols, glyphs and punctuation

- **WRT-081** The glyph ● shall denote ok or perfect and shall be used in StatusPill and CompatibilityBadge.
- **WRT-082** The glyph ◐ shall denote fair or compatible and shall be used in StatusPill and CompatibilityBadge.
- **WRT-083** The glyph ○ shall denote possible compatibility and shall be used in CompatibilityBadge.
- **WRT-084** The glyph ✕ shall denote bad, clash or field error and shall be used in StatusPill and .sn-field__error.
- **WRT-085** The glyph ▲ shall denote warn and shall be used in StatusPill and flagged rows.
- **WRT-086** The glyph ↻ shall denote running and shall be used in StatusPill.
- **WRT-087** The en dash glyph – shall denote idle, missing value and ranges and shall be used in .sn-none and StatusPill.
- **WRT-088** The glyphs ↑ and ↓ shall denote sort direction and shall be used only in DataTable headers; slot movement shall use the arrow-up and arrow-down icons.
- **WRT-089** The glyph ↗ shall denote a link that opens outside the app and shall be used with .sn-link--ext.
- **WRT-090** The glyph × shall be used only for multiplication and dimensions and shall not be used as a close icon; a Close action shall use the Lucide x icon.
- **WRT-091** The glyph → shall be used for from-to transitions and steps (e.g. in TransitionNote).
- **WRT-092** The glyph · shall be used as the separator in meta lines.
- **WRT-093** Negative numbers shall use the true minus (−, U+2212) and a hyphen shall be used only inside words.
- **WRT-094** Quotation marks and apostrophes shall be curly in UI text, and straight quotes only in code and IDs.
- **WRT-095** The ellipsis character … shall be used only for truncation, for actions that open a dialog needing more input, for busy labels and loading messages other than a save control's "Saving" and "Still saving", and for an empty prompt that waits for input ("Paste a tracklist on the left…").
- **WRT-096** Labels, buttons, headings and single-sentence tooltips shall not end with a full stop.
- **WRT-097** Sentences in messages and help shall end with a full stop.

## Questions and confirmations

- **WRT-101** Confirmation dialog titles shall be the question ending with '?', with the object in curly quotes, for example "Delete “Peak time Friday”?".

## Error messages

- **WRT-106** Error messages shall state what happened, why if known, and what to do next. *Review: Message contains cause/event plus next action.*
- **WRT-107** Error messages shall be one or two sentences.
- **WRT-108** Error messages shall not show raw exception text, HTTP codes or 'Unknown error'.
- **WRT-109** Raw exception text and HTTP codes shall be placed in a 'Technical details' Disclosure.

## Glossary

| Term | Meaning | Write |
|---|---|---|
| Energy | Intensity, integer 1–10 | Energy 7 |
| Tier | Energy band: Low 1–4, Building 5–7, High 8–10 | Building tier |
| Pillar | Top-level genre: House, Techno, UK garage | Pillar: House |
| Rotation | How often a track is pulled: High, Standard, Vault | Rotation: Vault |
| Crate | The filtered set of library tracks being worked from | 412 tracks in the crate |
| Set | An ordered list of tracks with a shape and length | Set “Peak time Friday” |
| Slot | One position in a set's running order | Slot 7 |
| Spare | An alternative suggested for a slot (3 per slot) | Swap in spare |
| Transition | The move between two consecutive slots | Transition 6 → 7 |
| Camelot key | Key on the Camelot wheel, 1A–12B | 8A (A minor) |
| Adjacency | Two tracks played next to each other in real sets | Played next to each other 14 times |
| Waypoint | A track a Pathfinder route must pass through | Add waypoint |
| Target track | A track SongNodes is actively searching sources for | Target track |
| Source | Where a play or a track record came from | Source: 3RRR Superfreak |
| Run | One execution of a scheduled job | Weekly run, Sat 31 Oct |

## Number formats

| Value | Format | Example | Producer |
|---|---|---|---|
| Counts | Grouped thousands, no decimals | 1,284 tracks | `format.count` |
| BPM | 0–1 dp, drop trailing .0 | 124 BPM, 128.5 BPM | `format.bpm` |
| BPM change | Signed, true minus, integer | +2 BPM, −3 BPM | `bpmStep` |
| Energy | Integer 1–10 | Energy 7 | `html.energy` |
| Energy change | Signed integer | energy +1, drop −3 | `energyStep` |
| Key | Camelot code, mono | 8A | `camelot` |
| Track duration | m:ss; h:mm:ss over 1 h | 6:12, 1:02:40 | `format.duration(sec)` |
| Set length | h and min, rounded to minutes | 1 h 52 min; 92 min in inputs | `format.span(sec)` |
| Percentages | Integer; 1 dp when the difference matters | 86%, 99.4% | `format.percent` |
| Weights, ratios, scores | 2 dp | 0.45, 0.82 | `toFixed(2)` |
| Confidence | Word first, number in detail | Medium confidence (0.64) | `status` |

## Date and time formats

| Use | Format | Example | Producer |
|---|---|---|---|
| Date | D Mon YYYY | 24 Oct 2026 | `format.date` |
| Day in this week or a run | Ddd D Mon | Sat 24 Oct | `format.day` |
| Time | HH:mm | 21:30 | `format.time` |
| Date and time | D Mon YYYY, HH:mm | 24 Oct 2026, 21:30 | `format.dateTime` |
| Stamp | with zone abbreviation | 24 Oct 2026, 06:00 AEDT | `format.stamp` |
| Relative | only with the absolute stamp in a Tooltip | 3 h ago | `format.relative` |
| Ranges | en dash; unspaced for numbers, spaced for dates | 122–128 BPM; 18 Oct – 24 Oct 2026 | |

## File paths and locations

- **INP-421** A folder shall be chosen with the system picker labelled 'Choose folder…' and shall not be typed or copied.
- **INP-422** A setting whose value is a location shall be a TextField showing the value being edited, with no copy button.
- **WRT-152** There shall be no labelled 'Copy path' button anywhere.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
