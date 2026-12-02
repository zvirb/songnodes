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
  say(text: string): void;
  limits: Record<string, number>;
}
