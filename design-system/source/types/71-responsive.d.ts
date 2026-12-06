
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
