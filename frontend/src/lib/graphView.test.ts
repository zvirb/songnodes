/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clusterMin,
  connectedClusterTracks,
  cullCollidingLabels,
  drawnRadius,
  fitFloor,
  GRAPH_COLOUR_MODES,
  GRAPH_LIBRARY_SCOPES,
  hoodSize,
  labelsForAll,
  labelsOverlap,
  labelTiers,
  labelZoom,
  readGraphColourMode,
  readGraphLibraryScope,
  readGraphView,
  shouldRenderNodeLabel,
  storeGraphColourMode,
  storeGraphLibraryScope,
  storeGraphView,
  viewTracks,
  zoomLabelTier,
  zoomRange,
  type LabelCandidate,
} from './graphView';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

const tree = (n: number) => {
  const ids = Array.from({ length: n }, (_, i) => `t${i}`);
  const links = ids.slice(1).map((id, i) => ({
    source: `t${Math.floor(i / 3)}`,
    target: id,
    weight: 1 + ((i + 1) % 3),
  }));
  return { ids, links };
};

const star = (spokes: number) => {
  const ids = ['hub', ...Array.from({ length: spokes }, (_, i) => `s${i + 1}`)];
  const links = Array.from({ length: spokes }, (_, i) => ({
    source: 'hub',
    target: `s${i + 1}`,
    weight: spokes - i,
  }));
  return { ids, links };
};

const mixedTopology = () => {
  const ids = ['c1', 'c2', 'c3', 'c4', 'p1', 'p2', 'solo1', 'solo2'];
  const links = [
    { source: 'c1', target: 'c2', weight: 0.9 },
    { source: 'c2', target: 'c3', weight: 0.8 },
    { source: 'c3', target: 'c4', weight: 0.7 },
    { source: 'p1', target: 'p2', weight: 0.95 },
  ];
  return { ids, links };
};

describe('viewTracks — Neighbourhood cap and +N weaker links', () => {
  it('caps default initial Neighbourhood view to anchor plus 35 strongest links and reports weakerCount', () => {
    const { ids, links } = star(80);
    const initial = viewTracks('neighbourhood', ids, links, 'hub');
    expect(initial.anchor).toBe('hub');
    expect(initial.ids?.size).toBe(36);
    expect(initial.ids?.has('hub')).toBe(true);
    expect(initial.ids?.has('s1')).toBe(true);
    expect(initial.ids?.has('s35')).toBe(true);
    expect(initial.ids?.has('s36')).toBe(false);
    expect(initial.weakerCount).toBe(45);
    expect(initial.capped).toBe(true);
  });

  it('expands weaker links up to graph-hood-max (200) when expanded is true', () => {
    const { ids, links } = star(250);
    const initial = viewTracks('neighbourhood', ids, links, 'hub');
    expect(initial.ids?.size).toBe(36);
    expect(initial.weakerCount).toBe(164);
    expect(initial.capped).toBe(true);

    const expanded = viewTracks('neighbourhood', ids, links, 'hub', hoodSize(), { expanded: true });
    expect(expanded.ids?.size).toBe(200);
    expect(expanded.weakerCount).toBe(0);
    expect(expanded.capped).toBe(true);
    for (const id of initial.ids ?? []) {
      expect(expanded.ids?.has(id)).toBe(true);
    }
  });

  it('draws every reachable track without weakerCount when within the 35-link first cap', () => {
    const { ids, links } = star(20);
    const cut = viewTracks('neighbourhood', ids, links, 'hub');
    expect(cut.ids?.size).toBe(21);
    expect(cut.weakerCount).toBe(0);
    expect(cut.capped).toBe(false);
  });

  it('supports explicit steps and max without first cap, and caps at max strongest first', () => {
    const small = tree(500);
    const withinThree = viewTracks('neighbourhood', small.ids, small.links, 't0', { steps: 3, max: 200 });
    expect(withinThree.ids?.size).toBe(40);
    expect(withinThree.capped).toBe(false);

    const large = tree(5000);
    const capped = viewTracks('neighbourhood', large.ids, large.links, 't0', { steps: 10, max: 200 });
    expect(capped.ids?.size).toBe(200);
    expect(capped.capped).toBe(true);
  });

  it('with no anchor picks the most-linked track', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const links = [
      { source: 'a', target: 'b', weight: 1 },
      { source: 'c', target: 'b', weight: 1 },
      { source: 'd', target: 'b', weight: 1 },
    ];
    expect(viewTracks('neighbourhood', ids, links, null).anchor).toBe('b');
  });
});

