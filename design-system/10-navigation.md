# Navigation

Navigation rules: app header, drawer, page header, tabs, periods, actions and URL state.

## Route to home

- **NAV-049** A separate "Back to home" button shall not exist anywhere.

## Secondary actions

- **NAV-103** Page-wide actions (export, print, duplicate, delete, refresh) shall be placed at the end of PageHeader.
- **NAV-105** Card actions shall be placed in the Card footer .sn-card__foot with the main action first and OverflowMenu last.
- **NAV-107** ContextMenu shall open on right-click (graph node, edge or empty canvas, table row), on a 500 ms long-press on touch (graph node or table row) and on Shift+F10 or the Menu key, with an OverflowMenu button as an alternative; the graph context menu shall offer node, edge and empty-canvas actions.

## URL state

| In the URL | Example | Not in the URL |
|---|---|---|
| Route | `/library`, `/sets/peak-time-friday`, `/graph` | Hover, focus, open tooltips |
| Selected track | `?track=trk_8f2a` | Multi-select in progress |
| Filters | `?pillar=house&tier=building&heard=2` | Unsent search text |
| Sort | `?sort=-last_heard` | Scroll position |
| Period | `?week=2026-W43`, `?day=2026-10-24` | Transient drag state |
| Tab / mode | `?tab=pathfinder`, `?mode=plan` | Open menus, confirmation dialogs |
| Artifact hash | `#library`, `#set/peak-time-friday`, `#week/2026-W43` | |

- **NAV-115** Every view a person might return to or share shall have a URL that reopens it exactly. *Review: Pass if reloading the URL restores the same view.*
- **NAV-116** The route shall be part of the URL.
- **NAV-117** The selected track shall be held in the URL as ?track=.
- **NAV-119** Sort shall be held in the URL as ?sort= with a minus prefix for descending.
- **NAV-121** The active tab (the graph right-panel tab included) and the mode (Play/Plan included) shall be held in the URL as ?tab= and ?mode=.
- **NAV-122** Hover, focus, open tooltips, multi-select in progress, unsent search text, scroll position, transient drag state, open menus and confirmation dialogs shall not be held in the URL.
- **NAV-123** Filter and sort changes shall use replaceState.
- **NAV-124** Page, track and period changes shall use pushState.
- **NAV-125** Default values shall be omitted from the URL.
- **NAV-126** Unknown URL parameters shall be ignored and not raise errors.
- **NAV-127** A shared link shall reopen the same view for another person, except per-person preferences which shall stay in local storage.
- **NAV-128** Artifact pages shall use #<view> hash tokens and listen to hashchange instead of relying on paths.

## AppHeader controls

| # | Control | Component / class |
|---|---|---|
| 1 | Hamburger | `Button` `.sn-btn--quiet .sn-btn--icon`, icon `menu` |
| 2 | Wordmark | text "SongNodes" or "Music library", link to `HomePage` |
| 3 | Page title | `body-strong`, `fg`, ellipsis |
| 4 | Freshness | `FreshnessStamp` |
| 5 | Connection | `ConnectionStatus` |
| 6 | Search | `Button` icon `search` + `CommandPalette` |
| 7 | More | `OverflowMenu` icon `ellipsis` (`PreferencesPanel`, `ShortcutSheet`, help) |

## PageHeader parts

| Order | Part | Classes / tokens |
|---|---|---|
| 1 | Module band | `.sn-m-<key>`, `--m-bg`, icon + label in `--m-muted` |
| 2 | Thin–bold title | `.sn-title.title-l` with `<span class="sn-lead">Set builder:</span> Peak time Friday` |
| 3 | Description | `body`, `--m-muted`, max `prose-max` |
| 4 | Primary action | one `Button --primary` |
| 5 | Secondary actions | up to two default `Button`, then `OverflowMenu` (`ellipsis`) |

## SongNodes router

