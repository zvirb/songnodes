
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
