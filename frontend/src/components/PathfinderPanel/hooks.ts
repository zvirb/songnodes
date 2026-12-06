
import { useMachine } from '@xstate/react';
import { useStore } from '../../store/useStore';
import { useEffect, useRef, useCallback } from 'react';
import { pathfinderMachine } from './pathfinder.machine';
import { PathfinderContext, WizardStep } from './types';
import { Track } from '../../types';
import { adaptServerPath } from '../../utils/serverPath';
import { SN } from '../../lib/songnodes';
import { routeTracksFromNodes, trackFromNode } from '../../utils/trackMetadata';
import { useState } from 'react';

export function usePathfinder() {
  const [state, send] = useMachine(pathfinderMachine);

  const { graphData, viewState, pathfinding } = useStore();
  const prevStateRef = useRef(state.context);

  useEffect(() => {
    const prev = prevStateRef.current;
    const curr = state.context;

    if (curr.startTrack?.id !== prev.startTrack?.id) {
      if (curr.startTrack) {
        pathfinding.setStartTrack(curr.startTrack.id);
      }
    }

    if (curr.endTrack?.id !== prev.endTrack?.id) {
      if (curr.endTrack) {
        pathfinding.setEndTrack(curr.endTrack.id);
      } else {
        pathfinding.setEndTrack(null as any);
      }
    }

    if (curr.waypoints.length !== prev.waypoints.length) {
      pathfinding.clearWaypoints();
      curr.waypoints.forEach((w) => {
        pathfinding.addWaypoint(w.track.id);
      });
    }

    if (JSON.stringify(curr.constraints) !== JSON.stringify(prev.constraints)) {
      pathfinding.setPathConstraints({
        timing: {
          ...useStore.getState().pathfindingState.constraints.timing,
          enabled: true,
          targetDuration: curr.constraints.targetDuration * 60, // See ADR-088: shared track durations are normalized in seconds
        }
      });
    }

    if (curr.result !== prev.result) {
      pathfinding.setCurrentPath(curr.result ? adaptServerPath(curr.result) : null);
    }

    prevStateRef.current = curr;
  }, [state.context, pathfinding]);

  const selectedNodeIds = Array.from(viewState.selectedNodes);
  const currentlySelectedTrack =
    selectedNodeIds.length > 0 ? graphData.nodes.find((t) => t.id === selectedNodeIds[0]) || null : null;

  useEffect(() => {
    if (state.context.announcement) {
      const announcement = state.context.announcement;
      setTimeout(() => {
        send({ type: 'ANNOUNCE', message: '' });
      }, 100);
    }
  }, [state.context.announcement, send]);

  const [skippedCount, setSkippedCount] = useState(0);

  const calculate = useCallback(() => {
    if (graphData.nodes.length === 0) {
      send({ type: 'PATH_ERROR', error: 'The graph has not loaded yet.' });
      return;
    }

    let skipCount = 0;
    const validNodes = graphData.nodes.filter((node) => {
      // See ADR-088: keep seconds-only nodes via trackFromNode
      const durationMs = trackFromNode(node).duration_ms;
      if (durationMs === undefined || !(durationMs > 0)) {
        skipCount++;
        return false;
      }
      return true;
    });

    setSkippedCount(skipCount);

    let tracksData: ReturnType<typeof routeTracksFromNodes>;
    try {
      tracksData = routeTracksFromNodes(validNodes);
    } catch (err) {
      send({
        type: 'PATH_ERROR',
        error: err instanceof Error && err.message ? err.message : 'Could not prepare the tracks for routing.',
      });
      return;
    }

    const stripSongPrefix = (id: string) => id.replace(/^song_/, '');
    const ensureTrackInList = (selected: Track | null) => {
      if (!selected) return;
      const rawSelectedId = stripSongPrefix(selected.id);
      const existing = tracksData.find(
        (t) => t.id === selected.id || stripSongPrefix(t.id) === rawSelectedId
      );
      if (!existing) {
        const durationMs =
          selected.duration_ms && selected.duration_ms > 0
            ? Math.round(selected.duration_ms)
            : selected.duration && selected.duration > 0
              ? Math.round(selected.duration * 1000)
              : 240_000;
        tracksData.push({
          id: selected.id,
          name: selected.name || selected.title || '–',
          artist: selected.artist || '–',
          duration_ms: durationMs,
          camelot_key: selected.camelot_key || selected.camelotKey || selected.key,
          bpm: selected.bpm,
          energy: selected.energy,
        });
      }
    };

    ensureTrackInList(state.context.startTrack);
    ensureTrackInList(state.context.endTrack);
    state.context.waypoints.forEach((w) => ensureTrackInList(w.track));
    const edgesData = graphData.edges.map(edge => ({
      from_id: edge.source,
      to_id: edge.target,
      weight: edge.weight || 1.0,
      connection_type: edge.type || 'sequential'
    }));

    send({ type: 'CALCULATE_PATH', tracks: tracksData, edges: edgesData } as any);
  }, [graphData.nodes, graphData.edges, state.context.startTrack, state.context.endTrack, state.context.waypoints, send]);

  return {
    state: state.context,
    machineState: state.value,
    send,
    currentlySelectedTrack,
    availableTracks: graphData.nodes,
    isCalculating: state.matches('calculating'),
    hasResult: state.matches('success'),
    hasError: state.matches('error'),
    calculate,
    skippedCount,
  };
}

