# Page patterns

The page patterns every page is composed from, with each pattern's regions and components.

## HomePage

| Region | Components |
|---|---|
| Greeting band | `.sn-title.display-xl` "SongNodes", one line `body-l` `fg-2`, `FreshnessStamp` |
| Launcher grid | `LauncherCard` × 8, drawer order; 4 / 2 / 1 columns |
| Recent | `SectionHeading` "Recently opened" + up to 5 `TextLink`s |
| Health strip | `ServiceStatus` for API, scrapers, Spotify, TIDAL |

- **PAT-012** HomePage shall open with a PageHeader without a module band, titled "SongNodes: Home", with a one-line description and a FreshnessStamp, and no greeting and no primary action.
- **PAT-013** The HomePage launcher grid shall show the eight LauncherCards in a repeat(auto-fill, minmax(260px, 1fr)) grid, with each card at least 188px tall.
- **PAT-014** HomePage shall include a "Recently opened" SectionHeading over two Cards: up to 5 recent sets as TextLinks in the sets colour with mono stats and a relative time carrying an absolute tooltip, and up to 5 recent tracks as TextLinks in the library colour with EnergyBar, KeyBadge and BpmReadout.
- **PAT-015** HomePage shall include a health region for the API, scrapers, Spotify and TIDAL: problems first (a ServiceStatus row for a Spotify or TIDAL connection problem, a StatusPill row for an API or scraper problem), then one line of ok StatusPills for the healthy ones, and a link "Open Pipeline health".

## LibraryPage

| Region | Components |
|---|---|
| Header | `PageHeader` (Library: Crate) |
| Stats row | `FigureTile` × 4 |
| Rail | `FilterRail`: `SearchField`, `FilterChip` groups, `Checkbox` conditions, "Clear filters" |
| Table | `DataTable`: Energy, Track, BPM, Key, Pillar, Rotation, Heard, add-to-set (`Button --sm --icon plus`) |
| Detail | `SideSheet` (`?track=`) |

