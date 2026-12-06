# ADR-089: GraphVisualization PIXI v8, D3 Layout/Zoom, Coordinate Space, and Rendering Decisions

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/components/GraphVisualization.tsx`

## Context

`GraphVisualization.tsx` couples a PIXI.js v8 WebGL stage/ticker with D3 zoom/pan transforms, ring-seat layout (`graphLayout.seatTracks`), spatial-grid LOD culling, sprite texture atlasing, and Zustand graph/view state. Many subtle invariants prevent zoom-to-cursor drift, click-targeting breakage, infinite React re-render loops, stale hook closures, font-baking race conditions, and PIXI v8 teardown crashes.

## Decision

1. **Design-system tokens, ring-seat layout, and view modes (`GraphStyles` / `GraphControls`):**
   - Node fills, haloed labels, edge stroke bands, and canvas ground are read from design-system tokens via `graphColours()` and rebuilt dynamically on theme changes (`L45`).
   - `TextureAtlasGenerator` uses PIXI identity tint (`0xFFFFFF`) so sprites render pre-baked texture colours unmodified (`L61`) and rounds node radius to integer pixels for atlas cache hits (`L397`).
   - Layout does **not** use repulsive D3 forces: `graphLayout.seatTracks` pins every visible track (`fx`/`fy`) on concentric rings around the anchor (`nowPlaying` else selected track) per DR-034 (`L1080`, `L1115`, `L2837`).
   - When layout is paused, existing seats hold while newly arrived tracks remain unseated and hidden until Resume (`L560`, `L2226`, `L2361`).
   - Graph view mode (`neighborhood` vs. `library`) is persisted per device per DR-057 (`L564`); below 25% zoom, nodes keep at least 1.5px screen size (`L1954`) and only hovered, selected, or now-playing tracks show labels (`L1998`).
   - Link weights map onto four design-system width/opacity bands (DR-035) rather than colours, with path links rendered at least 3px wide at full opacity (`L2040`).

2. **Centered PIXI stage coordinate system & D3 zoom separation:**
   - The PIXI stage origin `(0, 0)` is positioned at the viewport center `(width / 2, height / 2)` (`L168`, `L1301`), requiring the background visual offset to compensate (`L919`) and camera zoom-scaling/focusing offsets to operate relative to viewport center (`L1181`, `L2328`).
   - PIXI wheel events are disabled on the stage and canvas CSS ensures pointer/wheel compatibility so D3 zoom owns viewport zoom/pan (`L784`, `L803`), while `d3.zoom().filter()` allows left-click background pans and blocks right-click (reserved for context menus) and node-originating interactions (`L1150`, `L1168`, `L1741`, `L1757`, `L2503`).
   - D3 zoom handlers write viewport updates into the Zustand store inside `requestAnimationFrame` to decouple zoom events from synchronous React re-renders (`L1256`), and keyboard camera shortcuts ignore inputs/buttons/controls (`L3110`).
   - Camera fit/zoom animations honor `prefers-reduced-motion` (`L2292`).

3. **Hit areas, event handling, and PIXI v8 lifecycle:**
   - Node container `hitArea` radius is computed once on creation and must never be resized during zoom or render updates (`L1292`, `L1531`, `L1958`); child graphics/sprites disable pointer interception so events reach the node container (`L1563`).
   - Clicks use `pointerdown`/`pointerup` with a 5px drag threshold so clicks register reliably while frames animate (`L1698`), and interaction handlers read selection directly from `useStore.getState()` instead of local flags (`L1692`).
   - Font loading (`document.fonts.ready`) is awaited up to 1.5s before first render so PIXI label textures bake Inter instead of a fallback font (`L2899`); on theme change, old textures are destroyed only after all sprites switch to rebuilt textures (`L2876`).
   - Teardown stops D3 simulation before clearing maps (`L2963`), relies on `app.destroy()` to clean internal ticker listeners (`L2930`), manually clears PIXI v8 `renderGroup` before nulling the app ref (`L2980`), and on initialization failure marks initialized `true` to stop retry loops (`L996`).

4. **Performance, LOD culling, incremental updates, and React hook ordering:**
   - Conservative viewport-scaled LOD thresholds keep labels readable further from center (`L213`), edges remain visible unless both endpoints are culled (`L255`), and spatial nearest-node queries check one extra grid ring after finding a candidate (`L328`).
   - Simulation tick is throttled by node count and `renderFrame` is throttled to ~30fps (`L1020`, `L2130`), iterating only LOD-visible edges and nodes (`L2171`, `L2222`) and skipping edge graphics redraws below a sub-pixel delta when path state is unchanged (`L2076`). `renderFrame` still renders while simulation is paused so frozen nodes remain visible (`L1352`, `L2141`).
   - `updateGraphData` hashes structural node IDs rather than layout coordinates (`L2565`), deduplicates edges by canonical order-independent keys (`L2773`), and applies incremental add/remove updates when churn is under 30% (`L2617`).
   - State refs (`isPausedRef`, `graphDataRef`, `updateGraphDataRef`) and callback declaration order (`throttledUpdate`, `stopAnimation` before `startAnimation`, inline zoom handler) prevent stale closures, hook ordering errors, and TDZ issues (`L559`, `L578`, `L1004`, `L1009`, `L1141`, `L1324`, `L1337`, `L2593`, `L2845`, `L3243`).

## Consequences

- Modifications to PIXI zoom/pan, node hit boxes, tick/render throttling, or initialization/destroy order must preserve these invariants.
- Code locations carry one-line `// See ADR-089: ...` pointers back to this ADR.
