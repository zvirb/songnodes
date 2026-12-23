
export type ModuleKey = "graph" | "library" | "sets" | "paths" | "harmony" | "sources" | "pipeline" | "services";
export type StatusKey = "ok" | "fair" | "warn" | "bad" | "info" | "running" | "idle";

export interface MenuAction {

  id: string;

  label: string;

  icon?: string;

  shortcut?: string;

  disabledReason?: string;

  destructive?: boolean;

  checked?: boolean;

  group?: string;
}

export interface AppHeaderProps {

  titleLead: string;

  title: string;

  drawerOpen: boolean;

  drawerId: string;

  onOpenDrawer: () => void;

  mode?: { value: "play" | "plan"; onChange: (mode: "play" | "plan") => void };

  updatedAt?: Date | string;

  connection?: "live" | "reconnecting" | "offline";

  onOpenSearch: () => void;

  menuActions?: MenuAction[];

  onMenuAction?: (id: string) => void;
}

export interface NavDrawerProps {

  open: boolean;

  onClose: () => void;

  current: ModuleKey | "home" | "preferences";

  badges?: Partial<Record<ModuleKey, { value: number; label: string; status?: StatusKey }>>;

  hrefFor: (key: ModuleKey | "home" | "preferences") => string;

  onShowShortcuts: () => void;

  contained?: boolean;
}

export interface PageHeaderProps {

  module: ModuleKey;

  moduleHref: string;

  section?: string;

  title: string;

  description?: string;

  stamp?: { verb: string; at: Date | string };

  status?: { status: StatusKey; label: string };

  secondaryActions?: MenuAction[];

  menuActions?: MenuAction[];

  primaryAction?: { label: string; icon?: string; onClick: () => void; busyLabel?: string; busy?: boolean };

  onAction?: (id: string) => void;
}

export interface TabsProps {

  label: string;

  tabs: { id: string; label: string; count?: number; countLabel?: string; changed?: boolean }[];

  value: string;

  onChange: (id: string) => void;

  module?: ModuleKey;

  renderPanel: (id: string) => unknown;
}

export interface SegmentedControlProps<V extends string = string> {

  label?: string;

  labelledBy?: string;

  options: { value: V; label: string; icon?: string; ariaLabel?: string; disabledReason?: string }[];

  value: V;

  onChange: (value: V) => void;

  size?: "sm" | "md";

  caps?: boolean;

  block?: boolean;
}

export interface PeriodNavProps {

  scale: "day" | "week" | "month";

  start: Date;

  onChange: (next: { scale: "day" | "week" | "month"; start: Date }) => void;

  scales?: ("day" | "week" | "month")[];

  max?: Date;

  keyboard?: boolean;
}

export interface BreadcrumbsProps {

  label?: string;

  items: { label: string; href?: string; module: ModuleKey; icon?: boolean }[];

  variant?: "default" | "trail";

  maxVisible?: number;
}

export interface ShowMoreProps {

  shown: number;

  total: number;

  noun: string;

  batch?: number;

  showAllUpTo?: number;

  onShowMore: (count: number) => void;

  loading?: boolean;
}

export interface PaginationProps {

  page: number;

  total: number;

  perPage: number;

  description: string;

  label: string;

  onChange: (page: number) => void;
}

export interface LauncherCardProps {

  module: ModuleKey;

  href: string;

  title: string;

  summary: string;

  figures: { value: string; label: string }[];

  status?: { status: StatusKey; label: string };
}

export interface OverflowMenuProps {

  label?: string;

  actions: MenuAction[];

  onSelect: (id: string) => void;

  variant?: "page" | "row";

  placement?: "bottom-end" | "bottom-start" | "top-end" | "top-start";
}

export interface ContextMenuProps {

  target: { kind: "node" | "edge" | "canvas" | "row"; title: string; subtitle?: string };

  position: { x: number; y: number };

  actions: MenuAction[];

  onSelect: (id: string) => void;

  onClose: () => void;
}

export interface CommandPaletteProps {

  open: boolean;

  onClose: () => void;

  search: (query: string) => PaletteGroup[];

  recent: PaletteGroup[];

  onPick: (item: PaletteItem) => void;
}
export interface PaletteGroup { label: "Tracks" | "Artists" | "Sets" | "Pages" | "Actions" | string; items: PaletteItem[] }
export interface PaletteItem {

  id: string;

  kind: "track" | "artist" | "set" | "page" | "action";

  name: string;

  sub?: string;

  track?: { key?: string; bpm?: number; energy?: number };

  module?: ModuleKey;

  icon: string;

  shortcut?: string;
}

export interface ShortcutSheetProps {

  open: boolean;

  onClose: () => void;

  groups: { title: string; scope: string; rows: { keys: string; action: string }[] }[];

  removed?: { keys: string; note: string }[];
}

export interface PreferencesPanelProps {

  value: { theme: "system" | "dark" | "light" | "booth"; textSize: "s" | "m" | "l" | "xl"; density: "comfortable" | "compact"; motion: "system" | "reduce" };

  onChange: (next: PreferencesPanelProps["value"]) => void;

  keptForVisit?: string[];

  onClose?: () => void;
}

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

import type { ReactNode } from "react";

export type Status = "ok" | "fair" | "warn" | "bad" | "info" | "running" | "idle";
export type CompatLevel = "perfect" | "compatible" | "possible" | "clash" | "unknown";
export type ModuleKey = "graph" | "library" | "sets" | "paths" | "harmony" | "sources" | "pipeline" | "services";

export interface FigureTileProps {

  figure: string;

  unit?: string;

  label: string;

  delta?: string;

  status?: { status: Status; label: string };

  href?: string;

  linkLabel?: string;

  tonal?: boolean;

  loading?: boolean;
}

export interface StatusPillProps {

  status?: Status;

  raw?: string;

  label?: string;

  outline?: boolean;

  size?: "md" | "lg";
}

export interface CategoryTagProps {

  children: ReactNode;

  emphasis?: "default" | "high" | "vault";

  icon?: string;
}

export interface EnergyBarProps {

  value: number | null | undefined;

  size?: "row" | "lg";

  target?: number;

  needsCheck?: boolean;
}

export interface KeyBadgeProps {

  value: string | null | undefined;

  withName?: boolean;

  size?: "row" | "lg";
}

export interface BpmReadoutProps {

  value?: number | null;

  to?: number;

  alt?: number;

  unit?: boolean;

  size?: "row" | "lg";

  deltaFrom?: number;
}

export interface CompatibilityBadgeProps {

  level: CompatLevel;

  label: string;

  outline?: boolean;
}

export interface TransitionNoteItem {

  kind: "energy" | "key" | "bpm" | "genre";

  level: CompatLevel | "neutral";

  label: string;

  why?: string;
}

export interface TransitionNoteProps {

  items: TransitionNoteItem[];

  expanded?: boolean;
}

export interface TrackCellProps {

  artist: string;

  title: string;

  mix?: string;

  label?: string;

  durationSec?: number;

  now?: boolean;

  needsEnergyCheck?: boolean;

  needsBeatportCheck?: boolean;

  links?: { service: "TIDAL" | "Deezer" | "Beatport" | "Spotify"; href: string }[];

  compact?: boolean;
}

export interface DataTableColumn<T> {

  id: string;

  header: string;

  numeric?: boolean;

  sortValue?: (row: T) => string | number | null;

  cell: (row: T) => ReactNode;

  defaultVisible?: boolean;

  fixed?: boolean;

  stackLabel?: string;
}

export interface DataTableProps<T> {

