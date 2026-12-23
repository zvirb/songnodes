/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { describe, expect, it, vi, afterEach, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { UnifiedTrack } from '../../types/unifiedTrack';
import { MoveNext } from './MoveNext';
import CamelotPage from './CamelotPage';
import { usePageHeader } from '../../shell/AppShell';

const mockState = vi.hoisted(() => ({
  tracks: [] as UnifiedTrack[],
  source: 'backend' as 'backend' | 'library-fixture' | 'mixed',
}));

function makeTrack(overrides: Partial<UnifiedTrack> & { id: string; artist: string; title: string }): UnifiedTrack {
  return {
    mix: null,
    durationSec: 320,
    bpm: 126,
    key: null,
    energy: null,
    genre: 'House',
    label: null,
    source: 'backend',
    isTarget: false,
    targetPriority: null,
    tidalUrl: null,
    ...overrides,
  };
}

vi.mock('../../hooks/useUnifiedTracks', () => ({
  useUnifiedTracks: () => ({
    tracks: mockState.tracks,
    targetTracks: [],
    isLoading: false,
    error: null,
    source: mockState.source,
    setTrackAsTarget: vi.fn<() => void>(),
    removeTargetTrack: vi.fn<() => void>(),
    refresh: vi.fn<() => Promise<void>>(),
  }),
}));

vi.mock('../../shell/AppShell', () => ({
  usePageHeader: vi.fn<() => void>(),
}));

beforeEach(() => {
  mockState.source = 'backend';
  mockState.tracks = [
    makeTrack({ id: '1', artist: 'Artist A', title: 'Track A', key: '8A', bpm: 124, energy: 0.8 }),
    makeTrack({ id: '2', artist: 'Artist B', title: 'Track B', key: '8B', bpm: 126, energy: 0.6 }),
  ];
});

afterEach(() => {
  cleanup();
});

describe('CamelotPage', () => {
  it('renders page header with Key & mood lead matching band link and track table', () => {
    render(
      <MemoryRouter>
        <CamelotPage />
      </MemoryRouter>
    );
    const h1 = screen.getByRole('heading', { level: 1 });
    const bandLink = screen.getByRole('link', { name: 'Key & mood' });
    expect(bandLink).toBeDefined();
    expect(h1.querySelector('.sn-lead')?.textContent).toBe(`${bandLink.textContent}:`);
    expect(h1.textContent).toBe('Key & mood: Camelot wheel');
    expect(usePageHeader).toHaveBeenCalledWith({
      lead: 'Key & mood',
      title: 'Camelot wheel',
      current: 'harmony',
    });
    expect(screen.getByText('Keys, mood and energy across the library.')).toBeDefined();
    expect(screen.getByText('Artist A –')).toBeDefined();
    expect(screen.getByText('Track A')).toBeDefined();
    expect(screen.queryByText(/Data source:/i)).toBeNull();
  });

  it('plots energy from the same values shown in the table, counts keyed tracks in view, and omits Data source: backend', () => {
    mockState.source = 'backend';
    mockState.tracks = [
      makeTrack({ id: 't1', artist: 'Bicep', title: 'Glue', key: '8A', bpm: 130, energy: 4 }),
      makeTrack({ id: 't2', artist: 'Overmono', title: 'So U Kno', key: '8B', bpm: 132, energy: 6 }),
      makeTrack({ id: 't3', artist: 'Four Tet', title: 'Baby', key: '9A', bpm: 128, energy: 8 }),
      makeTrack({ id: 't4', artist: 'Joy Orbison', title: 'flight fm', key: '2A', bpm: 136, energy: 8 }),
      makeTrack({ id: 't5', artist: 'Floating Points', title: 'Birth4000', key: null, bpm: 131, energy: 5 }),
    ];

    const { container } = render(
      <MemoryRouter>
        <CamelotPage />
      </MemoryRouter>
    );

    expect(screen.queryByText(/Data source/i)).toBeNull();
    expect(screen.queryByText(/No energy to plot/i)).toBeNull();

    const summary = container.querySelector<HTMLElement>('.sn-camelot-page__summary');
    expect(summary).not.toBeNull();
    if (!summary) throw new Error('expected summary');

    const keysTerm = within(summary).getByText('Keys found');
    expect(keysTerm.parentElement?.querySelector('dd')?.textContent).toBe('4');

    const rangeTerm = within(summary).getByText('Energy range');
    expect(rangeTerm.parentElement?.querySelector('dd')?.textContent).toBe('4–8');

    const bucketCount = (level: number) =>
      Number(container.querySelector(`g[data-energy="${level}"]`)?.getAttribute('data-count') ?? '-1');

    expect(bucketCount(4)).toBe(1);
    expect(bucketCount(5)).toBe(1);
    expect(bucketCount(6)).toBe(1);
    expect(bucketCount(7)).toBe(0);
    expect(bucketCount(8)).toBe(2);

    const seg2A = container.querySelector('.sn-camelot-wheel__seg[data-key="2A"]');
    if (!seg2A) throw new Error('expected 2A segment');
    fireEvent.click(seg2A);

    expect(within(summary).getByText('Keys found').parentElement?.querySelector('dd')?.textContent).toBe('1');
    expect(bucketCount(8)).toBe(1);
    expect(bucketCount(4)).toBe(0);
    expect(bucketCount(6)).toBe(0);
  });

  it('shows the energy empty state only when no listed track has an energy value', () => {
    mockState.tracks = [
      makeTrack({ id: 'n1', artist: 'Objekt', title: 'Theme From Q', key: '8A', bpm: 129, energy: null }),
      makeTrack({ id: 'n2', artist: 'Call Super', title: 'Every Mouth Teeth Missing', key: '9A', bpm: 127, energy: null }),
    ];

    const { container } = render(
      <MemoryRouter>
        <CamelotPage />
      </MemoryRouter>
    );

    expect(screen.getByText('No energy to plot')).toBeDefined();
    expect(screen.getByText(/None of these tracks has an energy value yet/i)).toBeDefined();
    expect(container.querySelector('.sn-chart-frame')).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Energy' })).toBeNull();
  });

  it('leaves out Keys found when no track in the feed has a key', () => {
    mockState.tracks = [
      makeTrack({ id: 'u1', artist: 'Skee Mask', title: 'Flyby VFR', key: null, bpm: 134, energy: 6 }),
      makeTrack({ id: 'u2', artist: 'upsammy', title: 'Wild Chamber', key: null, bpm: 132, energy: 7 }),
    ];

    const { container } = render(
      <MemoryRouter>
        <CamelotPage />
      </MemoryRouter>
    );

    expect(screen.queryByText('Keys found')).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Key' })).toBeNull();
    expect(screen.queryByText('No energy to plot')).toBeNull();
    expect(container.querySelector('g[data-energy="6"]')?.getAttribute('data-count')).toBe('1');
    expect(container.querySelector('g[data-energy="7"]')?.getAttribute('data-count')).toBe('1');
  });
});

describe('CamelotPage wheel', () => {
  it('renders exactly one wheel SVG in the wheel card, no overlay, with library counts', () => {
    const { container } = render(
      <MemoryRouter>
        <CamelotPage />
      </MemoryRouter>
    );
    const card = container.querySelector('.sn-camelot-page__wheel-card');
    expect(card).not.toBeNull();
    if (!card) throw new Error('expected wheel card');
    expect(container.querySelectorAll('svg.sn-camelot-wheel__svg')).toHaveLength(1);
    expect(card.querySelectorAll('svg.sn-camelot-wheel__svg')).toHaveLength(1);
    expect(card.querySelectorAll('svg[viewBox="0 0 420 420"]')).toHaveLength(1);
    const label = (code: string) => card.querySelector(`.sn-camelot-wheel__seg[data-key="${code}"]`)?.getAttribute('aria-label') ?? '';
    expect(label('8A')).toContain('1 tracks');
    expect(label('8B')).toContain('1 tracks');
    expect(label('9A')).toContain('0 tracks');
    const counts = Array.from(card.querySelectorAll('.sn-camelot-wheel__count')).map((n) => n.textContent);
    expect(counts).toHaveLength(24);
    expect(counts.filter((t) => t === '1')).toHaveLength(2);
  });
});

describe('MoveNext', () => {
  it('renders EmptyPanel when no key is selected', () => {
    render(<MoveNext activeKey={null} counts={{}} onMove={vi.fn<(key: string) => void>()} />);
    expect(screen.getByText(/Pick a key on the wheel/i)).toBeDefined();
  });

  it('renders 6 move cards when a key is selected', () => {
    const handleMove = vi.fn<(key: string) => void>();
    render(<MoveNext activeKey="8A" counts={{ '9A': 5 }} onMove={handleMove} />);

    expect(screen.getByText('Where can I move next')).toBeDefined();

    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(6);

    expect(screen.getByText('Up one')).toBeDefined();
    expect(screen.getByText('Relative major')).toBeDefined();

    expect(screen.getByText('5 tracks')).toBeDefined();
    expect(screen.getAllByText('0 tracks')).toHaveLength(5);

    fireEvent.click(buttons[1]);
    expect(handleMove).toHaveBeenCalledWith('9A');
  });
});
