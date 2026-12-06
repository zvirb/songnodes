# FC-graph-view: the View choice, ring layout, link bands and the controls dock on /graph (WQ00154)

Outcome: GV1, GV2, GR1 (node spacing), GR1 (anchor and edge bands) and GR2 work as their briefs ask: 12 tests passed, 0 fixme, 0 failed. Nothing for Markus. No fix record.

Run: Opus-04-20261205-1206 (Opus :04 scheduled run), Sat 5 Dec 2026. Claimed with WQ00157 and WQ00162 (Q023): one Vite dev server and one Chromium session.

How it ran: isolated copy of `frontend/` in the device VM, Vite dev server, Playwright, Chromium headless shell, project `chromium`, 1440x900. The graph data comes from two test fixtures through `page.route` (no source file changed): a 300-track hub library (h0 linked to a1..a12, each with 20 leaves, plus a 47-track chain) and a 1,500-track library of five-track chains. Seats, visibility and link widths are read from the PIXI scene the page exposes as `window.__PIXI_APP__` (containers "nodes" and "edges").

## Criteria and tests

| Brief | Acceptance criterion | Test | Result |
| --- | --- | --- | --- |
| GV2, GV1 | View control (Neighbourhood, Whole library) in the top-right panel above Colour by, Neighbourhood pressed | 'the View control sits in the top-right panel ...' | passed |
| GV2, GV1 | Cut neighbourhood: count reads "200 of 300 nodes" with an info button; 200 tracks drawn (graph-hood-max) | same test | passed |
| GV1, GV3 rule | Neighbourhood = anchor plus strongest links within 3 links; tracks not linked to the anchor are not drawn; fit at 25% or more | 'the neighbourhood is the anchor and its strongest links ...' | passed (fit 48%) |
| GV2 | Whole library draws every track, the live line announces it, a reload keeps Whole library | 'Whole library draws every track ...' | passed |
| GV2 | Whole library: Fit below 25% when needed and zoom out stops at the fitted zoom | 'in Whole library Fit may go below 25% ...' | passed (1,500 tracks) |
| GR1 spacing | Whole graph in view on load; only the anchor at 0,0; median nearest neighbour 30-90 px | 'every drawn track is in view on load ...' | passed |
| GR1 bands | Links in at most four widths, each a `graph-edge-w-*` token | 'links are drawn in at most four width bands ...' | passed (6, 3.5, 2 px drawn) |
| GR1 bands | A camera stored by an older version (pan -56,522 / 45,250) is dropped: no "extreme viewport" warning, stored pan 0,0, opening fit used | 'a camera stored by an older version ...' | passed |
| GR1 | Clicking a track selects it: it becomes the anchor at 0,0, every track re-seats and the view fits | 'clicking a track selects it ...' | passed |
| GR2 | Dock bottom-right; Zoom in, Zoom out, Fit, Reset, Pause as 40px buttons with aria-label and title | 'the dock sits bottom-right ...' | passed |
| GR2 | Reset returns to 100%; zoom in shows 125% and announces "Zoom 125%"; `0` fits; `+` steps x1.25 | 'Reset returns to 100% ...' | passed |
| GR2 | Space shows "Layout paused" (idle pill) and the button reads "Resume layout"; Resume clears it | 'Space pauses the layout ...' | passed |
| GR2 | Zoom out stops at 25% in Neighbourhood and the button disables | 'zoom out stops at 25% ...' | passed |

## Notes
- Keys `0`, `+` and Space act only when no control has focus (GR2), so the tests blur the focused button first; with a dock button focused, Space presses that button instead.
- The anchor with nothing playing or selected is the most-linked track (a1, 21 links), not the hub h0 (12 links), as GraphStyles says.
- Not run: the live stack with the real library (WQ00170 and WQ00172 re-run this spec), Firefox, WebKit. Route screenshots (Q031): not applicable, no route changed.

## Fix records for the planner
None.
