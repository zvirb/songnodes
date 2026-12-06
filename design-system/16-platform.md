# Platform

Theme preferences, offline behaviour, artifact and iframe embedding, third-party widgets and device classes.

## Preferences

| Preference | Values | Storage key | Attribute on `<html>` | Default |
|---|---|---|---|---|
| Theme | `system`, `dark`, `light`, `booth` | `sn-theme` (absent = system) | `data-theme="dark|light|booth"` | system (dark when OS has no preference) |
| Text size | `s`, `m`, `l`, `xl` | `sn-text-size` | `data-text-size` (absent = m) | m |
| Density | `comfortable`, `compact` | `sn-density` | `data-density` | comfortable |

API: `SongNodes.prefs.setTheme`, `setTextSize`, `setDensity`, `get`, `init`, `applySystem`.

## Themes and preferences

- **PLT-001** Theme, text size, density and motion preferences and dismissals shall be set and read only through `SongNodes.prefs` and `SongNodes.dismissal`; a page shall not read or write their storage keys itself.
- **PLT-002** In React, preferences shall be wrapped in a usePrefs() hook and shall not be duplicated in Zustand.
- **PLT-003** Preferences shall be stored per device in local storage and shall not be put in the URL or synced to the server. *Review: Prefs absent from URL and API calls.*
- **PLT-004** Theme shall take the values system, dark, light or booth, stored in sn-theme (absent means system) and applied as data-theme on html.
- **PLT-006** Density shall take the values comfortable or compact, stored in sn-density and applied as data-density on html (default comfortable).
- **PLT-007** The default theme shall be System, following the OS, and dark when the OS states no preference.
- **PLT-008** The System theme shall follow prefers-color-scheme live by listening to the media query change event and calling prefs.applySystem(). *Review: Changing the OS scheme with System selected updates data-theme without reload.*
- **PLT-009** Booth shall be the recommended theme for the DJ booth and for wall and kiosk displays, chosen by the person and never applied automatically. *Review: No code path sets theme booth without user action.*
- **PLT-010** Booth shall be offered in PreferencesPanel; GraphExplorerPage Play mode may suggest "Booth display" only as a link that opens PreferencesPanel.
- **PLT-015** Under prefers-contrast: more on dark or light, the theme shall not switch automatically and a one-time InlineMessage shall suggest Booth. *Review: Theme unchanged; message shown once.*
- **PLT-017** Under prefers-reduced-motion the graph shall be drawn in its final ring layout at once, without animation. *Review: Graph starts paused and does not animate settling.*

## No flash of the wrong theme

- **PLT-018** An inline script running SongNodes.prefs.init() shall be the first script in head, before any stylesheet, in frontend/index.html and every artifact, so the saved theme, text size, density and motion apply before first paint without a flash.
- **PLT-019** The head shall contain <meta name="color-scheme" content="dark light">.
- **PLT-020** index.html shall not hard-code background #0a0a0a or contain any loading splash or loader markup (such as "INITIALIZING DJ INTERFACE" or a Matrix-green loading screen); the body background shall come from --bg.

## Artifacts