  rows: T[];

  columns: DataTableColumn<T>[];

  rowId: (row: T) => string;

  caption: string;

  sort?: { column: string; direction: "ascending" | "descending" };

  onSortChange?: (sort: { column: string; direction: "ascending" | "descending" }) => void;

  tiebreak?: (row: T) => string;

  selected?: Set<string>;

  onSelectionChange?: (ids: Set<string>) => void;

  groupBy?: (row: T) => string;

  groups?: { key: string; label: string }[];

  isFlagged?: (row: T) => boolean;

  isNow?: (row: T) => boolean;

  rowActions?: (row: T) => ReactNode;

  bulkActions?: (ids: Set<string>) => ReactNode;

  density?: "comfortable" | "compact";

  visibleColumns?: string[];

  state?: "data" | "loading" | "empty" | "error";

  emptyMessage?: { title: string; body: string; action?: ReactNode };

  errorMessage?: { title: string; body: string; action?: ReactNode };

  maxHeight?: string;

  keyboard?: boolean;

  activeRowId?: string;

  onActiveRowChange?: (id: string) => void;

  onRowOpen?: (row: T) => void;

  rowShortcuts?: Record<string, (row: T) => void>;
}

export interface MiniAudioPreviewProps {

  src?: string | null;

  title: string;

  duration?: number;
}

export interface KeyValueGridProps {

  items: { label: string; value: ReactNode | null; copy?: string; mono?: boolean }[];

  layout?: "single" | "two" | "stacked";
}

export interface SourceBadgeProps {

  sources: { name: string; kind: "radio" | "list" | "chart" | "store"; detail?: string; when?: string }[];

  max?: number;
}

export interface ServiceStatusProps {

  service: "Spotify" | "TIDAL" | "Beatport";

  state: "connected" | "expired" | "not-connected" | "error";

  account?: string;

  expiresAt?: string;

  detail?: string;

  onConnect?: () => void;

  onDisconnect?: () => void;
}

export interface FreshnessStampProps {

  label: string;

  at: string | null;

  staleAfterDays?: number;

  refreshing?: boolean;

  short?: boolean;
}

export interface ConnectionStatusProps {

  state: "live" | "reconnecting" | "offline" | "partial";

  attempt?: number;

  dataAt?: string;

  source?: string;

  form?: "compact" | "banner";

  onRetry?: () => void;
}

export interface ChecklistProps {

  items: { state: "pass" | "fail" | "warn" | "pending"; label: string; note?: string; aside?: string }[];

  summary?: boolean;

  compact?: boolean;
}

export interface DisclosureProps {

  summary: string;

  hint?: string;

  rememberKey?: string;

  defaultOpen?: boolean;

  boxed?: boolean;

  children: ReactNode;
}

export interface SectionHeadingProps {

  lead?: string;

  title: string;

  size?: "title-m" | "title-s";

  level?: 2 | 3 | 4;

  count?: string;

  end?: ReactNode;

  caveat?: ReactNode;

  rule?: boolean;
}

export interface CardProps {

  variant?: "neutral" | "tonal" | "media" | "list" | "link";

  module?: ModuleKey;

  image?: string;

  eyebrow?: string;

  title?: ReactNode;

  href?: string;

  footer?: ReactNode;

  compact?: boolean;

  children?: ReactNode;
}

export interface SetCardProps {

  name: string;

  shape: string;

  lengthMin: number;

  trackCount: number;

  peaks: number;

  wave: number[];

  tidal: { status: "not-sent" | "queued" | "sent" | "failed"; label: string };

  updatedAt: string;

  href: string;

  onDuplicate?: () => void;
}

export interface SetSlotProps {

  index: number;

  targetEnergy: number;

  track?: TrackCellProps & { energy: number | null; bpm: number | null; key: string | null };

  locked?: boolean;

  now?: boolean;

  spares?: { artist: string; title: string; energy: number; key: string }[];

  emptyReason?: string;

  onLock?: (locked: boolean) => void;
  onMove?: (direction: "up" | "down") => void;
  onRemove?: () => void;
  onSwapIn?: (spareIndex: number) => void;
}

export interface ChartSeries {

  id: string;

  name: string;

  slot: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

  values: Array<number | null>;

  shape?: "circle" | "square" | "diamond";
}

export interface ChartFrameProps {

  lead?: string;

  title: string;

  subtitle: string;

  kind: "line" | "bar";

  categories: string[];

  series: ChartSeries[];

  yDomain?: [number, number];

  reference?: { value: number; label: string };

  nowAt?: number;

  previewFrom?: number;

  summary: string;

  emphasise?: number;

  loading?: boolean;

  empty?: { title: string; help: string; actionLabel?: string; onAction?: () => void };

  tableCaption: string;

  note?: string;
}

export interface EnergyWaveSlot {

  track: string;

  energy: number;

  target: number;
}

export interface EnergyWaveProps {

  setName: string;

  subtitle: string;

  slots: EnergyWaveSlot[];

  nowSlot?: number;

  previewFrom?: number;

  onUsePreview?: () => void;
  onDiscardPreview?: () => void;

  compact?: boolean;

  onSlotSelect?: (index: number) => void;
}

export interface ProgressStage {

  name: string;

  state: "done" | "current" | "queued" | "failed";

  percent?: number;
}

export interface ProgressBarProps {

  label: string;

  value?: number;

  total?: number;

  unit?: string;

  waitingFor?: string;

  stages?: ProgressStage[];

  size?: "sm" | "md" | "lg";

  detail?: string;

  health?: string;
}

export interface ProgressRingProps {

  value: number;

  size: 24 | 40 | 64;

  label: string;

  detail?: string;
}

export interface HeatmapProps {

  lead?: string;
  title: string;
  subtitle: string;

  rows: Array<{ label: string; ariaLabel?: string; camelot?: string }>;

  columns: Array<{ label: string; ariaLabel?: string }>;

  gapsAfter?: number[];

  values: Array<Array<number | null | "future">>;

  bins?: number[];

  noDataLabel?: string;

  cell?: { width: number; height: number };

  describe: (row: number, col: number, value: number | null | "future") => string;

  onCellSelect?: (row: number, col: number) => void;
}

export interface CamelotWheelProps {

  nowKey?: string;

  selected: string[];

  onSelectedChange: (keys: string[]) => void;

  counts?: Record<string, number>;

  showCounts?: boolean;

  showCompatible?: boolean;

  size?: number;
}

export type GraphColourMode = "none" | "energy" | "key" | "genre";
export type GraphEdgeType = "adjacency" | "similarity" | "key_compatibility" | "collaboration" | "genre";

export type GraphEdgeBand = 1 | 2 | 3 | 4;

export interface GraphSeat { x: number; y: number; ring: number; }

export interface GraphStylesProps {

  colourMode: GraphColourMode;

  strengthCuts?: [number, number, number];

  anchorId?: string;

  seats?: Record<string, GraphSeat>;

  genres?: string[];

  visibleEdgeTypes: GraphEdgeType[];

  hasPath?: boolean;

  collapsed?: boolean;
}

export interface GraphControlsProps {

  nodeCount: number;
  edgeCount: number;

  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;

  onFit: () => void;

  onReset: () => void;

  running: boolean;
  onToggleRunning: () => void;

  layers: Record<GraphEdgeType, boolean>;
  onLayersChange: (layers: Record<GraphEdgeType, boolean>) => void;

  dimension?: "2d" | "3d";
  onDimensionChange?: (d: "2d" | "3d") => void;

  viewport?: { x: number; y: number; width: number; height: number };

