/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, within, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TrackDetailPage } from './TrackDetailPage';
import { usePageHeader } from '../../shell/AppShell';

vi.mock('../../shell/AppShell', () => ({
  usePageHeader: vi.fn<() => void>(),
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

interface MockLibraryRow {
  id: string;
  a: string;
  t: string;
  m?: string | null;
  d?: number | null;
  bpm?: number | null;
  k?: string | null;
  e?: number | null;
  g?: string | null;
  lbl?: string | null;
  src?: string[];
  tidal?: string | null;
}

const DEFAULT_ROWS: MockLibraryRow[] = [
  {
    id: 'track-123',
    a: 'Bicep',
    t: 'Glue',
    bpm: 130,
    k: '8A',
    e: 7,
    d: 269,
    g: 'Breakbeat',
    src: ['PBS_1067'],
    tidal: 'https://listen.tidal.com/track/12345678',
  },
];

function mockLibraryFetch(rows: MockLibraryRow[] = DEFAULT_ROWS) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify(rows), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  );
}

function renderTrackRoute(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/tracks/:id" element={<TrackDetailPage />} />
        <Route path="/track/:id" element={<TrackDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('TrackDetailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockLibraryFetch();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders track details with key, BPM, energy, connected transitions and module band link', async () => {
    renderTrackRoute('/tracks/track-123');

    expect(await screen.findByRole('heading', { level: 1, name: /Track:\s*Bicep – Glue/ })).toBeTruthy();
    expect(usePageHeader).toHaveBeenCalledWith({
      lead: 'Track',
      title: 'Bicep – Glue',
      current: 'library',
    });

    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    const band = document.querySelector('.sn-page-header__band');
    expect(band).toBeInstanceOf(HTMLElement);
    if (!(band instanceof HTMLElement)) return;
    expect(band.textContent).toContain('Library');
    expect(band.textContent).toContain('›');
    expect(band.textContent).toContain('Glue');
    const bandLink = within(band).getByRole('link', { name: 'Library' });
    expect(bandLink.getAttribute('href')).toBe('/library');

    expect(screen.getByText('8A')).toBeTruthy();
    expect(screen.getByText('A minor')).toBeTruthy();
    expect(screen.getByText('130')).toBeTruthy();
    expect(screen.getByText('7 / 10')).toBeTruthy();

    expect(screen.getByText(/Overmono –/)).toBeTruthy();
    expect(screen.getByText(/So U Kno/)).toBeTruthy();
    expect(screen.getByText('3.5')).toBeTruthy();
  });

  it('lists real formatted sources in Source and Heard on and never shows library-fixture', async () => {
    mockLibraryFetch([
      {
        id: 'f0100bc7-a9f6-4b53-94f1-f3d35ed73905',
        a: '3.14 (AR)',
        t: 'My Type of House',
        d: 360,
        bpm: 124,
        k: '8A',
        e: 6,
        g: 'House',
        lbl: null,
        src: ['Balance_Selections', 'ARIA_Club'],
        tidal: null,
      },
    ]);

    renderTrackRoute('/track/f0100bc7-a9f6-4b53-94f1-f3d35ed73905');

    expect(await screen.findByRole('heading', { level: 1, name: /Track:\s*3\.14 \(AR\) – My Type of House/ })).toBeTruthy();

    const identityGroup = screen.getByRole('group', { name: 'Key, tempo, energy and length' });
    expect(within(identityGroup).getByText('Balance Selections')).toBeTruthy();
    expect(within(identityGroup).getByText('ARIA Club Chart')).toBeTruthy();

    const heardOnSection = screen.getByRole('region', { name: 'Heard on' });
    expect(within(heardOnSection).getByText('Balance Selections')).toBeTruthy();
    expect(within(heardOnSection).getByText('ARIA Club Chart')).toBeTruthy();

    const band = document.querySelector('.sn-page-header__band');
    expect(band).toBeInstanceOf(HTMLElement);
    if (!(band instanceof HTMLElement)) return;
    expect(band.textContent).toContain('Library');
    expect(band.textContent).toContain('›');
    expect(band.textContent).toContain('My Type of House');
    expect(within(band).getByRole('link', { name: 'Library' }).getAttribute('href')).toBe('/library');

    expect(document.body.textContent).not.toContain('library-fixture');
  });

  it('shows an en dash in Source and Heard on when a track has no src', async () => {
    mockLibraryFetch([
      {
        id: 'no-src-track',
        a: '3.14 (AR)',
        t: 'My Type of House',
        d: 360,
        bpm: 124,
        k: '8A',
        e: 6,
        g: 'House',
        lbl: null,
        src: [],
        tidal: null,
      },
    ]);

    renderTrackRoute('/track/no-src-track');

    expect(await screen.findByRole('heading', { level: 1, name: /Track:\s*3\.14 \(AR\) – My Type of House/ })).toBeTruthy();

    const identityGroup = screen.getByRole('group', { name: 'Key, tempo, energy and length' });
    expect(within(identityGroup).getByText('–')).toBeTruthy();

    const heardOnSection = screen.getByRole('region', { name: 'Heard on' });
    expect(within(heardOnSection).getByText('–')).toBeTruthy();
    expect(within(heardOnSection).queryByRole('table')).toBeNull();
    expect(document.body.textContent).not.toContain('library-fixture');
  });

  it('sets Library index title in AppHeader while loading and until track is known', async () => {
    let resolveFetch!: (value: Response) => void;
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(
      () => new Promise<Response>((resolve) => { resolveFetch = resolve; })
    );

    renderTrackRoute('/tracks/lib-only-1');

    expect(usePageHeader).toHaveBeenCalledWith({
      lead: 'Library',
      title: 'Melbourne crate',
      current: 'library',
    });

    resolveFetch(
      new Response(
        JSON.stringify([
          {
            id: 'lib-only-1',
            a: '3.14 (AR)',
            t: 'My Type of House',
            m: null,
            d: 360,
            bpm: 124,
            k: '8A',
            e: 6,
            g: 'House',
            lbl: null,
            src: ['Balance_Selections'],
            tidal: null,
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    expect(await screen.findByRole('heading', { level: 1, name: /Track:\s*3\.14 \(AR\) – My Type of House/ })).toBeTruthy();
    expect(usePageHeader).toHaveBeenLastCalledWith({
      lead: 'Track',
      title: '3.14 (AR) – My Type of House',
      current: 'library',
    });
  });

  it('renders not found state and keeps Library index title in AppHeader when track id does not exist', async () => {
    renderTrackRoute('/tracks/nonexistent-track');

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
