# ADR-021: Adjacency diagnostic threshold of per-track degree <= 2

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `analyze-adjacency-problem.js` (lines 61–77)

## Context

`analyze-adjacency-problem.js` diagnoses whether graph edges returned by `/api/graph/edges` represent sequential track-to-track transitions (`n -> n+1`) rather than dense setlist co-occurrence cliques. In sequential setlists, most songs have at most 1 outgoing connection (except last songs) and 1 incoming connection (except first songs), with occasional cross-set overlaps pushing normal tracks slightly above 1.

## Decision

Evaluate `properOutgoing` and `properIncoming` using `count <= 2` as the healthy upper bound and fail the diagnostic check if fewer than 80% of tracks satisfy it.

## Consequences

- Prevents tightening the diagnostic to `<= 1` (which would false-positive on normal multi-set reuse) while still catching clique/all-pairs edge explosions immediately.
