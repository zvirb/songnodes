/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { IntelligentBrowser } from './IntelligentBrowser';
import type { Track } from './types';

const current: Track = { id: 'c', name: 'Strobe', artist: 'Deadmau5', bpm: 128, key: '8A', energy: 6 };
const other: Track = { id: 't1', name: 'Anneessens', artist: 'DkA', bpm: 127, key: '8A', energy: 6 };

function renderBrowser(currentTrack: Track | null) {
  return render(
    <IntelligentBrowser
      currentTrack={currentTrack}
      allTracks={[current, other]}
      onTrackSelect={vi.fn<(track: Track) => void>()}
      graphEdges={[{ source: 'c', target: 't1', weight: 3, type: 'transition' }]}
    />,
  );
}

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn<() => void>();
});
afterEach(cleanup);

describe('IntelligentBrowser side panel (IR11, FBK-094)', () => {
  it('with nothing playing holds only its EmptyState and the shortcuts disclosure', () => {
    const { container } = renderBrowser(null);
    expect(screen.getByText('Nothing playing yet')).toBeTruthy();
    expect(screen.queryByRole('listbox', { name: 'Track recommendations' })).toBeNull();
    expect(container.querySelector('#recommendations-list')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Skip to track recommendations' })).toBeNull();
    expect(screen.getByText('Keyboard shortcuts')).toBeTruthy();
  });

  it('with a track playing keeps the recommendations list and the skip link', () => {
    renderBrowser(current);
    expect(screen.queryByText('Nothing playing yet')).toBeNull();
    expect(screen.getByRole('listbox', { name: 'Track recommendations' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Skip to track recommendations' })).toBeTruthy();
    expect(screen.getByText('Keyboard shortcuts')).toBeTruthy();
  });
});