describe('viewTracks — Whole library Connected clusters vs All tracks', () => {
  it('defaults Whole library to Connected clusters (>= 3 linked tracks), filtering singletons and pairs', () => {
    const { ids, links } = mixedTopology();
    expect(GRAPH_LIBRARY_SCOPES.map((s) => s.id)).toEqual(['clusters', 'all']);
    expect(readGraphLibraryScope()).toBe('clusters');

    const cut = viewTracks('library', ids, links, 'c1');
    expect(cut.ids).toEqual(new Set(['c1', 'c2', 'c3', 'c4']));
    expect(cut.anchor).toBe('c1');
    expect(cut.capped).toBe(false);
  });

  it('clears anchor when the previous anchor was a singleton excluded by Connected clusters', () => {
    const { ids, links } = mixedTopology();
    const cut = viewTracks('library', ids, links, 'solo1');
    expect(cut.ids).toEqual(new Set(['c1', 'c2', 'c3', 'c4']));
    expect(cut.anchor).toBeNull();
  });

  it('draws every track including singletons and pairs when All tracks is selected', () => {
    const { ids, links } = mixedTopology();
    storeGraphLibraryScope('all');
    expect(readGraphLibraryScope()).toBe('all');
    expect(viewTracks('library', ids, links, 'solo1')).toEqual({
      ids: null,
      anchor: 'solo1',
      capped: false,
      weakerCount: 0,
    });
  });

  it('computes connectedClusterTracks directly for custom thresholds', () => {
    const { ids, links } = mixedTopology();
    expect(connectedClusterTracks(ids, links, 3)).toEqual(new Set(['c1', 'c2', 'c3', 'c4']));
    expect(connectedClusterTracks(ids, links, 2)).toEqual(new Set(['c1', 'c2', 'c3', 'c4', 'p1', 'p2']));
  });
});

describe('zoom in each view', () => {
  it('Neighbourhood keeps 25–400%; Whole library lets a lower fit become the zoom-out limit', () => {
    expect(zoomRange('neighbourhood', 0.05)).toEqual({ min: 0.25, max: 4 });
    expect(zoomRange('library', 0.05)).toEqual({ min: 0.05, max: 4 });
    expect(zoomRange('library', 0.6)).toEqual({ min: 0.25, max: 4 });
    expect(fitFloor('neighbourhood')).toBe(0.25);
    expect(fitFloor('library')).toBeLessThan(0.01);
  });

  it('below 25% nodes stay at least 1.5px on screen', () => {
    expect(drawnRadius(4, 1)).toBe(4);
    expect(drawnRadius(4, 0.25)).toBe(4);
    expect(drawnRadius(4, 0.05) * 0.05).toBeCloseTo(1.5);
  });
});