  view?: "neighbourhood" | "library";
  onViewChange?: (view: "neighbourhood" | "library") => void;
}

export interface SparklineProps {

  values: number[];

  labels: string[];

  measure: string;

  size?: "table" | "tile";

  showValue?: boolean;

  focusable?: boolean;
}

export interface WaveformStripProps {

  title: string;

  duration: number;

  bpm: number;

  camelot?: string;

  envelope: number[];

  sections: Array<{ start: number; end: number; kind: "intro" | "outro" | "breakdown"; label?: string }>;

  vocals: Array<{ start: number; end: number }>;

  cues: Array<{ at: number; letter: string; name: string }>;

  energy: Array<[number, number]>;

  position: number;
  onSeek?: (seconds: number) => void;

  zoom?: 1 | 2 | 4 | 8;
  onZoomChange?: (z: 1 | 2 | 4 | 8) => void;

  analysedAt?: string;
}

import type { ReactNode } from "react";

export type FeedbackStatus = "ok" | "fair" | "warn" | "bad" | "info";

export interface EmptyStateProps {

  kind: "first-use" | "filtered" | "not-connected" | "done";

  icon: string;

  title: string;

  text: ReactNode;

  action?: ReactNode;

  meta?: ReactNode;

  compact?: boolean;
}

export interface LoadingStateProps {

  mode: "first" | "refresh";

  shape?: "rows" | "tiles" | "custom";

  count?: number;

  message?: string;

  messageDelayMs?: number;

  updatedAt?: Date | string;

  children?: ReactNode;
}

export interface StagedProgressStep {

  name: string;

  state: "done" | "running" | "waiting" | "failed" | "cancelled" | "stalled";

  detail?: string;

  done?: number;

  total?: number;

  seconds?: number;

  actions?: ReactNode;

  secondsSinceProgress?: number;
}

export interface StagedProgressProps {

  lead: string;

  title: string;

  steps: StagedProgressStep[];

  elapsedSeconds: number;

  remainingSeconds?: number;

  onCancel?: () => void;

  runsInBackground?: boolean;

  stallSeconds?: number;

  onResume?: (stepIndex: number) => void;
}

export interface ErrorStateProps {

  kind: "offline" | "timeout" | "auth-expired" | "not-found" | "server" | "validation" | "stalled";

  title: string;

  text: ReactNode;

  retryHint?: string;

  retryHelps?: boolean;

  onRetry?: () => void;

  action?: ReactNode;

  referenceId?: string;

  fields?: { id: string; label: string; message: string }[];

  lastGood?: { at: Date | string; content: ReactNode };

  panel?: boolean;
}

export interface BannerProps {

  status: "info" | "warn" | "bad" | "ok";

  title: string;

  text?: ReactNode;

  actions?: ReactNode;

  onDismiss?: () => void;

  factKey?: string;

  source?: SourceLinkProps;

  page?: boolean;
}

export interface InlineMessageProps {

  status: FeedbackStatus;

  children: ReactNode;

  action?: ReactNode;

  source?: SourceLinkProps;

  onDismiss?: () => void;
  factKey?: string;

  boxed?: boolean;

  id?: string;
}

export interface ToastOptions {

  message: ReactNode;

  action?: { label: string; onAction: () => void | false };

  durationMs?: number;
}

export interface ToastHandle {

  dismiss(): void;

  closed: Promise<"timeout" | "dismiss" | "action" | "dropped"> | null;
}

export interface SongNodesToast {
  (options: string | { text?: string; html?: string; action?: string; onAction?: () => void | false; ms?: number }): ToastHandle | null;

  mount(): HTMLElement;

  DEFAULT_MS: { plain: number; action: number };
}

export interface ToastProps {

  queueLimit?: 3;

  placement?: "auto";

  toast?: (options: ToastOptions) => ToastHandle | void;
}

export interface DialogProps {

  open: boolean;

  onClose: () => void;

  lead?: string;

  title: string;

  subtitle?: string;

  size?: "s" | "m" | "l";

  children: ReactNode;

  footer: ReactNode;

  footerStart?: ReactNode;

  initialFocusRef?: { current: HTMLElement | null };
}

export interface ConfirmDialogProps {

  open: boolean;

  title: string;

  text: ReactNode;

  facts?: string[];

  confirmLabel: string;

  onConfirm: () => void;

  onCancel: () => void;

  requireTyping?: string;
}

export interface ArmedButtonProps {

  label: string;

  armedLabel: string;

  windowMs?: number;

  onConfirm: () => void;
}

export interface SideSheetProps {

  open: boolean;

  onClose: () => void;

  title: ReactNode;

  children: ReactNode;

  footer?: ReactNode;

  mode?: "push" | "overlay";

  width?: number;
}

export interface MediaItem {

  kind: "artwork" | "photo" | "waveform";

  src: string | (() => ReactNode);

  title: string;

  source: string;

  alt: string;
}

export interface MediaViewerProps {

  items: MediaItem[];

  index: number;

  open: boolean;

  onClose: () => void;

  onIndexChange?: (index: number) => void;

  maxZoom?: number;
}

export interface TooltipProps {

  content: ReactNode;

  shortcut?: string;

  children: ReactNode;

  delayMs?: number;

  relation?: "describe" | "label";

  side?: "top" | "bottom";
}

export interface PopoverProps {

  trigger: ReactNode;

  title: ReactNode;

  children: ReactNode;

  footer?: ReactNode;

  open?: boolean;

  onOpenChange?: (open: boolean) => void;

  align?: "start" | "end";

  side?: "bottom" | "top";
}

export interface SourceLinkProps {

  text: string;

  href: string;

  module?: ModuleKey;

  samePage?: boolean;
}

export interface InfoTipProps {

  id: string;

  about: string;

  text?: string;

  panel?: { title: string; content: ReactNode };

  placement?: "after" | "line";
}

export interface LiveChangeChange {

  key: string;

  verb?: string;

  on?: string;

  by?: string;

  at?: string;
}
export interface LiveChangeSendOptions {

  words?: string;

  tag?: string;

  retry?: () => void;

  toast?: (msg: string, kind: "warn", action: { label: string; fn: () => void } | null) => void;
  onTry?: (n: number) => void;
}
export interface SongNodesLive {
  version: string;

  remote(root: Element, mutate: () => void, changes: LiveChangeChange[], opts?: { onQueued?: (count: number, apply: () => void) => void; say?: string | false }): { queued: true } | { moved: Element[]; animated: boolean; finished: Promise<void> };

  send(root: Element, key: string, save: () => Promise<unknown>, back: () => void, opts?: LiveChangeSendOptions): Promise<unknown>;
  cancel(root: Element): void;
  generating(root: Element, insert: () => void, opts: { key: string; label?: string; fail?: { words?: string; retry?: () => void; remove?: () => void } }): unknown;
  filled(el: Element, fill: () => void, opts?: { label?: string }): void;
  remove(root: Element, key: string, opts?: { on?: string; by?: string; at?: string; label?: string; words?: string; retry?: () => void }): Promise<void>;
  flip(root: Element, mutate: () => void, opts?: object): unknown;
  queued(root: Element): number;
  flush(root: Element): void;
  reduced(): boolean;
  noteOwn(key: string): void;
  isOwn(key: string): boolean;
  say(text: string): void;
  limits: Record<string, number>;
}

export type ModuleKey = "graph" | "library" | "sets" | "paths" | "harmony" | "sources" | "pipeline" | "services";
export type StatusKey = "ok" | "fair" | "warn" | "bad" | "info" | "running" | "idle";
export type CompatLevel = "perfect" | "compatible" | "possible" | "clash" | "unknown";

