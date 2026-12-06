/** @vitest-environment jsdom */
import React from 'react';
import { describe, expect, it, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { GraphStrengthLegend, STRENGTH_BANDS, strengthCutsNote } from './GraphStrengthLegend';

afterEach(cleanup);

const mount = (cuts?: number[] | null) => render(<ul className="sn-graph-controls__legend" aria-label="Legend"><GraphStrengthLegend cuts={cuts} /></ul>);

describe('STRENGTH_BANDS', () => {
  it('rises from Weak to Very strong over bands 1–4', () => {
    expect(STRENGTH_BANDS.map((b) => b.band)).toEqual([1, 2, 3, 4]);
    expect(STRENGTH_BANDS.map((b) => b.label)).toEqual(['Weak', 'Fair', 'Strong', 'Very strong']);
  });
});

describe('strengthCutsNote', () => {
  it('prints the cut points as shares of the strongest link', () => {
    expect(strengthCutsNote([0.25, 0.5, 0.75])).toBe(
      'How strength is banded: Weak below 25% of the strongest link, Fair from 25%, Strong from 50%, Very strong from 75%.',
    );
  });

  it('prints fitted cuts as given, never the defaults', () => {
    expect(strengthCutsNote([0.1, 0.2, 0.6])).toContain('Fair from 10%, Strong from 20%, Very strong from 60%');
  });

  it('shows no note for missing, short, unordered or out-of-range cuts', () => {
    const bad: Array<number[] | null | undefined> = [undefined, null, [], [0.2, 0.5], [0.5, 0.25, 0.75], [0, 0.5, 0.75], [0.25, 0.5, 1], [0.25, Number.NaN, 0.75]];
    for (const cuts of bad) {
      expect(strengthCutsNote(cuts)).toBeNull();
    }
  });
});

describe('GraphStrengthLegend', () => {
  it('draws one line sample per band with the band class, weakest first', () => {
    const { container } = mount();
    const lines = Array.from(container.querySelectorAll('line'));
    expect(lines.map((l) => l.getAttribute('class'))).toEqual([1, 2, 3, 4].map((b) => `sn-graph-styles__edge sn-graph-styles__edge--b${b}`));
    for (const svg of Array.from(container.querySelectorAll('svg'))) expect(svg.getAttribute('aria-hidden')).toBe('true');
  });

  it('names each band in plain words and ends with the reading hint', () => {
    mount();
    const items = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual(['Weak', 'Fair', 'Strong', 'Very strong', 'Thicker link, stronger.']);
  });

  it('adds the banding note only when cuts are given', () => {
    mount([0.25, 0.5, 0.75]);
    expect(screen.getByText(/How strength is banded/)).toBeTruthy();
    cleanup();
    mount();
    expect(screen.queryByText(/How strength is banded/)).toBeNull();
  });
});
