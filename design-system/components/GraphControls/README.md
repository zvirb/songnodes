# GraphControls

Overlay controls on the graph canvas for zoom, layout, layers, view and colour.

## Markup

```html
<div class="sn-graph-controls">  <!-- container-type: inline-size -->
  <svg class="sn-graph-controls__canvas" role="img" aria-label="Track graph, 1,284 nodes and 5,210 links">…</svg>
  <div class="sn-graph-controls__count">1,284 nodes · 5,210 links</div>
  <div class="sn-graph-controls__status" hidden><span class="sn-pill" data-status="idle">Layout paused</span></div>
  <div class="sn-graph-controls__colour" role="group" aria-labelledby="cb">
    <span class="sn-graph-controls__colour-label" id="vw">View</span>
    <div class="sn-seg" role="group" aria-labelledby="vw"><button aria-pressed="true">Neighbourhood</button><button aria-pressed="false">Whole library</button></div>
    <span class="sn-graph-controls__colour-label" id="cb">Colour by</span>
    <div class="sn-seg" role="group" aria-labelledby="cb"><button aria-pressed="true">Neutral</button><button aria-pressed="false">Energy</button><button aria-pressed="false">Key</button><button aria-pressed="false">Genre</button></div>
    <ul class="sn-graph-controls__legend" aria-label="Legend">…</ul>
  </div>
  <div class="sn-graph-controls__mini" role="img" aria-label="Minimap…"><svg>…<rect class="sn-graph-controls__mini-view"/></svg></div>
  <div class="sn-graph-controls__dock" role="group" aria-label="Graph controls">
    <div class="sn-graph-controls__group">
      <button class="sn-btn sn-btn--icon" aria-label="Zoom in">zoom-in</button>
      <div class="sn-graph-controls__zoom" aria-hidden="true">100%</div>
      <button … aria-label="Zoom out">zoom-out</button><button … aria-label="Fit graph to screen">maximize-2</button><button … aria-label="Reset view">rotate-ccw</button>
    </div>
    <div class="sn-graph-controls__group">
      <button … aria-label="Pause layout">pause</button>
      <div class="sn-graph-controls__layers-wrap"><button … aria-label="Link layers" aria-expanded="false" aria-controls="layers">layers</button>
        <div class="sn-graph-controls__layers" id="layers" hidden role="group">…sn-check per link type…</div></div>
    </div>
  </div>
  <p class="sn-sr" aria-live="polite"></p>
</div>
```

## Anatomy

- **LAY-199** GraphControls groups shall use a surface-1 fill, a 1px line-strong border, radius-control and shadow-2.

## Spec

- **DATA-325** Graph zoom shall step by ×1.25 between 25% (or the Whole library fitted zoom) and 400%, and the zoom buttons shall disable at the limits.
- **DATA-326** The minimap shall be 168×112 bottom-left with fg-3 dots and a 1.5px brand viewport box over a 14% brand wash.
- **INP-394** GraphControls icon buttons shall be 40px Lucide icons with 2px stroke, separated by 1px line dividers, with surface-3 when active or expanded.
- **LAY-161** The Link layers popover shall be 250px wide with shadow-2 and open to the left of the dock, or above the bar on phones.
- **TYP-093** The graph count shall sit top-left in the data font at 12px on surface-1.

## View

| View | Tracks drawn | Fit | Count |
|---|---|---|---|
| Neighbourhood (default) | anchor + tracks within `graph-hood-steps` (3) links; first `graph-hood-first` (35) strongest; "+N weaker links" up to `graph-hood-max` (200) | 25–400% | "200 of 1,284 nodes · 312 links" |
| Whole library | Connected clusters (default, groups ≥ `graph-cluster-min` (3)) or All tracks | every track, below 25% if needed | "1,284 nodes · 5,210 links" |

