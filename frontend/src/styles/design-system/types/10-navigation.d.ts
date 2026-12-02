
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
