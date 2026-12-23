import React, { useState } from 'react';
import { SN, SnIcon, MOTION_CHOICES } from '../lib/songnodes';
import { SegmentedControl, Radio } from '../components/ds';

type Theme = 'system' | 'dark' | 'light' | 'booth';
const THEMES: [Theme, string, string][] = [
  ['system', 'System', 'monitor'],
  ['dark', 'Dark', 'moon'],
  ['light', 'Light', 'sun'],
  ['booth', 'Booth', 'headphones'],
];

export const PreferencesPanel: React.FC<{ embedded?: boolean }> = ({ embedded = true }) => {
  const [p, setP] = useState(() => SN.prefs.get());
  const [announce, setAnnounce] = useState('');

  const refresh = (msg: string) => { setP(SN.prefs.get()); setAnnounce(msg); };
  const toggleSingleKey = () => {
    const on = p.singleKey !== 'on';
    SN.prefs.setSingleKey(on);
    refresh(on ? 'Single-key shortcuts on' : 'Single-key shortcuts off');
  };

  return (
    <section className={`sn-preferences-panel${embedded ? ' sn-preferences-panel--embedded' : ''}`} aria-labelledby="pp-title">
      <div className="sn-preferences-panel__head"><h2 className="sn-title title-m" id="pp-title">Preferences</h2></div>
      <div className="sn-preferences-panel__body">
        <div className="sn-preferences-panel__set">
          <span className="sn-field__label" id="pp-theme">Theme</span>
          <div className="sn-preferences-panel__themes" role="radiogroup" aria-labelledby="pp-theme">
            {THEMES.map(([v, label, icon]) => (
              <button key={v} type="button" className="sn-preferences-panel__theme" role="radio" aria-checked={p.theme === v} data-value={v}
                onClick={() => { SN.prefs.setTheme(v); refresh(`Theme set to ${label}`); }}>
                <SnIcon name={icon} />
                <span>{label}</span>
                <span className="sn-preferences-panel__check" aria-hidden="true">✓</span>
              </button>
            ))}
          </div>
          <p className="sn-preferences-panel__help">Booth is pure black with larger type for dark rooms and reading at a distance.</p>
        </div>
        <div className="sn-preferences-panel__set">
          <SegmentedControl
            label="Text size"
            value={p.textSize as 's' | 'm' | 'l' | 'xl'}
            options={[{ value: 's', label: 'S' }, { value: 'm', label: 'M' }, { value: 'l', label: 'L' }, { value: 'xl', label: 'XL' }]}
            onChange={(v) => { SN.prefs.setTextSize(v); refresh(`Text size ${v.toUpperCase()}`); }}
            block
          />
        </div>
        <div className="sn-preferences-panel__set">
          <SegmentedControl
            label="Row density"
            value={p.density as 'comfortable' | 'compact'}
            options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]}
            onChange={(v) => { SN.prefs.setDensity(v); refresh(`Row density ${v}`); }}
            block
          />
          <p className="sn-preferences-panel__help">Comfortable rows are 40px; compact rows are 32px.</p>
        </div>
        <fieldset className="sn-preferences-panel__set">
          <legend className="sn-field__label">Motion</legend>
          <div className="sn-preferences-panel__radios">
            {MOTION_CHOICES.map((m) => (
              <Radio
                key={m.value}
                name="motion"
                value={m.value}
                label={m.label}
                checked={p.motion === m.value}
                onChange={() => { SN.prefs.setMotion(m.value); refresh(m.announce); }}
              />
            ))}
          </div>
        </fieldset>
        <div className="sn-preferences-panel__set">
          <ul className="sn-switch-list">
            <li className="sn-switch">
              <div className="sn-switch__text">
                <span className="sn-switch__label" id="pp-singlekey" onClick={() => toggleSingleKey()}>Single-key shortcuts</span>
                <span className="sn-switch__desc" id="pp-singlekey-d">/ opens search without Ctrl or ⌘. Turn off if speech input or a stray key press sets it off.</span>
              </div>
              <button type="button" role="switch" className="sn-switch__control" aria-checked={p.singleKey === 'on'}
                aria-labelledby="pp-singlekey" aria-describedby="pp-singlekey-d" onClick={() => toggleSingleKey()}>
                <span className="sn-switch__state" aria-hidden="true">{p.singleKey === 'on' ? 'On' : 'Off'}</span>
                <span className="sn-switch__track" aria-hidden="true"><span className="sn-switch__thumb" /></span>
              </button>
            </li>
          </ul>
        </div>
      </div>
      <div className="sn-preferences-panel__foot">
        <span>Saved on this device only</span>
        <button className="sn-btn sn-btn--quiet sn-btn--sm" type="button" onClick={() => {
          SN.prefs.setTheme('system'); SN.prefs.setTextSize('m'); SN.prefs.setDensity('comfortable'); SN.prefs.setMotion('system'); SN.prefs.setSingleKey(true);
          refresh('Preferences reset to defaults');
        }}>Reset to defaults</button>
      </div>
      <p className="sn-sr" role="status">{announce}</p>
    </section>
  );
};