describe('remembered per device and design tokens', () => {
  it('defaults to Neighbourhood and remembers Whole library', () => {
    expect(readGraphView()).toBe('neighbourhood');
    storeGraphView('library');
    expect(readGraphView()).toBe('library');
  });

  it('falls back to defaults when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => storeGraphView('library')).not.toThrow();
    expect(() => storeGraphLibraryScope('all')).not.toThrow();
    expect(readGraphView()).toBe('neighbourhood');
    expect(readGraphLibraryScope()).toBe('clusters');
  });

  it('reads neighbourhood, cluster and label tier tokens with card defaults', () => {
    const values: Record<string, number> = {
      'graph-hood-steps': 3,
      'graph-hood-first': 35,
      'graph-hood-max': 200,
      'graph-cluster-min': 3,
      'graph-label-tier-low': 0.6,
      'graph-label-tier-high': 1.4,
      'graph-label-hubs': 60,
      'graph-label-zoom': 1.5,
    };
    expect(hoodSize((name) => values[name])).toEqual({ steps: 3, first: 35, max: 200 });
    expect(clusterMin((name) => values[name])).toBe(3);
    expect(labelTiers((name) => values[name])).toEqual({ low: 0.6, high: 1.4, hubs: 60 });
    expect(labelZoom((name) => (name === 'graph-label-zoom' ? 2 : undefined))).toBe(2);
    expect(labelZoom(() => undefined)).toBe(1.5);
  });
});

describe('three-tier zoom label rules', () => {
  it('classifies <60% as low, 60%–140% as mid, and >140% as high', () => {
    expect(zoomLabelTier(0.25)).toBe('low');
    expect(zoomLabelTier(0.59)).toBe('low');
    expect(zoomLabelTier(0.6)).toBe('mid');
    expect(zoomLabelTier(1.0)).toBe('mid');
    expect(zoomLabelTier(1.4)).toBe('mid');
    expect(zoomLabelTier(1.41)).toBe('high');
    expect(zoomLabelTier(2.0)).toBe('high');
    expect(labelsForAll(0.59)).toBe(false);
    expect(labelsForAll(0.6)).toBe(true);
  });

  it('always labels focused and anchor tracks across every zoom tier unless hidden on drag', () => {
    for (const zoom of [0.1, 0.5, 0.6, 1.0, 1.4, 1.5, 4.0]) {
      expect(shouldRenderNodeLabel({ zoom, focused: true })).toBe(true);
      expect(shouldRenderNodeLabel({ zoom, focused: false, anchor: true })).toBe(true);
      expect(shouldRenderNodeLabel({ zoom, focused: false, ring: 0 })).toBe(true);
    }
  });

  it('renders zero ambient labels below 60%, hub labels between 60% and 140%, and all labels above 140%', () => {
    expect(shouldRenderNodeLabel({ zoom: 0.5, focused: false, hub: true, neighbour: true, ring: 1 })).toBe(false);
    expect(shouldRenderNodeLabel({ zoom: 0.6, focused: false, hub: true })).toBe(true);
    expect(shouldRenderNodeLabel({ zoom: 1.0, focused: false, hub: false })).toBe(false);
    expect(shouldRenderNodeLabel({ zoom: 1.4, focused: false, hub: false })).toBe(false);
    expect(shouldRenderNodeLabel({ zoom: 1.41, focused: false, hub: false, ring: 3 })).toBe(true);
    expect(shouldRenderNodeLabel({ zoom: 1.5, focused: false, hub: false, ring: 3 })).toBe(true);
  });

  it('hides labels while dragging except for the dragged track itself', () => {
    expect(shouldRenderNodeLabel({ zoom: 1.5, focused: true, dragging: true })).toBe(false);
    expect(shouldRenderNodeLabel({ zoom: 1.0, focused: false, dragging: true, dragged: true })).toBe(true);
  });
});

