/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { MoveNext } from './MoveNext';
import CamelotPage from './CamelotPage';
import { usePageHeader } from '../../shell/AppShell';

globalThis.window.SongNodes = {
  format: {
    dateOnly: (d: string) => d,
    count: (c: number) => c.toString(),
    bpm: (b: number) => b.toString()
  },
  camelot: (k: string) => k,
  status: () => ({ status: 'ok', label: 'ok' }),
  icon: () => '<svg></svg>',
  html: { energy: () => '<span>energy</span>', key: (k: string) => `<span>${k}</span>` }
} as unknown as typeof window.SongNodes;

vi.mock('../../hooks/useUnifiedTracks', () => ({
  useUnifiedTracks: () => ({
    tracks: [
      { id: '1', artist: 'Artist A', title: 'Track A', key: '8A', bpm: 124, energy: 0.8 },
      { id: '2', artist: 'Artist B', title: 'Track B', key: '8B', bpm: 126, energy: 0.6 },
    ],
    isLoading: false,
    source: 'library-fixture'
  })
}));

vi.mock('../../shell/AppShell', () => ({
  usePageHeader: vi.fn(),
}));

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
    expect(card!.querySelectorAll('svg.sn-camelot-wheel__svg')).toHaveLength(1);
    expect(card!.querySelectorAll('svg[viewBox="0 0 420 420"]')).toHaveLength(1);
    const label = (code: string) => card!.querySelector(`.sn-camelot-wheel__seg[data-key="${code}"]`)?.getAttribute('aria-label') ?? '';
    expect(label('8A')).toContain('1 tracks');
    expect(label('8B')).toContain('1 tracks');
    expect(label('9A')).toContain('0 tracks');
    const counts = Array.from(card!.querySelectorAll('.sn-camelot-wheel__count')).map((n) => n.textContent);
    expect(counts).toHaveLength(24);
    expect(counts.filter((t) => t === '1')).toHaveLength(2);
  });
});

describe('MoveNext', () => {
  it('renders EmptyPanel when no key is selected', () => {
    render(<MoveNext activeKey={null} counts={{}} onMove={vi.fn()} />);
    expect(screen.getByText(/Pick a key on the wheel/i)).toBeDefined();
  });

  it('renders 6 move cards when a key is selected', () => {
    const handleMove = vi.fn();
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
