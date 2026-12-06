# Identity and icons

Wordmark, document titles, favicons, Lucide icon meanings, go icons, accessible names and text glyphs.

## Wordmark

- **ICO-002** The wordmark shall be set in Sora weight 800 via --font-display with letter-spacing -0.01em.
- **ICO-003** The wordmark shall use brand-strong in the dark theme and brand in the light and booth themes, and on-brand when placed on a brand fill.
- **ICO-004** The wordmark shall not use other colours, gradients or shadow.
- **ICO-005** The wordmark shall be 1.125rem in AppHeader and display-xl on the Cover.
- **ICO-006** The wordmark shall not be set smaller than 0.875rem.
- **ICO-007** The music library product name shall be "Music library" set in the same style as the wordmark, in sentence case.
- **ICO-008** Prose shall refer to the music library as "the music library". *Review: Prose mentions use lower-case "the music library".*
- **ICO-009** The Naarm Set Builder artifact may add the page title "Set builder" but its wordmark shall be "Music library".
- **ICO-011** The favicon shall not be a gradient tile with drawn nodes and a note.

## Document titles

| Page | `<title>` |
|---|---|
| Home | `SongNodes` |
| Set builder, one set | `Peak time Friday · Set builder · SongNodes` |
| Track detail | `Bicep – Glue · Library · SongNodes` |
| Graph | `Graph · SongNodes` |
| Errors | `Page not found · SongNodes` |
| Music library | `Crate · Music library` |
| Unsaved work | `• Peak time Friday · Set builder · SongNodes` |

- **ICO-012** The document title shall follow the pattern "<Page title> · <Module> · SongNodes" using a middle dot (U+00B7) with a space either side.
- **ICO-013** The document title shall drop the module segment when the page title equals the module.
- **ICO-014** The document title shall be updated on every route change.
- **ICO-015** The document title of unsaved work shall be prefixed with "• ".
- **ICO-016** The frontend index.html shall not contain the title "SongNodes DJ - Interactive Mixing Assistant".
- **ICO-045** The HomePage document title shall be exactly "SongNodes".
- **ICO-046** Music library page titles shall follow the pattern "<Page title> · Music library".

## Favicon

- **ICO-017** One favicon shall be used for every page and module; module-coloured favicons shall not be used.
- **ICO-018** favicon.svg shall be a rounded tile (radius 22% of size) in the brand dark value with "SN" in Sora 800 in the on-brand colour, centred.
- **ICO-019** The favicon set shall also provide 16 and 32 px PNGs, a 180 px apple-touch-icon drawn as a full-bleed square without its own rounded corners, 512 and 192 px icons, a maskable variant with 20% safe padding, and a manifest.webmanifest linked from index.html.
- **ICO-020** Favicons shall be linked in head and in manifest.webmanifest with theme_color #222222, background_color #222222 and name "SongNodes".
- **ICO-047** The 16px favicon shall show "S" only when "SN" is not legible at that size. *Review: Review the 16px render for legibility of SN; accept S only if SN fails.*
- **ICO-048** PNG favicons shall be rendered from `source/` by a script using the self-hosted Sora font, and a PNG favicon shall be linked only when its rendered file exists; otherwise only `favicon.svg` shall be linked.

## Icon meaning table

