// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { SN } from '../lib/songnodes';
import { PreferencesPanel } from './PreferencesPanel';

const root = () => document.documentElement;

describe('PreferencesPanel Motion and Single-key shortcuts (PLT-086, PLT-089, PLT-090, A11Y-079)', () => {
  beforeEach(() => { localStorage.clear(); SN.prefs.setMotion('system'); SN.prefs.setSingleKey(true); });
  afterEach(() => { cleanup(); localStorage.clear(); });

  it('shows five sets with a Motion fieldset of three radios and the footer', () => {
    render(<PreferencesPanel />);
    expect(screen.getByText('Theme')).toBeTruthy();
    expect(screen.getByRole('radiogroup', { name: 'Text size' }) ?? screen.getByText('Text size')).toBeTruthy();
    const motion = screen.getByRole('group', { name: 'Motion' });
    const radios = Array.from(motion.querySelectorAll('input[type="radio"]')) as HTMLInputElement[];
    expect(radios.map((r) => r.value)).toEqual(['system', 'reduce', 'full']);
    expect(screen.getByText('Follow this device’s setting')).toBeTruthy();
    expect(screen.getByText('Reduce motion')).toBeTruthy();
    expect(screen.getByText('Full motion')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Single-key shortcuts' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Saved on this device only')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reset to defaults' })).toBeTruthy();
  });

  it('Reduce motion and Full motion set html[data-motion]; Follow this device removes it and the stored value', () => {
    render(<PreferencesPanel />);
    fireEvent.click(screen.getByText('Reduce motion'));
    expect(root().getAttribute('data-motion')).toBe('reduce');
    expect(SN.prefs.get().motion).toBe('reduce');
    fireEvent.click(screen.getByText('Full motion'));
    expect(root().getAttribute('data-motion')).toBe('full');
    expect(SN.prefs.get().motion).toBe('full');
    fireEvent.click(screen.getByText('Follow this device’s setting'));
    expect(root().hasAttribute('data-motion')).toBe(false);
    expect(SN.prefs.get().motion).toBe('system');
  });

  it('the Single-key shortcuts switch turns the keys off and back on, stored per device', () => {
    render(<PreferencesPanel />);
    const sw = screen.getByRole('switch', { name: 'Single-key shortcuts' });
    fireEvent.click(sw);
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(SN.prefs.singleKeyOn()).toBe(false);
    expect(root().getAttribute('data-single-key')).toBe('off');
    expect(SN.prefs.singleKeyBlocked(new KeyboardEvent('keydown', { key: '/' }))).toBe(true);
    fireEvent.click(sw);
    expect(SN.prefs.singleKeyOn()).toBe(true);
    expect(root().hasAttribute('data-single-key')).toBe(false);
  });

  it('Reset to defaults returns motion to follow-device and single-key shortcuts to on', () => {
    SN.prefs.setMotion('full'); SN.prefs.setSingleKey(false);
    render(<PreferencesPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }));
    expect(root().hasAttribute('data-motion')).toBe(false);
    expect(SN.prefs.singleKeyOn()).toBe(true);
  });
});
