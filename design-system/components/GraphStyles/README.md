# GraphStyles

The visual encoding spec the graph renderer follows: layout, nodes, labels, links, legend.

## Layout

- **DATA-169** In Neighbourhood view the graph shall draw one ring guide per link step that holds a track, under links and nodes and not hit-testable, and shall draw none in Whole library.
- **DATA-338** Graph rings shall be ellipses with ring 1 vertical radius graph-ring-first, each next ring graph-ring-step further, and horizontal radius × graph-ring-aspect.
- **DATA-339** Graph seats shall be placed every graph-seat-gap of arc, at least 8 per ring, starting at 12 o'clock.
- **DATA-340** Each seat box shall keep clear the node, its state ring at r + 4 and its label as drawn at graph-label-zoom, and a seat shall be free only if its box overlaps no other (SongNodes.seatBox).
- **DATA-341** The now-playing seat box shall keep its label clear at 100% zoom plus the "Now" tag above it.
- **DATA-342** Seating order shall be the anchor, then repeatedly the unseated track with the strongest link to any seated track, ties broken by more links.
- **DATA-343** The anchor's links shall start at ring 1, other tracks at the ring of their strongest seated link, each taking the first ring outward with a free seat.
- **DATA-344** The anchor's own links shall go round from 12 o'clock in golden-angle steps of 137.5°, strongest first.
- **DATA-345** A linked non-anchor track shall stay within 30° of its strongest seated link's angle and move out a ring rather than across the centre.
- **DATA-346** Unlinked tracks and other groups shall share the outer rings from the ring after the anchor's group, taking the free seat nearest the next golden-angle step.
- **DATA-347** Ring guides shall use sn-graph-styles__ring-guide and be left out of the accessible name.
- **DATA-348** The same input shall give the same seats, with SongNodes.ringLayout(nodes, links, {anchor, prev}) as the reference implementation.

## Canvas

- **COL-157** The graph canvas background shall be sunk.

## Nodes

- **DATA-100** Selected and now rings shall sit on top of every colour mode.
- **DATA-170** After an anchor change the previous anchor shall carry a 2px `line-strong` ring at r + 4 until the anchor changes again.
- **DATA-350** Node radius shall be clamp(4, 4 + 20 × √(links ÷ most links), 24) px.
- **MOT-077** The now-playing node ring shall pulse in a loop from scale 1 to 1.9 while fading over 1.8 s, and shall be a static ring when the Motion preference is reduce, or under prefers-reduced-motion unless Motion is full.
- **MUS-056** A hovered graph node shall have a 2px fg ring at r + 3 and show its label.
- **MUS-057** A selected graph node shall have a 3px brand ring at r + 4 and show its label.
- **MUS-060** Path start, waypoint and finish nodes shall have a 3px mod-paths ring (waypoint dashed 4 3, finish doubled at r + 8) and a radius-7 mod-paths badge reading "S", "1"…, "F" in on-mod-paths, with Start, Waypoint n or Finish in the node's accessible name.
- **MUS-061** Graph nodes outside the filter or selection shall be drawn with their links at opacity-faded and shall not be hit-testable.

## Colour modes

- **DATA-091** In Neutral mode, the default, every graph node shall be filled fg-2 (`--g-node`) with a 1.5px `sunk` outline, and only node states shall carry colour.
- **DATA-093** The Neutral legend shall read "All tracks alike; only the rings carry colour" and list only the state rings Selected, Now and In path.
- **DATA-094** In Energy mode nodes shall be filled with energy-1 to energy-10 by track energy and unknown energy shall be hollow.
- **DATA-095** The Energy legend shall show the 1–10 ramp with gaps after 4 and 7 and the tier words Low · Building · High.
- **DATA-096** In Key mode nodes shall be filled with the key-* Camelot colour and unknown key shall be hollow.
- **DATA-097** The Key legend shall show key-wheel dots with codes and the selected track's clean mixes first.
- **DATA-098** In Genre mode nodes shall use chart-1 to chart-8 in the fixed order House, Techno, UK garage, Electro, Breaks, Drum and bass, Ambient, with the tail grouped as "Other" in chart-8.
- **DATA-099** The Genre legend shall show a swatch and the genre name.

## Labels