export type IsoStamp = string;

export interface RegionState {

  phase: "loading" | "ready" | "refreshing" | "empty" | "error" | "offline";

  error?: { title: string; text: string; retryHelps: boolean; referenceId?: string };

  dataFrom?: IsoStamp;
}

export interface TrackSummary {

  id: string;

  artist: string;

  title: string;

  mix?: string;

  durationSec?: number;

  energy: number | null;

  key: string | null;

  bpm: number | null;

  pillar?: "House" | "Techno" | "UK garage";

  rotation?: "High" | "Standard" | "Vault";

  heardOn?: string[];

  lastHeard?: string;

  links?: Record<string, string>;

  needsEnergyCheck?: boolean;
}

export interface ShellPageProps {

  titleLead: string;

  title: string;

  module?: ModuleKey;

  drawerCounts?: Partial<Record<ModuleKey, [number, string, StatusKey?]>>;
}

export interface HomePageProps extends ShellPageProps {

  modules: { key: ModuleKey; title: string; summary: string; figures: [string, string][]; attention?: { status: StatusKey; label: string } }[];

  changes: { figure: string; label: string; detail?: string; module: ModuleKey; href: string; linkText: string; status?: StatusKey }[];

  lastVisit?: IsoStamp;

  recent: { sets: { id: string; name: string; minutes: number; tracks: number; openedAt: IsoStamp }[]; tracks: TrackSummary[] };

  health: { name: string; status: StatusKey; label: string; detail?: string }[];

  dataFrom: IsoStamp;
}

export interface LibraryFilters {

  q?: string;
  pillar?: ("House" | "Techno" | "UK garage")[];
  tier?: ("low" | "building" | "high")[];
  rotation?: ("High" | "Standard" | "Vault")[];

  heardOn?: string;
  tags?: string[];
  hasKeyAndBpm?: boolean;
  needsEnergyCheck?: boolean;
  playedOnTwoPlusShows?: boolean;
}

export interface LibraryPageProps extends ShellPageProps {

  filters: LibraryFilters;

  sort: string;

  rows: TrackSummary[];

  totals: { matching: number; library: number; heardThisWeek: number; needEnergyCheck: number; keyedShare: number };

  coverageNote?: { missing: number };
  state: RegionState;
  onBuildSetFromFilters(filters: LibraryFilters): void;
  onAddToSet(trackId: string): void;
}

export interface SetSlotData {
  track: TrackSummary | null;

  target: number;
  locked?: boolean;

  spares?: TrackSummary[];
}

export interface SetBuilderPageProps extends ShellPageProps {
  set: {
    id: string; name: string;
    shape: "journey-two-peaks" | "peak-time-three-waves" | "warm-up-opener" | "closing" | "steady-groove";
    lengthMin: number;

    mix: { house: number; techno: number; ukGarage: number };
    pool: "library" | "high-rotation" | "heard-this-month" | "filtered";
    sendToTidal: boolean;
    slots: SetSlotData[];
    savedAt?: IsoStamp;
    tidal?: { status: StatusKey; label: string };
  };
  savedSets: { id: string; name: string; shape: string; minutes: number; tracks: number; peaks: number; wave: number[]; tidal: { status: StatusKey; label: string }; updatedAt: IsoStamp }[];

  visibleSlots?: number;
  onBuild(): void;
  onSave(): void;

  onNewEmptySet(): void;
}

export interface GraphNode { id: string; track: TrackSummary; degree: number; x?: number; y?: number; state?: "now" | "selected" | "path" | "faded" }
export interface GraphEdge { from: string; to: string; type: "adjacency" | "similarity" | "collaboration" | "genre" | "key_compatibility"; weight: number; sets?: number }

export interface GraphExplorerPageProps extends ShellPageProps {

  mode: "play" | "plan";
  nowPlaying: TrackSummary | null;

  recommendations: { track: TrackSummary; reason: string; score: number }[];
  nodes: GraphNode[];
  edges: GraphEdge[];

  selectedTrackId?: string;

  connection: "live" | "reconnecting" | "offline" | "partial";
  activeFilterCount: number;
  onSetNowPlaying(trackId: string): void;
}

export interface TrackDetailPageProps extends ShellPageProps {
  track: TrackSummary & {
    label?: string; year?: number;
    ids: { isrc?: string; spotify?: string; tidal?: string; beatport?: string; discogs?: string };

    valuesFrom: "ledger" | "audio-analysis" | "mixed-in-key";
  };
  analysis?: { sections: { from: number; to: number; kind: "intro" | "breakdown" | "outro" }[]; vocals: [number, number][]; cues: { at: number; label: string }[]; energy: [number, number][] };

  heardOn: { source: string; kind: "radio" | "tracklists" | "chart" | "store"; weekly: number[]; lastHeard: string }[];
  connected: { track: TrackSummary; edge: GraphEdge }[];
  sets: { id: string; name: string; slot: number; of: number }[];

  raw?: Record<string, string>;
}

export interface SettingsPageProps extends ShellPageProps {
  connections: { service: "Spotify" | "TIDAL" | "Beatport"; status: StatusKey; label: string; account?: string; detail: string }[];
  apiKeys: { id: string; label: string; maskedTail?: string; docsUrl: string; lastTest?: { ok: boolean; at: IsoStamp; message?: string } }[];
  version: string;
  onConnect(service: string): void;
  onTestKey(id: string, value?: string): Promise<{ ok: boolean; message?: string }>;
  onExport(kind: "library-csv" | "sets-json" | "targets-json"): void;
  onImport(file: File): Promise<{ ok: boolean; summary: string }>;

  onDangerAction(kind: "disconnect-all" | "delete-all-sets"): void;
}

export interface AuthCallbackPageProps {

  provider: "spotify" | "tidal";
  phase: "checking" | "saving" | "connected" | "error";

  account?: string;

  error?: { title: string; text: string };

  autoReturnSec?: number;
  onRetry(): void;
}

import type { ReactNode } from "react";

export type IsoTime = string;

export type IsoDate = string;

export type RawStatus = string;

export interface TargetTrack {
   id: number;
   artist: string;
   title: string;
   genres: string[];
   searchTerms: string[];
   priority: "critical" | "high" | "medium" | "low";
   state: "active" | "paused" | "archived";
   checksDone: 0 | 1 | 2 | 3 | 4;
   missing?: string;
   tracklistCount: number;
   lastSearchedAt: IsoTime;
}
export interface RunLogEntry {
   startedAt: IsoTime;
   added: number;
   updated: number;
   errors: number;
   durationSec: number;
   status: RawStatus;
   note?: string;
   href: string;
}
export interface LogPageProps {
   records: TargetTrack[];
   runs?: RunLogEntry[];
   nextRunAt?: IsoTime;
   state: "loading" | "ready" | "refreshing" | "error" | "offline";
   onAdd(record: Omit<TargetTrack, "id" | "state" | "checksDone" | "tracklistCount" | "lastSearchedAt">): Promise<void>;
   onAction(action: "active" | "paused" | "archived" | "delete" | "search", ids: number[]): Promise<void>;
}

export interface RadioPlay {
   at: IsoTime;
   artist: string; title: string; mix?: string; label?: string; durationSec?: number;
   trackId?: string;
   alsoHeardOn: string[];
}
export interface ShowDay {
   show: string;
   slot: string;
   onAir?: boolean;
   plays: RadioPlay[];
}
export interface DailyViewPageProps {
   date: IsoDate;
   shows: ShowDay[];
   dataFrom: IsoTime;
   now: IsoTime;
   state: "loading" | "ready" | "refreshing" | "empty" | "error" | "offline";
   onDayChange(date: IsoDate): void;
}

