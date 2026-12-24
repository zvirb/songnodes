// See ADR-093: method meanings
export interface TreeFilterResult { shown: number; total: number; }

export interface SongNodesTreeApi {
  tree: {
    version: string;
    draw(table: HTMLTableElement): TreeFilterResult;
    filter(table: HTMLTableElement, fn: ((tr: HTMLTableRowElement) => boolean) | null): TreeFilterResult;
    sort(table: HTMLTableElement, cmp: ((a: HTMLTableRowElement, b: HTMLTableRowElement) => number) | null): void;
    all(table: HTMLTableElement, open: boolean): void;
    view(table: HTMLTableElement, name?: "table" | "cards"): "table" | "cards";
  };
  oneBox: {
    version: string;
    quiet(el: Element): boolean;
  };
}
