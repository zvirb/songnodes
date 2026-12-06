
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