export interface WeekCell {
   plays: number | null;
   newTracks: number;
}
export interface WeeklyGridPageProps {
   weekOf: IsoDate;
   rows: { show: string; slot: string; days: WeekCell[] }[];
   today: IsoDate;
   onWeekChange(weekOf: IsoDate): void;
   state: "loading" | "ready" | "refreshing" | "empty" | "error" | "offline";
}

export interface MatrixSource { id: string; name: string; group: "radio" | "chart" | "lists";  unit: string; }
export interface MatrixPageProps {
   sources: MatrixSource[];
   rows: { trackId: string; artist: string; title: string; mix?: string; counts: Record<string, number> }[];
   coverage: number[][];
   from: IsoDate; to: IsoDate;
   onCellSelect(key: string, energy: number): void;
   tab?: "sources" | "keys";
}

export interface ScraperHealth {
   name: string;
   kind: string;
   status: RawStatus;
   lastSuccessAt: IsoTime | null;
   successRate: number[] | null;
   jobsToday: number;
   nextRunAt: IsoTime | null;
}
export interface ProxyHealth { name: string; region: string;  status: RawStatus;  latencyMs: number | null; }
export interface PipelineIncident {  title: string;  text: string;  status: "bad" | "warn" | "info"; }
export interface MonitoringPageProps {
   connection: "live" | "reconnecting" | "offline" | "partial";
   incidents: PipelineIncident[];
   totals: { jobsToday: number; failedToday: number; queueLength: number; oldestWaitingSec: number; proxiesHealthy: number; proxiesTotal: number };
   scrapers: ScraperHealth[];
   enrichment?: { startedAt: IsoTime; steps: { name: string; status: RawStatus; done?: number; total?: number; detail?: string }[] };
   proxies: ProxyHealth[];
   reviewQueue: { autoApproved: number; lowConfidence: number; conflicts: number; unchecked: number };
   errors: { at: IsoTime; source: string; message: string; action?: ReactNode }[];
   onRunScrapers(): Promise<void>;
}

export interface RetiredPageNoticeProps {
   kind: "moved" | "retired";
   oldPath: string;
   reason: string;
   destination?: { module: string; label: string; href: string };
   changedOn: IsoDate;
   noticeUntil: IsoDate;
   allowSkip?: boolean;
}

export interface ErrorPageProps {
   code: 404 | 410 | 500 | 502 | 503 | 504;
   requestId?: string;
   inShell?: boolean;
}

export interface PrintSlot {
   slot: number; artist: string; title: string;
   bpm: number | null;
   key: string | null;
   energy: number | null;
   playSec: number;
   locked?: boolean;
}
export interface PrintSheetProps {
   name: string;
   shape: string;
   slots: PrintSlot[];
   genreMix?: string;
   url: string;
   dataFrom: IsoTime;
   notesColumn?: boolean;
}

export type SaveLane = "api" | "spotify" | "tidal" | "storage";

export type SaveState = "queued" | "sending" | "saved" | "kept" | "failed";

export type SaveWhy = "away" | "refused" | "unanswered" | "failed";
export type SaveEventName = "queued" | "sending" | "attempt" | "passed" | "waiting" | "saved" | "kept" | "fail" | "step" | "setting";

export interface SaveContext {

  id: string;

  attempt: number;
  lane: SaveLane;

  tries: number;

  timeout: number;

  passed(): void;
}

export interface SaveRejection {

  refused?: boolean;

  offline?: boolean;

  unreachable?: boolean;
  name?: string;
  code?: string | number;
}
export interface SaveOptions {

  run(ctx: SaveContext): Promise<unknown> | unknown;

  lane?: SaveLane;

  name?: string;

  label?: string;

  key?: string;

  button?: HTMLElement;

  near?: HTMLElement;

  source?: { href: string; text: string; module?: string; samePage?: boolean };

  timeout?: number;

  uid?: string;

  retry?: (id: string) => SaveJob | void;

  words?: { saved?: string; kept?: string; failed?: string };

  quiet?: boolean;
}
export interface SaveJob {

  id: number;

  uid: string;
  lane: SaveLane;
  state: SaveState;

  done: Promise<unknown>;
}

export interface SaveEvent {
  id: number;
  uid: string;
  lane: SaveLane;
  key?: string;
  name: string;
  label: string;
  state: SaveState;
  quiet: boolean;

  attempt?: number;

  tries?: number;

  passed?: boolean;

  why?: SaveWhy;

  area?: "save-queue" | "start";

  error?: unknown;
}
export interface SaveStep {

  name: string;
  run(): Promise<unknown> | unknown;

  fail?(err: unknown): void;
}
export interface SaveStats {

  firstPaint: number | null;
  steps: { name: string; ms: number; error?: unknown }[];

  longest: number;

  busy: number[];
  saves: number;
  failed: number;
  kept: number;
}
export interface SongNodesSave {

  (o: SaveOptions): SaveJob;
  version: string;

  start(steps: SaveStep[]): Promise<unknown>;

  chunk<T>(list: T[], fn: (item: T, i: number) => void, o?: { slice?: number; progress?: (done: number, total: number) => void }): Promise<number>;
  yield(): Promise<void>;
  afterPaint(): Promise<void>;

  again(job: SaveJob): SaveJob | void;

  pending(lane?: SaveLane): number;

  on(event: SaveEventName, fn: (e: SaveEvent & { key?: string; kept?: boolean; ms?: number }) => void): () => void;
  whyOf(err: unknown): SaveWhy;

  setting(key: string, value: string | null): boolean;
  settingValue(key: string): string | null;

  setToast(fn: ((text: string) => void) | null): void;
  stats(): SaveStats;

  budget: Record<"PAINT" | "BUSY" | "TASK" | "SLICE" | "WAITING_AFTER", number>;
  lanes: SaveLane[];

  limits: Record<"TRIES" | "TRY_TIMEOUT" | "BACKOFF" | "BACKOFF_CAP", number>;
}

export type DiagLevel = "debug" | "warn" | "error";
export type DiagArea = "start" | "api" | "service" | "storage" | "save-queue" | "calc" | "render" | "audio" | "print" | "resource" | "script" | "promise" | "longtask";

export interface DiagContext {

  name?: string;
  count?: number;
  ms?: number;

  type?: string;
  code?: string | number;

  why?: string;
  attempt?: number;
}
export interface DiagReportContext extends DiagContext {

  what?: string;

  level?: "warn";
}
export interface DiagEntry {

  t: number;
  level: DiagLevel;

  line: string;
}
export interface SongNodesDiag {
  version: string;

  config(o: { page?: string; build?: string; ds?: string }): void;
  debug(area: DiagArea, message: string, ctx?: DiagContext): void;
  warn(area: DiagArea, message: string, ctx?: DiagContext): void;
  error(area: DiagArea, message: string, ctx?: DiagContext): void;

  report(area: DiagArea, error: unknown, ctx?: DiagReportContext): void;

  mark(name: string, ctx?: { ms?: number; count?: number; area?: DiagArea }): void;
  step(area: DiagArea, name: string, ms: number, count?: number): void;

  time(area: DiagArea, name: string): (count?: number) => void;
  entries(): DiagEntry[];

  dump(): string;

  copy(): Promise<boolean>;

  limits: Record<"BUFFER" | "REPEAT" | "REPEAT_MS" | "LONGTASK" | "MSG" | "VAL", number>;
}

