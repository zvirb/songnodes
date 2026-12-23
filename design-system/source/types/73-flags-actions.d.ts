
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
