# Cognitive load

Limits on decisions, disclosure, placement, cues, paths and columns that keep screens simple.

## Decisions per screen

- **COG-003** Play mode (GraphExplorerPage with now playing) shall show by default only the now-playing track and up to 5 recommendations with their CompatibilityBadge first, with the canvas as secondary.
- **COG-004** Each step shall ask for one choice. *Review: Reviewer confirms each step requests a single decision.*
- **COG-005** The set builder shall ask for shape, length, genre mix and pool on one row with defaults filled in, so the common case is a single click on "Build set".
- **COG-109** In Play mode the `GraphExplorerPage` header shall not show track count, connection count, Fix artist attribution, Import tracklist, Filters, Settings, Help or scraper triggers; these shall live in `NavDrawer`, `OverflowMenu` or Pipeline.

## Progressive disclosure

- **COG-006** The Library page shall show by default only: Search, Pillar, Energy tier, Rotation and the table with default columns.
- **COG-007** The Library page shall reveal on request only: Heard on, Tags, checkboxes, column chooser and the Track detail `SideSheet`.
- **COG-008** The Set builder page shall show by default only: Name, shape, length, Build set, `EnergyWave`, running order and transitions.
- **COG-009** The Set builder page shall reveal on request only: genre mix weights, pool options, spare suggestions (3 per slot behind "Spares") and the InfoTip panel explaining how the set is built.
- **COG-010** The Graph page shall show by default only: Canvas, search, now playing and recommendations.
- **COG-011** The Graph page shall reveal on request only: Graph filters (`FilterRail`/`SideSheet`), edge types legend, graph stats and layout controls.
- **COG-012** The Track detail page shall show by default only: Title, artist, BPM, key with name, energy, duration and sources.
- **COG-013** The Track detail page shall reveal on request only: Audio analysis tab, external IDs (`KeyValueGrid`), other sources' values and edit.
- **COG-014** The Pathfinder page shall show by default only: Start, finish, Find route and the route.
- **COG-015** The Pathfinder page shall reveal on request only: Waypoints, energy curve preset and constraints.
- **COG-016** The Monitoring page shall show by default only: 4 `FigureTile`s and the health list with only non-healthy items expanded.
- **COG-017** The Monitoring page shall reveal on request only: Healthy sources, job history, technical details and links to Grafana / Swagger.
- **COG-018** The Settings overview shall show by default only the setting cards with their control snippets, and a setting's full controls (API keys, density, reduce motion, data storage) shall be revealed on its own sub-page.
- **COG-020** Opening disclosed content or showing a message shall not move the primary action.
- **COG-021** The state of each disclosure, filter and tab shall persist per person.

## Consistent placement

- **COG-023** PageHeader shall be placed on every page as module band, Breadcrumbs where the page is below module level, title (thin–bold), FreshnessStamp / status pill, then the page actions at the top right with the primary action last (rightmost).
- **COG-025** Details of the selected item shall be placed in a right `SideSheet` or docked panel, on every page.
- **COG-027** Totals and summary figures shall be placed above the table they summarise (e.g. "412 of 1,284 tracks · 6 h 40 min"), on every page.
- **COG-028** Row actions shall be placed in the last column, right-aligned, on every page.
- **COG-030** Dialog buttons shall be placed at the bottom right: Cancel, then the action verb, on every page.

## Non-colour cues

- **COG-038** Graph edges shall carry their type by stroke pattern, never by colour: adjacency solid, similarity dashed, key compatibility round dots, collaboration a double line, genre solid.

## Grouping and labelling

- **COG-039** Groups shall be formed by the decision, not by the data source. *Review: Reviewer confirms controls are grouped by the decision they influence.*
- **COG-040** Every group shall be labelled with a `label`-style heading of 3 words or fewer, or a `SectionHeading`.
- **COG-041** `FilterRail` shall have no more than 7 filter groups, collapsing the rest under "More filters".
- **COG-042** Lists of more than 12 options shall use `SearchField` or `SelectField`, not chips.

## Critical paths

