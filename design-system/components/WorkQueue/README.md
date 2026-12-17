# WorkQueue

WorkQueue tracks work packages by state, and the queue monitor shows a whole queue.

## When to use

- **WKQ-011** WorkQueue shall not be used for scrape or run progress or for a to-do list people tick. *Review: Reviewer checks run progress uses StagedProgress.*

## Markup

```html
<table class="sn-table">
  <caption class="sn-sr">Wave W6 work packages</caption>
  <thead><tr><th scope="col">Code</th><th scope="col">Package</th><th scope="col">State</th><th scope="col">Depends on</th></tr></thead>
  <tbody>
    <tr><td class="sn-mono">UX-T04</td><td>Build the Buy list page</td><td><span class="sn-pill sn-status-pill" data-status="info">In review</span></td><td class="sn-mono">UX-T09</td></tr>
  </tbody>
</table>
```

## Anatomy

- **WKQ-012** WorkQueue shall be composed from existing parts with no new classes: a SectionHeading per wave, a Checklist summary for counts, then a DataTable of code, package, state as StatusPill, depends on and next step.
- **WKQ-026** A suggestion queue or a work queue shall review one focus item at a time and shall say that item’s place, such as “1 of 4”.

## States

- **WKQ-013** Package states shall map Proposed to idle, In progress to running, In review to info, Blocked to warn and Merged to ok.

## Content

- **WKQ-014** WorkQueue package titles shall be one verb and one object, in sentence case. *Review: Reviewer reads package titles.*
- **WKQ-015** A blocked WorkQueue row shall say what blocks it in the next step.
- **WKQ-016** WorkQueue counts shall read like "2 merged · 1 in review" and leave out zero counts.

## Queue monitor

- **WKQ-001** A queue monitor shall show one tile per live task, and retired tasks and split parents shall get no tile and shall be left out of every total.
- **WKQ-002** A tile's fill shall be its state, with queue-done, queue-ready and queue-running solid, and a waiting tile shall be the card surface with a dashed queue-waiting edge.
- **WKQ-003** A tile's 4px bottom edge shall be its origin in an origin-* token, and split, follow-up, planner and chat tiles shall also carry the letter S, F, P or C in queue-tile-ink, or in fg-2 on a waiting tile.
- **WKQ-004** A task's state shall never be shown by colour alone; hovering, focusing or selecting a tile shall show its id, state word and title, and the legend shall name every state and every origin.
- **WKQ-005** Tiles shall be grouped by folder or area, each group a card with a done and live count and a stacked progress bar in the same state colours, with the tiles in id order by default.
- **WKQ-006** Rates shall use the 24 hours ending at the last whole hour, and the finish estimate shall show three methods (all rows, without one-off batches, completions only), shall say "No finish date at this pace" when rows arrive as fast as they complete, and shall never invent a date. *Review: With arrivals at or above completions the estimate reads "No finish date at this pace" for that method and shows no date.*
- **WKQ-007** In the hourly chart rows added shall sit above the zero line and rows completed below it, each coloured by origin.
- **WKQ-008** "Running now" shall come from the lock and claim files, not from the State column. *Review: A row marked In progress with no lock or claim file is not listed under Running now.*
- **WKQ-009** Every time a queue monitor shows shall be Australia/Melbourne time written through SongNodes.format, like "Sat 14 Nov, 10:47", with stamps carrying AEDT or AEST.
- **WKQ-010** The theme switch shall be a SegmentedControl (a radiogroup with `aria-checked`, not `aria-pressed` buttons) with one option per theme (Dark and Light, and Booth where offered) that sets the theme of the whole page through SongNodes.prefs, and the page shall carry no colour of its own.

## Package states

| State | Pill | Meaning |
|---|---|---|
| Proposed | `idle` | nothing built or queued |
| In progress | `running` | a branch exists |
| In review | `info` | a pull request is open |
| Blocked | `warn` | dependency or failing check |
| Merged | `ok` | on main |

## Queue monitor tokens

| Token | Alias of | Use |
|---|---|---|
| `queue-done` | `status-ok` | tile fill, complete |
| `queue-ready` | `status-warn` | tile fill, ready |
| `queue-running` | `fg` | tile fill, claimed |
| `queue-waiting` | `line-strong` | dashed `stroke-mark` edge of waiting tile |
| `queue-tile-ink` | `surface-1` | origin letter on a solid tile |
| `origin-original` | `fg-2` | original plan, no letter |
| `origin-split` | `chart-1` | letter S |
| `origin-followup` | `chart-2` | letter F |
| `origin-planner` | `chart-3` | letter P |
| `origin-chat` | `chart-4` | letter C |

- **WKQ-018** The ten queue monitor colour tokens shall be aliases of existing tokens: queue-done status-ok, queue-ready status-warn, queue-running fg, queue-waiting line-strong, queue-tile-ink surface-1, origin-original fg-2, origin-split chart-1, origin-followup chart-2, origin-planner chart-3, origin-chat chart-4.

## Pages

- **WKQ-017** Pages showing WorkQueue shall follow the LogPage pattern. *Review: Reviewer compares the page with LogPage.*

## Queue monitor anatomy

- **WKQ-019** A queue monitor tile shall be a `control-sm` square with `radius-chip`, with its origin letter centred in `data-strong`.
- **WKQ-020** A waiting tile's dashed edge shall use `stroke-mark`.
- **WKQ-021** A queue group card's heading shall be a SectionHeading with the count "N done · N live" in `data`.
- **WKQ-022** The queue monitor shall chart rows added and completed per hour, rows still to do, and rows queued per day by origin, each in a ChartFrame.
- **WKQ-023** The queue monitor shall end with a SearchField and a DataTable of all rows with the state as a StatusPill.

## Queue monitor accessibility

- **WKQ-024** Each queue tile shall be a button named "<id>, <state>: <title>", with the same words in its tooltip on hover or focus.
- **WKQ-025** The origin letter on a solid tile shall hold 4.5:1 in every theme, and a waiting tile's dashed edge 3:1 on `surface-1`.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
