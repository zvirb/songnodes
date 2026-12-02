"""
Vocal Detection Module
Detects vocal presence and segments using harmonic-percussive separation
"""
import logging
from typing import List, Dict

import numpy as np
import librosa

logger = logging.getLogger(__name__)


class VocalDetector:
    """
    Detects vocal segments in audio using harmonic-percussive source separation.

    Uses librosa's HPSS to isolate harmonic content, then applies
    spectral analysis to identify vocal characteristics.
    """

    def __init__(
        self,
        frame_length: int = 2048,
        hop_length: int = 512,
        harmonic_threshold: float = 0.3,
        min_segment_duration: float = 1.0
    ):
        """
        Initialize vocal detector.

        Args:
            frame_length: Frame length for STFT
            hop_length: Hop length for STFT
            harmonic_threshold: Threshold for detecting harmonic content
            min_segment_duration: Minimum duration of a vocal segment in seconds
        """
        self.frame_length = frame_length
        self.hop_length = hop_length
        self.harmonic_threshold = harmonic_threshold
        self.min_segment_duration = min_segment_duration

    def detect(self, audio_data: np.ndarray, sample_rate: int) -> List[Dict[str, any]]:
        """
        Detect vocal segments in audio.

        Args:
            audio_data: Audio waveform as numpy array
            sample_rate: Sample rate in Hz

        Returns:
            List of dicts with 'start_time', 'end_time', 'confidence', 'type' keys
        """
        try:
            harmonic, percussive = librosa.effects.hpss(audio_data)

            vocal_segments = self._analyze_harmonic_component(harmonic, sample_rate)

            track_type = self._classify_track_type(vocal_segments, sample_rate)

            logger.info(f"Detected {len(vocal_segments)} vocal segments, track type: {track_type}")
            return vocal_segments

        except Exception as e:
            logger.error(f"Error in vocal detection: {e}")
            return []

    def _analyze_harmonic_component(
        self,
        harmonic: np.ndarray,
        sample_rate: int
    ) -> List[Dict[str, any]]:
        """
        Analyze harmonic component to detect vocal segments.

        Args:
            harmonic: Harmonic component from HPSS
            sample_rate: Sample rate in Hz

        Returns:
            List of vocal segments
        """
        spectral_centroid = librosa.feature.spectral_centroid(
            y=harmonic,
            sr=sample_rate,
            n_fft=self.frame_length,
            hop_length=self.hop_length
        )[0]

        harmonic_rms = librosa.feature.rms(
            y=harmonic,
            frame_length=self.frame_length,
            hop_length=self.hop_length
        )[0]

        harmonic_rms_norm = harmonic_rms / np.max(harmonic_rms) if np.max(harmonic_rms) > 0 else harmonic_rms

        times = librosa.frames_to_time(
            np.arange(len(harmonic_rms)),
            sr=sample_rate,
            hop_length=self.hop_length
        )

        vocal_mask = (harmonic_rms_norm > self.harmonic_threshold)

        segments = self._extract_segments(vocal_mask, times)

        for segment in segments:
            start_idx = np.argmin(np.abs(times - segment['start_time']))
            end_idx = np.argmin(np.abs(times - segment['end_time']))

            avg_centroid = np.mean(spectral_centroid[start_idx:end_idx])

            confidence = self._calculate_vocal_confidence(avg_centroid, sample_rate)
            segment['confidence'] = confidence
            segment['type'] = 'vocal' if confidence > 0.5 else 'melodic'

        return segments

    def _extract_segments(self, mask: np.ndarray, times: np.ndarray) -> List[Dict[str, float]]:
        """
        Extract contiguous segments from boolean mask.

        Args:
            mask: Boolean mask indicating vocal frames
            times: Time points corresponding to mask

        Returns:
            List of segments with start_time and end_time
        """
        segments = []
        in_segment = False
        start_time = 0.0

        for i, is_vocal in enumerate(mask):
            if is_vocal and not in_segment:
                start_time = times[i]
                in_segment = True
            elif not is_vocal and in_segment:
                end_time = times[i - 1]
                duration = end_time - start_time

                if duration >= self.min_segment_duration:
                    segments.append({
                        'start_time': float(start_time),
                        'end_time': float(end_time),
                        'duration': float(duration)
                    })
                in_segment = False

        if in_segment:
            end_time = times[-1]
            duration = end_time - start_time
            if duration >= self.min_segment_duration:
                segments.append({
                    'start_time': float(start_time),
                    'end_time': float(end_time),
                    'duration': float(duration)
                })

        return segments

    def _calculate_vocal_confidence(self, centroid: float, sample_rate: int) -> float:
        """
        Calculate confidence that segment contains vocals based on spectral centroid.

        Args:
            centroid: Average spectral centroid
            sample_rate: Sample rate in Hz

        Returns:
            Confidence score between 0 and 1
        """
        optimal_centroid = 2500.0

        distance = abs(centroid - optimal_centroid)

        confidence = np.exp(-distance / 2000.0)

        return float(np.clip(confidence, 0.0, 1.0))

    def _classify_track_type(
        self,
        vocal_segments: List[Dict[str, any]],
        sample_rate: int
    ) -> str:
        """
        Classify track as instrumental or vocal-heavy.

        Args:
            vocal_segments: List of detected vocal segments
            sample_rate: Sample rate in Hz

        Returns:
            'instrumental', 'vocal', or 'mixed'
        """
        if not vocal_segments:
            return 'instrumental'

        total_vocal_duration = sum(seg['duration'] for seg in vocal_segments)

        # See ADR-067: 15s vocal-heavy threshold assumes 30s preview clips (>50% vocal)
        if total_vocal_duration > 15.0:
            return 'vocal'
        elif total_vocal_duration > 5.0:
            return 'mixed'
        else:
            return 'instrumental'