// @vitest-environment jsdom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DataTable, type DataTableColumn } from './DataTable';

interface SampleRow {
  id: string;
  query: string;
  source: string;
  tracks: number;
  rank: number;
}

const sampleRows: SampleRow[] = [
  { id: 'job-1', query: 'https://www.1001tracklists.com/tracklist/example', source: '1001Tracklists', tracks: 42, rank: 1 },
];

function renderTable(columns: DataTableColumn<SampleRow>[]) {
  const markup = renderToStaticMarkup(
    createElement(DataTable<SampleRow>, {
      rows: sampleRows,
      columns,
      rowId: (r) => r.id,
      caption: 'Sample table',
    }),
  );
  const doc = new DOMParser().parseFromString(markup, 'text/html');
  return Array.from(doc.querySelectorAll('tbody tr td'));
}

describe('DataTable', () => {
  it('renders fixed primary columns with sn-data-table__track and omits data-label', () => {
    const cells = renderTable([
      {
        id: 'query',
        header: 'Target / Query',
        fixed: true,
        cell: (r) => createElement('span', null, r.query),
      },
    ]);

    expect(cells).toHaveLength(1);
    expect(cells[0].classList.contains('sn-data-table__track')).toBe(true);
    expect(cells[0].hasAttribute('data-label')).toBe(false);
  });

  it('renders non-fixed columns with data-label defaulting to header or stackLabel without sn-data-table__track', () => {
    const cells = renderTable([
      {
        id: 'source',
        header: 'Source',
        cell: (r) => createElement('span', null, r.source),
      },
      {
        id: 'custom',
        header: 'Full Header',
        stackLabel: 'Short',
        cell: (r) => createElement('span', null, r.source),
      },
    ]);

    expect(cells).toHaveLength(2);
    expect(cells[0].classList.contains('sn-data-table__track')).toBe(false);
    expect(cells[0].getAttribute('data-label')).toBe('Source');
    expect(cells[1].classList.contains('sn-data-table__track')).toBe(false);
    expect(cells[1].getAttribute('data-label')).toBe('Short');
  });

  it('applies num class to numeric columns and combines num with sn-data-table__track when fixed and numeric', () => {
    const cells = renderTable([
      {
        id: 'tracks',
        header: 'Tracks yield',
        numeric: true,
        cell: (r) => createElement('span', null, String(r.tracks)),
      },
      {
        id: 'rank',
        header: 'Rank',
        fixed: true,
        numeric: true,
        cell: (r) => createElement('span', null, String(r.rank)),
      },
    ]);

    expect(cells).toHaveLength(2);
    expect(cells[0].className).toBe('num');
    expect(cells[0].getAttribute('data-label')).toBe('Tracks yield');
    expect(cells[1].classList.contains('num')).toBe(true);
    expect(cells[1].classList.contains('sn-data-table__track')).toBe(true);
    expect(cells[1].hasAttribute('data-label')).toBe(false);
  });

  it('marks a selected row with aria-selected (the design system styles the wash on it) and leaves other rows unmarked', () => {
    const markup = renderToStaticMarkup(
      createElement(DataTable<SampleRow>, {
        rows: [...sampleRows, { ...sampleRows[0], id: 'job-2' }],
        columns: [{ id: 'query', header: 'Query', fixed: true, cell: (r) => r.query }],
        rowId: (r) => r.id,
        caption: 'Sample table',
        selected: new Set(['job-2']),
        onSelectionChange: () => undefined,
      }),
    );
    const rows = Array.from(new DOMParser().parseFromString(markup, 'text/html').querySelectorAll('tbody tr'));

    expect(rows.map((r) => r.getAttribute('aria-selected'))).toEqual([null, 'true']);
    expect(rows.map((r) => r.hasAttribute('data-selected'))).toEqual([false, true]);
  });
});
