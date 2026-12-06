# ADR-037: Serato GEOB binary tag framing and Camelot key mapping conventions

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/serato-integration/serato_parser.py` (lines 48–103, 173–200, 381–433)

## Context

Serato embeds proprietary ID3 `GEOB` binary payloads (`Serato Markers_`, `Serato Markers2`, `Serato BeatGrid`, `Serato Autotags`) whose framing details and numeric key encodings are non-obvious without reverse-engineered offsets and precedence rules:
1. Cue colors are packed in 4-byte `0xFF00RRGGBB` big-endian layout (skipping byte 0 alpha/marker).
2. `Serato Markers_` and `Serato BeatGrid` payloads begin with a 16-byte header, and `Markers_` CUE records start with marker byte `0x00`.
3. `Serato BeatGrid` BPM calculation is preferred over static `ID3`/`Markers2`/`Autotags` BPM when present.
4. `Serato Autotags` maps musical keys to integers `0–11` (minor `A` Camelot wheel) and `12–23` (major `B` Camelot wheel) rotated by `+7` modulo `12` (`0 -> 8A`, `12 -> 8B`).

## Decision

Preserve these exact binary offsets, precedence rules (beatgrid BPM wins), and Camelot offset mappings in `SeratoTagParser` and `SeratoFileParser._serato_key_to_camelot()`.

## Consequences

- Prevents accidental regressions to 0-offset parsing, RGBA byte shifts, or mis-aligned Camelot wheel indices during binary parser maintenance.
