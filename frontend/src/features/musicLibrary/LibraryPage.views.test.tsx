// @vitest-environment jsdom
// WQ03102 (SR6): Decision views on /library (COG-117, COG-118).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LibraryPage from './LibraryPage';
import { loadLibrary } from './data';

vi.mock('./data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./data')>();
  return { ...actual, loadLibrary: vi.fn() };
});

vi.mock('../../hooks/useUnifiedTracks', () => ({ useUnifiedTracks: () => ({ targetTracks: [], setTrackAsTarget: vi.fn() }) }));

const row = (id: string) => ({
  id, a: `Artist ${id}`, t: `Title ${id}`, m: null, d: null, bpm: 120, k: null, e: 6, p: 'house', rot: 1, tags: [], src: [], last: null,
  rev: false, mbid: null, mbconf: null, mbdump: null, lbl: null, chart: null, tidal: null, dz: null, bp: null,
});

const library = {
  generated: '2026-10-26T00:00:00Z',
  ledger_updated: '2026-10-26T00:00:00Z',
  counts: { tracks: 1, pending: 0, rejected: 0, beatport_check: 0 },
  sources: [],
  runs: [],
  tracks: [row('1')],
};

async function renderCrate() {
  render(<MemoryRouter><LibraryPage /></MemoryRouter>);
  await waitFor(() => { expect(document.querySelector('tr[data-id="1"]')).toBeTruthy(); }, { timeout: 3000 });
}

const radio = (label: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>('.sn-decision-views__chip')).find((b) => b.textContent === label) as HTMLButtonElement;
const cell = (part: string) => document.querySelector<HTMLElement>(`tr[data-id="1"] td[data-part="${part}"]`) as HTMLElement;
const head = (part: string) => document.querySelector<HTMLElement>(`thead th[data-part="${part}"]`) as HTMLElement;

describe('LibraryPage decision views', () => {
  beforeEach(() => {
    localStorage.clear();
    (loadLibrary as any).mockResolvedValue(library);
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => { cleanup(); vi.clearAllMocks(); localStorage.clear(); });

  it('offers views named after decisions, Everything last, with Choose columns beside them (COG-117)', async () => {
    await renderCrate();
    const labels = Array.from(document.querySelectorAll('.sn-decision-views__chip')).map((b) => b.textContent);
    expect(labels).toEqual(['Mix the next track', 'Dig for new tracks', 'Everything']);
    expect(radio('Mix the next track').getAttribute('aria-checked')).toBe('true');
    expect(document.querySelector('.sn-decision-views__choose-btn')?.textContent).toContain('Choose columns');
  });

  it('a view only hides columns, keeps them in the DOM and is remembered after a reload (COG-118)', async () => {
    await renderCrate();
    expect(head('last')).toBeTruthy();
    expect(head('last').hidden).toBe(true);
    expect(cell('last').hidden).toBe(true);
    expect(cell('bpm').hidden).toBe(false);

    fireEvent.click(radio('Dig for new tracks'));
    await waitFor(() => { expect(cell('bpm').hidden).toBe(true); });
    expect(cell('k').hidden).toBe(true);
    expect(cell('last').hidden).toBe(false);
    expect(cell('sources').hidden).toBe(false);
    // The sorted column (Energy) stays shown even when the view would hide it.
    expect(cell('e').hidden).toBe(false);
    expect(document.querySelectorAll('tr[data-id="1"] td[data-part]').length).toBe(12);
    expect(JSON.parse(localStorage.getItem('sn-view:library') ?? 'null')).toEqual({ view: 'dig' });

    cleanup();
    await renderCrate();
    expect(radio('Dig for new tracks').getAttribute('aria-checked')).toBe('true');
    expect(head('bpm').hidden).toBe(true);
    expect(cell('bpm').hidden).toBe(true);
    expect(cell('last').hidden).toBe(false);

    fireEvent.click(radio('Everything'));
    await waitFor(() => { expect(cell('bpm').hidden).toBe(false); });
    expect(Array.from(document.querySelectorAll<HTMLElement>('tr[data-id="1"] td[data-part]')).every((td) => !td.hidden)).toBe(true);
  });
});
