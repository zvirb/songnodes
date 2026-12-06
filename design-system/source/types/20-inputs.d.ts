
import type { ReactNode, MouseEvent } from "react";

type ModuleKey = "graph" | "library" | "sets" | "paths" | "harmony" | "sources" | "pipeline" | "services";

type CamelotKey = `${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12}${"A" | "B"}`;

type EnergyTier = "low" | "building" | "high";

export interface ButtonProps {

  kind?: "primary" | "secondary" | "quiet" | "module" | "danger" | "danger-quiet";

  module?: ModuleKey;

  size?: "sm" | "md" | "lg";

  icon?: string;

  iconOnly?: boolean;

  children: ReactNode;

  busy?: boolean;

  busyLabel?: string;

  disabled?: boolean;

  disabledReason?: string;

  pressed?: boolean;

  type?: "button" | "submit" | "reset";

  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
}

export interface TextLinkProps {

  href: string;

  module?: ModuleKey;

  external?: boolean;

  onTonal?: boolean;

  path?: boolean;

  breakAnywhere?: boolean;

  current?: boolean;

  children: ReactNode;
}

export interface CopyButtonProps {

  value: string;

  what: string;

  label?: string;

  iconOnly?: boolean;

  showValue?: { name: string };

  size?: "sm" | "md";

  confirmMs?: number;

  onCopied?: () => void;

  onFallback?: () => void;
}

interface FilterChipOption {

  value: string;

  label: string;

  count?: number;

  tier?: EnergyTier;

  emphasis?: boolean;
}
export interface FilterChipProps {

  legend: string;

  options: FilterChipOption[];

  value: string[];

  onChange: (value: string[]) => void;

  clearable?: boolean;
}

export interface SearchFieldProps {

  value: string;

  onChange: (value: string) => void;

  label: string;

  placeholder?: string;

  resultCount?: { shown: number; total: number; noun?: string };

  suggestion?: string;

  onSuggestion?: (s: string) => void;

  shortcut?: boolean;
}

export interface AutocompleteOption {

  id: string;

  value: string;

  label?: string;

  meta?: string;
}
export interface AutocompleteSearchFieldProps extends SearchFieldProps {

  suggestions: AutocompleteOption[];

  recent?: string[];

  onSelect: (value: string, option?: AutocompleteOption) => void;

  onClearRecent?: () => void;

  suggestionsLabel?: string;

  namespace?: string;
}

export interface FilterPreset {

  id: string;

  label: string;
}
export interface FilterPresetsProps {

  presets: FilterPreset[];

  activeId?: string;

  onApply: (id: string) => void;

  onDelete: (id: string) => void;

  onSave: (label: string) => void;
}

export interface FilterRailProps {

  children: ReactNode;

  active: { id: string; label: string }[];

  onRemove: (id: string) => void;

  onClear: () => void;

  resultCount: number;

  layout?: "rail" | "sheet";
}

export interface TextFieldProps {

  label: string;

  value: string;

  onChange: (value: string) => void;

  help?: ReactNode;

  error?: string;

  optional?: boolean;

  maxLength?: number;

  rows?: number;

  data?: boolean;

  readOnly?: boolean;

  disabledReason?: string;
}

export interface NumberFieldProps {

  label: string;

  value: number;

  onChange: (value: number) => void;

  unit: string;

  min: number;

  max: number;

  step?: number;

  help?: string;

  error?: string;

  disabled?: boolean;
}

export interface SelectFieldProps {

  label: string;

  options: { value: string; label: string }[];

  value: string;

  onChange: (value: string) => void;

  help?: string;

  error?: string;

  inline?: boolean;

  disabledReason?: string;
}

export interface CheckboxProps {

  label: ReactNode;

  checked: boolean;

  indeterminate?: boolean;

  onChange: (checked: boolean) => void;

  hint?: string;

  count?: number;

  disabledReason?: string;

  radio?: { name: string; value: string };

