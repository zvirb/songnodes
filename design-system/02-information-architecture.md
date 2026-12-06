# Information architecture

How pages are divided, reached, permissioned and retired, and which source or design wins.

## What counts as one page

- **IA-002** Each page shall have a single job that can be stated as one sentence of the form 'Use this page to …' without the word 'and'. *Review: Page job sentence contains no 'and'; otherwise the second job is moved to a SideSheet.*
- **IA-004** Each page shall belong to exactly one module, and its header band, drawer row and links to it shall use that module's colour and icon.
- **IA-005** A page shall not mix two module hues in its chrome.
- **IA-006** A view that inspects one item from a list (track, edge, job) shall be a SideSheet over the list with a deep-linkable URL.
- **IA-007** TrackDetailPage shall be used only when a track is opened directly. *Review: TrackDetailPage rendered only on direct /track/:id navigation.*
- **IA-008** A question that blocks progress (confirm, name a set, choose a playlist) shall be a Dialog or ConfirmDialog.
- **IA-009** Only Dialog, ConfirmDialog, MediaViewer, CommandPalette, ShortcutSheet, the open NavDrawer, and a SideSheet or FilterRail sheet on phones shall be modal; nothing else shall be.
- **PAT-153** The Track detail Tabs shall be Overview, Audio analysis and Sources, in that order.

## Page inventory

