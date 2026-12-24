// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup, act, within } from '@testing-library/react';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { SN } from '../lib/songnodes';

vi.mock('../hooks/useFailedRuns', () => ({ useFailedRuns: () => ({ state: 'known', count: 0 }) }));
vi.mock('./connection', () => ({ ensureNetworkListeners: () => {}, installFetchObserver: () => () => {}, useConnectionState: () => 'live' }));

import { AppShell, headerMenuItems } from './AppShell';

const Where = () => { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; };
const mount = () => render(
  <MemoryRouter initialEntries={['/']}>
    <Routes>
      <Route element={<AppShell />}>
        <Route path="*" element={<Where />} />
      </Route>
    </Routes>
  </MemoryRouter>,
);

describe('AppShell More menu Motion choices and single-key shortcuts (NAV-237, A11Y-079)', () => {
  beforeEach(() => { localStorage.clear(); SN.prefs.setMotion('system'); SN.prefs.setSingleKey(true); });
  afterEach(() => { cleanup(); localStorage.clear(); });

  it('the header shows the connection as a pill with its word, also when live (FBK-072, FBK-226)', () => {
    mount();
    const pill = document.querySelector('header .sn-pill.sn-app-header__conn');
    expect(pill?.getAttribute('data-status')).toBe('ok');
    expect(pill?.textContent).toBe('Live');
  });

  it('headerMenuItems lists the three Motion choices, only the current one checked', () => {
    const items = headerMenuItems('reduce');
    const motion = items.filter((i) => i.group === 'Motion');
    expect(motion.map((i) => i.id)).toEqual(['motion-system', 'motion-reduce', 'motion-full']);
    expect(motion.map((i) => i.label)).toEqual(['Follow this device’s setting', 'Reduce motion', 'Full motion']);
    expect(motion.map((i) => i.checked)).toEqual([false, true, false]);
  });

  it('each More menu Motion choice calls SongNodes.prefs.setMotion', () => {
    const spy = vi.spyOn(SN.prefs, 'setMotion');
    mount();
    for (const [label, value] of [['Full motion', 'full'], ['Reduce motion', 'reduce'], ['Follow this device’s setting', 'system']] as const) {
      fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
      fireEvent.click(screen.getByRole('menuitemradio', { name: label }));
      expect(spy).toHaveBeenLastCalledWith(value);
      expect(document.documentElement.getAttribute('data-motion')).toBe(value === 'system' ? null : value);
    }
    spy.mockRestore();
  });

  it('the More menu check follows a motion change made elsewhere (Settings, PreferencesPanel)', async () => {
    mount();
    act(() => { SN.prefs.setMotion('full'); });
    await new Promise((r) => setTimeout(r, 0));
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    const full = screen.getByRole('menuitemradio', { name: 'Full motion' });
    const follow = screen.getByRole('menuitemradio', { name: 'Follow this device’s setting' });
    expect(full.getAttribute('aria-checked')).toBe('true');
    expect(follow.getAttribute('aria-checked')).toBe('false');
    expect(full.querySelector('svg.sn-icon')).not.toBeNull();
  });

  it('the More menu Motion items are menuitemradio in their group, exactly one checked, and arrow keys reach them', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    const group = screen.getByRole('group', { name: 'Motion' });
    const radios = within(group).getAllByRole('menuitemradio');
    expect(radios.map((r) => r.textContent)).toEqual(['Follow this device’s setting', 'Reduce motion', 'Full motion']);
    expect(radios.filter((r) => r.getAttribute('aria-checked') === 'true').map((r) => r.textContent)).toEqual(['Follow this device’s setting']);
    expect(screen.queryAllByRole('menuitemradio', { checked: true })).toHaveLength(1);
    const display = screen.getByRole('menuitem', { name: 'Display preferences' });
    display.focus();
    fireEvent.keyDown(display, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(radios[0]);
    fireEvent.keyDown(radios[0], { key: 'End' });
    expect(document.activeElement).toBe(radios[2]);
    fireEvent.keyDown(radios[2], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(display);
  });

  it('/ jumps to search while Single-key shortcuts is on and does nothing when it is off', () => {
    mount();
    expect(screen.getByTestId('where').textContent).toBe('/');
    SN.prefs.setSingleKey(false);
    act(() => { fireEvent.keyDown(document.body, { key: '/' }); });
    expect(screen.getByTestId('where').textContent).toBe('/');
    act(() => { fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true }); });
    expect(screen.getByTestId('where').textContent).toBe('/library?focus=search');
  });

  it('/ navigates to search with Single-key shortcuts on', () => {
    mount();
    act(() => { fireEvent.keyDown(document.body, { key: '/' }); });
    expect(screen.getByTestId('where').textContent).toBe('/library?focus=search');
  });
});