import type { ReactNode } from "react";

export type SkeletonShape = "rows" | "tiles" | "cards" | "chart" | "lines";

export interface SkeletonProps {

  shape?: SkeletonShape;

  count?: number;

  columns?: string[];

  labels?: string[];

  sentence: string;

  readyMessage?: string;

  remember?: string;

  height?: number;

  failed?: string;

  onRetry?: () => void;

  children?: ReactNode;
}

export type SaveMarkState = "saving" | "waiting" | "saved" | "back";

export interface SaveMarkProps {
  state: SaveMarkState;

  words: string;

  onRetry?: () => void;

  onDiscard?: () => void;
}

export type OutboxState = "sending" | "waiting" | "notsaved" | "refused" | "superseded" | "written" | "discarded";

export interface OutboxRow {
  id: string;
  kind: string;
  key: string;

  what: string;
  from: unknown;
  to: unknown;
  fromText?: string;
  toText?: string;

  at: number;
  state: OutboxState;
  tries: number;

  why: string;

  keep: boolean;
  payload?: unknown;
}

export interface OutboxProps {
  rows: OutboxRow[];

  unkept?: boolean;
  onRetry(id: string): void;
  onDiscard(id: string): void;
  onSendNow(): void;
  onClose(): void;
}

export interface RespKind {

  send(item: OutboxRow, ctx: { attempt: number }): Promise<unknown> | unknown;

  show?(item: OutboxRow, value: unknown): void;

  find?(item: OutboxRow): Element | null;
}

export interface RespSkeletonOptions {
  shape?: SkeletonShape; n?: number; cols?: string[]; labels?: string[]; say?: string; ready?: string; remember?: string; height?: number; slow?: boolean;
}
export interface RespSkeleton {
  el: Element;
  say(text: string): void;
  fill(content?: string | Node | ((slot: Element) => void) | null, count?: number): void;
  fail(text?: string, retry?: () => void): void;
}
export interface RespLazyOptions extends RespSkeletonOptions { margin?: string; failed?: string; }
export interface RespEdit {
  kind: string; key: string | number; what?: string; from: unknown; to: unknown; fromText?: string; toText?: string; payload?: unknown; keep?: boolean;
}
export interface RespCount { waiting: number; needs: number; total: number; }
export interface RespOutboxOptions {
  page?: string; mount?: Element | null; sheet?: HTMLElement | null; layout?: Element | null; notice?: Element | null;
  fmt?: (d: Date) => string; onClose?: () => void;
}
export interface RespStats {
  edits: number; written: number; putBack: number; kept: number; refused: number; lazy: number; lazySeen: number; lazyIdle: number; cls: number; worstEvent: number; unkept: number;
}

export interface SongNodesResp {
  version: string;
  budget: Record<string, number>;
  skeleton(slot: Element, options?: RespSkeletonOptions): RespSkeleton;
  lazy(slot: Element, build: (slot: Element) => unknown, options?: RespLazyOptions): { build(): Promise<void> };
  buildAll(): Promise<unknown[]>;
  stale(slot: Element | null, on: boolean): void;
  debounce<T extends (...args: never[]) => void>(fn: T, ms?: number): T;
  kind(name: string, handlers: RespKind): void;
  edit(change: RespEdit): OutboxRow | null;
  on(event: "change" | "fail" | "written", fn: (detail: unknown) => void): void;
  stats(): RespStats;
  outbox: {
    init(options?: RespOutboxOptions): RespCount;
    resume(): RespCount;
    flush(): void;
    list(): OutboxRow[];
    count(): RespCount;
    retry(id: string): void;
    discard(id: string): void;
    open(): void;
    close(): void;
  };
}

export type FigureTileState = "not-connected" | "awaiting" | "implausible";

export interface FigureTileStateProps {

  state: FigureTileState;

  label: string;

  note: string;
}

export interface FigureTileLinkProps {

  href: string;

  goLabel: string;
}

export interface FigureTileFigurePageProps {

  link?: FigureTileLinkProps;

  state?: FigureTileStateProps;

  estimate?: boolean;
}

export interface FigureBandProps {

  label: string;

  tiles: Array<{ figure?: string; unit?: string; label: string; delta?: string } & FigureTileFigurePageProps>;

  read: string;

  rest?: string;
}

export interface HeldProgressProps {

  label: string;

  length: number;

  planned: number;

  removed?: number;

  removedTracks?: number;

  emptySlots?: number;
}

export type HeatmapCellValue = number | null | "future" | "unmeasured";

export interface HeatmapNotMeasured {
  row: number;
  column: number;
  reason: string;
}

import type { ReactNode } from "react";

export type CardFlagTone = "info" | "warn" | "bad";

export type CardFlagGroup = "set" | "transition" | "track" | "service";

export type CardFlagKey =
  | "duplicate" | "locked-off-target"
  | "key-clash" | "bpm-jump" | "energy-jump"
  | "no-key" | "no-bpm" | "check-energy" | "check-match" | "analysis-pending"
  | "not-on-service";

export interface CardFlagDef {
  group: CardFlagGroup;

  icon: string;
  tone: CardFlagTone;

  label: string;

  words: string;

  src?: { text: string; module?: string; samePage?: boolean };
}

export interface CardFlagProps {

  flag: CardFlagKey;

  id: string;

  data?: Record<string, string | number>;

  lines?: string[];

  count?: number;

  href?: string;

  words?: boolean;

  /** 2.2.0: a choice only a person can make is waiting on this page (CFL-033) */
  ask?: boolean;
}

export interface CardFlagsProps {

  flags: CardFlagProps[];

  label: string;
}

export interface RowAction {

  label: string;

  icon?: string;

  primary?: boolean;

  destructive?: boolean;

  disabledReason?: string;

  onSelect?: () => void;

  ask?: { question: string; confirm: string; onConfirm: () => void };
}

export interface RowActionsProps {

  actions: RowAction[];

  rowName: string;

  context?: "card" | "row";

  small?: boolean;
}

export interface RowAskOptions {

  question: string;

  confirm: string;
  onConfirm: () => void;
  onCancel?: () => void;

  row?: string;

  heading?: HTMLElement;
}

export type SuggestionActionState = "unavailable" | "done" | "queued";

export interface SuggestionAction {

  id: string;

  label: string;

  tip: string;

  icon?: string;

  go?: string;
  href?: string;

  act?: string;
  state?: SuggestionActionState;

  pressed?: boolean;
}

export interface SuggestionActionsProps {

  actions: SuggestionAction[];

  label: string;
  children?: ReactNode;
}

export interface SongNodesFlagsApi {
  CARD_FLAGS: Record<CardFlagKey, CardFlagDef>;
  CARD_FLAG_GROUPS: CardFlagGroup[];

  cardFlag(o: CardFlagProps): string;

  cardFlags(list: CardFlagProps[], opts?: { label?: string }): string;

  rowAsk(control: HTMLElement, o: RowAskOptions): HTMLElement;

  suggestionActions(list: SuggestionAction[], opts?: { label?: string }): string;

  suggestionTips(): void;
}

export type ModuleKey = "graph" | "library" | "sets" | "paths" | "harmony" | "sources" | "pipeline" | "services";
export type DesignStatus = "ok" | "fair" | "warn" | "bad" | "info" | "running" | "idle";
export type CompatLevel = "perfect" | "compatible" | "possible" | "clash" | "unknown";

