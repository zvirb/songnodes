/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { CamelotWheel } from './CamelotWheel';

// Graph store: two 8A tracks and one 9A track, so the graph fallback differs from the counts prop.
vi.mock('../store/useStore', () => ({
  useStore: vi.fn((selector: (s: unknown) => unknown) => selector({
    graphData: { nodes: [{ id: 'g1', key: '8A' }, { id: 'g2', key: '8A' }, { id: 'g3', key: '9A' }] },
    graph: { selectNode: vi.fn() },
  })),
}));

afterEach(() => {
  cleanup();
});

const countTexts = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.sn-camelot-wheel__count')).map((n) => n.textContent);

const segLabel = (container: HTMLElement, code: string) =>
  container.querySelector(`.sn-camelot-wheel__seg[data-key="${code}"]`)?.getAttribute('aria-label') ?? '';

const hubMeta = (container: HTMLElement) =>
  container.querySelector('.sn-camelot-wheel__hub-meta')?.textContent ?? '';

describe('CamelotWheel counts prop', () => {
  it('shows the given counts in wedges, hub, labels and the selection total', () => {
    const { container } = render(
      <CamelotWheel counts={{ '8A': 12, '8B': 3 }} activeKey="8A" selectedKeys={['8A', '8B']} />,
    );
    const counts = countTexts(container);
    expect(counts).toHaveLength(24);
    expect(counts.filter((t) => t === '12')).toHaveLength(1);
    expect(counts.filter((t) => t === '3')).toHaveLength(1);
    expect(counts.filter((t) => t === '0')).toHaveLength(22);
    expect(hubMeta(container)).toMatch(/^12 tracks$/);
    expect(segLabel(container, '8A')).toContain('12 tracks');
    expect(segLabel(container, '9A')).toContain('0 tracks');
    expect(screen.getByRole('status').textContent).toContain('15 tracks');
  });

  it('hides and restores every count with the toggle, leaving no orphaned numbers', () => {
    const { container } = render(<CamelotWheel counts={{ '8A': 12 }} activeKey="8A" />);
    expect(countTexts(container)).toHaveLength(24);
    fireEvent.click(screen.getByRole('button', { name: 'Hide track counts' }));
    expect(countTexts(container)).toHaveLength(0);
    expect(segLabel(container, '8A')).not.toContain('tracks');
    expect(container.querySelectorAll('svg text').length).toBeGreaterThan(0);
    expect(Array.from(container.querySelectorAll('svg text')).some((t) => t.textContent === '12')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Show track counts' }));
    expect(countTexts(container).filter((t) => t === '12')).toHaveLength(1);
  });
});

describe('CamelotWheel graph fallback', () => {
  it('counts graph tracks by key when no counts prop is given', () => {
    const { container } = render(<CamelotWheel activeKey="8A" selectedKeys={['8A', '9A']} />);
    const counts = countTexts(container);
    expect(counts.filter((t) => t === '2')).toHaveLength(1);
    expect(counts.filter((t) => t === '1')).toHaveLength(1);
    expect(hubMeta(container)).toMatch(/^2 tracks$/);
    expect(segLabel(container, '9A')).toContain('1 tracks');
    expect(screen.getByRole('status').textContent).toContain('3 tracks');
  });
});
