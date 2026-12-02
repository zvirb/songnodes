# ADR-065: Frontend Graph Layout and View Geometry

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/lib/graphLayout.ts`
  - `frontend/src/lib/graphView.ts`

## Context

Graph layout and view level-of-detail in the frontend adhere strictly to SongNodes Design System specifications (`DR-034`, `DR-035`, `DR-057`, and `GX5`):

1. **Deterministic ring layout (`graphLayout.ts`):**
   - Spacing and seating delegate directly to design-system tokens and `SN.ringLayout` / `SN.seatBox`; link strength renders as stroke weight, never distance.
   - `pickAnchor` preserves any kept whole-library anchor still present in the graph so live updates do not re-seat every track unnecessarily.
   - `seatAnchorTransition` (`GX5`) seats the target anchor `B` at `(0, 0)`, pins `fromAnchor` `A` on Ring 1 along exact `-v`, preserves mutual-neighbour half-planes relative to `A <-> B`, and fans new neighbours into `+v` angular gaps.
   - `edgeBandOf` and `computeEdgeVisibility` normalize occurrence-count link weights (>1) by the strongest link weight before delegating to `SN.edgeBand`.
   - `interpolateSeatsPolar` interpolates `(r, theta)` along the shortest angular arc so orbiting nodes glide around the centre rather than cutting straight interior chords.
   - `fitTransform` computes offsets relative to the canvas centre because the PIXI stage is already centred (`stage = centre + offset`).
2. **View cap, minimum dot radius, and progressive label LOD (`graphView.ts`):**
   - Implements `DR-057` neighbourhood cap (`graph-hood-steps`, `graph-hood-max`) vs whole-library view, allowing whole-library Fit to zoom below the 25% floor.
   - Enforces a 1.5px minimum screen node radius below 25% zoom so macro library structure remains legible.
   - Enforces progressive label LOD: only focused tracks show labels below 25% zoom, 1-link neighbours and Ring 1 (from `RING1_LABEL_ZOOM`) join progressively, and all node labels appear only at/above `graph-label-zoom` (1.5).

## Decision

Keep all layout spacing, anchor retention, `GX5` polar transition geometry, weight normalization, canvas-centre camera offsets, 1.5px floor radius, and label LOD thresholds synchronized with the design-system bundle, with one-line `// See ADR-065` pointers in code.

## Consequences

Local overrides to spacing, linear chord interpolation, raw unscaled occurrence weights, or lowered label-zoom thresholds violate DR-034/DR-035/DR-057 visual parity and break unit tests in `graphLayout.test.ts` and `graphView.test.ts`.