export type EnergyMove = "hold" | "step_up" | "lift" | "jarring" | "reset_drop" | "step_down" | "unknown";
export interface SongNodesSpatial {
  expand(layer: HTMLElement, origin?: Element | null): Promise<unknown>;
  collapse(layer: HTMLElement, origin?: Element | null): Promise<unknown>;
  open(layer: HTMLElement, origin?: Element | null): Promise<unknown>;
  close(layer: HTMLElement, origin?: Element | null): Promise<unknown>;
  place(layer: HTMLElement, anchor: Element): HTMLElement;
  lock(layer: HTMLElement): () => void;
  focusBack(el: Element | null): boolean;
  reduced(): boolean;
  scroll: {
    install(): void;
    note(): void;
    restore(): boolean;
    rememberTab(id: string): void;
    restoreTab(id: string): boolean;
  };
}
export interface SongNodesHelpers {
  version: string; locale: "en-AU"; timeZone: "Australia/Melbourne";
  spatial: SongNodesSpatial;
  modules: { key: ModuleKey; label: string; icon: string; summary: string }[];
  icon(name: string, opts?: { size?: number; label?: string; cls?: string }): string;

  goIcon(module: ModuleKey, opts?: { size?: number }): string;

  sourceLink(link: { text: string; href: string; module?: ModuleKey; samePage?: boolean }): string;

  infoTip(tip: { id: string; about: string; text?: string; panel?: { title: string; html: string } }): string;

  infoTips(): void;

  dismissal: { key(page: string, fact: string): string; isDismissed(page: string, fact: string): boolean; dismiss(page: string, fact: string): void; restore(page: string, fact: string): void };

  iconNames: string[];
  camelot(input: string | null | undefined): string | null;
  keyName(code: string): string | null;
  compat(a: string, b: string): { level: CompatLevel; label: string };
  tier(energy: number): "low" | "building" | "high" | null;

  energyStep(prev: number, next: number, before?: number): { level: CompatLevel; label: string; move: EnergyMove };

  energyMove(move: string): { level: CompatLevel; label: string; move: EnergyMove };

  edgeBand(weight: number, cuts?: [number, number, number]): GraphEdgeBand;
  EDGE_BAND_LABEL: Record<GraphEdgeBand, "Weak" | "Fair" | "Strong" | "Very strong">;
  EDGE_CUTS_DEFAULT: [number, number, number];

  fitEdgeCuts(weights: number[]): { cuts: [number, number, number]; quartiles: number[] | null; breaks: number[] | null; agree: boolean | null; links: number; method: "quartiles" | "default" };

  edgeVisibility<L extends { source: string | number; target: string | number; weight: number }>(links: L[], opts?: { cuts?: [number, number, number]; anchor?: string | number; focus?: Array<string | number> }): Array<{ link: L; band: GraphEdgeBand; show: boolean; focus: boolean }>;

  seatBox(radius: number, labelWidth?: number, nowPlaying?: boolean): [number, number, number, number];

  ringLayout(nodes: Array<{ id: string | number; box?: [number, number, number, number] }>, links: Array<{ source: string | number; target: string | number; weight: number }>, opts?: { anchor?: string | number; first?: number; step?: number; aspect?: number; seatGap?: number; sector?: number; prev?: Record<string, GraphSeat> }): { pos: Record<string, GraphSeat>; anchor: string | number; rings: number };

  neighbourhood(nodes: Array<{ id: string | number }>, links: Array<{ source: string | number; target: string | number; weight: number }>, opts?: { anchor?: string | number; steps?: number; max?: number }): { ids: Array<string | number>; hops: Record<string, number>; anchor: string | number | null; total: number; capped: boolean };

  bpmStep(a: number, b: number): { level: CompatLevel; label: string; relation: "direct" | "half_time" | "double_time" | null; gap: number | null };
  format: { date(d: Date | string): string; day(d: Date | string): string; month(d: Date | string): string; time(d: Date | string): string; dateTime(d: Date | string): string; zone(d: Date | string): string; stamp(d: Date | string): string; relative(d: Date | string, now?: Date): string; duration(seconds: number): string; span(seconds: number): string; count(n: number): string; bpm(b: number): string; percent(x: number, digits?: number): string; dateOnly(isoDate: string): string; dayLong(d: Date | string): string; range(from: string, to: string): string };
  calendar: { today(now?: Date): string; iso(y: number, m: number, d: number): string; month(y: number, m: number): ({ iso: string; y: number; m: number; d: number; wd: number } | null)[][]; addDays(iso: string, n: number): string; addMonths(iso: string, n: number): string; compare(a: string, b: string): -1 | 0 | 1; days(a: string, b: string): number; weekStart(iso: string): string; preset(id: DateRangePresetId, today?: string): [string, string] | null; PRESET_LABELS: Record<DateRangePresetId, string>; MONTHS_LONG: string[]; WDAYS_LONG: string[] };
  dateRange(el: HTMLElement, opts?: { from?: string | null; to?: string | null; today?: string; title?: string; outcome?: string; preset?: string | null; presets?: (DateRangePresetId | { id: string; label: string; range: [string, string] | (() => [string, string]) })[]; marks?: DateRangeMark[]; onChange?(from: string | null, to: string | null, presetId: string | null): void; onApply?(from: string, to: string): void; onClear?(): void; onClose?(): void }): { el: HTMLElement; get(): { from: string | null; to: string | null; preset: string | null }; set(from: string | null, to: string | null, presetId?: string | null): void; focus(): void; show(iso: string): void };

  csv: { BOM: "﻿"; EOL: "\r\n"; guarded(text: string): boolean; cell(value: string | number | null | undefined, opts?: { numeric?: boolean }): string; row(values: (string | number | null | undefined | { value: string | number | null | undefined; numeric?: boolean })[]): string; file(header: string[], rows: (string | number | null | undefined | { value: string | number | null | undefined; numeric?: boolean })[][]): string };
  status(raw: string, domain?: "confidence" | "priority"): { status: DesignStatus; label: string; glyph: string };
  html: { energy(e: number): string; key(k: string, withName?: boolean): string; pill(raw: string, label?: string): string; compat(level: CompatLevel, label?: string): string; link(mod: ModuleKey, href: string, text: string): string; title(lead: string, title: string, size?: "title-l" | "title-m" | "title-s"): string };
  prefs: { init(): void; setTheme(t: "dark" | "light" | "booth" | "system"): void; setTextSize(s: "s" | "m" | "l" | "xl"): void; setDensity(d: "comfortable" | "compact"): void; setMotion(m: "system" | "reduce" | "full"): void;

    setSingleKey(on: boolean): void; singleKeyOn(): boolean;  singleKeyBlocked(e: KeyboardEvent): boolean;
    get(): { theme: string; textSize: string; density: string; motion: "system" | "reduce" | "full"; singleKey: "on" | "off" }; keptForVisit(): string[] };

  tracklistText(name: string, tracks: Array<{ artist: string; title: string; dur?: number; key?: string | null; bpm?: number | null }>): string;

  decisionViews(host: HTMLElement, o: { page: string; views: Array<{ id: string; label: string; hide: string[] }>; parts: Array<{ id: string; label: string; optional?: boolean; fixed?: boolean }>; scope?: ParentNode; label?: string; choose?: string; start?: string; onChange?(state: { view: string; hidden: string[] }): void }): { el: HTMLElement; get(): { view: string; hidden: string[] }; set(viewId: string): void; show(partId: string, on: boolean): void };
}
declare global { interface Window { SongNodes: SongNodesHelpers } }

