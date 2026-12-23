// See ADR-064: wrap window.SongNodes without editing synced design-system files
import React from 'react';
import '../styles/design-system/bundle.js';
import type { SongNodesHelpers, ModuleKey, CompatLevel, DesignStatus } from '../styles/design-system/index';

export type { ModuleKey, CompatLevel, DesignStatus };

export const SN: SongNodesHelpers = window.SongNodes;

const extra = window.SongNodes as unknown as { GLYPH: Record<string, string>; TIER_LABEL: Record<'low' | 'building' | 'high', string> };
export const GLYPH = extra.GLYPH;
export const TIER_LABEL = extra.TIER_LABEL;

export const MODULE_ROUTES: Record<ModuleKey, string> = {
  graph: '/graph',
  library: '/library',
  sets: '/sets',
  paths: '/paths',
  harmony: '/harmony',
  sources: '/sources',
  pipeline: '/pipeline',
  services: '/settings',
};

export const moduleOf = (key: ModuleKey) => SN.modules.find((m) => m.key === key)!;

interface SnIconProps {
  name: string;
  size?: number;
  label?: string;
  className?: string;
}

export const SnIcon: React.FC<SnIconProps> = ({ name, size, label, className }) => (
  <span
    className={className}
    style={{ display: 'inline-flex', lineHeight: 0 }}
    aria-hidden={label ? undefined : true}
    dangerouslySetInnerHTML={{ __html: SN.icon(name, { size, label }) }}
  />
);

export const Title: React.FC<{ lead?: string; children: React.ReactNode; size?: 'display-xl' | 'title-l' | 'title-m' | 'title-s'; as?: 'h1' | 'h2' | 'h3'; id?: string }> = ({ lead, children, size = 'title-l', as = 'h1', id }) => {
  const Tag = as;
  return (
    <Tag className={`sn-title ${size}`} id={id}>
      {lead ? <span className="sn-lead">{lead}:</span> : null}
      {lead ? ' ' : null}
      {children}
    </Tag>
  );
};

export const EnergyBar: React.FC<{ value: number | null | undefined }> = ({ value }) =>
  value == null || !Number.isFinite(Number(value))
    ? <span className="sn-none" title="Energy not set">–</span>
    : <span dangerouslySetInnerHTML={{ __html: SN.html.energy(Math.round(Number(value))) }} />;

export const KeyBadge: React.FC<{ value: string | null | undefined; withName?: boolean }> = ({ value, withName }) => {
  const code = value ? SN.camelot(value) : null;
  return code
    ? <span dangerouslySetInnerHTML={{ __html: SN.html.key(code, withName) }} />
    : <span className="sn-none" title="Key not set">–</span>;
};

export const Bpm: React.FC<{ value: number | null | undefined }> = ({ value }) =>
  value == null ? <span className="sn-none" title="BPM not set">–</span> : <span className="sn-bpm"><b>{SN.format.bpm(value)}</b></span>;

export const StatusPill: React.FC<{ raw: string; label?: string }> = ({ raw, label }) => {
  const s = SN.status(raw);
  return <span className="sn-pill" data-status={s.status}>{label ?? s.label}</span>;
};

export const CompatPill: React.FC<{ level: CompatLevel; label?: string }> = ({ level, label }) => (
  <span className="sn-pill" data-compat={level}>{label ?? level}</span>
);

export type MotionChoice = 'system' | 'reduce' | 'full';

/** The three Motion choices shared by PreferencesPanel and the AppHeader More menu (PLT-089, NAV-237). */
export const MOTION_CHOICES: { value: MotionChoice; label: string; announce: string }[] = [
  { value: 'system', label: 'Follow this device’s setting', announce: 'Motion follows this device' },
  { value: 'reduce', label: 'Reduce motion', announce: 'Motion reduced' },
  { value: 'full', label: 'Full motion', announce: 'Full motion on' },
];
