// @vitest-environment jsdom
// WQ03092 (SR2: energy-check CardFlag in the Flags cell) and WQ03095 (SR5a: crate-row icon actions and kebab).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LibraryPage from './LibraryPage';
import { loadLibrary } from './data';
import * as storage from './storage';

vi.mock('./data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./data')>();
  return { ...actual, loadLibrary: vi.fn() };
});

vi.mock('./storage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./storage')>();
  return { ...actual, lsGet: vi.fn(), lsSet: vi.fn(), readDraft: vi.fn(), writeDraft: vi.fn() };
});

const unified = vi.hoisted(() => ({
  targetTracks: [] as Array<{ id: string; artist: string; title: string }>,
  setTrackAsTarget: vi.fn(),
}));
vi.mock('../../hooks/useUnifiedTracks', () => ({ useUnifiedTracks: () => unified }));

const row = (id: string, e: number, rev: boolean) => ({
  id, a: `Artist ${id}`, t: `Title ${id}`, m: null, d: null, bpm: 120, k: null, e, p: 'house', rot: 1, tags: [], src: [], last: null,
  rev, mbid: null, mbconf: null, mbdump: null, lbl: null, chart: null, tidal: null, dz: null, bp: null,
});

const mockLibrary = {
  generated: '2026-10-26T00:00:00Z',
  ledger_updated: '2026-10-26T00:00:00Z',
  counts: { tracks: 2, pending: 0, rejected: 0, beatport_check: 0 },
  sources: [],
  runs: [],
  tracks: [row('1', 9, true), row('2', 6, false)],
};

async function renderCrate() {
  render(<MemoryRouter><LibraryPage /></MemoryRouter>);
  await waitFor(() => { expect(document.querySelector('tr[data-id="2"]')).toBeTruthy(); }, { timeout: 3000 });
}