/** 2.2.0 (19 Dec 2026), ported from Bean Alliance: DataTable --fit, layout fit and ArrivalHighlight. */
export interface TableFitResult { out: number[]; stacked: boolean; fits: boolean; skipped: boolean; }

export interface ArrivalOptions {
  /** wait for ready() before looking up the item named in the URL */
  wait?: boolean;
  /** URL parameter names to read, `item` first */
  params?: string[];
  id?: string;
  find?(id: string): HTMLElement | null;
  /** open the tab, filter, Disclosure or SideSheet that hides the item; resolve with the item or nothing */
  reveal?(id: string, h: { find(id?: string): HTMLElement | null; open(el: HTMLElement): void }): Promise<HTMLElement | void> | HTMLElement | void;
  getName?(el: HTMLElement): string;
  missingMessage?(id: string): string;
  noticeHost?: HTMLElement;
  root?: ParentNode;
  listen?: boolean;
  links?: boolean;
}

export interface ArrivalResult { ok: boolean; el: HTMLElement | null; id: string; name?: string; reason: "highlighted" | "missing" | "superseded" | "waiting" | "empty" | "destroyed"; notice?: HTMLElement | null; }

export interface SongNodesFitApi {
  tableFit: { version: string; fit(table: HTMLTableElement): TableFitResult; showAll(table: HTMLTableElement, on: boolean): TableFitResult; out(table: HTMLTableElement): string[]; refit(): void };
  fit: { version: string; place(el: HTMLElement): number; frame(el: HTMLElement): { left: number; top: number; right: number; bottom: number }; watch(selector: string): void };
  arrive: {
    version: string; PARAM: "item";
    readId(o?: { params?: string[] }): string;
    url(href: string, id: string, extra?: Record<string, string | number | null>): string;
    go(idOrEl: string | HTMLElement, o?: ArrivalOptions): Promise<ArrivalResult>;
    mount(o?: ArrivalOptions): { ready(): Promise<ArrivalResult | null>; go(idOrEl: string | HTMLElement, o?: ArrivalOptions & { now?: boolean }): Promise<ArrivalResult>; clear(): void; pending(): boolean; current(): string | null; destroy(): void };
    clear(): void;
    stats(): { arrivals: number; found: number; missing: number; interrupted: number; activeId: string | null };
  };
}

/** 2.3.0 (19 Dec 2026), ported from Bean Alliance: TreeTable (SongNodes.tree), the More opener of a fitted TreeTable (SongNodes.tableFit 1.1.0) and one hover, one box (SongNodes.oneBox). */
export interface TreeFilterResult { shown: number; total: number; }

export interface SongNodesTreeApi {
  tree: {
    version: string;
    /** draw now; rows the page adds, removes or redraws are drawn by themselves */
    draw(table: HTMLTableElement): TreeFilterResult;
    /** show the rows fn accepts, with their parents, opened; null shows all */
    filter(table: HTMLTableElement, fn: ((tr: HTMLTableRowElement) => boolean) | null): TreeFilterResult;
    /** order the items within each level; kept when the page redraws its rows */
    sort(table: HTMLTableElement, cmp: ((a: HTMLTableRowElement, b: HTMLTableRowElement) => number) | null): void;
    /** Expand all (true) or Collapse all (false) */
    all(table: HTMLTableElement, open: boolean): void;
    /** "table" or "cards"; with no name, the view shown now */
    view(table: HTMLTableElement, name?: "table" | "cards"): "table" | "cards";
  };
  oneBox: {
    version: string;
    /** take the title off the control with its own tip that holds el (an InfoTip, CardFlag or icon action); false when el is none of them */
    quiet(el: Element): boolean;
  };
}

/** 2.4.0 (19 Dec 2026), ported from Bean Alliance: ListEditor (SongNodes.listEditor) and an InfoTip held by the window inside a box that cuts or scrolls (SongNodes.tipHold). 2.6.0 (20 Dec 2026): ListField.p (INP-521); tipHold also keeps a tip inside its Card or page column (FBK-233). */
export interface ListRow {
  /** Never changes and is never used again; records store it. */
  id: string;
  name: string;
  /** No longer offered; records that use it keep it. */
  retired?: boolean;
  /** The id a merged row now reads as. */
  into?: string;
  /** Earlier names, so a record that stored a name still finds its row. */
  aka?: string[];
  /** A row the software acts on: renamed, never retired or merged. A string is the reason shown. */
  locked?: boolean | string;
  /** A setting's default values, for Put back the default. */
  def?: Record<string, unknown>;
  [field: string]: unknown;
}
export interface ListLogEntry { at: string; by: string; type: ListChangeType; id: string; name: string; was: Record<string, unknown>; now: Record<string, unknown>; why: string; }
export interface ListFile { v: 1; rows: ListRow[]; log: ListLogEntry[]; }
export type ListChangeType = "add" | "edit" | "retire" | "restore" | "merge" | "move" | "default";
export interface ListChange { type: ListChangeType; id?: string; values?: Record<string, unknown>; into?: string; dir?: -1 | 1; newId?: string; why?: string; by?: string; at?: string; }
export interface ListField { key: string; label: string; type?: "text" | "number" | "select" | "check"; options?: Array<[string | number, string]>; unit?: string; min?: number; max?: number; required?: boolean; tip?: string; /** The column's data-p for SongNodes.tableFit: 1 never steps out; left out, 2 (INP-521). */ p?: number; }
export interface ListEditorOptions {
  /** "genre"; the plural is noun + "s" unless nouns is given. */
  noun: string;
  nouns?: string;
  file: ListFile;
  /** The signed-in person's name; "" when nobody is signed in. */
  person: () => string;
  /** false for someone who may not change the list: no button is drawn. */
  canEdit?: boolean;
  /** Read the file again, apply the change to it, write it and return it. A throw keeps the dialog open. */
  onSave: (change: ListChange) => ListFile | Promise<ListFile>;
  fields?: ListField[];
  /** How many records use the row, or words; left out, no Used by column. */
  uses?: (row: ListRow) => number | string;
  /** "track|tracks"; "record|records" when left out. */
  unit?: string;
  /** Words for an InfoTip after the Used by header. */
  usesTip?: string;
  /** false when the order means nothing: no Move up, Move down. */
  order?: boolean;
  /** A table of settings: changed and put back to the default only. */
  fixed?: boolean;
  now?: () => string;
}
export interface SongNodesListEditor {
  version: string;
  seed(list: Array<string | Partial<ListRow>>): ListFile;
  choices(file: ListFile, held?: string): ListRow[];
  find(file: ListFile, value: string): ListRow | null;
  label(file: ListFile, value: string): string;
  /** Throws an Error with code "duplicate", "gone", "last", "locked" or "empty". */
  apply(file: ListFile, change: ListChange): ListFile;
  mount(host: HTMLElement, options: ListEditorOptions): { draw(file?: ListFile): void; file(): ListFile; el: HTMLElement };
}
export interface SongNodesTipHold { version: string; /** Place one open InfoTip now; true when it is held by the window. */ place(tip: HTMLElement): boolean; }
export interface SongNodesListApi { listEditor: SongNodesListEditor; tipHold: SongNodesTipHold; }

/** 2.5.0 (20 Dec 2026), ported from Bean Alliance LS_FIT 1.2.0: a SelectField's chosen option shown in full under a select that is narrower than it (SongNodes.selectFull, INP-519, INP-520). */
export interface SongNodesSelectFull { version: string; /** Measure every SelectField again now; call it after a script sets a select's value with nothing else changing. */ measure(): void; }
export interface SongNodesSelectFullApi { selectFull: SongNodesSelectFull; }