- **DATA-166** Neighbourhood view shall first draw the anchor and its `graph-hood-first` strongest links, and shall offer the rest through a "+N weaker links" quiet button under the graph count, N being what is left, up to `graph-hood-max` tracks.
- **DATA-167** Whole library view shall offer Connected clusters and All tracks in a second SegmentedControl under View, shown only in Whole library and remembered per device, shall default to Connected clusters, and Connected clusters shall draw only groups of `graph-cluster-min` or more linked tracks.
- **DATA-179** In Whole library view, Fit shall fit every track, may zoom below 25%, and its fitted zoom shall become the zoom-out limit; nodes shall keep a 1.5px minimum radius on screen.
- **DATA-327** The View control shall be a SegmentedControl labelled "View" with Neighbourhood and Whole library, first in the top-right panel above Colour by, defaulting to Neighbourhood and remembered per device.
- **DATA-328** Neighbourhood Fit shall stay within 25–400%.
- **DATA-329** When the neighbourhood cap cuts tracks, the count shall read "N of M nodes · L links" with an InfoTip explaining the cap and pointing to Whole library.
- **DATA-331** The minimap shall show the whole library in both views and, in Neighbourhood, mark where the neighbourhood sits.
- **DATA-332** The graph API shall serve the neighbourhood view without sending the whole library. *Review: Review the neighbourhood API response size.*

## Colour by

- **DATA-089** Graph node fill mode shall be chosen by a "Colour by" SegmentedControl in GraphControls, Neutral (default, fg-2), Energy (energy-1…10), Key (key-* colours) or Genre (chart-1…8), and remembered per device; the graph legend under the controls shall always match the active colour mode.
- **DATA-333** Every graph legend shall end with the two state rings and one strength sample of four lines from Weak to Very strong labelled "Thicker link, stronger".

## States

- **DATA-334** While the graph loads, the count shall read "Loading…" and every button except Fit shall stay enabled.
- **INP-476** When the layout is paused, the button icon shall swap to play, its label to "Resume layout", and an idle "Layout paused" pill shall show at the top.
- **MOT-023** On the 2D graph page `GraphControls` shall always offer "Pause layout" / "Resume layout".
- **MOT-071** While the ring layout is paused every seat shall hold; links and colours shall still update and new tracks shall wait until Resume.

## Accessibility

- **A11Y-215** Every GraphControls icon button shall have an aria-label naming the action and a matching title.
- **A11Y-216** The Link layers popover shall set aria-expanded, move focus inside, and close on Escape (returning focus) or outside click.
- **A11Y-217** Zoom, layout, view and colour changes shall be announced in the GraphControls polite live line.
- **INP-477** GraphControls dock toggle buttons (Pause layout) shall change their label with state and shall not carry aria-pressed.

## Responsive

- **LAY-160** GraphControls shall be a vertical dock bottom-right on desktop and a full-width bottom bar below a 640px container.
- **LAY-162** Below a 640px container the GraphControls zoom percent and minimap shall hide, targets shall be 44px, the View and Colour by panel shall span the top under the count and the status pill shall sit above the bar.

## Do / don't

- **DATA-335** The graph count shall never be hidden.
- **LAY-163** GraphControls shall stay inside the canvas edge with a 12px inset.

## In SongNodes

- **NAV-235** On the 3D graph page GraphControls shall keep Zoom in, Zoom out, Fit, Reset and Link layers, shall not offer Pause layout or View, and shall add a Camera SegmentedControl Free (default), Front, Side and Top whose change is announced in the live line.

## Colour by legend

| Mode | Legend |
|---|---|
| Neutral | "All tracks alike; only states carry colour" |
| Energy | 1–10 ramp, gaps after 4 and 7, "Low 1–4 · Building 5–7 · High 8–10" |
| Key | key-wheel dots with codes ("● 8A") |
| Genre | dot + genre name; `chart-1…8`: House, Techno, UK garage, Electro, Breaks, Drum and bass, Ambient, Other |

Every legend ends with the Selected and Now playing rings and one strength sample: "Thicker link, stronger".

## When to use

- **DATA-323** GraphControls shall be used on every full graph canvas (Play mode, Graph module, Pathfinder map).
- **DATA-324** GraphControls shall not hold filters or search.

## 3D page

- **DATA-336** On the 3D page Colour by shall be fixed to community and the legend shall list the coloured communities.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
