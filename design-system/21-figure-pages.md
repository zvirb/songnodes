# Figure pages

Rules for figure pages: one question, summary band first, one home per figure, honest units.

## One question per page

- **KPG-001** A figure page shall answer one question, stated in its one-line subtitle; figures that answer a different question shall sit on another page. *Review: Read the subtitle; every section's headline answers it.*
- **KPG-002** A section that would be opened on its own for a different question shall be a page, not a section. *Review: No section of the page answers a question other than the subtitle's.*
- **KPG-003** A figure page with more than three sections shall carry in-page links in its header, one per section, in page order.
- **KPG-004** A figure page shall have at most eight sections.
- **KPG-040** LibraryPage, SetBuilderPage, TrackDetailPage, GraphExplorerPage and LogPage shall not carry a summary band; a figure on them shall follow its component card and the units rules.

## One figure, one home

- **KPG-010** A figure shall be worked out once per page, in the section that owns it; any other place shall show the same number from the same source and link to that section, or leave it out. *Review: List figures that appear more than once; each has one calculation and equal values.*
- **KPG-011** Two figures on one page with the same name shall have the same definition, period and scope; a different definition shall take a different name. *Review: No label appears twice with different values or notes.*
- **KPG-012** Every percentage shall say what it is a share of in its note or label.
- **KPG-013** A count that feeds two sections shall be the same count in both; where the scope differs, each note shall name its scope. *Review: Shared counts match across sections or carry scope words.*
- **KPG-014** A total of a rate shall be worked out from summed counts, never as a mean of percentages; an item left out of the total shall be named in its note. *Review: Recompute the total from the rows' counts; it matches the shown total.*

## Methods

- **KPG-015** A figure worked out more than one way shall show one headline method, named by what was measured; the queue monitor's finish estimate, which shows its three methods, is the exception. *Review: Only one method's figure is a headline and its note names the source of the measurement.*
- **KPG-016** Method letters shall not appear on a figure page; the method's name shall. *Review: Search the rendered text for lone method letters and the word Method followed by a letter or number.*
- **KPG-017** The other method's figure shall sit in the section's "How this was worked out" Disclosure and shall not be a second visible headline.
- **KPG-018** Where two methods disagree past the page's tolerance, one InlineMessage under the figure shall say which to trust for now and what would close the gap, and shall end with a source link. *Review: With a fixture that disagrees, one InlineMessage with a link appears under the headline.*
- **KPG-019** Formulas, symbols and method prose shall sit behind an InfoTip; a label shall be a plain name. *Review: No label holds a symbol or formula; the explanation is in an InfoTip after the label.*

## Not measured and implausible

| Situation | Show | Never |
|---|---|---|
| Service not connected | State tile "Not connected" + what connecting adds | 0, "–", an old number |
| Weekly run not done | State tile "Awaiting the weekly run" + next run | 0, an unstamped stale figure |
| Outside plausible range | State tile "Implausible" (table: warn pill) + figure and reason | Figure as headline; status colour on tile |
| Cannot be measured yet | Row in "Not measured yet" `Disclosure` + what it needs | A tile; "coming soon" |
| Job has no end time | Counted to check time, "Still running", listed under checks | Open-ended duration in a total |
| Nothing measured | "Not measured" | 100% |

- **FIG-053** Where a figure's plausible range is fitted two ways that differ, the page shall say which one it uses. *Review: With differing fitted ranges in the fixture, review that the page names the range used.*
- **KPG-020** In a tile row, state tiles shall not outnumber figure tiles; when they would, the row shall keep its figure tiles and one line under it (`p.sn-figure-band__rest`) shall list the rest.
- **KPG-021** A figure that cannot be measured yet shall not be a tile: it shall be a row in one "Not measured yet" Disclosure at the foot of its section, with what it needs.
- **KPG-022** Build plans, phase names and "coming soon" shall not appear on a figure page. *Review: Search the rendered text for phase and plan words.*
- **KPG-024** An implausible figure shall be left out of every total, median and mean it would feed, and the note of that total shall say so. *Review: Recompute the total without the implausible rows; it matches, and the note counts what was left out.*
- **KPG-025** A job with no end time shall count to the time the page was checked, shall be marked "Still running" and shall be listed under the page's checks. *Review: With an unclosed job in the fixture, its duration ends at the checked time and it appears under checks.*
- **KPG-026** 100% shall be shown only when it was measured; a share with nothing measured shall read "Not measured". *Review: With an empty denominator in the fixture no 100% or 0% is rendered for that figure.*

