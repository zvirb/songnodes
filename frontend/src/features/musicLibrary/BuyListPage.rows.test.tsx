// @vitest-environment jsdom
// WQ03117 (SR5a for /library/buy): buy-list rows show Mark bought and Search on Beatport as icon actions with Tooltips
// (SongNodes.rowActions; RAC-050, SUG-001, SUG-009).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, waitFor, cleanup, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BuyListPage from './BuyListPage';
import { loadLibrary } from './data';

vi.mock('./data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./data')>();
  return { ...actual, loadLibrary: vi.fn() };
});

const row = (id: string, a: string, t: string, rot: number) => ({
  id, a, t, m: null, d: null, bpm: 124, k: null, e: 6, p: 'house', rot, tags: [], src: [], last: null,
  rev: false, mbid: null, mbconf: null, mbdump: null, lbl: null, chart: null, tidal: null, dz: null, bp: 'bp-' + id,
});

const mockLibrary = {
  generated: '2026-12-10T00:00:00Z',
  ledger_updated: '2026-12-10T00:00:00Z',
  counts: { tracks: 3, pending: 0, rejected: 0, beatport_check: 0 },
  sources: [],
  runs: [],
  tracks: [row('b1', 'Bravo Artist', 'Night Bus', 1), row('b2', 'Charlie', 'First Light', 2), { ...row('b3', 'Owned', 'Track', 1), tags: ['owned'] }],
};

async function renderBuyList() {
  render(<MemoryRouter><BuyListPage /></MemoryRouter>);
  await waitFor(() => { expect(document.querySelector('[data-buy-id="b2"]')).toBeTruthy(); }, { timeout: 3000 });
}

describe('BuyListPage rows', () => {
  beforeEach(() => {
    (loadLibrary as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockLibrary);
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it('draws Mark bought and Search on Beatport as icon actions with Tooltips and no labelled button or Action column', async () => {
    await renderBuyList();
    const rows = Array.from(document.querySelectorAll('tbody tr')).filter((r) => r.querySelector('[data-buy-id]'));
    expect(rows).toHaveLength(2);
    const cell = rows[0].querySelector('td.sn-data-table__actions') as HTMLElement;
    const group = cell.querySelector('.sn-ract-zone--icons .sn-sugact') as HTMLElement;
    expect(group.getAttribute('aria-label')).toBe('Actions for Bravo Artist – Night Bus');
    const btns = Array.from(group.querySelectorAll('.sn-sugact__btn'));
    expect(btns.length).toBeLessThanOrEqual(4);
    expect(btns.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Mark bought: Bravo Artist – Night Bus',
      'Search on Beatport: Bravo Artist – Night Bus',
    ]);
    for (const b of btns) {
      const tip = document.getElementById(b.getAttribute('aria-describedby') ?? '') as HTMLElement;
      expect(tip.getAttribute('role')).toBe('tooltip');
      expect(tip.textContent?.startsWith((b.getAttribute('aria-label') ?? '').split(':')[0])).toBe(true);
    }
    expect(cell.querySelector('.sn-ract-kebab')).toBeNull();
    expect(rows[0].querySelectorAll('button.sn-btn:not(.sn-btn--icon)')).toHaveLength(0);
    expect(Array.from(document.querySelectorAll('thead th')).map((th) => th.textContent?.trim())).not.toContain('Action');
  });

  it('Mark bought opens the dialog for that row and saving takes the track off the list', async () => {
    await renderBuyList();
    const btn = document.querySelector('[data-buy-id="b1"] .sn-sugact__btn[data-act="buy"]') as HTMLButtonElement;
    fireEvent.click(btn);
    expect(await screen.findByText('Mark bought: Bravo Artist – Night Bus')).toBeTruthy();
    const input = screen.getByLabelText('Local file path') as HTMLInputElement;
    expect(input.value).toBe('/Music/DJ/Bravo Artist - Night Bus.mp3');
    fireEvent.click(screen.getByRole('button', { name: 'Save local path' }));
    await waitFor(() => { expect(document.querySelector('[data-buy-id="b1"]')).toBeNull(); });
    expect(document.querySelector('[data-buy-id="b2"]')).toBeTruthy();
  });

  it('Search on Beatport opens the Beatport search for that row in a new tab', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    await renderBuyList();
    fireEvent.click(document.querySelector('[data-buy-id="b2"] .sn-sugact__btn[data-act="beatport"]') as HTMLButtonElement);
    expect(open).toHaveBeenCalledWith('https://www.beatport.com/search?q=Charlie%20First%20Light', '_blank', 'noopener,noreferrer');
  });
});
