# ADR-034: Keep frontend/src/examples files reference-only and excluded from production imports

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/examples/GraphVisualizationEnhanced.example.tsx` (line 1)
  - `frontend/src/examples/spatialIndexUsage.example.tsx` (line 1)

## Context

`GraphVisualizationEnhanced.example.tsx` and `spatialIndexUsage.example.tsx` illustrate integration patterns for Pixi visual encoding, LOD rendering, edge bundling, and R-tree spatial indexing using mock/placeholder data (`graphData.nodes = []`, mock handlers).

## Decision

Keep both files strictly as reference examples (`*.example.tsx`) and never import them from production routes, components, or bundle entrypoints.

## Consequences

- Prevents placeholder state and mock graph structures from leaking into production bundles while keeping integration patterns type-checked in place.
