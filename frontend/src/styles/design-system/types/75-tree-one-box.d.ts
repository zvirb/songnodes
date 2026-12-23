/** 2.3.0 (19 Dec 2026), ported from Bean Alliance: TreeTable (SongNodes.tree), the More opener of a fitted TreeTable (SongNodes.tableFit 1.1.0) and one hover, one box (SongNodes.oneBox). */
export interface TreeFilterResult { shown: number; total: number; }

export interface SongNodesTreeApi {
  tree: {
    version: string;
    /** draw now; rows the page adds, removes or redraws are drawn by themselves */
    draw(table: HTMLTableElement): TreeFilterResult;
    /** show the rows fn accepts, with their parents, opened; null shows all */
    filter(table: HTMLTableElement, fn: ((tr: HTMLTableRowElement) => boolean) | null): TreeFilterResult;
    /** order the items within each level; kept when the page redraws its rows */
    sort(table: HTMLTableElement, cmp: ((a: HTMLTableRowElement, b: HTMLTableRowElement) => number) | null): void;
    /** Expand all (true) or Collapse all (false) */
    all(table: HTMLTableElement, open: boolean): void;
    /** "table" or "cards"; with no name, the view shown now */
    view(table: HTMLTableElement, name?: "table" | "cards"): "table" | "cards";
  };
  oneBox: {
    version: string;
    /** take the title off the control with its own tip that holds el (an InfoTip, CardFlag or icon action); false when el is none of them */
    quiet(el: Element): boolean;
  };
}
