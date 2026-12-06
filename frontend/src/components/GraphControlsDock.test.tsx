/** @vitest-environment jsdom */
import { describe, expect, it, vi, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  CAMELOT_CODES, GENRE_SLOTS, GraphControlsDock, zoomLabel, zoomStep, type GraphControlsDockProps,
} from './GraphControlsDock';

afterEach(() => { cleanup(); localStorage.clear(); });

const props = (over: Partial<GraphControlsDockProps> = {}): GraphControlsDockProps => ({
  zoom: 1, paused: false, nodes: 1284, links: 5210, announcement: '',
  onZoomIn: vi.fn(), onZoomOut: vi.fn(), onFit: vi.fn(), onReset: vi.fn(), onTogglePause: vi.fn(), ...over,
});

describe('zoomStep', () => {
  it('steps ×1.25 and stays inside 25–400%', () => {
    expect(zoomStep(1, 1)).toBeCloseTo(1.25);
    expect(zoomStep(1, -1)).toBeCloseTo(0.8);
    expect(zoomStep(3.5, 1)).toBe(4);
    expect(zoomStep(0.3, -1)).toBe(0.25);
  });

  it('labels zoom as a whole percent', () => {
    expect(zoomLabel(1.25)).toBe('125%');
  });
});

describe('GraphControlsDock', () => {
  it('names every control and shows the count and zoom', () => {
    render(<GraphControlsDock {...props()} />);
    for (const name of ['Zoom in', 'Zoom out', 'Fit graph to screen', 'Reset view', 'Pause layout']) {
      expect(screen.getByRole('button', { name }).getAttribute('title')).toBe(name);
    }
    expect(screen.getByText('1,284 nodes · 5,210 links')).toBeTruthy();
    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Graph controls' })).toBeTruthy();
  });

  it('calls the matching handler for each button', () => {
    const p = props();
    render(<GraphControlsDock {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fit graph to screen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset view' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pause layout' }));
    [p.onZoomIn, p.onZoomOut, p.onFit, p.onReset, p.onTogglePause].forEach((fn) => expect(fn).toHaveBeenCalledTimes(1));
  });

  it('disables zoom in at 400% and zoom out at 25%', () => {
    const { rerender } = render(<GraphControlsDock {...props({ zoom: 4 })} />);
    expect((screen.getByRole<HTMLButtonElement>('button', { name: 'Zoom in' })).disabled).toBe(true);
    expect((screen.getByRole<HTMLButtonElement>('button', { name: 'Zoom out' })).disabled).toBe(false);
    rerender(<GraphControlsDock {...props({ zoom: 0.25 })} />);
    expect((screen.getByRole<HTMLButtonElement>('button', { name: 'Zoom out' })).disabled).toBe(true);
  });

  it('shows the paused state with a Resume label, an idle pill and the live line', () => {
    render(<GraphControlsDock {...props({ paused: true, announcement: 'Layout paused' })} />);
    expect(screen.getByRole('button', { name: 'Resume layout' })).toBeTruthy();
    expect(screen.getByText('Layout paused', { selector: '.sn-pill' }).getAttribute('data-status')).toBe('idle');
    expect(screen.getByText('Layout paused', { selector: 'p' }).getAttribute('aria-live')).toBe('polite');
  });

  it('keeps pointer and wheel events on the dock away from the canvas zoom', () => {
    const outer = vi.fn();
    render(<div onPointerDown={outer} onWheel={outer} onClick={outer}><GraphControlsDock {...props()} /></div>);
    const button = screen.getByRole('button', { name: 'Zoom in' });
    fireEvent.pointerDown(button);
    fireEvent.wheel(button);
    fireEvent.click(button);
    expect(outer).not.toHaveBeenCalled();
  });

  it('switches the view with a named segmented control', () => {
    const onViewChange = vi.fn<(v: 'neighbourhood' | 'library') => void>();
    render(<GraphControlsDock {...props({ view: 'neighbourhood', onViewChange })} />);
    expect(screen.getByRole('group', { name: 'View' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Neighbourhood' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Whole library' }));
    expect(onViewChange).toHaveBeenCalledWith('library');
  });

  it('counts a cut neighbourhood against the library, with a note saying why', () => {
    const { container } = render(<GraphControlsDock {...props({ nodes: 200, links: 312, ofNodes: 1284 })} />);
    expect(screen.getByText(/200 of 1,284 nodes · 312 links/)).toBeTruthy();
    expect(container.querySelector('.sn-infotip')).toBeTruthy();
  });

  it('lets zoom out go down to a fitted limit below 25%', () => {
    const { rerender } = render(<GraphControlsDock {...props({ zoom: 0.1, minZoom: 0.05 })} />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Zoom out' }).disabled).toBe(false);
    rerender(<GraphControlsDock {...props({ zoom: 0.05, minZoom: 0.05 })} />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Zoom out' }).disabled).toBe(true);
  });

  it('steps zoom against the limits it is given', () => {
    expect(zoomStep(0.05, -1, { min: 0.04, max: 4 })).toBe(0.04);
    expect(zoomStep(0.05, 1, { min: 0.04, max: 4 })).toBeCloseTo(0.0625);
  });

  it('offers Colour by with Neutral first and pressed by default, and explains the neutral legend', () => {
    render(<GraphControlsDock {...props()} />);
    const group = screen.getByRole('group', { name: 'Colour by' });
    expect(Array.from(group.querySelectorAll('button')).map((b) => b.textContent)).toEqual(['Neutral', 'Energy', 'Key', 'Genre']);
    expect(screen.getByRole('button', { name: 'Neutral' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('All tracks alike; only states carry colour.')).toBeTruthy();
  });

  it('switches to Energy: 1–10 ramp with its bands, remembered on this device, reported and announced', () => {
    const onColourModeChange = vi.fn<(mode: 'none' | 'energy' | 'key' | 'genre') => void>();
    const { container } = render(<GraphControlsDock {...props({ onColourModeChange })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Energy' }));
    expect(screen.getByRole('button', { name: 'Energy' }).getAttribute('aria-pressed')).toBe('true');
    const ramp = container.querySelectorAll<HTMLElement>('.sn-graph-controls__ramp i');
    expect(ramp).toHaveLength(10);
    expect(ramp[0].style.getPropertyValue('--c')).toBe('var(--energy-1)');
    expect(ramp[9].style.getPropertyValue('--c')).toBe('var(--energy-10)');
    expect(screen.getByText('Low 1–4 · Building 5–7 · High 8–10')).toBeTruthy();
    expect(screen.queryByText('All tracks alike; only states carry colour.')).toBeNull();
    expect(localStorage.getItem('sn-graph-colour-mode')).toBe('energy');
    expect(onColourModeChange).toHaveBeenCalledWith('energy');
    expect(screen.getByText('Colour by energy', { selector: 'p' }).getAttribute('aria-live')).toBe('polite');
  });

  it('shows every Camelot code with its key colour in Key mode', () => {
    const { container } = render(<GraphControlsDock {...props({ colourMode: 'key' })} />);
    expect(CAMELOT_CODES).toHaveLength(24);
    const items = container.querySelectorAll<HTMLElement>('[data-key]');
    expect(items).toHaveLength(24);
    const eightA = container.querySelector<HTMLElement>('[data-key="8A"] .sn-graph-controls__dot');
    expect(eightA?.style.getPropertyValue('--c')).toBe('var(--key-8a)');
    expect(screen.getByText('12B')).toBeTruthy();
  });

  it('names the eight genre slots in fixed order with chart colours in Genre mode', () => {
    const { container } = render(<GraphControlsDock {...props({ colourMode: 'genre' })} />);
    const items = Array.from(container.querySelectorAll<HTMLElement>('[data-genre]'));
    expect(items.map((li) => li.textContent)).toEqual([...GENRE_SLOTS]);
    expect(items[0].querySelector<HTMLElement>('.sn-graph-controls__dot')?.style.getPropertyValue('--c')).toBe('var(--chart-1)');
    expect(items[7].querySelector<HTMLElement>('.sn-graph-controls__dot')?.style.getPropertyValue('--c')).toBe('var(--chart-8)');
  });

  it('ends every mode with the Selected and Now playing rings, Path when a path is drawn, then the strength sample', () => {
    for (const colourMode of ['none', 'energy', 'key', 'genre'] as const) {
      const { container, unmount } = render(<GraphControlsDock {...props({ colourMode, hasPath: colourMode === 'key' })} />);
      const legend = container.querySelector('.sn-graph-controls__legend');
      if (!legend) throw new Error('legend missing');
      expect(legend.getAttribute('data-mode')).toBe(colourMode);
      const states = Array.from(legend.querySelectorAll('[data-state]')).map((li) => li.getAttribute('data-state'));
      expect(states).toEqual(colourMode === 'key' ? ['selected', 'now', 'path'] : ['selected', 'now']);
      const ring = legend.querySelector<HTMLElement>('[data-state="now"] .sn-graph-controls__ring');
      expect(ring?.style.getPropertyValue('--c')).toBe('var(--now)');
      const items = Array.from(legend.children);
      const firstBand = items.findIndex((li) => li.hasAttribute('data-band'));
      const lastState = items.map((li) => li.hasAttribute('data-state')).lastIndexOf(true);
      expect(firstBand).toBeGreaterThan(lastState);
      expect(legend.querySelector('[data-band="4"]')?.textContent).toBe('Very strong');
      unmount();
    }
  });

  it('starts in the mode remembered on this device, and follows a mode given by the canvas owner', () => {
    localStorage.setItem('sn-graph-colour-mode', 'genre');
    const { rerender } = render(<GraphControlsDock {...props()} />);
    expect(screen.getByRole('button', { name: 'Genre' }).getAttribute('aria-pressed')).toBe('true');
    rerender(<GraphControlsDock {...props({ colourMode: 'energy' })} />);
    expect(screen.getByRole('button', { name: 'Energy' }).getAttribute('aria-pressed')).toBe('true');
  });
});
