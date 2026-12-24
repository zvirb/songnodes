/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import TargetTracksManager, { type SuggestionRecord } from './TargetTracksManager';
import { useTargetSuggestions, type TargetSuggestion, type UseTargetSuggestions } from '../hooks/useTargetSuggestions';
import { api } from '../services/api';

type ClientResult<T = unknown> = { data: T };

vi.mock('../hooks/useTargetSuggestions');
vi.mock('../services/api', () => ({
  api: {
    get: vi.fn<() => Promise<ClientResult>>(),
    post: vi.fn<() => Promise<ClientResult>>(),
    put: vi.fn<() => Promise<ClientResult>>(),
    delete: vi.fn<() => Promise<ClientResult>>(),
  },
}));

const okResponse = <T,>(data: T): ClientResult<T> => ({ data });

const mockSuggestionHook = (overrides: Partial<UseTargetSuggestions> & { suggestions?: SuggestionRecord[] } = {}) => {
  const value: UseTargetSuggestions = {
    suggestions: [],
    loading: false,
    error: null,
    dismissedIds: [],
    refresh: vi.fn<() => Promise<void>>(),
    promoteSuggestion: vi.fn<(suggestion: TargetSuggestion) => Promise<void>>(),
    dismissSuggestion: vi.fn<(id: string) => void>(),
    ...overrides,
  };
  vi.mocked(useTargetSuggestions).mockReturnValue(value);
  return value;
};

const row = (id: string, title: string, over: Record<string, unknown> = {}) => ({
  track_id: id,
  title,
  artist: 'Deadmau5',
  priority: 'high',
  is_active: true,
  archived: false,
  playlists_found: 0,
  adjacencies_found: 0,
  last_searched: null,
  search_jobs: null,
  completion_percentage: 40,
  ...over,
});

const jobs = (over: Record<string, unknown>) => ({
  queued: 0,
  running: 0,
  succeeded: 0,
  dead: 0,
  finished_at: null,
  last_error: null,
  ...over,
});

