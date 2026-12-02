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

export interface MatrixSource { id: string; name: string; group: "radio" | "chart" | "lists"; unit: string; }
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
export interface ProxyHealth { name: string; region: string; status: RawStatus; latencyMs: number | null; }
export interface PipelineIncident { title: string; text: string; status: "bad" | "warn" | "info"; }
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
