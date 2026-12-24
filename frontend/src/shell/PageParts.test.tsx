// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { PageHeader } from './PageParts';

afterEach(cleanup);

describe('PageHeader stamp', () => {
  it('renders the verb and <time> when the time is known', () => {
    const iso = '2026-10-24T10:30:00.000Z';
    const { container } = render(
      <PageHeader
        lead="Library"
        title="Melbourne crate"
        stampVerb="Built"
        stamp={iso}
        stampNotYet="Not built yet"
      />,
    );
    const stamp = container.querySelector('.sn-page-header__stamp');
    const time = stamp?.querySelector('time');
    expect(stamp?.textContent).toContain('Built');
    expect(stamp?.textContent).not.toContain('Not built yet');
    expect(time?.getAttribute('dateTime')).toBe(iso);
    expect(time?.textContent?.trim().length).toBeGreaterThan(0);
    expect(stamp?.querySelector('.sn-none')).toBeNull();
  });

  it('renders no stamp when the time is unknown, even if stampUnknown is set', () => {
    const { container } = render(
      <PageHeader lead="Library" title="Melbourne crate" stampVerb="Built" stamp={null} stampUnknown />,
    );
    expect(container.querySelector('.sn-page-header__stamp')).toBeNull();
    expect(container.querySelector('.sn-page-header__meta')).toBeNull();
    expect(container.textContent).not.toContain('Built');
    expect(container.textContent).not.toContain('–');
  });

  it('renders no stamp when the time is missing or invalid', () => {
    const { container: missing } = render(
      <PageHeader lead="Set builder" title="Draft" stampVerb="Saved" stamp={null} />,
    );
    expect(missing.querySelector('.sn-page-header__stamp')).toBeNull();
    expect(missing.querySelector('.sn-page-header__meta')).toBeNull();

    const { container: invalid } = render(
      <PageHeader lead="Home" title="Home" stampVerb="Library data from" stamp="not-a-date" stampUnknown />,
    );
    expect(invalid.querySelector('.sn-page-header__stamp')).toBeNull();
    expect(invalid.querySelector('.sn-page-header__meta')).toBeNull();
  });

  it('renders the not-yet sentence when the time is unknown and stampNotYet is provided', () => {
    const { container } = render(
      <PageHeader
        lead="Library"
        title="Melbourne crate"
        stampVerb="Built"
        stamp={null}
        stampUnknown
        stampNotYet="Not built yet"
      />,
    );
    const stamp = container.querySelector('.sn-page-header__stamp');
    expect(stamp?.textContent?.trim()).toBe('Not built yet');
    expect(container.querySelector('time')).toBeNull();
    expect(container.querySelector('.sn-none')).toBeNull();
    expect(stamp?.textContent).not.toContain('Built');
    expect(stamp?.textContent).not.toContain('–');
  });
});