- **IA-001** HomePage shall be the only page at / in both products: a launcher of LauncherCards with no primary action, whose figures are teasers that link into modules rather than a monitoring dashboard.
- **IA-012** Pages with status retired shall be removed from the production build. *Review: Retired routes in the inventory are absent from the build output.*
- **IA-013** The Graph module shall provide Graph (/graph), Graph filters (/graph?filters=open), Edge detail (/graph?edge=:id), Graph stats (/graph/stats) and 3D graph (/graph/3d) pages with the primary actions and patterns listed in the page inventory.
- **IA-014** The Library module shall provide Library (/library) and Track detail (/library?track=:id, /track/:id) pages, with Edit track as a Dialog opened from Track detail, and the primary actions and patterns listed in the page inventory.
- **IA-015** The Harmony and Paths modules shall provide Key & mood (/harmony) and Pathfinder (/paths) pages with the primary actions and patterns listed in the page inventory.
- **IA-016** The Sets module shall provide Saved sets (/sets), Set builder (/sets/:id), Send to TIDAL/Spotify (/sets/:id?send=tidal) and Set print (/sets/:id/print) pages with the primary actions and patterns listed in the page inventory.
- **IA-017** The Sources module shall provide Target tracks (/sources/targets), Import tracklist (/sources/import) and Artist attribution (/sources/attribution) pages with the primary actions and patterns listed in the page inventory.
- **IA-018** The Pipeline module shall provide Monitoring (/pipeline), Jobs (/pipeline/jobs), Validation (/pipeline/validation) and Data quality review (/pipeline/review) pages with the primary actions and patterns listed in the page inventory.
- **IA-019** The Services module shall provide Settings (/settings) and Sign-in return (/callback/spotify, /oauth/callback) pages with the primary actions and patterns listed in the page inventory.
- **IA-020** Not found and server error pages shall be static ErrorPage builds (404.html, 50x.html) offering a way home as a plain link "Go to Home", with no buttons.
- **IA-024** The Onboarding overlay, Mobile track explorer and Classic interface shall be retired and replaced as listed (first-run EmptyState and ShortcutSheet; LibraryPage reflow below bp-tablet; Graph and Library with RetiredPageNotice). *Review: No onboarding overlay or mobile track explorer component exists; classic route renders RetiredPageNotice.*
- **IA-025** Debug and demo pages (test-credentials.html, debug-storage.html, fix-structure.html, setlist-demo.html, visualization-controls-demo.html, test-component-structure.html, DesignTrendsShowcase) shall be removed from the production build and nginx shall return 404 for them.
- **IA-026** Third-party tools (Swagger UI, GraphiQL, Grafana) shall not be restyled, shall be admin only, and shall be linked from Monitoring with .sn-link--ext.
- **IA-027** The music library shall provide Library (#/library), Set builder (#/set), Saved sets (#/sets), Weekly run report (#/run/<date>), Radio plays by day (#/plays/<date>) and Set print (#/set/print) pages with the primary actions and patterns listed in the page inventory.
- **IA-067** Each Settings item shall have its own deep-linkable route /settings/:settingId (streaming-services, api-keys, display-preferences, data-storage, about-system).
- **IA-069** The Target tracks page shall offer per-track priority and archive controls and JSON import and export of target tracks.
- **RAC-073** The Data quality review page shall offer Approve, Reject and Skip for each low-confidence match.
- **RSP-053** Graph filters shall render as a FilterRail at desktop widths and as a SideSheet on phone widths.

## Permissions

- **IA-028** Capabilities a role can never use shall be hidden from that role (e.g. a viewer with a shared link never sees 'Clear queue', API keys or Pipeline in the drawer).
- **IA-029** Actions the person cannot perform right now shall be disabled with an explanatory helper text (e.g. 'Connect TIDAL in Settings to send sets') and a TextLink to the resolving page in the Services colour.
- **IA-031** Read-only views shall carry a 'View only' StatusPill with data-status="info" next to the page title.
- **IA-032** Read-only views shall drop every edit control rather than disabling them.
- **IA-033** Admin-only surfaces (Monitoring, Jobs, third-party tools) shall live under Pipeline and shall be hidden for non-admins.

## Retirement and redirects

- **IA-034** Every retired route shall keep working for 90 days and shall render RetiredPageNotice, with no countdown and no automatic redirect.
- **IA-035** RetiredPageNotice shall say what moved and where in one or two sentences, give one TextLink to the new place in the destination module colour, and show the date it moved and the date the redirect becomes permanent.
- **IA-036** After 90 days a retired route shall return a 301 to the new route if one exists, otherwise 410 via ErrorPage.
- **IA-037** Old in-app state shall map to routes as follows: mode play to /graph?mode=play; mode plan to /graph?mode=plan; rightPanelTab analysis to /library?track=:id; keymood to /harmony; pathfinder to /paths; tidal to /sets/:id?send=tidal; spotify to /sets/:id?send=spotify; targets to /sources/targets; leftPanel search to /library with SearchField focused; leftPanel setlist to /sets; classic interface to /graph.
- **IA-068** The Spotify connection setting shall live at /settings/streaming-services.

## SongNodes page inventory

| Page | Module | Route | Primary action | Pattern |
|---|---|---|---|---|
| Home | – | `/` | – (launcher) | `HomePage`, `LauncherCard` |
| Graph | graph | `/graph` | Set as now playing | `GraphExplorerPage` |
| Graph filters | graph | `/graph?filters=open` | Apply filters | `FilterRail` (desktop), `SideSheet` (phone) |
| Edge detail | graph | `/graph?edge=:id` | Focus in graph | `SideSheet` |
| Graph stats | graph | `/graph/stats` | Export CSV | `MonitoringPage` layout |
| 3D graph | graph | `/graph/3d` | Set as now playing | `GraphExplorerPage` canvas drawn per `GraphStyles` 3D page |
| Library | library | `/library` | Add to set | `LibraryPage` |
| Track detail | library | `/library?track=:id`, `/track/:id` | Add to set | `SideSheet` / `TrackDetailPage` |
| Edit track | library | – (opened from Track detail) | Save changes | `Dialog` |
| Key & mood | harmony | `/harmony` | Filter library by key | `MatrixPage`, `CamelotWheel` |
| Pathfinder | paths | `/paths` | Find route | `GraphExplorerPage` + `SideSheet` |
| Saved sets | sets | `/sets` | New set | `LibraryPage` (list of `SetCard`) |
| Set builder | sets | `/sets/:id` | Save set | `SetBuilderPage` |
| Send to TIDAL / Spotify | sets | `/sets/:id?send=tidal` | Send to TIDAL | `SideSheet` |
| Set print | sets | `/sets/:id/print` | Print | `PrintSheet` |
| Target tracks | sources | `/sources/targets` | Add target track | `LibraryPage` |
| Import tracklist | sources | `/sources/import` | Import tracks | page with `TracklistPaste` |
| Artist attribution | sources | `/sources/attribution` | Save attribution | `LibraryPage` |
| Monitoring | pipeline | `/pipeline` | Run scrapers now | `MonitoringPage` |
| Jobs | pipeline | `/pipeline/jobs` | Retry failed | `LogPage` |
| Validation | pipeline | `/pipeline/validation` | Open track | `LogPage` |
| Data quality review | pipeline | `/pipeline/review` | Approve | `LibraryPage` (queue) |
| Settings | services | `/settings`, `/settings/:settingId` | Save settings | `SettingsPage` |
| Sign-in return | services | `/callback/spotify`, `/oauth/callback` | Back to settings | `AuthCallbackPage` |
| Not found / server error | – | `404.html`, `50x.html` | Go to home | `ErrorPage` (static) |
| Quick search | library | Ctrl/Cmd K or / | Open result | `CommandPalette` |
| Shortcuts | – | ? | – | `ShortcutSheet` |
| Context menu | graph | right-click / long-press | – | `ContextMenu` |

## Music library page inventory

| Page | Module | Route | Primary action | Pattern |
|---|---|---|---|---|
| Library | library | `#/library` | Build set from crate | `LibraryPage` |
| Set builder | sets | `#/set` | Build set | `SetBuilderPage` |
| Saved sets | sets | `#/sets` | New set | `SetCard` list |
| Weekly run report | sources | `#/run/<date>` | Review new tracks | `WeeklyGridPage` |
| Radio plays by day | sources | `#/plays/<date>` | Add to library | `DailyViewPage` |
| Set print | sets | `#/set/print` | Print | `PrintSheet` |

## Old state to route map

| Old state | New route |
|---|---|
| `mode = 'play'` | `/graph` |
| `mode = 'plan'` | `/library` |
| `rightPanelTab = 'analysis'` | `/library?track=:id` |
| `rightPanelTab = 'keymood'` | `/harmony` |
| `rightPanelTab = 'pathfinder'` | `/paths` |
| `rightPanelTab = 'tidal'` | `/sets/:id?send=tidal` |
| `rightPanelTab = 'spotify'` | `/sets/:id?send=spotify` |
| `rightPanelTab = 'targets'` | `/sources/targets` |
| `leftPanel = 'search'` | `/library` with `SearchField` focused |
| `leftPanel = 'setlist'` | `/sets` |
| `djModeEnabled = false` | `/graph` |

## Module identity

- **IA-038** Module colour, icon and name shall always appear together (drawer row, LauncherCard, PageHeader band, Breadcrumbs), and neither colour alone nor icon alone shall stand for a module.
- **IA-040** Module labels shall be exactly 'Graph', 'Library', 'Set builder', 'Pathfinder', 'Key & mood', 'Sources', 'Pipeline' and 'Services', taken from SongNodes.modules.

## Imported content

- **IA-042** Track identity (artist, title, ISRC, duration) shall take its authoritative value from the SongNodes DB after enrichment, with Spotify, TIDAL, Beatport and MusicBrainz as inputs only. *Review: Displayed identity fields resolve from SongNodes DB values.*
- **IA-043** Adjacency, similarity and graph edges shall take their authoritative value from the SongNodes DB, with 1001tracklists, MixesDB and Setlist.fm as inputs only. *Review: Displayed graph relations resolve from SongNodes DB values.*
- **IA-044** Pillar, Rotation, Tags, energy-check flag and Heard on shall take their authoritative value from the music library ledger. *Review: Displayed values resolve from the ledger.*
- **IA-045** Energy, BPM and key shall take the ledger value when hand-set, else SongNodes audio analysis, else Mixed In Key import, and the source shall be shown in SourceBadge. *Review: Resolver precedence ledger > audio analysis > Mixed In Key; SourceBadge present.*
- **IA-046** Availability, TIDAL ID and playlist state shall take their authoritative value from TIDAL. *Review: Displayed values resolve from TIDAL data.*
- **IA-047** Spotify ID and Spotify availability shall take their authoritative value from Spotify. *Review: Displayed values resolve from Spotify data.*
- **IA-048** Wherever imported data is shown, its source shall be shown as the sources table specifies: a SourceBadge, or IDs only for metadata sources.
- **IA-049** Wherever imported data is shown, its age shall be shown in a FreshnessStamp.
- **IA-050** When two sources disagree, the authoritative value shall be shown and the others listed in a Disclosure labelled 'Other sources'.

## Design conflicts

- **IA-051** When two designs disagree, the decision order shall be: Markus's choices page, then this design system, then SongNodes styles/tokens.css, then the Naarm Set Builder artifact, then inline iOS-palette styles in components. *Review: Conflict resolution follows the stated precedence.*
- **IA-052** Brand colour shall be Lavender brand and the Play/Plan switch shall be a SegmentedControl in neutral surfaces, not green, blue or iOS-coloured mode buttons.
- **IA-055** Energy shall be drawn with EnergyBar in rows and EnergyWave for sets and paths, both using energy-1…10 tokens.
- **IA-057** Modal and overlay layers shall use the z-index scale: drawer 40, overlay 50, dialog 60, popover 70, toast 80, tooltip 90.
- **IA-058** Fonts shall be Sora, Inter and JetBrains Mono, with the system font stack used only as their fallback, and Monaco shall not be used.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