- **DATA-168** On the 2D graph, labels shall follow three zoom tiers: none below `graph-label-tier-low`, at most `graph-label-hubs` most-linked labels without overlap between the tiers, and every label in view above `graph-label-tier-high`; hover, selection, now playing and the anchor shall always be labelled.
- **DATA-351** Graph labels shall be hidden while dragging.
- **DATA-352** Graph labels shall be at most 40 characters, then "…".
- **DATA-353** Below full label zoom a hovered or selected label shall be drawn above everything else.

## Links

- **DATA-082** The adjacency edge shall be a solid stroke whose width and opacity come from the link's strength band.
- **DATA-083** The similarity edge shall be dashed 6 4 with butt caps.
- **DATA-084** The collaboration edge shall be a double line, two lines 4px apart, each half the band width and at least 1px.
- **DATA-085** The genre edge shall be a solid stroke whose width comes from the link's strength band.
- **DATA-086** The key_compatibility edge shall be drawn as round dots and shown only when the key layer is on.
- **DATA-087** Graph edges shall be fg-3 at their strength band's opacity and drawn weakest first; a hovered or selected track's edges shall be brand at full opacity while every other edge drops to `graph-edge-dim` of its band opacity; path edges shall be mod-paths and at least 3px wide; faded edges shall be opacity-faded.
- **DATA-175** Graph link strength band cut points shall be the quartiles of the library's own link weights, refitted each weekly run and never hard-coded.
- **DATA-354** The graph shall read the cuts the latest run used through SongNodes.fitEdgeCuts and SongNodes.edgeBand, and shall never hard-code them.
- **DATA-356** Fair, Strong and Very strong links shall always be drawn.
- **MUS-062** Graph edge types (adjacency, similarity, collaboration, genre, key_compatibility) shall be distinguished by stroke pattern, so edge meaning is never carried by colour alone.
- **MUS-063** Graph link strength shall be drawn in four width bands with matching opacity (graph-edge-w-1…4: 1, 2, 3.5 and 6px; graph-edge-op-1…4: 0.35, 0.55, 0.8 and 1).

## Legend

- **DATA-337** The graph legend shall be rendered as sn-graph-styles__legend beside or over the canvas, and the specimen SVG shall not ship as a component.
- **DATA-355** The legend's "How strength is banded" note shall print the cuts in use.
- **DATA-357** The graph legend shall use plain words such as "Similar sound", "Compatible key", "Same artists" and the band names, and show every encoding in use.
- **DATA-358** Legend link-type samples shall be drawn without a band at 2px and opacity-edge.
- **FBK-228** On phones the graph legend shall collapse behind a "Legend" button.

## 3D page

- **A11Y-218** The 3D canvas shall have an accessible name and summary and the page shall include the keyboard-navigable list view.
- **DATA-180** On the 3D page, communities shall be x/y regions and colour, and depth shall be energy 1–10 with high energy nearest the camera; unknown energy shall sit on the middle plane at 5.5, be drawn hollow, say "Energy unknown" on hover and never be invented. *Review: Reviewer checks node positions: community regions in x/y, z from energy, unknown energy at z = 0.*
- **DATA-181** On the 3D page, distance shall fade colour toward sunk, opaque and without transparency, from 0 at the near plane to at most 0.85 at the far plane, and shall never fade the selected, hovered or now-playing node. *Review: Reviewer checks far nodes are opaque and tinted toward the background.*
- **DATA-359** The 3D page shall use three.js WebGLRenderer (WebGL 2) with server-computed positions loaded in a Web Worker as typed arrays and no force simulation.
- **DATA-361** In 3D the eight largest communities shall use chart-1…8 and all others fg-2, with the legend naming each by its most common genre and size.
- **DATA-363** The 3D page shall show at most 100 labels plus hovered, selected and now playing, in the 2D label style.
- **FBK-193** Without WebGL 2 the 3D page shall say "3D needs WebGL 2, which this browser or graphics driver does not provide." with "Open the 2D graph", and after a lost context offer "Reload 3D view".
- **MOT-072** The 3D page shall not rotate automatically; preset views and fit shall move over duration-slow and jump under reduced motion.
- **NAV-226** The 3D graph page at /graph/3d shall be titled "Graph in 3D" and be reached by the graph header's secondary action "View in 3D".
- **NAV-227** The 3D page PageHeader shall carry a secondary action "View in 2D" (not a "Back to …" link), and the selected track and now playing shall carry over both ways via ?track=<id>.
- **RSP-054** 3D nodes shall be one instanced draw and links one instanced draw of camera-facing quads.
- **RSP-055** 3D level of detail shall be chosen by camera distance with hysteresis (switch in at d, out beyond 1.15 × d), using precomputed community summary links when far.
- **RSP-056** The 3D page shall draw only when the camera, data or theme changes, and frame-time adaptation shall never remove nodes or links.
- **RSP-057** 3D picking shall use a GPU ID buffer read back asynchronously or a spatial index, never a per-frame raycast over every object.

