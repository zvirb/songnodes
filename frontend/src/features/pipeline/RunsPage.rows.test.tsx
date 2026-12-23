// @vitest-environment jsdom
// WQ03097 (SR5c): run rows show their action as an icon action with a Tooltip (SongNodes.rowActions; RAC-050, SUG-001).
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RunsPage } from './RunsPage';
import type { ScrapeRun } from './usePipelineTelemetry';

const run = (id: string, query: string): ScrapeRun => ({
  id, source: '1001tracklists', query, state: 'done', createdAt: '2026-12-10T10:00:00Z', finishedAt: '2026-12-10T10:01:00Z',
  seconds: 60, playlists: 2, tracks: 30, error: null,
});

const telemetry = vi.hoisted(() => ({ runs: [] as ScrapeRun[] }));
vi.mock('./usePipelineTelemetry', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./usePipelineTelemetry')>();
  return {
    ...actual,
    usePipelineTelemetry: () => ({
      scrapeRuns: telemetry.runs, isLoading: false, isRunsLoading: false, hasLoadedRuns: true, runsError: null, refresh: vi.fn(),
    }),
  };
});
vi.mock('./ScrapeJobStages', () => ({ ScrapeJobStages: ({ jobId }: { jobId: string }) => <div data-testid="stages">Stages of {jobId}</div> }));

describe('RunsPage run rows', () => {
  afterEach(() => { cleanup(); });

  it('draws View stages as an icon action with a Tooltip and no labelled button in the row', () => {
    telemetry.runs = [run('j1', 'Bicep – Glue'), run('j2', 'Overmono – So U Kno')];
    const { container } = render(<MemoryRouter><RunsPage /></MemoryRouter>);
    const rows = Array.from(container.querySelectorAll('tbody tr'));
    expect(rows).toHaveLength(2);
    const cell = rows[0].querySelector('td.sn-data-table__actions') as HTMLElement;
    const group = cell.querySelector('.sn-ract-zone--icons .sn-sugact') as HTMLElement;
    expect(group.getAttribute('aria-label')).toBe('Actions for Bicep – Glue');
    const btn = group.querySelector('.sn-sugact__btn') as HTMLButtonElement;
    expect(btn.getAttribute('aria-label')).toBe('View stages: Bicep – Glue');
    const tip = document.getElementById(btn.getAttribute('aria-describedby') ?? '') as HTMLElement;
    expect(tip.getAttribute('role')).toBe('tooltip');
    expect(tip.textContent?.startsWith('View stages')).toBe(true);
    expect(cell.querySelector('.sn-ract-kebab')).toBeNull();
    expect(rows[0].querySelectorAll('button.sn-btn:not(.sn-btn--icon)')).toHaveLength(0);
    expect(container.querySelector('thead')?.textContent).not.toContain('Stages');

    fireEvent.click(btn);
    expect(screen.getByTestId('stages').textContent).toBe('Stages of j1');
    const close = container.querySelector('tbody tr td.sn-data-table__actions .sn-sugact__btn') as HTMLButtonElement;
    expect(close.getAttribute('aria-label')).toBe('Close stages: Bicep – Glue');
    fireEvent.click(close);
    expect(screen.queryByTestId('stages')).toBeNull();
  });
});
