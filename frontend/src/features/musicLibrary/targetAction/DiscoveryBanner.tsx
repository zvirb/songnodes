import React, { useId, useState } from 'react';
import { LibraryTrack } from '../data';
import { useUnifiedTracks } from '../../../hooks/useUnifiedTracks';
import { SN, SnIcon } from '../../../lib/songnodes';

interface DiscoveryBannerProps {
  tracks: LibraryTrack[];
}

export const DiscoveryBanner: React.FC<DiscoveryBannerProps> = ({ tracks }) => {
  const { targetTracks, setTrackAsTarget } = useUnifiedTracks();
  const [dismissed, setDismissed] = useState(false);
  const headingId = useId();

  const unenrichedTracks = tracks.filter((t) => !t.bpm || !t.k);

  if (dismissed || unenrichedTracks.length === 0) {
    return null;
  }

  const unTargetedTracks = unenrichedTracks.filter((track) => {
    return !targetTracks.some(
      (t) => t.id === track.id ||
             (t.artist.toLowerCase() === track.a.toLowerCase() && t.title.toLowerCase() === track.t.toLowerCase())
    );
  });

  if (unTargetedTracks.length === 0) {
    return null;
  }

  const handleTargetBatch = () => {
    const tracksToTarget = unTargetedTracks.slice(0, 5);
    tracksToTarget.forEach(track => {
      setTrackAsTarget(track.id, 'medium');

      const searchTerms = [track.a, track.t, track.m].filter(Boolean);

      fetch('/api/v1/target-tracks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: track.t,
          artist: track.a,
          priority: 'medium',
          is_active: true,
          search_terms: searchTerms,
          genres: track.g ? [track.g] : undefined
        })
      }).catch(() => {
      });
    });
  };

  return (
    <aside className="sn-banner task" data-status="info" aria-labelledby={headingId}>
      <span className="sn-banner__icon"><SnIcon name="info" /></span>
      <div className="sn-banner__body">
        <p className="sn-banner__content">
          <span className="sn-banner__title" id={headingId}>Enrichment opportunity</span>{' '}
          {SN.format.count(unTargetedTracks.length)} {unTargetedTracks.length === 1 ? 'track' : 'tracks'} in this view {unTargetedTracks.length === 1 ? 'lacks' : 'lack'} BPM, key, or graph adjacencies and {unTargetedTracks.length === 1 ? 'is' : 'are'} not yet targeted.
        </p>
        <div className="sn-task-acts">
          <button
            type="button"
            className="sn-btn sn-btn--sm"
            onClick={handleTargetBatch}
          >
            Target top un-enriched
          </button>
        </div>
      </div>
      <button
        className="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-banner__dismiss"
        type="button"
        aria-label="Dismiss: Dismiss enrichment banner"
        onClick={() => setDismissed(true)}
      >
        <SnIcon name="x" />
      </button>
    </aside>
  );
};