describe('TargetTracksManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cleanup();
    vi.mocked(api.get).mockResolvedValue(okResponse([]));
  });

  it('shows each target\'s real search status and no progress slider', async () => {
    mockSuggestionHook();
    vi.mocked(api.get).mockResolvedValue(okResponse([
      row('a', 'Never'),
      row('b', 'Running', { last_searched: '2026-11-02T03:05:00Z', search_jobs: jobs({ running: 1, succeeded: 1 }) }),
      row('c', 'Done', { last_searched: '2026-11-02T03:05:00Z', playlists_found: 3, search_jobs: jobs({ succeeded: 2, finished_at: '2026-11-02T03:09:00Z' }) }),
      row('d', 'Failed', { last_searched: '2026-11-02T03:05:00Z', search_jobs: jobs({ dead: 2, last_error: 'unified scraper unreachable' }) }),
    ]));

    const { container } = render(<TargetTracksManager />);
    await screen.findByText('Never searched');
    expect(screen.getByText('Searching…')).toBeDefined();
    expect(screen.getByText('1 of 2 sources done')).toBeDefined();
    expect(screen.getByText('Searched')).toBeDefined();
    expect(screen.getByText(/· 3 playlists found$/)).toBeDefined();
    expect(screen.getByText('Search failed')).toBeDefined();
    expect(screen.getByText('unified scraper unreachable')).toBeDefined();
    expect(container.querySelector('input[type="range"]')).toBeNull();
    expect(screen.queryByText(/Progress/)).toBeNull();
    expect(screen.queryByText(/40%/)).toBeNull();

    const pills = Array.from(container.querySelectorAll('.ttm__search .sn-status-pill')).map((p) => p.getAttribute('data-status'));
    expect(pills).toEqual(['idle', 'running', 'ok', 'bad']);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /^Retry search/ }).getAttribute('aria-disabled')).toBeNull();
    const searchButtons = screen.getAllByRole<HTMLButtonElement>('button', { name: /^Search now/ });
    expect(searchButtons.map((b) => b.getAttribute('aria-disabled') === 'true')).toEqual([false, true, false]);
    expect(api.put).not.toHaveBeenCalled();
  });

  it('shows no target count while loading, then renders the loaded count once resolved', async () => {
    mockSuggestionHook();
    let resolveGet!: (value: ClientResult) => void;
    vi.mocked(api.get).mockImplementation(
      () => new Promise<ClientResult>((resolve) => { resolveGet = resolve; }),
    );

    const { container } = render(<TargetTracksManager />);
    expect(screen.getByText('Loading target tracks…')).toBeDefined();
    expect(container.querySelector('.ttm__head .sn-skel')).not.toBeNull();
    expect(container.querySelector('.ttm__head p')).toBeNull();
    expect(screen.queryByText(/0\s*target tracks/i)).toBeNull();

    resolveGet(okResponse(Array.from({ length: 414 }, (_, i) => row(`t${i}`, `Track ${i + 1}`))));

    await screen.findByText('Track 1');
    expect(container.querySelector('.ttm__head .sn-skel')).toBeNull();
    expect(container.querySelector('.ttm__head p')?.textContent).toBe('414 target tracks');
  });

  it('pages 414 target tracks 50 at a time behind ShowMore pagination (FP8)', async () => {
    mockSuggestionHook();
    vi.mocked(api.get).mockResolvedValue(
      okResponse(Array.from({ length: 414 }, (_, i) => row(`t${i}`, `Track ${i + 1}`))),
    );

    const { container } = render(<TargetTracksManager />);
    await screen.findByText('Track 1');
    expect(container.querySelectorAll('.ttm__item')).toHaveLength(50);
    expect(container.querySelector('.ttm__head p')?.textContent).toBe('414 target tracks');
    expect(screen.getByRole('status', { name: '' }).textContent).toContain('1–50');
    expect(screen.getByRole('status', { name: '' }).textContent).toContain('414');
    expect(screen.getByRole('button', { name: 'Page 1' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('button', { name: 'Previous page' }).getAttribute('aria-disabled')).toBe('true');

    expect(screen.queryByRole('button', { name: 'Page 10' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Page 9' }));
    expect(container.querySelectorAll('.ttm__item')).toHaveLength(14);
    expect(screen.getByText('Track 401')).toBeDefined();
    expect(screen.getByText('Track 414')).toBeDefined();
    expect(screen.queryByText('Track 1')).toBeNull();
    expect(screen.getByRole('button', { name: 'Next page' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('renders Server 5xx ErrorState without a primary retry button or false 0 count when loading fails', async () => {
    mockSuggestionHook();
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(api.get).mockRejectedValue(new Error('HTTP 502: Bad Gateway'));

    const { container } = render(<TargetTracksManager />);
    await screen.findByText('SongNodes couldn’t load target tracks');
    expect(container.querySelector('section.sn-error-state[data-status="bad"]')).not.toBeNull();
    expect(container.querySelector('.sn-error-state .sn-btn--primary')).toBeNull();
    expect(container.querySelector('details.sn-disclosure')?.textContent).toContain('HTTP 502: Bad Gateway');
    expect(container.querySelector('.ttm__head p')).toBeNull();
    expect(screen.queryByText(/0\s*target tracks/i)).toBeNull();
    errSpy.mockRestore();
  });

  it('the embedded pending queue hides only targets whose last search finished', async () => {
    mockSuggestionHook();
    vi.mocked(api.get).mockResolvedValue(okResponse([
      row('a', 'Never'),
      row('c', 'Done', { last_searched: '2026-11-02T03:05:00Z', search_jobs: jobs({ succeeded: 1 }) }),
    ]));

    render(<TargetTracksManager embedded filterStatus="pending" />);
    await screen.findByText('Never searched');
    expect(screen.queryByText('Searched')).toBeNull();
  });

  it('renders suggested tracks rail if suggestions exist', () => {
    mockSuggestionHook({
      suggestions: [
        { id: '1', title: 'Suggestion 1', artist: 'Artist 1', reason: 'Because' },
      ],
    });

    render(<TargetTracksManager />);
    expect(screen.getByText('Suggested for discovery')).toBeDefined();
    expect(screen.getByText('Suggestion 1')).toBeDefined();
    expect(screen.getByText('Artist 1')).toBeDefined();
  });

  it('deduplicates identical title and artist suggestions while preserving distinct mixes', async () => {
    const dismissSuggestion = vi.fn<(id: string) => void>();
    mockSuggestionHook({
      dismissSuggestion,
      suggestions: [
        { id: 'g1', title: '# Glass Eater', artist: 'Lyeform', reason: 'Heard on 2 shows' },
        { id: 'g2', title: '# Glass Eater', artist: 'Lyeform', reason: 'Heard on 2 shows' },
        { id: 'a1', title: '+10 Agility', artist: 'Hyden' },
        { id: 'a2', title: ' +10 agility ', artist: 'hyden ' },
        { id: 'a3', title: '+10 Agility', artist: 'Hyden' },
        { id: 'm1', title: 'Glue', artist: 'Bicep', mix: 'Original Mix' },
        { id: 'm2', title: 'Glue', artist: 'Bicep', mix: 'Club Mix' },
      ],
    });

    const { container } = render(<TargetTracksManager />);
    const cards = container.querySelectorAll('section[aria-labelledby="ttm-suggestions-title"] .sn-card');
    expect(cards).toHaveLength(4);
    expect(screen.getAllByText('# Glass Eater')).toHaveLength(1);
    expect(screen.getAllByText('+10 Agility')).toHaveLength(1);
    expect(screen.getByText('Glue (Original Mix)')).toBeDefined();
    expect(screen.getByText('Glue (Club Mix)')).toBeDefined();

    const dismissButtons = screen.getAllByRole('button', { name: /^Dismiss: / });
    fireEvent.click(dismissButtons[0]);

    await waitFor(() => {
      expect(dismissSuggestion).toHaveBeenCalledWith('g1');
      expect(dismissSuggestion).toHaveBeenCalledWith('g2');
    });
    expect(screen.queryByText('# Glass Eater')).toBeNull();
  });

  it('calls promoteSuggestion when Add to target tracks is clicked', async () => {
    const promoteSuggestion = vi.fn<(suggestion: TargetSuggestion) => Promise<void>>().mockResolvedValue(undefined);
    const mockSuggestions: TargetSuggestion[] = [
      { id: '1', title: 'Suggestion 1', artist: 'Artist 1', reason: 'Because' },
    ];
    mockSuggestionHook({ suggestions: mockSuggestions, promoteSuggestion });

    render(<TargetTracksManager />);
    const addButtons = screen.getAllByRole('button', { name: /^Add to target tracks: Suggestion 1/ });
    fireEvent.click(addButtons[0]);

    await waitFor(() => {
      expect(promoteSuggestion).toHaveBeenCalledWith(mockSuggestions[0]);
    });
  });

  it('calls dismissSuggestion when Dismiss is clicked', async () => {
    const dismissSuggestion = vi.fn<(id: string) => void>();
    mockSuggestionHook({
      suggestions: [{ id: '1', title: 'Suggestion 1', artist: 'Artist 1', reason: 'Because' }],
      dismissSuggestion,
    });

    render(<TargetTracksManager />);
    const dismissButtons = screen.getAllByRole('button', { name: /^Dismiss: Suggestion 1/ });
    fireEvent.click(dismissButtons[0]);

    await waitFor(() => {
      expect(dismissSuggestion).toHaveBeenCalledWith('1');
    });
  });

  it('draws a target row\'s actions as four icon actions with Tooltips and Delete… in its kebab (RAC-050, SUG-001)', async () => {
    mockSuggestionHook();
    vi.mocked(api.get).mockResolvedValue(okResponse([row('a', 'Strobe')]));
    vi.mocked(api.put).mockResolvedValue(okResponse({}));
    const { container } = render(<TargetTracksManager />);
    await screen.findByText('Never searched');

    const item = container.querySelector('.ttm__item') as HTMLElement;
    const zone = item.querySelector('.ttm__row-actions .sn-ract-zone--icons') as HTMLElement;
    expect(zone.querySelector('.sn-sugact')?.getAttribute('aria-label')).toBe('Actions for Deadmau5 – Strobe');
    const icons = Array.from(zone.querySelectorAll<HTMLButtonElement>('.sn-sugact__btn'));
    expect(icons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Edit…: Deadmau5 – Strobe', 'Search now: Deadmau5 – Strobe', 'Pause: Deadmau5 – Strobe', 'Archive: Deadmau5 – Strobe',
    ]);
    for (const b of icons) {
      const tip = document.getElementById(b.getAttribute('aria-describedby') ?? '') as HTMLElement;
      expect(tip.getAttribute('role')).toBe('tooltip');
      expect(tip.textContent?.startsWith(b.getAttribute('aria-label')!.split(':')[0])).toBe(true);
    }
    expect(item.querySelectorAll('button.sn-btn:not(.sn-btn--icon)')).toHaveLength(0);
    const kebab = zone.querySelector('.sn-ract-kebab') as HTMLButtonElement;
    expect(kebab.getAttribute('aria-label')).toBe('More actions for Deadmau5 – Strobe');
    const menu = document.getElementById(kebab.getAttribute('aria-controls') ?? '') as HTMLElement;
    expect(Array.from(menu.querySelectorAll('[role="menuitem"]')).map((m) => m.textContent?.trim())).toEqual(['Copy ID', 'Delete target track…']);

    fireEvent.click(icons[2]);
    await waitFor(() => { expect(api.put).toHaveBeenCalledWith('/target-tracks/a', expect.objectContaining({ track_id: 'a', is_active: false })); });
    fireEvent.click(icons[1]);
    await waitFor(() => { expect(api.post).toHaveBeenCalledWith('/target-tracks/a/search'); });

    fireEvent.click(kebab);
    expect(menu.hidden).toBe(false);
    fireEvent.click(menu.querySelectorAll('[role="menuitem"]')[1]);
    expect(await screen.findByText('Delete “Deadmau5 – Strobe”?')).toBeDefined();
  });

  it('keeps the raw ID off a target row and copies it from More actions (FP8, DATA-165, WRT-071)', async () => {
    mockSuggestionHook();
    vi.mocked(api.get).mockResolvedValue(okResponse([row('trk-7f3a', 'Strobe')]));
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    const toasts: string[] = [];
    const onToast = (e: Event) => {
      const detail: unknown = e instanceof CustomEvent ? e.detail : null;
      if (detail && typeof detail === 'object' && 'text' in detail && typeof detail.text === 'string') toasts.push(detail.text);
    };
    window.addEventListener('sn-toast', onToast);
    const { container } = render(<TargetTracksManager />);
    await screen.findByText('Never searched');

    const item = container.querySelector('.ttm__item');
    expect(item?.textContent).not.toContain('trk-7f3a');
    expect(item?.textContent).not.toContain('ID:');
    expect(item?.querySelector('.ttm__id')).toBeNull();
    expect(item?.querySelector('.sn-track-cell__meta')?.textContent).toBe('0 transitions');

    const kebab = item?.querySelector('.sn-ract-kebab');
    const menu = document.getElementById(kebab?.getAttribute('aria-controls') ?? '');
    const items = Array.from(menu?.querySelectorAll('[role="menuitem"]') ?? []);
    expect(items.map((m) => m.textContent?.trim())).toEqual(['Copy ID', 'Delete target track…']);
    if (kebab) fireEvent.click(kebab);
    fireEvent.click(items[0]);
    await waitFor(() => { expect(writeText).toHaveBeenCalledWith('trk-7f3a'); });
    await waitFor(() => { expect(toasts).toContain('ID copied'); });
    window.removeEventListener('sn-toast', onToast);
  });

  it('offers no Copy ID for a target without an ID', async () => {
    mockSuggestionHook();
    vi.mocked(api.get).mockResolvedValue(okResponse([row('', 'Ghosts', { track_id: undefined })]));
    const { container } = render(<TargetTracksManager />);
    await screen.findByText('Never searched');
    const kebab = container.querySelector('.ttm__item .sn-ract-kebab');
    const menu = document.getElementById(kebab?.getAttribute('aria-controls') ?? '');
    expect(Array.from(menu?.querySelectorAll('[role="menuitem"]') ?? []).map((m) => m.textContent?.trim())).toEqual(['Delete target track…']);
  });

  it('sizes the view switch by its labels and puts a narrow inline Priority select on the filter row (FP12)', async () => {
    mockSuggestionHook();
    vi.mocked(api.get).mockResolvedValue(okResponse([row('a', 'Strobe', { priority: 'high' }), row('b', 'Ghosts', { priority: 'low' })]));
    const { container } = render(<TargetTracksManager />);
    await screen.findByText('Strobe');

    const view = screen.getByRole('radiogroup', { name: 'Target tracks view' });
    expect(view.closest('.sn-segmented-control--block')).toBeNull();
    expect(view.classList.contains('sn-segmented-control--block')).toBe(false);
    expect(view.classList.contains('ttm__view')).toBe(true);

    const filters = container.querySelector('.ttm__filters');
    const field = filters?.querySelector('.sn-select-field');
    expect(field?.classList.contains('sn-select-field--inline')).toBe(true);
    expect(field?.classList.contains('sn-select-field__narrow')).toBe(true);
    expect(Array.from(filters?.children ?? []).map((c) => c.tagName.toLowerCase())).toEqual(['input', 'div', 'label']);

    const select = screen.getByRole('combobox', { name: 'Priority' });
    expect(Array.from(select.querySelectorAll('option')).map((o) => o.textContent)).toEqual(['All priorities', 'High priority', 'Medium priority', 'Low priority']);
    fireEvent.change(select, { target: { value: 'low' } });
    await waitFor(() => { expect(screen.queryByText('Strobe')).toBeNull(); });
    expect(screen.getByText('Ghosts')).toBeDefined();
  });

  it('does not render suggestions rail if no suggestions exist', () => {
    mockSuggestionHook({ suggestions: [] });

    render(<TargetTracksManager />);
    expect(screen.queryByText('Suggested for discovery')).toBeNull();
  });
});
