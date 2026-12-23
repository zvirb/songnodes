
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