describe('cullCollidingLabels — 2D screen-space AABB collision rejection', () => {
  it('detects AABB overlap with optional padding', () => {
    const a = { x: 0, y: 0, width: 80, height: 20 };
    const touching = { x: 80, y: 0, width: 80, height: 20 };
    const overlapping = { x: 79, y: 0, width: 80, height: 20 };
    expect(labelsOverlap(a, touching, 0)).toBe(false);
    expect(labelsOverlap(a, touching, 2)).toBe(true);
    expect(labelsOverlap(a, overlapping, 0)).toBe(true);
  });

  it('keeps highest-degree hub labels and rejects overlapping weaker labels in 60%–140% tier', () => {
    const candidates: LabelCandidate[] = [
      { id: 'weaker', x: 100, y: 100, width: 90, height: 24, degree: 5 },
      { id: 'hub', x: 110, y: 104, width: 90, height: 24, degree: 42 },
      { id: 'clear', x: 260, y: 100, width: 90, height: 24, degree: 8 },
    ];
    const kept = cullCollidingLabels(candidates, { zoom: 1.0 });
    expect(kept).toEqual(new Set(['hub', 'clear']));
  });

  it('caps mid-tier ambient hub labels at graph-label-hubs (60) with zero overlaps', () => {
    const candidates: LabelCandidate[] = Array.from({ length: 100 }, (_, i) => ({
      id: `n${i}`,
      x: (i % 10) * 140,
      y: Math.floor(i / 10) * 40,
      width: 100,
      height: 22,
      degree: 100 - i,
    }));
    const kept = cullCollidingLabels(candidates, { zoom: 1.0 });
    expect(kept.size).toBe(60);
    expect(kept.has('n0')).toBe(true);
    expect(kept.has('n59')).toBe(true);
    expect(kept.has('n60')).toBe(false);
  });

  it('returns zero ambient labels below 60% and every in-viewport label above 140%', () => {
    const candidates: LabelCandidate[] = [
      { id: 'anchor', x: 50, y: 50, width: 80, height: 20, degree: 50, anchor: true },
      { id: 'focus', x: 55, y: 52, width: 80, height: 20, degree: 10, focused: true },
      { id: 'a', x: 52, y: 50, width: 80, height: 20, degree: 30 },
      { id: 'b', x: 200, y: 200, width: 80, height: 20, degree: 20 },
      { id: 'off', x: 900, y: 900, width: 80, height: 20, degree: 99, inViewport: false },
    ];
    expect(cullCollidingLabels(candidates, { zoom: 0.5 })).toEqual(new Set(['anchor', 'focus']));
    expect(cullCollidingLabels(candidates, { zoom: 1.0 })).toEqual(new Set(['anchor', 'focus', 'b']));
    expect(cullCollidingLabels(candidates, { zoom: 1.5 })).toEqual(new Set(['anchor', 'focus', 'a', 'b']));
  });

  it('hides ambient and pinned labels while dragging, keeping only a dragged node', () => {
    const candidates: LabelCandidate[] = [
      { id: 'anchor', x: 10, y: 10, width: 80, height: 20, anchor: true },
      { id: 'hub', x: 120, y: 10, width: 80, height: 20, degree: 40 },
    ];
    expect(cullCollidingLabels(candidates, { zoom: 1.0, dragging: true }).size).toBe(0);
    expect(
      cullCollidingLabels([...candidates, { id: 'drag', x: 240, y: 10, width: 80, height: 20, dragged: true }], {
        zoom: 1.0,
        dragging: true,
      }),
    ).toEqual(new Set(['drag']));
  });
});

describe('colour mode', () => {
  it('offers Neutral, Energy, Key and Genre; defaults to none', () => {
    expect(GRAPH_COLOUR_MODES.map((mode) => mode.id)).toEqual(['none', 'energy', 'key', 'genre']);
    expect(readGraphColourMode()).toBe('none');
  });

  it('remembers the chosen mode per device', () => {
    storeGraphColourMode('key');
    expect(readGraphColourMode()).toBe('key');
  });

  it('ignores an unknown stored value', () => {
    localStorage.setItem('sn-graph-colour-mode', 'rainbow');
    expect(readGraphColourMode()).toBe('none');
  });

  it('falls back to none when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => storeGraphColourMode('energy')).not.toThrow();
    expect(readGraphColourMode()).toBe('none');
  });
});