- **COG-043** Building a set from the library shall take at most 3 actions (filter the crate (optional) -> "Build set from filters", which opens Set builder with the pool set to the filtered crate -> "Save set"). *Review: Count clicks, committing key presses and page loads along the path; total <= the stated maximum.*
- **COG-044** Finding a track shall take at most 2 actions (Ctrl/Cmd K or / -> type and pick). *Review: Count clicks, committing key presses and page loads along the path; total <= the stated maximum.*
- **COG-045** Swapping a slot for a spare shall take at most 2 actions ("Spares" on the slot -> pick). *Review: Count clicks, committing key presses and page loads along the path; total <= the stated maximum.*
- **COG-046** Sending a set to TIDAL shall take at most 2 actions ("Send to TIDAL" -> confirm playlist). *Review: Count clicks, committing key presses and page loads along the path; total <= the stated maximum.*
- **COG-047** Seeing why two tracks connect shall take at most 1 action (click the edge). *Review: Count clicks, committing key presses and page loads along the path; total <= the stated maximum.*
- **COG-048** Checking whether the library is fresh shall take 0 actions (`FreshnessStamp` visible on Library). *Review: Count clicks, committing key presses and page loads along the path; total <= the stated maximum.*
- **COG-049** Critical-path action counts shall count clicks, committing key presses and page loads, with typing a query counting as one action. *Review: Counting method applied as stated.*

## Orientation after interruption

- **COG-050** Pages shall remember the person's place (filters, scroll, open sheet, selected slot) per device.
- **COG-051** On return after new data, one line under the `PageHeader` shall read like "Changed since your last visit: +38 tracks, 4 energy checks cleared" with a "Show changes" `TextLink`.
- **COG-052** The "Changed since your last visit" line shall be dismissed once viewed, and there shall never be more than one such line.
- **COG-053** The set builder shall show an "Unsaved changes" `StatusPill` beside the title until saved.

## Severity budget

- **COG-055** No more than 1 bad (✕) item shall be visible as a `Banner` or headline.
- **COG-056** No more than 3 warn (▲) items shall be visible at once.
- **COG-057** Items beyond the severity budget shall be aggregated (e.g. "3 sources degraded, 9 warnings") with a `ShowMore` that lists them.
- **COG-058** Normal things (healthy services, perfect transitions) shall use quiet styling (outline pill or no pill).
- **COG-059** In the running order, transition badges shall be shown for every row, with only possible ○ and clash ✕ filled and perfect and compatible as outline (`.sn-pill--outline`).

## User-controlled simplification

- **COG-060** Saved views shall let the person name and save current filters, sort and columns with a quiet small "Save current filters" button (save icon, disabled while no filter is set) that asks for a name in a TextField, and pick them from their own group with the legend "Presets" at the top of the `FilterRail`.
- **COG-061** PreferencesPanel shall offer theme, text size, density (comfortable or compact, compact setting data-density="compact"), reduce motion and single-key shortcuts as saved per-person options.
- **COG-062** Every `DataTable` with more than 5 available columns shall have a column chooser: a disclosure button with aria-expanded whose panel groups columns into "Shown by default" and "Optional" and offers "Reset to default".
- **COG-064** Saved views, density, column choices, text size, theme, reduce motion and single-key shortcuts shall persist per person per device via `SongNodes.prefs` or the app's preference store.

## Default visible columns