- **PAT-016** LibraryPage shall begin with PageHeader (Library: Crate) whose primary action is none or "Build set from filters", with no secondary button and an OverflowMenu holding Export CSV, Import tracklist…, Copy filtered tracklist and Print crate.
- **PAT-017** LibraryPage shall have a stats row of four FigureTiles: tracks in the library, heard this week, needing an energy check (StatusPill warn, no link: the rail's "Needs an energy check" filter shows them) and percent with key and BPM.
- **PAT-019** The LibraryPage (music library crate) DataTable default columns on desktop shall be Energy (EnergyBar), Track (TrackCell with TIDAL, Deezer and Beatport TextLink --ext in its meta), BPM, Key (KeyBadge), Pillar and Rotation (CategoryTag), Heard (SourceBadge count) and an add-to-set Button --sm --icon plus, with flagged rows marked by data-flag.
- **PAT-020** LibraryPage track detail shall open in a SideSheet addressed by ?track=.

## SetBuilderPage

| Region | Components |
|---|---|
| Header | `PageHeader` (Set builder: <name>); primary "Build set"; secondary "Save set"; overflow Copy tracklist, Export, Print set, Send to TIDAL, Delete |
| Controls | `Card`: `TextField` name, `SelectField` shape, `NumberField` length (min), `SliderGroup` of three relative genre weights, pool `SelectField` |
| Wave | `ChartFrame` + `EnergyWave` |
| Running order | `SetSlot` list, `TransitionNote` strips, `ShowMore` spares |
| Saved sets | `SetCard` grid |

- **PAT-023** SetBuilderPage header shall be PageHeader (Set builder: <set name>) with primary "Build set", secondary "Save set", and an OverflowMenu holding, in order, Copy tracklist, Export as CSV, Print set, Send to TIDAL on the weekly run (a checkbox item), New empty set…, a divider, then Delete set…; the header actions shall sit in the order Save set, More actions, Build set in every state.
- **PAT-024** SetBuilderPage controls Card shall hold a set name TextField with count, a shape SelectField, a length NumberField in minutes (30–360), a genre mix SliderGroup, a pool SelectField, a Switch "Send to TIDAL on the weekly run" and a quiet "New empty set…" button.
- **PAT-025** SetBuilderPage shall show a ChartFrame with EnergyWave: slot bars in energy colours, the dashed target wave, the Building band, ✕ on a too-steep step and summary pills.
- **PAT-026** SetBuilderPage running order shall have a SectionHeading with "Try another take", SetSlot rows (lock, up, down, remove) with TransitionNote strips between them, ShowMore spares per slot, and ShowMore "Show 5 more slots".
- **PAT-027** SetBuilderPage shall show saved sets as a SetCard grid.
- **PAT-028** From bp-desktop (1100px) SetBuilderPage shall place controls and saved sets in a 320px left column, 360px from bp-wide (1440px), with wave and running order on the right, and on wall screens the page shall cap at 1400px.
- **PAT-029** SetBuilderPage controls Card shall sit in a Disclosure that is open on desktop; on tablet and phone the page shall use one column and the Disclosure shall be folded once a set exists.

## GraphExplorerPage

| Region | Components |
|---|---|
| Compact header | `PageHeader`: title, `SegmentedControl` Play/Plan (`?mode=`), `GraphControls` button, overflow |
| Canvas | PIXI canvas, `GraphStyles`, `zoom-in`/`zoom-out`, reset `crosshair`, locate `locate-fixed`, legend |
| Side panel | Play: "Up next". Plan: `Tabs` Track analysis, Key & mood, Pathfinder, TIDAL, Spotify, Target tracks (`?tab=`) |
| Overlays | `ContextMenu`, `Popover` node summary, `SideSheet` track detail |

- **PAT-030** GraphExplorerPage shall have a compact one-line PageHeader with title, GraphControls button and overflow, and the Play/Plan SegmentedControl (--sm, ?mode=) shall sit in the AppHeader after the page title.
- **PAT-031** GraphExplorerPage canvas shall be a PIXI canvas filling the remaining height, drawn per GraphStyles, with GraphControls zoom in, zoom out, fit (maximize-2) and reset view (rotate-ccw), and a legend.
- **PAT-032** GraphExplorerPage side panel shall show "Up next" recommendations in Play and Tabs (Track analysis, Key & mood, Pathfinder, TIDAL, Spotify, Target tracks) addressed by ?tab= in Plan.
- **PAT-033** Play recommendations shall use TrackCell, CompatibilityBadge and a score band.
- **PAT-034** GraphExplorerPage overlays shall be ContextMenu (node, edge, empty canvas), Popover node summary and SideSheet track detail.
- **PAT-035** GraphExplorerPage Play mode shall be the booth view with fewer controls, control-lg sizing, recommendations first and the canvas secondary. *Review: Pass if Play mode has reduced controls at control-lg.*
- **PAT-036** GraphExplorerPage Plan mode shall expose all controls. *Review: Pass if Plan exposes every control.*
- **PAT-037** On phones GraphExplorerPage shall show the list view first, with the canvas on demand behind a "Show graph" button.

## TrackDetailPage

- **PAT-038** TrackDetailPage shall contain PageHeader (<module label>: <track name>), an identity row Card (KeyBadge --lg with name, BpmReadout --lg, EnergyBar --lg with tier, duration and a SourceBadge saying where the values came from), a KeyValueGrid with CopyButtons, a WaveformStrip, a "Heard on" SectionHeading with SourceBadges, a "Plays well with" list, and a "Raw data" Disclosure.
- **PAT-039** The SideSheet track detail shall serve the same content as TrackDetailPage. *Review: Pass if the sheet reuses the page content components.*
- **PAT-159** The TrackDetailPage KeyValueGrid shall list label, year, ISRC, Spotify ID and Beatport ID.
- **PAT-160** The TrackDetailPage Audio region shall be a ChartFrame with a WaveformStrip marking intro/outro, breakdowns, the vocal lane, cues A–D and the energy curve.
- **PAT-161** TrackDetailPage "Plays well with" shall be a SectionHeading and DataTable --stack, strongest first, of TrackCell links with edge type CategoryTag with icon, weight, KeyBadge with CompatibilityBadge, BPM and EnergyBar.

## LogPage

| Region | Components |
|---|---|
| Header | `PageHeader`, primary action |
| Entry | Inline `Card` form, `TracklistPaste` or `FileDrop` |
| Log | `DataTable` newest first: time (mono, Melbourne), what, who/source, result `StatusPill`, row overflow |
| Bulk | Selection bar: "3 selected · Archive · Export · Clear" |

- **PAT-040** LogPage shall have a PageHeader with a primary action such as "Add target track" or "Import tracklist".
- **PAT-041** LogPage entry shall be a medium Dialog (Dialog --m) with Title and Artist TextFields, Genres and Search terms ChipInputs and a Priority SelectField; a tracklist import shall use TracklistPaste or FileDrop.
- **PAT-042** A LogPage log shall be a DataTable newest first that starts with a mono Melbourne time stamp and ends with a result StatusPill.
- **PAT-043** LogPage shall show a bulk bar (.sn-page-log__bulk) in the DataTable bar when rows are selected, giving the count and Activate, Pause, Archive, Delete… and Clear selection.
- **PAT-162** LogPage shall be used for records that accumulate, such as target tracks, the import log, run history and attribution fixes. *Review: Review confirms accumulating-record pages use LogPage.*

## DailyViewPage

- **PAT-044** DailyViewPage shall consist of PageHeader, a day PeriodNav, a FigureTile row and a timeline list grouped by show or scraper (.sn-group rows).
- **PAT-045** Each DailyViewPage play row shall show the time (`.sn-page-daily__time`), a TrackCell, a Library cell (TextLink "In crate" in the Library colour or CategoryTag "New to library") and Also heard on (SourceBadge +N).
- **PAT-046** On today DailyViewPage shall show the now line (`.sn-page-daily__now`), a 2px amber `--now` line labelled "Now HH:MM", after the last play of the show on air, followed by a one-line note on when later plays arrive.
- **PAT-047** Show air times shall come from each source's schedule in the library data and never from fixed slots.
- **PAT-048** DailyViewPage shall be read-only with no edit controls and no primary action; tracks shall link to Library and the week to WeeklyGridPage.

## WeeklyGridPage

- **PAT-049** WeeklyGridPage shall have a week PeriodNav and a grid with rows for sources that aired and columns Mon–Sun.
- **PAT-050** WeeklyGridPage cells shall show plays in mono over "N new", "–" for no episode and "Not yet" for future days.
- **PAT-051** WeeklyGridPage today's column header shall be th[data-today] with a 3px amber --now underline and the word "Today", and its cells shall carry a 3px --now line.
- **PAT-052** WeeklyGridPage shall include a week total column.
- **PAT-053** Below bp-tablet WeeklyGridPage shall become one card per day listing the shows that aired with "plays · new", today marked.

## MatrixPage

- **PAT-054** MatrixPage shall consist of PageHeader, module-coloured Tabs with counts held in ?tab= switching between Tracks × sources and Keys × energy, and a Heatmap or DataTable with sticky first column and header.
- **PAT-055** MatrixPage cell selection shall show `.sn-page-matrix__picked` with a SectionHeading "Library: N tracks in <key> at energy <n>", a Library-coloured TextLink "Show all N in Library" and a compact DataTable of the matching tracks with KeyBadge and EnergyBar.
- **PAT-056** MatrixPage shall always offer "View as table".

## MonitoringPage

| Region | Components |
|---|---|
| Header | `PageHeader` (Pipeline: Health), `FreshnessStamp`, `ConnectionStatus` |
| Problems first | `Banner` per active incident |
| Health | `ServiceStatus` grid: scrapers, proxies, enrichment, validation, API, database |
| Runs | `StagedProgress`; `DataTable` of recent jobs with `StatusPill` |
| Recently scraped | `DataTable` newest first, `TrackCell`, `SourceBadge`, time |
| Trends | `ChartFrame` + `Sparkline`s (jobs per hour, failures per hour) |

- **PAT-057** MonitoringPage header shall be PageHeader (Pipeline: Health) with FreshnessStamp and ConnectionStatus for live updates.
- **PAT-058** MonitoringPage shall show one Banner for active incidents before other regions, the most severe winning and the others collapsing into it (e.g. "and 2 more").
- **PAT-059** MonitoringPage shall list scrapers in a DataTable --stack with name and kind, a StatusPill per scraper via SongNodes.status, a last success FreshnessStamp (▲ after 1 h), an hourly success Sparkline with the latest %, jobs today, next run and a row OverflowMenu.
- **PAT-060** MonitoringPage runs region shall use StagedProgress for running jobs and a DataTable of recent jobs with StatusPill.
- **PAT-061** MonitoringPage recently scraped region shall be a newest-first DataTable with TrackCell, SourceBadge and time.
- **PAT-062** MonitoringPage trends region shall use ChartFrame with Sparklines for jobs per hour and failures per hour.
- **PAT-063** MonitoringPage shall link to Grafana with TextLink --ext and answer whether anything is broken right now.

## SettingsPage

- **LAY-145** The Settings overview card grid shall be an `.sn-card-grid` with `--sn-card-min: 320px`.
- **PAT-064** SettingsPage shall be a card overview at /settings with one sub-page per setting at /settings/:settingId, each reached back through the module band.
- **PAT-065** SettingsPage shall offer Streaming services (Spotify and TIDAL with ServiceStatus and svc-* connect buttons), API keys (SecretField), display preferences (theme, text size, density, reduce motion), Data storage (clear saved credentials, reset preferences) and About system, each setting as its own card and sub-page.
- **PAT-066** Each SettingsPage section shall save explicitly except Appearance.
- **PAT-163** The Settings overview at /settings shall have a PageHeader (Services: Settings), a SearchField at most 560px wide above the cards filtering them live by title, description, eyebrow lead and keywords, and a repeat(auto-fill, minmax(320px, 1fr)) grid of neutral Cards, one per setting.
- **PAT-164** Each Settings overview card shall show an eyebrow, the setting title, a brief description, a control snippet and a foot link "Open setting page →" to /settings/:settingId.
- **PAT-165** When the Settings search matches no card, the overview shall show an empty panel with a clear search action.
- **PAT-166** A Settings detail page shall hold its setting in one focused Card at most 720px wide with eyebrow lead, title, description and controls.

## RetiredPageNotice

- **IA-070** RetiredPageNotice shall be used for old routes and old artifact links. *Review: Review confirms old routes and old artifact links render RetiredPageNotice.*
- **PAT-067** RetiredPageNotice shall be a centred Card in the shell (`.sn-page-retired__card`, at most 36rem wide) with the title "This page has moved" or "This page is retired".

## ErrorPage

- **PAT-070** ErrorPage 404 and 50x pages shall be created as static HTML served by nginx via error_page directives in nginx/nginx.conf: `/404.html` for 404 and `/50x.html` for 500, 502, 503 and 504, from root `/usr/share/nginx/html`.
- **PAT-071** ErrorPage shall be static HTML with no JS and inline CSS only, with tokens copied as literals at build time.
- **PAT-072** ErrorPage font stack shall be Inter followed by a system font fallback.
- **PAT-073** ErrorPage shall support both themes via prefers-color-scheme, with the light colours as the default block and the dark colours under `@media (prefers-color-scheme: dark)`.
- **PAT-074** ErrorPage content shall be the wordmark text, a title-l of "Page not found" or "SongNodes is not responding", one sentence of what to do, a plain link to "/" and the request ID in mono when available.
- **PAT-075** The in-app 404 shall use the same words as ErrorPage inside the shell.
- **PAT-155** ErrorPage shall use the root class sn-page-error instead of sn-page__main.

## AuthCallbackPage

- **PAT-076** AuthCallbackPage shall have no app shell (no AppHeader, NavDrawer or search) and its processing card shall hold a StagedProgress titled "Connecting: <Provider>" with a sn-spinner, the steps "Check the sign-in with <Provider>", "Save the connection", "Return to Settings", and the line "Keep this window open."
- **PAT-077** The AuthCallbackPage connected card shall show "<Provider>: Connected", a ServiceStatus "Connected to <Provider> as <account>. You can close this window.", a TextLink "Return to SongNodes" in the services colour and "Returning to Settings in 2 s", and shall return to Settings after 2 s.
- **PAT-078** AuthCallbackPage failure shall show an ErrorState (bad, `role="alert"`) titled "<Provider> did not accept the sign-in", giving the reason in plain words and whether retrying helps, with a primary "Try again" that restarts the flow and a TextLink "Back to Settings".
- **PAT-079** AuthCallbackPage shall never show raw codes or tokens, and the OAuth `code`, `state` and tokens shall be logged server-side only and never written to the page or the browser console.
- **PAT-156** AuthCallbackPage shall use the root class sn-page-auth instead of sn-page__main.

## PrintSheet

- **PAT-080** PrintSheet shall be a print-only layout in the light theme, with no shell, A4 portrait and a traceability footer.

## Signed-out pages

- **PAT-081** A signed-out sign-in page shall show the AppHeader with the wordmark only: no menu button, page title, ConnectionStatus, search or More actions; the OAuth return (AuthCallbackPage) shall have no shell.

## Page container

```html
<main class="sn-page__main" id="main" tabindex="-1">…</main>
<!-- ErrorPage: class="sn-page-error"; AuthCallbackPage: class="sn-page-auth" -->
```

## ErrorPage nginx config

```nginx
error_page 404 /404.html;
error_page 500 502 503 504 /50x.html;
root /usr/share/nginx/html;
```

## Settings overview grid

```css
grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
```

## Common rules

- **GOV-047** A page shall not use an sn- class that the bundle does not define.
- **INT-001** While a page's EmptyState displays the primary action, the PageHeader primary action shall not be rendered; once content exists and the EmptyState is gone, the PageHeader shall render it.
- **KPG-041** HomePage, MonitoringPage and the stats views shall follow the figure page rules for summary band, reading sentence and section order. *Review: Review each of these pages against 21-figure-pages for summary band, reading sentence and section order.*
- **PAT-001** A new page shall be built from the closest of the page patterns by composing its listed components and not by inventing a layout. *Review: Pass if the page maps to a pattern in the catalogue.*
- **PAT-002** Every pattern except ErrorPage, AuthCallbackPage and PrintSheet shall sit inside the shell of AppHeader, NavDrawer, CommandPalette and toast region.
- **PAT-006** Vertical spacing between sections shall be space-8.
- **PAT-007** Vertical spacing inside a section shall be space-4.
- **PAT-154** Every page's root shall be <main class="sn-page__main" id="main" tabindex="-1">, except where its pattern names its own root class (ErrorPage `sn-page-error`, AuthCallbackPage `sn-page-auth`).
- **PAT-157** The graph canvas page's <main> shall carry a `/* design-system exception EX-NNN */` comment.
- **PAT-158** A page shall not be wrapped in any page class other than its pattern's root class.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