| Icon | Meaning | Where |
|---|---|---|
| `activity` | Pipeline module | Drawer, launcher, links to Pipeline |
| `archive` | Archive | Target tracks, saved sets |
| `archive-restore` | Restore from archive | Archived lists |
| `arrow-down` | Move down one slot | `SetSlot`, ordered lists |
| `arrow-up` | Move up one slot | `SetSlot`, ordered lists |
| `arrow-up-down` | Sort options | Sort menu on phones |
| `audio-waveform` | Audio analysis; analysis pending (card flag) | `WaveformStrip` header, analysis jobs |
| `bell` | Alert settings | Settings, monitoring alerts |
| `bug` | Report a problem / diagnostics | Help menu, dev diagnostics |
| `calendar` | Pick a date | `DateField` |
| `calendar-range` | Pick a period | `PeriodNav` picker |
| `camera` | Take a photo | `PhotoCapture` |
| `chart-column` | Statistics | Stats views, "Show chart" |
| `chart-line` | Trend over time | Trend toggles, energy curve view |
| `check` | Done / chosen | `Checklist`, menu selection, `CopyButton` success |
| `chevron-down` | Expand | `Disclosure`, `ShowMore`, select menus |
| `chevron-left` | Previous | `PeriodNav`, `MediaViewer` |
| `chevron-right` | Next / open detail | `PeriodNav`, `MediaViewer`, drill-in rows |
| `chevron-up` | Collapse | Open `Disclosure` |
| `circle-alert` | Error | `InlineMessage` bad, `ErrorState`, `Toast` bad |
| `circle-check` | Success; a done suggestion action | `Toast` ok, `Banner` ok |
| `circle-dot` | Set as now playing | Context menu, Play mode |
| `circle-help` | Help | Help menu; fallback for unknown icon names |
| `circle-x` | Clear the field | `SearchField`, `ChipInput` |
| `clipboard-check` | Review queue; check a service match (card flag) | Data-quality review |
| `clock` | Time / last heard | Meta lines, column hints |
| `cloud-off` | Server unreachable, showing cached data | `ConnectionStatus` |
| `copy` | Copy; twice in this set (card flag) | `CopyButton` |
| `crosshair` | Reset view | Graph canvas |
| `database` | Database | `ServiceStatus` |
| `disc-3` | Track | Track detail, track rows without artwork |
| `download` | Download a file | Export actions |
| `ellipsis` | More actions (page, header) | `OverflowMenu` in `AppHeader`, `PageHeader` |
| `ellipsis-vertical` | More actions (row, card) | `DataTable` rows, card footers |
| `external-link` | Opens another site; as a go icon's badge, opens that SongNodes page in a new tab | Beatport, TIDAL, Grafana links; `SongNodes.goIcon` |
| `eye` | Show | `SecretField`, graph layers |
| `eye-off` | Hide | `SecretField`, graph layers |
| `file-input` | Import a file | `FileDrop`, import actions |
| `file-json` | JSON file | Export menu item |
| `file-text` | Text or CSV file | Export menu item, tracklist text |
| `flag` | Flagged for a check; "Check energy" card flag | Flagged rows, "Needs an energy check" |
| `focus` | Isolate neighbourhood | Graph |
| `funnel` | Filters | "Filters" button opening `FilterRail` |
| `gauge` | Energy; energy jump (card flag) | Energy controls and filter labels |
| `git-merge` | Merge duplicates | Artist attribution fixer |
| `grip-vertical` | Drag to reorder | `SetSlot`, sortable lists |
| `hash` | External ID | ISRC, Spotify ID rows |
| `headphones` | Preview listen | Track preview button |
| `history` | Run history | `LogPage`, recent |
| `house` | Home | Drawer first row |
| `image` | Image | `MediaViewer`, artwork placeholders |
| `info` | Information; the `InfoTip` button, "about this" | `Banner` info, `InfoTip` |
| `keyboard` | Keyboard shortcuts | More menu, `ShortcutSheet` |
| `layers` | Graph layers | `GraphControls` |
| `layout-grid` | Grid view | View switch |
| `library-big` | Library module | Drawer, launcher, links to Library |
| `link` | Copy link to this view | Overflow menus |
| `list` | List view | View switch |
| `list-filter` | Saved filter presets | `FilterRail` |
| `list-music` | Set builder module | Drawer, launcher, links to Set builder |
| `locate-fixed` | Find in graph | Graph, track rows |
| `lock` | Locked slot; locked off target (card flag) | `SetSlot` |
| `lock-open` | Unlocked slot | `SetSlot` |
| `log-out` | Disconnect a service | Settings connections |
| `map-pin` | Waypoint | Pathfinder |
| `maximize-2` | Full screen | Graph, `MediaViewer` |
| `menu` | Open navigation | `AppHeader` hamburger |
| `minimize-2` | Exit full screen | Graph, `MediaViewer` |
| `minus` | Decrease | `NumberField` stepper, zoom slider |
| `monitor` | System theme | `PreferencesPanel` |
| `moon` | Dark theme | `PreferencesPanel` |
| `music` | Genre / pillar | Filter group labels |
| `pause` | Pause | Graph simulation, preview |
| `pencil` | Edit | Rows, detail pages |
| `piano` | Key & mood module; no key and key clash (card flags) | Drawer, launcher, links to Key & mood |
| `play` | Play / resume | Preview, graph simulation |
| `plug` | Services module; not on a service (card flag) | Drawer, launcher, links to Services |
| `plus` | Add | Add to set, new item, `NumberField` stepper |
| `printer` | Print | "Print set" (SongNodes `PrintSheet` only) |
| `radio-tower` | Sources module | Drawer, launcher, links to Sources |
| `redo-2` | Redo | Set builder |
| `refresh-cw` | Refresh / try again | Data refresh, `ErrorState` retry |
| `rotate-ccw` | Reset to defaults | Controls, graph simulation restart |
| `route` | Pathfinder module | Drawer, launcher, links to Pathfinder |
| `save` | Save | "Save set" |
| `scan-search` | Find similar tracks | Track rows, context menu |
| `search` | Search | `SearchField`, `AppHeader` |
| `server` | Service or API instance | `ServiceStatus` |
| `settings` | Settings | More menu, `SettingsPage` |
| `share-2` | Graph module | Drawer, launcher, links to Graph |
| `shuffle` | Try another take | Set builder |
| `skip-forward` | Skip | Review queue |
| `sliders-horizontal` | Graph controls | `GraphControls` button |
| `star` | Priority / favourite | Target tracks priority |
| `sun` | Light theme | `PreferencesPanel` |
| `table-2` | Table view | View switch, "Show as table" |
| `tag` | Tags | `CategoryTag` filters, tag editing |
| `timer` | Set length; no BPM and BPM jump (card flags) | Set controls |
| `trash-2` | Delete | Overflow menus (always confirmed) |
| `triangle-alert` | Warning | `InlineMessage` warn, `Banner` warn |
| `undo-2` | Undo | Set builder, toasts |
| `upload` | Upload | `FileDrop`, `PhotoCapture` |
| `user` | Artist | Attribution, artist rows |
| `wand-sparkles` | Build set automatically | "Build set" |
| `wifi` | Live updates connected | `ConnectionStatus` |
| `wifi-off` | Device offline | `ConnectionStatus` |
| `x` | Close / remove | Dialogs, sheets, chips, remove slot |
| `zoom-in` | Zoom in | Graph |
| `zoom-out` | Zoom out | Graph |

