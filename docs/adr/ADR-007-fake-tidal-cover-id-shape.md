# ADR-007: Fake TIDAL search returns a raw cover ID rather than a URL

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `tests/fakes/fake_music_services.py` (line 33)

## Context

In `tests/fakes/fake_music_services.py`, the Spotify fake returns full image URLs (`album.images[].url`), whereas `TidalClient` expects TIDAL's `album.cover` field to hold a raw cover identifier (for example a UUID or `"fake_cover_id"`) from which the client constructs the image URL. Replacing `"fake_cover_id"` with an `https://` URL breaks parity with the real TIDAL response contract.

## Decision

Keep `"cover": "fake_cover_id"` (a raw identifier, not a full URL) in `tests/fakes/fake_music_services.py`'s `tidal_search` fixture.

## Consequences

- `TidalClient` URL-construction logic continues to be exercised against the fake music service without masking format mismatches.
