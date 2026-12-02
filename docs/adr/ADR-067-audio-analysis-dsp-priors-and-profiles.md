# ADR-067: Audio Analysis DSP Priors and Profiles

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/audio-analysis/analysis_modules/advanced_features.py`
  - `services/audio-analysis/analysis_modules/beat_grid_analyzer.py`
  - `services/audio-analysis/analysis_modules/key_bpm.py`
  - `services/audio-analysis/analysis_modules/vocal_detector.py`
  - `services/audio-analysis/tests/unit/test_key_bpm.py`

## Context

DSP feature extraction in `services/audio-analysis` embeds genre-specific tempo, pitch-profile, and duration priors that appear arbitrary without context:

1. **Krumhansl-Schmuckler pitch-class profiles (`advanced_features.py`, `key_bpm.py` librosa fallback):**
   - Both correlate normalized chromagrams against the 12-pitch-class Krumhansl-Schmuckler major/minor profiles (`[6.35, 2.23, ...]` and `[6.33, 2.68, ...]`), whereas the Essentia primary path uses `KeyExtractor(profileType='edma')`.
2. **Half-time / double-time BPM folding & 4/4 downbeat grouping (`beat_grid_analyzer.py`, `key_bpm.py`):**
   - `beat_grid_analyzer._refine_bpm` folds estimates `< 60` BPM up by 2x and `> 200` BPM down by 2x, and `_find_downbeats` groups beats in fours assuming 4/4 electronic music meter.
   - `key_bpm.fold_bpm` intentionally folds below `100` BPM (rather than `70`) so half-time drum & bass readings around ~87 BPM double into the `160-180` BPM dance-music range (`100` is the bottom of the house prior).
3. **Essentia sample rate requirement (`key_bpm.py`):**
   - Essentia `RhythmExtractor2013` expects `44100 Hz` float32 mono input, so non-44.1 kHz clips are resampled before Essentia extraction; an `ImportError` fallback stub for `to_camelot` also allows standalone testing when `services.common` is not on `sys.path`.
4. **Preview-length vocal heuristic (`vocal_detector.py`):**
   - Classifies tracks as `'vocal'` when detected vocal duration exceeds `15.0` seconds, calibrated for 30-second Spotify preview clips (>50% vocal coverage).
5. **Relative-key tolerance on synthetic drift test (`tests/unit/test_key_bpm.py`):**
   - Accepts relative minor (`8A`) alongside `8B` (C major) on the 2% tempo/pitch-drift synthetic test case.

## Decision

Retain these DSP profiles, BPM folding thresholds (`100-180` in `key_bpm.py`, `60-200` in `beat_grid_analyzer.py`), 44.1 kHz resampling, `to_camelot` standalone fallback, 15s vocal threshold, and relative-key drift assertion, leaving one-line `# See ADR-067` pointers in code.

## Consequences

Lowering the `key_bpm` fold floor back to `70` leaves ~87 BPM drum & bass tracks un-doubled; skipping the 44.1 kHz resample feeds unsupported rates into Essentia `RhythmExtractor2013`; and changing key profiles or drift assertions breaks existing unit expectations.