```tsx
const router = createBrowserRouter([
  { path: "/", element: <Shell />, errorElement: <ErrorPage />, children: [
    { index: true, element: <HomePage /> },
    { path: "graph", element: <GraphExplorerPage /> },      // ?mode=play|plan&track=
    { path: "library", element: <LibraryPage /> },
    { path: "library/:trackId", element: <TrackDetailPage /> },
    { path: "sets", element: <SetBuilderPage /> },
    { path: "sets/:setId", element: <SetBuilderPage /> },
    { path: "paths", element: <GraphExplorerPage panel="paths" /> },
    { path: "harmony", element: <MatrixPage kind="keys-energy" /> },
    { path: "sources/*", element: <LogPage kind="sources" /> },
    { path: "pipeline/*", element: <MonitoringPage /> },
    { path: "settings", element: <SettingsPage /> },
    { path: "settings/:settingId", element: <SettingsPage /> },
    { path: "*", element: <ErrorPage code={404} /> },
  ]},
  { path: "/callback/:provider", element: <AuthCallbackPage /> },
  { path: "/oauth/callback", element: <AuthCallbackPage /> },
]);
```

## Site navigation

- **NAV-001** Site navigation shall live only in the left NavDrawer opened from the hamburger in AppHeader; pages shall not provide a top nav bar, site-level tabs or sidebars of module links, and Tabs shall not act as site navigation.
- **NAV-003** Every page shall be reachable in two taps or fewer from any other page. *Review: Pass if the shortest path from Home to every route is at most two activations.*

## AppHeader

- **NAV-010** The hamburger shall be the first AppHeader control and shall be a quiet icon Button with the menu icon.
- **NAV-011** The hamburger shall carry aria-label "Open navigation", aria-expanded and aria-controls referencing the drawer.
- **NAV-013** The wordmark shall be plain text, not a link; Home shall be the first NavDrawer row.
- **NAV-018** At an AppHeader container width of 760px or less the page title and divider shall hide and the stamp shall show only its clock icon and time.
- **NAV-019** FreshnessStamp shall appear in AppHeader only on pages that show stored data.
- **NAV-021** The search control shall be a Button with the search icon and the label "Search" (icon-only at 560px and narrower) that opens CommandPalette.
- **NAV-022** Quick search shall be available on every page except /settings: Ctrl/Cmd+K, and "/" when focus is not in a text field, shall open CommandPalette (search tracks, artists, pages); on /settings they focus the settings search.
- **NAV-023** The More control shall be an OverflowMenu with the ellipsis icon holding theme, text size, density, Reduce motion, keyboard shortcuts and help.
- **NAV-027** Page actions shall not be placed in AppHeader.
- **NAV-029** The booth theme shall keep the AppHeader control order and keep the page title visible.

## NavDrawer

- **NAV-039** An optional NavDrawer row count shall use the data-s style.
- **NAV-041** The current NavDrawer row shall have aria-current="page".
- **NAV-042** The current NavDrawer row shall use a brand-soft fill, a bold label and a 3px inset brand bar, and a current link shall use a dotted underline.
- **NAV-043** The current page shall not be marked with the module colour.
- **NAV-045** Escape, the scrim, the close button and choosing a row shall close NavDrawer, and focus shall return to the hamburger.
- **NAV-047** The music library drawer shall use the same NavDrawer with the rows Home, Library, Set builder, Sources, Weekly run.

## PageHeader

- **INP-007** The primary Button (.sn-btn--primary) shall be the single main action of its view, at most one per view, with a dialog, popover or sheet counting as its own view while open.
- **NAV-052** PageHeader shall open every page in the app shell, HomePage included.
- **NAV-063** In PageHeader the actions shall run secondary buttons, then the OverflowMenu (More actions), then the primary action last.
- **NAV-064** Destructive actions in the PageHeader OverflowMenu shall be at the bottom of the menu separated by a divider.
- **NAV-065** Destructive actions in an OverflowMenu shall use status-bad text and icon, and their label shall end with "…" when they open a confirmation.
- **NAV-066** Destructive actions in the PageHeader OverflowMenu shall be confirmed with ConfirmDialog.

## Tabs and SegmentedControl

