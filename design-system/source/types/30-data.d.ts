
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