- **PLT-021** Inside artifacts every storage read shall be in try/catch and the page shall render correctly with defaults.
- **PLT-022** Artifacts shall not store sets, filters that matter or anything shared in local storage and shall use the host storage capability. *Review: No shared state in artifact localStorage.*
- **PLT-040** Artifact previews shall not make external fetches; artifacts shall declare what they need.
- **PLT-041** Artifact navigation shall use hash views (#library), not paths.
- **PLT-042** Links to other sites from artifacts shall open in a new tab with rel="noopener".

## Offline and restricted networks

- **PLT-025** The UI chrome shall not use remote images.
- **PLT-026** Icons, CSS and JS shall be self-hosted and shall not be loaded from a CDN (icons inlined in bundle.js, lucide-react bundled).
- **PLT-027** SongNodes shall keep the last graph, library and saved sets in IndexedDB and show them with FreshnessStamp when the API is unreachable. *Review: With API blocked, cached data renders with FreshnessStamp.*
- **PLT-033** While offline, a save shall not be disabled but kept on this device and sent when the connection is back; a write that waits for its answer (deleting a set, removing a streaming service, saving API keys, a Spotify or TIDAL playlist write) shall be disabled with the reason "Saving needs a connection. Your draft is kept on this device."
- **PLT-034** A service worker shall be registered for the app shell using stale-while-revalidate for static assets. *Review: Service worker serves static assets stale-while-revalidate.*
- **PLT-035** The service worker shall use network-first with cache fallback for GET /api/* reads. *Review: GET /api/* handled network-first with cache fallback.*
- **PLT-036** Cache-busting shall use hashed file names and shall not disable caching; index.html shall not contain no-cache meta tags or a script unregistering service workers.
- **PLT-037** Auth callbacks, API keys and write endpoints shall never be cached. *Review: Service worker excludes these requests from caching.*

## Iframes

- **PLT-043** The SongNodes app shall not be embeddable: nginx shall send X-Frame-Options: DENY and frame-ancestors 'none'.
- **PLT-044** A read-only view that must be embedded shall have its own route with frame-ancestors listing the host explicitly.
- **PLT-045** 50x.html shall show the request ID via SSI with ssi on only in the location = /50x.html block, <!--# echo var="request_id" --> in the page, and add_header X-Request-ID $request_id always.
- **PLT-046** Every iframe SongNodes renders shall have a title naming its content.
- **PLT-047** Every iframe SongNodes renders shall have loading="lazy".
- **PLT-048** Every iframe SongNodes renders shall have a sandbox attribute with the minimum tokens.
- **PLT-049** Cross-frame messages shall use postMessage with an explicit targetOrigin and never "*".
- **PLT-050** Cross-frame message payloads shall be typed { type: "songnodes:<event>", version: 1, … }.
- **PLT-051** Cross-frame messages shall be checked for origin on receipt.

## Third-party widgets

- **PLT-052** Third-party widgets shall be contained in a Card with a heading and FreshnessStamp where relevant.
- **PLT-053** The Spotify embed shall use ?theme=0 on dark and booth and the default on light, and shall never be restyled inside.
- **PLT-054** The TIDAL embed shall use TIDAL's dark variant on dark and booth.
- **PLT-055** Swagger UI and GraphiQL shall open in a new tab, be left unstyled, and be linked from MonitoringPage with TextLink --ext.
- **PLT-056** Grafana shall be linked from MonitoringPage with Grafana's dark theme set and shall not be iframed.
- **PLT-057** Our CSS shall never be injected into third-party frames.
- **PLT-058** Each third-party frame shall be wrapped with a visible label such as "Opens on Spotify".
- **PLT-059** Each third-party embed shall provide a non-embedded fallback link when the embed fails or is blocked offline.

## Device classes

| Class | Width / input | Tables | Graph | Set builder |
|---|---|---|---|---|
| Desktop | ≥ `bp-desktop` 1100px | Full `DataTable` | Canvas + side panel | Controls left, wave and running order right |
| Tablet | `bp-tablet` 768–1099px | `.sn-tablebox` scroll, sticky first column | Full-width canvas, panel as `SideSheet` | One column, controls in `Disclosure` |
| Phone | < 768px (narrow < `bp-phone` 480px) | Two-line list rows | List first, canvas on demand | Running order list, up/down buttons |
| Wall / booth | ≥ `bp-wall` 1920px | Track, Key, BPM, Energy | Play mode only | Read-only running order, current slot `--now` |

- **LAY-172** On desktop, tables shall be the full DataTable in comfortable or compact density.
- **PLT-060** On desktop (>= bp-desktop 1100px) the layout shall be rail plus content with side sheets opening beside content, and three regions at bp-wide.
- **PLT-061** On tablet (768–1099px) the layout shall be one content column; the filter rail shall be a "Filters" SideSheet below 1024px and stay visible beside the content from 1024px.
- **PLT-062** On phone (<768px) the layout shall be one column with 16px gutters and a full-width primary action.
- **PLT-063** On tablet, tables shall scroll in .sn-tablebox with a sticky first column.
- **PLT-065** On wall/booth screens (>= bp-wall 1920px) the type scale shall go one step up with control-lg targets and tables limited to Track, Key, BPM and Energy.
- **PLT-066** On tablet the graph shall use a full-width canvas with the panel as a SideSheet.
- **PLT-068** On wall/booth screens the graph shall be Play mode only showing now playing and up next.
- **PLT-070** On phone the set builder shall be a running order list with drag handles replaced by up/down buttons.
- **PLT-071** On wall/booth screens the set builder shall be a read-only running order with the current slot marked --now.
- **PLT-073** Hover shall never hold the only path to information: anything in a Tooltip shall also show on keyboard focus and on a long press on touch, and be reachable in a detail view.
- **PLT-074** Double-tap zoom shall be disabled only on the graph canvas (touch-action: none) and the global touchend preventDefault in main.tsx shall be removed.
- **PLT-075** The context menu shall not be blocked globally and shall be prevented only on canvases where ContextMenu replaces it.

## No-flash theme script

```html
<script>
  (function () {
    try {
      var d = document.documentElement, t = localStorage.getItem("sn-theme");
      d.setAttribute("data-theme", t || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"));
      var s = localStorage.getItem("sn-text-size"); if (s && s !== "m") d.setAttribute("data-text-size", s);
      d.setAttribute("data-density", localStorage.getItem("sn-density") === "compact" ? "compact" : "comfortable");
    } catch (e) { document.documentElement.setAttribute("data-theme", "dark"); }
  })();
</script>
<meta name="color-scheme" content="dark light">
```

## ConnectionStatus states

| Condition | Text | Icon |
|---|---|---|
| Online and live | hidden | – |
| WebSocket dropped | Live updates paused | `cloud-off` |
| Device offline | Offline. Showing data from 06:00 | `wifi-off` |
| Retrying with backoff | Reconnecting… | – |

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
