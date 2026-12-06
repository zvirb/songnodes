# ADR-017: Strip `song_` prefix when matching pathfinder graph tracks

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/features/pathfinder/PathfinderPage.tsx` (line 91)

## Context

`useUnifiedTracks()` returns track IDs as raw UUIDs (or normalized IDs without `song_`), whereas `usePathfinder().availableTracks` from the graph backend can key tracks with a `song_` prefix (`song_<uuid>`). Direct equality lookup against `option.id` fails when one side includes `song_` and the other does not.

## Decision

Strip any leading `song_` prefix from both `option.id` and candidate track `id` / `track_id` fields inside `handleTrackSelect` in `frontend/src/features/pathfinder/PathfinderPage.tsx`, and preserve `song_` on the fallback object when `pf.availableTracks` uses the prefix.

## Consequences

- Autocomplete selection resolves the matching graph track reliably regardless of whether `song_` is present on the track ID.
