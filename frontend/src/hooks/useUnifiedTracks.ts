import { create } from 'zustand';
import { useEffect, useCallback } from 'react';
import { UnifiedTrack, UseUnifiedTracks, TargetPriority } from '../types/unifiedTrack';
import { fetchTargetTracks, fetchLibraryTracks } from '../services/unifiedTrackService';
import { getLocalTargets, syncTargetTrack } from '../services/trackSyncAdapter';

interface UnifiedTracksStore {
  tracks: UnifiedTrack[];
  targetTracks: UnifiedTrack[];
  isLoading: boolean;
  error: string | null;
  source: 'backend' | 'library-fixture' | 'mixed';
  isInitialized: boolean;
  setInitialized: (initialized: boolean) => void;
  setTracks: (tracks: UnifiedTrack[], targets: UnifiedTrack[], source: 'backend' | 'library-fixture' | 'mixed') => void;
  setError: (error: string | null) => void;
  setLoading: (isLoading: boolean) => void;
  updateTrackTargetState: (id: string, isTarget: boolean, priority: TargetPriority | null) => void;
}

const useUnifiedTracksStore = create<UnifiedTracksStore>((set) => ({
  tracks: [],
  targetTracks: [],
  isLoading: false,
  error: null,
  source: 'backend',
  isInitialized: false,
  setInitialized: (isInitialized) => set({ isInitialized }),
  setTracks: (tracks, targets, source) => set({ tracks, targetTracks: targets, source }),
  setError: (error) => set({ error }),
  setLoading: (isLoading) => set({ isLoading }),
  updateTrackTargetState: (id, isTarget, priority) => set((state) => {
    const updatedTracks = state.tracks.map(t =>
      t.id === id ? { ...t, isTarget, targetPriority: priority } : t
    );

    const updatedTargets = [...state.targetTracks];
    const targetIdx = updatedTargets.findIndex(t => t.id === id);

    if (isTarget) {
      if (targetIdx >= 0) {
        updatedTargets[targetIdx] = { ...updatedTargets[targetIdx], isTarget, targetPriority: priority };
      } else {
        const track = updatedTracks.find(t => t.id === id);
        if (track) {
          updatedTargets.push({ ...track, isTarget, targetPriority: priority });
        }
      }
    } else {
      if (targetIdx >= 0) {
        updatedTargets.splice(targetIdx, 1);
      }
    }

    return { tracks: updatedTracks, targetTracks: updatedTargets };
  })
}));



export function useUnifiedTracks(): UseUnifiedTracks {
  const { tracks, targetTracks, isLoading, error, source, isInitialized, setInitialized, setTracks, setError, setLoading, updateTrackTargetState } = useUnifiedTracksStore();

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let targets: UnifiedTrack[] = [];
      let libTracks: UnifiedTrack[] = [];
      let dataMode: 'backend' | 'library-fixture' | 'mixed' = 'backend';

      try {
        targets = await fetchTargetTracks();
      } catch (err) {
      }

      try {
        const result = await fetchLibraryTracks();
        libTracks = result.tracks;
        dataMode = result.source;
      } catch (err) {
        throw new Error('Failed to load library data: ' + (err instanceof Error ? err.message : String(err)), { cause: err });
      }

      // See ADR-062: match backend and library tracks by artist and title when IDs differ
      const targetMap = new Map<string, UnifiedTrack>();
      targets.forEach(t => targetMap.set(`${t.artist.toLowerCase()}|${t.title.toLowerCase()}`, t));

      const localTargets = getLocalTargets();

      const hydratedTracks = libTracks.map(t => {
        const localTarget = localTargets[t.id];
        const matchKey = `${t.artist.toLowerCase()}|${t.title.toLowerCase()}`;
        const backendTarget = targetMap.get(matchKey);

        let isTarget = false;
        let priority: TargetPriority | null = null;

        if (localTarget) {
          isTarget = localTarget.isTarget;
          priority = localTarget.priority;
        } else if (backendTarget) {
          isTarget = backendTarget.isTarget;
          priority = backendTarget.targetPriority;
        }

        return {
          ...t,
          isTarget,
          targetPriority: priority
        };
      });

      const allTargetsMap = new Map<string, UnifiedTrack>();
      targets.forEach(t => allTargetsMap.set(t.id, t));

      hydratedTracks.forEach(t => {
        if (t.isTarget) {
          if (!allTargetsMap.has(t.id)) {
            allTargetsMap.set(t.id, t);
          }
        }
      });

      setTracks(hydratedTracks, Array.from(allTargetsMap.values()), dataMode);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [setLoading, setError, setTracks]);

  useEffect(() => {
    if (!isInitialized && tracks.length === 0 && !isLoading && !error) {
      setInitialized(true);
      refresh().catch(err => console.error("Auto-init failed", err));
    }
  }, [isInitialized, setInitialized, tracks.length, isLoading, error, refresh]);

  const setTrackAsTarget = (id: string, priority: TargetPriority = 'medium') => {
    const track = tracks.find(t => t.id === id);
    if (!track) return;

    updateTrackTargetState(id, true, priority);

    syncTargetTrack(id, { title: track.title, artist: track.artist, mix: track.mix }, true, priority).catch(err => {
      // See ADR-062: keep optimistic local target state when backend sync fails
      console.warn('Failed to sync target to backend, saved locally', err);
    });
  };

  const removeTargetTrack = (id: string) => {
    const track = tracks.find(t => t.id === id);
    const targetTrack = targetTracks.find(t => t.id === id);
    if (!track && !targetTrack) return;

    const trackData = track || targetTrack;

    // See ADR-062: backend target records use backend UUIDs while library items match by artist and title
    let targetId: string | undefined;

    if (targetTrack?.source === 'backend') {
      targetId = targetTrack.id;
    } else if (track) {
      const matchKey = `${track.artist.toLowerCase()}|${track.title.toLowerCase()}`;
      const backendTarget = targetTracks.find(t => t.source === 'backend' && `${t.artist.toLowerCase()}|${t.title.toLowerCase()}` === matchKey);
      if (backendTarget) {
        targetId = backendTarget.id;
      }
    }

    updateTrackTargetState(id, false, null);
    if (targetId && targetId !== id) {
       updateTrackTargetState(targetId, false, null);
    }

    syncTargetTrack(
      id,
      { title: trackData!.title, artist: trackData!.artist, mix: trackData!.mix },
      false,
      null,
      targetId
    ).catch(err => {
      console.warn('Failed to sync target removal to backend, saved locally', err);
    });
  };

  return {
    tracks,
    targetTracks,
    isLoading,
    error,
    source,
    setTrackAsTarget,
    removeTargetTrack,
    refresh
  };
}