## Accessibility

- **A11Y-219** The graph canvas shall have an accessible name and summary, and the selected node's details and neighbours shall be in the side panel and a list view.

## Travel cues

- **MOT-065** The graph travel pulse shall run once along the travelled link after an anchor change, shall never loop, and shall be removed under `prefers-reduced-motion`.
- **MOT-073** The travel pulse shall start after the seats have moved, in the travelled link's own colour at full opacity.
- **MOT-074** When the previous and new anchors have no link, no travel pulse shall run.

## Ring layout tokens

| Token | Value |
|---|---|
| `graph-ring-first` | 58px (ring 1 vertical radius) |
| `graph-ring-step` | 40px |
| `graph-ring-aspect` | 1.7 |
| `graph-seat-gap` | 30px |
| `graph-label-zoom` | 1.5 |
| `graph-hood-steps` | 3 |
| `graph-hood-first` | 35 |
| `graph-hood-max` | 200 |
| `graph-cluster-min` | 3 |
| `graph-label-tier-low` | 60% |
| `graph-label-tier-high` | 140% |
| `graph-label-hubs` | 60 |
| `graph-edge-dim` | ×0.25 |

## Node states

| State | Spec |
|---|---|
| Default | fill `fg-2` (`--g-node`), 1.5px `sunk` outline |
| Hovered | 2px `fg` ring at r + 3 |
| Selected | 3px `brand` ring at r + 4 |
| Now playing | 3px `now` ring at r + 4; "Now" tag 30×14, `now` fill, `on-brand` 700 |
| Previous anchor | 2px `line-strong` ring at r + 4 |
| Path start / waypoint / finish | 3px `mod-paths` ring (waypoint dashed 4 3, finish doubled at r + 8); badge r 7 `mod-paths`, `on-mod-paths` "S", "1"…, "F" |
| Hidden by filter | node and links at `opacity-faded` (0.15), not hit-testable |
| Size | r = clamp(4, 4 + 20 × √(links ÷ most links), 24) px |

## Link strength bands

| Band | Weight | Width | Opacity | Class |
|---|---|---|---|---|
| Very strong | ≥ cut 3 | `graph-edge-w-4` 6px | `graph-edge-op-4` 1 | `--b4` |
| Strong | cut 2 – cut 3 | `graph-edge-w-3` 3.5px | `graph-edge-op-3` 0.8 | `--b3` |
| Fair | cut 1 – cut 2 | `graph-edge-w-2` 2px | `graph-edge-op-2` 0.55 | `--b2` |
| Weak | < cut 1 | `graph-edge-w-1` 1px | `graph-edge-op-1` 0.35 | `--b1` |

## Link types

| Type | Stroke (width from band) |
|---|---|
| adjacency | solid |
| similarity | dash 6 4, butt caps |
| key_compatibility | round dots: dash 0.1 (width + 3px) |
| collaboration | two lines 4px apart, each half band width (≥ 1px) |
| genre | solid |

## Legend markup

```html
<aside class="sn-graph-styles__legend" aria-label="Graph legend">
  <h4>Colour by: genre</h4><ul class="sn-graph-styles__legend-grid"><li><span class="sn-graph-styles__swatch" style="--c: var(--chart-1)"></span>House</li>…</ul>
  <h4>Size</h4>… <h4>Rings</h4>… <h4>Links</h4><li><svg>line sample</svg>Played back to back in a set</li>…
  <h4>Strength</h4><li><svg><line class="sn-graph-styles__edge sn-graph-styles__edge--b4"/></svg>Very strong</li>…
  <p class="caption">Thicker means stronger. Closer rings mean a stronger route from now playing, not a score. Weak links appear when you point at a track.</p>
</aside>
```

## Token read

```js
getComputedStyle(document.documentElement).getPropertyValue("--fg-2") // convert to PIXI number on theme change
```

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