describe('LibraryPage crate rows', () => {
  beforeEach(() => {
    unified.targetTracks = [];
    unified.setTrackAsTarget.mockReset();
    (loadLibrary as any).mockResolvedValue(mockLibrary);
    (storage.lsGet as any).mockImplementation((key: string) => (key === 'sn-filters-library'
      ? { filters: { q: '', tier: [], pillar: [], rot: [1, 2], bpm: [0, 999], excl: [], r: [], rt: [], src: '', tags: [], yr: [] }, sort: { key: 'e', dir: 'descending' } }
      : null));
    (storage.readDraft as any).mockReturnValue({ name: 'Draft', slots: [], tracks: [] });
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it('draws the energy check as a CardFlag in the Flags cell, never as a word in the TrackCell (CFL-013, CFL-015, DATA-122)', async () => {
    await renderCrate();
    const flagged = document.querySelector('tr[data-id="1"]') as HTMLElement;
    const plain = document.querySelector('tr[data-id="2"]') as HTMLElement;

    expect(flagged.hasAttribute('data-flag')).toBe(true);
    const cell = flagged.querySelector('td.sn-cflags-cell') as HTMLElement;
    expect(cell).toBeTruthy();
    const flag = cell.querySelector('.sn-cflag[data-flag="check-energy"]') as HTMLElement;
    expect(flag).toBeTruthy();
    expect(flag.getAttribute('data-tone')).toBe('warn');
    const btn = flag.querySelector('.sn-cflag__btn') as HTMLButtonElement;
    expect(btn.getAttribute('aria-label')).toBe('Check energy');
    expect(btn.hasAttribute('title')).toBe(false);
    const tip = document.getElementById(btn.getAttribute('aria-describedby') ?? '') as HTMLElement;
    expect(tip.getAttribute('role')).toBe('tooltip');
    expect(tip.textContent).toContain('Energy 9 is an estimate from BPM and source.');
    expect(tip.querySelector('a[href="/harmony"]')?.textContent).toContain('Set the energy in Key & mood');
    expect(cell.querySelector('.sn-cflags')?.getAttribute('aria-label')).toBe('Flags for Artist 1 – Title 1');

    const track = flagged.querySelector('.sn-track-cell') as HTMLElement;
    expect(track.querySelector('.sn-cflags, .sn-track-cell__flag:not(.sn-track-cell__flag--info)')).toBeNull();
    expect(track.textContent).not.toContain('Check energy');

    expect(plain.hasAttribute('data-flag')).toBe(false);
    expect(plain.querySelector('td.sn-cflags-cell .sn-cflag')).toBeNull();
    expect(document.querySelector('thead th')?.parentElement?.textContent).toContain('Flags');
  });

  it('shows crate-row actions as icon actions with Tooltips, Add to set first, the rest in a kebab (SUG-001, SUG-009, RAC-050, RAC-070)', async () => {
    await renderCrate();
    const tr = document.querySelector('tr[data-id="2"]') as HTMLElement;
    const zone = tr.querySelector('td.sn-data-table__actions .sn-ract-zone--icons') as HTMLElement;
    expect(zone).toBeTruthy();

    const icons = Array.from(zone.querySelectorAll<HTMLButtonElement>('.sn-sugact .sn-sugact__btn'));
    expect(icons.length).toBeGreaterThan(0);
    expect(icons.length).toBeLessThanOrEqual(4);
    expect(icons.map((b) => b.getAttribute('data-act'))).toEqual(['add', 'target', 'open']);
    expect(icons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Add to set: Artist 2 – Title 2',
      'Add to target tracks: Artist 2 – Title 2',
      'Open track detail: Artist 2 – Title 2',
    ]);
    for (const b of icons) {
      const tip = document.getElementById(b.getAttribute('aria-describedby') ?? '') as HTMLElement;
      expect(tip.getAttribute('role')).toBe('tooltip');
      expect(tip.textContent?.startsWith(b.getAttribute('aria-label')!.split(':')[0])).toBe(true);
    }
    expect(zone.querySelector('.sn-sugact__tip')?.textContent).toBe('Add to set. Adds it to the end of Draft.');

    const kebab = zone.querySelector('.sn-ract-kebab') as HTMLButtonElement;
    expect(kebab.getAttribute('aria-label')).toBe('More actions for Artist 2 – Title 2');
    const items = Array.from(zone.querySelectorAll('.sn-ract-panel [role="menuitem"]')).map((m) => m.textContent?.trim());
    expect(items).toEqual(['Copy artist and title', 'Show only Artist 2']);
    expect(zone.querySelector('[title]')).toBeNull();
  });

  it('runs the icon and kebab actions', async () => {
    await renderCrate();
    const tr = document.querySelector('tr[data-id="2"]') as HTMLElement;
    fireEvent.click(tr.querySelector('.sn-sugact__btn[data-act="add"]') as HTMLElement);
    expect(storage.writeDraft).toHaveBeenCalled();

    fireEvent.click(tr.querySelector('.sn-sugact__btn[data-act="target"]') as HTMLElement);
    expect(unified.setTrackAsTarget).toHaveBeenCalledWith('2', 'medium');

    const kebab = tr.querySelector('.sn-ract-kebab') as HTMLButtonElement;
    fireEvent.click(kebab);
    const panel = tr.querySelector('.sn-ract-panel') as HTMLElement;
    expect(panel.hidden).toBe(false);
    fireEvent.click(Array.from(panel.querySelectorAll<HTMLElement>('[role="menuitem"]')).find((m) => m.textContent?.trim() === 'Show only Artist 2')!);
    await waitFor(() => { expect(document.querySelector('tr[data-id="1"]')).toBeNull(); });
    expect(document.querySelector('tr[data-id="2"]')).toBeTruthy();
  });

  it('marks a track already in target tracks as done', async () => {
    unified.targetTracks = [{ id: 'x', artist: 'artist 1', title: 'title 1' }];
    await renderCrate();
    const done = document.querySelector('tr[data-id="1"] .sn-sugact__btn[data-act="target"]') as HTMLElement;
    expect(done.getAttribute('data-state')).toBe('done');
    expect(done.getAttribute('aria-label')).toBe('In target tracks: Artist 1 – Title 1');
  });
});