## Banned substitutions

| Was | Use |
|---|---|
| 🔧 Filters | `sliders-horizontal` "Graph controls" |
| 🔍 in placeholders and empty states | `search` icon outside the input; empty states use `EmptyState` with `search` |
| ▶️ PLAY / 📋 PLAN | `SegmentedControl` "Play" / "Plan", text only |
| 🎭 Key & Mood, 🗺️ Pathfinder | Tab text only "Key & mood", "Pathfinder" |
| 🎧 Spotify, 🎯 Targets | Tab text only "Spotify", "Target tracks" |
| 🎨 Fix Artist Attribution | `user` "Fix artist attribution" |
| 📝 Import Tracklist | `file-input` "Import tracklist" |
| 💾 / 📤 / 📥 / 🗑 / ✏ | `save` / `download` / `file-input` / `trash-2` / `pencil` |
| ✅ ❌ ⚠ in messages | `circle-check` / `circle-alert` / `triangle-alert` |
| ⚡ energy, 📊 stats, 🔄 refresh, ⚙ settings | `gauge`, `chart-column`, `refresh-cw`, `settings` |
| 🎉 success flourish | Nothing |

## Go icons

- **ICO-053** A go icon shall be the target module's icon drawn at 84% toward the top left with a half-size `external-link` badge in its lower right corner, cut only at the badge's corner.
- **ICO-054** A go icon shall be made only with `SongNodes.goIcon(<module>)` and shall not be a separate icon file.
- **ICO-055** Every source link to another SongNodes page (`sn-link--src`, `SongNodes.sourceLink`) shall begin with the target module's go icon before its words.
- **ICO-056** A source link to a place on the same page shall have no go icon.
- **ICO-057** A source outside SongNodes shall link to the SongNodes page where that data comes in and take that page's go icon. *Review: Review source links for external data and confirm they target the SongNodes intake page.*
- **ICO-058** A link with a go icon shall open in a new tab, and a navigation link without a source role shall carry no go icon and shall open in the same tab.
- **ICO-059** A go icon shall follow the text size (18px default) with its badge stroke thickened to match the glyph.
- **ICO-060** A go icon shall be `aria-hidden="true"` and its link shall include "(opens in a new tab)" in `sn-sr` text.