## Change and trend

- **KPG-027** A headline note may end with the change on the previous period, and when it does it shall be a signed figure in the figure's own unit with the period named.
- **KPG-028** Each section with a headline should carry its last twelve weekly runs as one chart in a "Trend" Disclosure, and that chart shall be a Sparkline when the section is a table row and a ChartFrame line chart otherwise.
- **KPG-029** A benchmark from outside the library shall be shown only behind an InfoTip, with its source, and shall not set a tile's state. *Review: No outside benchmark is visible on the page surface or drives a pill.*

## Measured and estimated

- **KPG-030** A figure worked out from a model and not measured shall carry the flat tag "Estimate" in its label.
- **KPG-031** An estimate shall not share a total, median or mean with measured figures unless the result is itself tagged "Estimate". *Review: Totals that include a modelled value carry the Estimate tag.*
- **KPG-032** An estimate outside the range its model holds for shall not be shown as a number; the tile shall say why in words. *Review: With an out-of-range fixture the tile shows words and no figure.*

## Units

| Value | Show | Example |
|---|---|---|
| Duration under 120 min | Minutes | "92 min" |
| Duration from 120 min | Hours and minutes | "2 h 8 min" |
| Both sides of "x of y" | Form of y | "61 of 90 min", "1 h 32 min of 2 h" |
| Difference of two percentages | Points | "+2.1 pts" |
| Rate | Both units | "3.2 plays per track" |
| Tempo, key, energy | As data display | "124 BPM", "8A", "7" |

- **KPG-033** On a figure page a duration under 120 minutes shall be shown in minutes and one from 120 minutes in hours and minutes; a page shall not show four-digit minutes.
- **KPG-034** Both sides of an "x of y" duration shall take the form of y, so one figure keeps one unit.
- **KPG-035** A difference between two percentages shall be given in points, never as a percentage of a percentage.
- **KPG-036** A rate shall name both its units, and one figure shall keep one unit across the page. *Review: Rates read as a count per unit; the same figure is not shown in two units.*

## Figure pages and their bands

| Page | Question | Summary band |
|---|---|---|
| `HomePage` | "What does my library look like today?" | Tracks in the library · Missing key or BPM · Saved sets · Last weekly run |
| `MonitoringPage` | "Is anything broken right now?" | Jobs today · Scraper success · Review queue · Proxies healthy |
| Stats views (plays, rotation, key and BPM spread) | One question each | The headline of each section |

## Components on a figure page

| Component | Use | Not for |
|---|---|---|
| `FigureTile` in `sn-figure-band` | Link tiles, `p.sn-figure-band__read`, `p.sn-figure-band__rest` | Secondary figures |
| `FigureTile` state tiles | "Not connected", "Awaiting the weekly run", "Implausible" | Loading, errors |
| `SectionHeading` + `InfoTip` | Section name; formula in the tip | Warnings |
| `Disclosure` | "How this was worked out", "Trend", "Not measured yet", "More figures" | Headline figures |
| `StatusPill` (warn) "Implausible" | Implausible figure in a table cell | Tiles |
| `Heatmap` not-measured cell | A reading that could not be taken | Zero |
| `ProgressRing`, `ProgressBar` (held scale) | A set against its length | Job progress, health |
| `Sparkline`, `ChartFrame` | Trend over the last 12 weekly runs | A second headline |
| `InlineMessage` | Methods that disagree; data checks at the foot | Confirmations |

## Summary band

- **KPG-005** The first thing under the page header and its period control shall be one summary band: a single row of at most four tiles, each the headline figure of one section.
- **KPG-007** The summary band shall show figures worked out in their sections for the period shown and shall not work out a figure of its own. *Review: Each band figure equals the headline of the section it links to, for the same period.*
- **KPG-008** One sentence under the summary band (`p.sn-figure-band__read`) shall read the page in plain words: the result, the biggest gap and where to look.
- **KPG-009** Sections shall follow in the order of the summary tiles, and checks on the data shall come last. *Review: Section order equals tile order; any data-check section is last.*
- **KPG-038** The HomePage summary band shall hold the tiles Tracks in the library, Missing key or BPM, Saved sets and Last weekly run, in that order.
- **KPG-039** The MonitoringPage summary band shall hold the tiles Jobs today, Scraper success, Review queue and Proxies healthy, in that order.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