- **NAV-071** The selected tab shall have an `fg` label and a 2px underline in --m of the page module, falling back to brand, and hover shall lift a tab label to `fg`.
- **NAV-072** Tab counts shall be placed in .sn-tab__badge with mono figures and the unit in `sn-sr` text, and the selected tab's badge shall fill with the module colour.
- **NAV-073** A .sn-tab__dot in brand colour shall mean changed since the person last looked, and shall carry `sn-sr` text ", changed since you last looked".
- **NAV-074** The .sn-tab__dot shall be cleared when its tab is opened.
- **NAV-076** A tab holding errors shall show the error count in its badge text and a StatusPill inside the panel.
- **NAV-077** Tabs and SegmentedControl shall switch views or modes of the page's one object in place and shall never open another page or module or start an action; a second function shall be its own page reached by a link. *Review: Pass if all options show the same data in different modes.*
- **NAV-081** On phones a SegmentedControl with more than three options shall become a SelectField.

## Choosing a navigation control

- **NAV-082** To swap content in the same place, Tabs or SegmentedControl shall be used and not links styled as tabs or drawer rows. *Review: Fail if links or drawer rows are styled as tabs.*
- **NAV-083** To jump within a long page, in-page anchor links styled as TextLink shall be used.
- **NAV-084** Jumping within a page shall not use Tabs. *Review: Fail if Tabs are used only to scroll to sections.*
- **NAV-085** Pages shall not use scroll-jacking.
- **NAV-086** A sticky mini table of contents shall be used only on long documents. *Review: Pass if sticky TOC appears only on brand book or help pages.*
- **NAV-087** To go to another page, a TextLink in the destination module colour (.sn-link.sn-m-<key>), a LauncherCard or a NavDrawer row shall be used.
- **NAV-088** Buttons styled as links and Button --primary shall not be used for navigation.
- **NAV-089** To step through a sequence, PeriodNav, review-queue prev/next buttons or MediaViewer arrows shall be used. *Review: Pass if sequence stepping uses one of these components.*
- **NAV-090** Pagination numbers for time and tabs per week shall not be used. *Review: Fail if time periods use numbered pagination or per-week tabs.*
- **NAV-091** To act on the current object, Button, OverflowMenu or ContextMenu shall be used and not links.
- **NAV-092** An element that changes the URL shall be an a[href] and an element that only changes state shall be a button; one that does both shall be an a[href] that the app intercepts.

## PeriodNav

- **NAV-098** Weeks shall start on Monday.
- **NAV-100** Planning views shall allow navigating to future periods.
- **NAV-102** The selected period shall be held in the URL as `?week=YYYY-Www` (ISO week) or `?day=YYYY-MM-DD` (ISO date), and PeriodNav previous and next shall be icon buttons with aria-keyshortcuts "[" and "]".

## Launcher and index cards

- **NAV-113** Index cards inside a module shall use Card (neutral) or SetCard with the title as the link; footers may hold actions.
- **NAV-114** Launcher cards and content cards shall not be mixed in one grid.

## SongNodes routing

- **NAV-129** SongNodes App.tsx shall route with createBrowserRouter and not branch on window.location.pathname.
- **NAV-130** The SongNodes Shell route element shall render AppHeader, NavDrawer, CommandPalette, the toast region and an Outlet.
- **NAV-131** URL state shall be read and written with useSearchParams and the Zustand store shall hold data and not which panel is open.
- **NAV-174** The SongNodes router shall mount `AuthCallbackPage` at `/callback/:provider` and `/oauth/callback` as top-level routes outside the `Shell` route.
- **NAV-175** The SongNodes `Shell` route shall have `ErrorPage` as its errorElement and a catch-all `*` child rendering `ErrorPage` with code 404.
- **NAV-176** `App.tsx` shall not choose the rendered view from the `djModeEnabled` flag.

## Page titles and module band

- **NAV-136** Every routed page shall set the `AppHeader` page title and the document title to its own `PageHeader` lead and title on every route change; a page shall never show the title of another page, and a title that is not known yet shall be the module index title and never a placeholder such as "---".
- **NAV-137** The `PageHeader` lead shall be the module label exactly as written in the `NavDrawer` and the module band.
- **NAV-138** Every page inside a module, sub-pages included, shall begin with the module band, with "› sub-page" on a sub-page; the band link shall be the way back to the module index, and a separate "Back to …" button or link shall not exist above or beside the `PageHeader`.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