- **COG-066** The Music library crate table shall show on phone at most the columns: Track, Energy, BPM, Key.
- **COG-067** The Music library crate table shall offer as optional columns: Last heard, Links, Label, Duration, Year, Sources.
- **COG-068** The SongNodes library table shall show by default on desktop the columns: Track, BPM, Key, Energy, Genre, Add.
- **COG-069** The SongNodes library table shall show on phone at most the columns: Track, BPM, Key, Energy.
- **COG-070** The SongNodes library table shall offer as optional columns: Duration, Year, Label, Sources, ISRC, Spotify ID.
- **COG-071** The Running order table shall show by default on desktop the columns: Slot, Energy, Track, BPM, Key, Actions.
- **COG-072** The Running order table shall show on phone at most the columns: Slot, Track, Energy, Key.
- **COG-073** The Running order table shall offer as optional columns: Duration, Genre, Spares.
- **COG-074** The Saved sets table shall show by default on desktop the columns: Name, Shape, Length, Tracks, Updated.
- **COG-075** The Saved sets table shall show on phone at most the columns: Name, Length, Updated.
- **COG-076** The Saved sets table shall offer as optional columns: Clashes, Sent to TIDAL.
- **COG-077** The Target tracks table shall show by default on desktop: Track, Priority, State, checks (ProgressRing "3 of 4"), In tracklists and Last searched.
- **COG-078** The Target tracks table shall show on phone at most the columns: Track, Status.
- **COG-079** The Target tracks table shall offer as optional columns: Found on, Added, Notes.
- **COG-080** The Jobs table shall show by default on desktop the columns: Job, Source, Status, Started, Duration.
- **COG-081** The Jobs table shall show on phone at most the columns: Job, Status, Started.
- **COG-082** The Jobs table shall offer as optional columns: Items, Retries, Error.
- **COG-083** The Data quality review table shall show by default on desktop the columns: Track, Proposed match, Confidence, Source, Actions.
- **COG-084** The Data quality review table shall show on phone at most the columns: Track, Confidence, Actions.
- **COG-085** The Data quality review table shall offer as optional columns: Matched fields, Created.
- **COG-086** The Validation table shall show by default on desktop the columns: Severity, Track, Rule, Found.
- **COG-087** The Validation table shall show on phone at most the columns: Severity, Track.
- **COG-088** The Validation table shall offer as optional columns: Field, Value.

## Review checklist

- **A11Y-002** The booth theme shall use a pure black ground, and its text and interactive colour pairs shall meet AAA contrast (7:1); chart fills that carry no text are exempt.
- **A11Y-031** Everything operable by pointer shall be operable by keyboard, in a logical order, with no keyboard traps.
- **A11Y-076** Browser and OS shortcuts (Ctrl/Cmd R, F, P, L, T, W, N, D, S, Z, C, V, A, Tab, F5) shall not be overridden, except Ctrl/Cmd Z and Ctrl/Cmd Shift Z on a focused set slot outside any text field, which undo and redo set edits.
- **A11Y-099** Controls shall provide single-pointer alternatives to path-based or multi-point gestures. *Review: Each gesture-driven function (graph, RangeSlider) has a click/key alternative.*
- **COG-089** The pre-release review checklist shall be run on every new or changed screen, in all three themes, at 400px and 1440px. *Review: Review record shows checklist run per screen across three themes at 400px and 1440px.*
- **FBK-003** First-time loading shall use LoadingState with a .sn-skel skeleton in the shape of the content.
- **FBK-023** If a refresh fails, the last good data shall stay visible and shall not be replaced by an ErrorState, and the FreshnessStamp shall turn warn with a Retry, e.g. "▲ Couldn’t refresh, showing 24 Oct, 06:00 AEDT".
- **FBK-049** alert(), confirm() and prompt() (window.alert, window.confirm, window.prompt) shall not be used anywhere, artifacts included; ConfirmDialog, Toast or Dialog shall be used instead.
- **FBK-059** Irreversible or wide-reaching actions shall use ConfirmDialog with the object name and count in the title and, in the body, the consequence, who it affects, what survives and whether it can be undone.
- **LAY-053** No element other than those listed in the pinned table shall be sticky or fixed, except by an explicit rule.
- **LAY-066** Cards in a row shall stretch to equal height with `align-items: stretch`.
- **LAY-070** Every target shall be at least 24 x 24 CSS px, or have 24px of clear spacing around it.

## Data on the first screen

- **COG-107** The first row of a page's main list or table shall be on the first screen at 1440 × 900 and within the first two screens at 390 × 844; the figures and the one Banner allowed above it shall be made smaller (tiles on one row, the Banner on one line with its detail behind "Show more") before the data is pushed lower.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