export function useWizardNavigation(
  currentStep: WizardStep,
  send: (event: any) => void,
  canGoNext: boolean,
  canGoPrevious: boolean
) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      switch (e.key) {
        case 'ArrowRight':
        case 'Enter':
          if (canGoNext && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            send({ type: 'NEXT_STEP' });
          }
          break;
        case 'ArrowLeft':
          if (canGoPrevious && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            send({ type: 'PREVIOUS_STEP' });
          }
          break;
        case 'Escape':
          e.preventDefault();
          send({ type: 'PREVIOUS_STEP' });
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [currentStep, send, canGoNext, canGoPrevious]);
}

export function usePathfindingAlgorithm() {
  const { pathfindingState } = useStore();

  const getAlgorithmDescription = useCallback((algorithmId: string): string => {
    const descriptions: Record<string, string> = {
      dijkstra: 'Finds the shortest path based on edge weights. Guaranteed optimal.',
      'a-star': 'Heuristic-based search. Fast and efficient for large graphs.',
      'bidirectional-search': 'Searches from both start and end. Good for specific endpoints.',
      'constrained-shortest-path': 'Considers constraints like BPM and key. Most realistic for DJing.',
    };
    return descriptions[algorithmId] || 'Unknown algorithm';
  }, []);

  const getOptimizationLevelDescription = useCallback((level: string): string => {
    const descriptions: Record<string, string> = {
      speed: 'Prioritize calculation speed. May sacrifice path quality.',
      balanced: 'Balance between speed and quality. Recommended for most use cases.',
      quality: 'Prioritize path quality. May take longer to calculate.',
    };
    return descriptions[level] || 'Unknown optimization level';
  }, []);

  return {
    currentAlgorithm: pathfindingState.algorithm,
    optimizationLevel: pathfindingState.optimizationLevel,
    getAlgorithmDescription,
    getOptimizationLevelDescription,
  };
}

export function useFocusManagement(currentStep: WizardStep) {
  const stepRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stepRef.current) {
      stepRef.current.focus();
    }
  }, [currentStep]);

  return stepRef;
}

export function useScreenReaderAnnouncement() {
  const announce = useCallback((message: string, priority: 'polite' | 'assertive' = 'polite') => {
    const announcement = document.createElement('div');
    announcement.setAttribute('role', priority === 'assertive' ? 'alert' : 'status');
    announcement.setAttribute('aria-live', priority);
    announcement.setAttribute('aria-atomic', 'true');
    announcement.className = 'sr-only';
    announcement.textContent = message;

    document.body.appendChild(announcement);

    setTimeout(() => {
      document.body.removeChild(announcement);
    }, 1000);
  }, []);

  return announce;
}

export function useDebouncedConstraintUpdate(send: (event: any) => void, delay: number = 500) {
  const timeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);

  const debouncedUpdate = useCallback(
    (constraints: any) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        send({ type: 'UPDATE_CONSTRAINTS', constraints });
      }, delay);
    },
    [send, delay]
  );

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return debouncedUpdate;
}

export function useFormatDuration() {
  const formatDuration = useCallback((ms: number): string => SN.format.span(ms / 1000), []);

  const formatDurationVerbose = useCallback((ms: number): string => SN.format.span(ms / 1000), []);

  return { formatDuration, formatDurationVerbose };
}