  bare?: boolean;

  ariaLabel?: string;
}
export interface CheckboxGroupProps {

  legend: string;

  help?: string;

  inline?: boolean;

  children: ReactNode;
}

export interface SwitchProps {

  label: string;

  description?: string;

  checked: boolean;

  onChange: (checked: boolean) => void | Promise<void>;

  disabledReason?: string;
}

export interface RangeSliderProps {

  label: string;

  value: number | [number, number];

  onChange: (value: number | [number, number]) => void;

  min: number;

  max: number;

  step?: number;

  bigStep?: number;

  ticks?: number[];

  format?: (v: number) => string;

  thumbLabels: [string] | [string, string];

  help?: string;
}

export interface DateFieldProps {

  label: string;

  value: string | null;

  onChange: (value: string | null) => void;

  help?: string;

  error?: string;

  invalidParts?: ("day" | "month" | "year")[];

  native?: boolean;
}
export interface DateRangeFieldProps {

  label: string;

  value: [string | null, string | null];

  onChange: (value: [string | null, string | null]) => void;

  presets?: { id: string; label: string; range: () => [string, string] }[];

  today?: string;

  calendar?: boolean;

  calendarProps?: Partial<Pick<DateRangeProps, "title" | "outcome" | "marks" | "presets">>;

  onPickOnCalendar?: () => void;
}

export interface DateRangeMark {

  date: string;

  code?: string;

  name: string;

  kind: string;
}

export type DateRangePresetId = "last-7-days" | "last-30-days" | "this-year" | "last-week" | "this-week" | "next-week";

export interface DateRangePreset {
  id: string;
  label: string;

  range: [string, string] | (() => [string, string]);
}
export interface DateRangeProps {

  value: [string | null, string | null];

  onChange: (value: [string | null, string | null], presetId: string | null) => void;

  onApply: (value: [string, string]) => void;

  onClose: () => void;

  title?: string;

  outcome?: string;

  presets?: (DateRangePresetId | DateRangePreset)[];

  marks?: DateRangeMark[];

  today?: string;

  presetId?: string | null;
}

export interface SecretFieldProps {

  label: string;

  savedMask: string | null;

  onSave: (key: string) => Promise<void>;

  onTest: (key?: string) => Promise<{ ok: boolean; message?: string; testedAt: string }>;

  lastTest?: { ok: boolean; message?: string; testedAt: string };

  getKeyUrl?: string;

  getKeyLabel?: string;
}

export interface FileDropProps {

  label: string;

  accept: string[];

  maxMb: number;

  multiple?: boolean;

  hint: string;

  parse: (file: File) => Promise<{ summary: string }>;

  files: { id: string; name: string; size: number; state: "reading" | "read" | "error"; progress?: number; summary?: string; error?: string }[];

  onAdd: (files: File[]) => void;

  onRemove: (id: string) => void;
}

export interface PhotoCaptureProps {

  title: { lead: string; title: string };

  src: string | null;

  meta?: string;

  alt: string;

  onAltChange: (alt: string) => void;

  onImage: (file: File) => void;

  onRemove: () => void;

  camera?: boolean;

  maxMb?: number;
}

export interface ChipInputProps {

  label: string;

  value: string[];

  onChange: (value: string[]) => void;

  help?: string;

  placeholder?: string;

  suggest?: (query: string) => { value: string; count?: number }[];

  max?: number;
}

export interface KeyPickerProps {

  label: string;

  value: CamelotKey[];

  onChange: (value: CamelotKey[]) => void;

  currentKey?: CamelotKey;

  suggested?: CamelotKey[];

  single?: boolean;
}

export interface TracklistPasteProps {

  title?: { lead: string; title: string };

  value: string;

  onChange: (value: string) => void;

  match: (artist: string, title: string) => string | null;

  onImport: (rows: { line: number; artist: string; title: string; label?: string; trackId: string | null }[]) => Promise<void>;
}