## Accessible names

- **ICO-032** Decorative icons next to a label shall have aria-hidden="true" and focusable="false".
- **ICO-033** Meaningful standalone icons outside a button shall be created with SongNodes.icon(name, { label }) so they carry role="img" and aria-label.
- **ICO-035** Icon-only buttons shall have a Tooltip with the same words as the accessible name, plus the shortcut where one exists, except the InfoTip button and a dismissed warning's icon.
- **ICO-036** An accessible name shall not rely on the title attribute alone.
- **ICO-037** A two-state button shall either keep one accessible name and change aria-pressed, or change its label to name the action it will take next without aria-pressed; it shall never do both.
- **ICO-052** A dismissed warning's icon (`.sn-dismissed`) shall carry its name in both `aria-label` and `title` in the form "Show warning: <warning>".

## Text glyphs

| Meaning | Glyph | Where |
|---|---|---|
| ok / perfect | ● | `StatusPill`, `CompatibilityBadge` |
| fair / compatible | ◐ | same |
| warn | ▲ | `StatusPill` |
| possible | ○ | `CompatibilityBadge` |
| bad / clash | ✕ | both; `.sn-field__error` |
| info | i | `StatusPill` info |
| running | ↻ | `StatusPill` running |
| idle | – | `StatusPill` idle |
| unknown | ? | "key ?", "BPM ?" |
| sort | ↑ ↓ | `DataTable` headers |
| external | ↗ | `.sn-link--ext` |
| chip on | ✓ | `FilterChip` pressed |

- **ICO-038** Status and verdicts shall use text glyphs from SongNodes.GLYPH, and actions and objects shall use Lucide icons. *Review: Status/verdict elements contain a GLYPH character; action buttons contain a Lucide icon.*
- **ICO-039** Each text glyph shall be used only for its meaning in the glyph table. *Review: Glyph usage matches the glyph table meaning.*
- **ICO-040** A status pill or compatibility badge shall carry a glyph and shall not carry a Lucide icon.
- **ICO-041** A button shall carry a Lucide icon and shall not carry a text glyph, except the ↑ ↓ sort glyph of a DataTable header.
- **ICO-042** Compatibility verdicts shall not use the glyphs ✓, ✗, ~ or "✓✓".

## Favicon files

| File | Size | Content |
|---|---|---|
| `favicon.svg` | vector | Rounded tile (radius 22%) #9b85cb, "SN" Sora 800 #160f26, centred |
| `favicon-16.png`, `favicon-32.png` | 16, 32 | Same, rendered |
| `apple-touch-icon.png` | 180 | Same, full-bleed square |
| `favicon-512.png`, `icon-192.png` | 512, 192 | Same, plus `maskable` variant with 20% safe padding |

## Icon set and meanings

- **ICO-022** The lucide-react dependency shall be pinned to an exact version without a caret.
- **ICO-026** Icon size shall be 16px in dense tables and chips, 18px by default, 20px in AppHeader and drawer rows, and 24px (.sn-icon--lg) in empty states and launcher cards.
- **ICO-027** Icon stroke width shall not be scaled with icon size.
- **ICO-028** A new icon shall be added only when its meaning is not already in the icon meaning table, by copying its SVG into assets/Icons, rebuilding the bundle and adding a row to the icon meaning table. *Review: New icon has no existing equivalent in the table and a table row is added.*
- **ICO-049** The design system shall ship its Lucide icons as SVG files in `assets/Icons/` and inline them in `bundle.js` behind `SongNodes.icon(name)`.
- **ICO-050** The `lucide-react` version and the design system icon set shall be updated together. *Review: On any lucide-react bump, confirm assets/Icons was refreshed to the same Lucide version in the same change.*
- **ICO-051** `SongNodes.icon` shall draw `circle-help` for an unknown icon name.

## No emoji

- **ICO-031** UI shall show no emoji: each shall be replaced by the icon or text-only form given in the banned-substitutions table. *Review: Each former emoji site uses the substitution from the table.*

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
