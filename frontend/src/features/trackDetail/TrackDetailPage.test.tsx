/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import TrackDetailPage from './TrackDetailPage';
import { usePageHeader } from '../../shell/AppShell';
import { fetchLibraryTracks } from '../../services/unifiedTrackService';

vi.mock('../../shell/AppShell', () => ({
  usePageHeader: vi.fn(),
}));

vi.mock('../../store/useStore', () => ({
  useGraphNodes: () => [
    {
      id: 'track-123',
      artist: 'Bicep',
      title: 'Glue',
      bpm: 130,
      key: '8A',
      energy: 7,
      duration: 269,
      genre: 'Breakbeat',
      track: {
        id: 'track-123',
        artist: 'Bicep',
        name: 'Glue',
        bpm: 130,
        key: '8A',
        energy: 7,
        duration: 269,
        genre: 'Breakbeat',
      },
    },
    {
      id: 'track-456',
      artist: 'Overmono',
      title: 'So U Kno',
      bpm: 132,
      key: '9A',
      energy: 8,
      duration: 310,
      track: {
        id: 'track-456',
        artist: 'Overmono',
        name: 'So U Kno',
        bpm: 132,
        key: '9A',
        energy: 8,
      },
    },
  ],
  useGraphEdges: () => [
    {
      id: 'edge-1',
      source: 'track-123',
      target: 'track-456',
      type: 'Proven transition',
      weight: 3.5,
    },
  ],
}));

vi.mock('../../services/unifiedTrackService', () => ({
  fetchLibraryTracks: vi.fn().mockResolvedValue({
    tracks: [
      {
        id: 'track-123',
        artist: 'Bicep',
        title: 'Glue',
        bpm: 130,
        key: '8A',
        energy: 7,
        durationSec: 269,
        genre: 'Breakbeat',
        source: 'PBS',
        tidalUrl: 'https://listen.tidal.com/track/12345678',
      },
    ],
    source: 'library-fixture',
  }),
}));

describe('TrackDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders track details with key, BPM, energy and connected transitions', async () => {
    render(
      <MemoryRouter initialEntries={['/tracks/track-123']}>
        <Routes>
          <Route path="/tracks/:id" element={<TrackDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /Track:\s*Bicep – Glue/ })).toBeTruthy();
    expect(usePageHeader).toHaveBeenCalledWith({
      lead: 'Track',
      title: 'Bicep – Glue',
      current: 'library',
    });

    expect(screen.getByText('8A')).toBeTruthy();
    expect(screen.getByText('A minor')).toBeTruthy();
    expect(screen.getByText('130')).toBeTruthy();
    expect(screen.getByText('7 / 10')).toBeTruthy();

    expect(screen.getByText(/Overmono –/)).toBeTruthy();
    expect(screen.getByText(/So U Kno/)).toBeTruthy();
    expect(screen.getByText('3.5')).toBeTruthy();
  });

  it('sets Library index title in AppHeader while loading and until track is known', async () => {
    let resolveLibrary!: (value: Awaited<ReturnType<typeof fetchLibraryTracks>>) => void;
    vi.mocked(fetchLibraryTracks).mockImplementationOnce(
      () => new Promise((resolve) => { resolveLibrary = resolve; })
    );

    render(
      <MemoryRouter initialEntries={['/tracks/lib-only-1']}>
        <Routes>
          <Route path="/tracks/:id" element={<TrackDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(usePageHeader).toHaveBeenCalledWith({
      lead: 'Library',
      title: 'Melbourne crate',
      current: 'library',
    });

    resolveLibrary({
      tracks: [
        {
          id: 'lib-only-1',
          artist: '3.14 (AR)',
          title: 'My Type of House',
          mix: null,
          durationSec: 360,
          bpm: 124,
          key: '8A',
          energy: 6,
          genre: 'House',
          label: null,
          source: 'library-fixture',
          isTarget: false,
          targetPriority: null,
          tidalUrl: null,
        },
      ],
      source: 'library-fixture',
    });

    expect(await screen.findByRole('heading', { level: 1, name: /Track:\s*3\.14 \(AR\) – My Type of House/ })).toBeTruthy();
    expect(usePageHeader).toHaveBeenLastCalledWith({
      lead: 'Track',
      title: '3.14 (AR) – My Type of House',
      current: 'library',
    });
  });

  it('renders not found state and keeps Library index title in AppHeader when track id does not exist', async () => {
    render(
      <MemoryRouter initialEntries={['/tracks/nonexistent-track']}>
        <Routes>
          <Route path="/tracks/:id" element={<TrackDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Track not found in library')).toBeTruthy();
    expect(usePageHeader).toHaveBeenCalledWith({
      lead: 'Library',
      title: 'Melbourne crate',
      current: 'library',
    });
    const calls = vi.mocked(usePageHeader).mock.calls;
    for (const [arg] of calls) {
      expect(`${arg.lead}: ${arg.title}`).not.toContain('---');
      expect(`${arg.lead}: ${arg.title}`).not.toContain('– – –');
    }
  });
});
