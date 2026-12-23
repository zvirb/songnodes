/** 2.4.0 (19 Dec 2026), ported from Bean Alliance: ListEditor (SongNodes.listEditor) and an InfoTip held by the window inside a box that cuts or scrolls (SongNodes.tipHold). 2.6.0 (20 Dec 2026): ListField.p (INP-521); tipHold also keeps a tip inside its Card or page column (FBK-233). */
export interface ListRow {
  /** Never changes and is never used again; records store it. */
  id: string;
  name: string;
  /** No longer offered; records that use it keep it. */
  retired?: boolean;
  /** The id a merged row now reads as. */
  into?: string;
  /** Earlier names, so a record that stored a name still finds its row. */
  aka?: string[];
  /** A row the software acts on: renamed, never retired or merged. A string is the reason shown. */
  locked?: boolean | string;
  /** A setting's default values, for Put back the default. */
  def?: Record<string, unknown>;
  [field: string]: unknown;
}
export interface ListLogEntry { at: string; by: string; type: ListChangeType; id: string; name: string; was: Record<string, unknown>; now: Record<string, unknown>; why: string; }
export interface ListFile { v: 1; rows: ListRow[]; log: ListLogEntry[]; }
export type ListChangeType = "add" | "edit" | "retire" | "restore" | "merge" | "move" | "default";
export interface ListChange { type: ListChangeType; id?: string; values?: Record<string, unknown>; into?: string; dir?: -1 | 1; newId?: string; why?: string; by?: string; at?: string; }
export interface ListField { key: string; label: string; type?: "text" | "number" | "select" | "check"; options?: Array<[string | number, string]>; unit?: string; min?: number; max?: number; required?: boolean; tip?: string; /** The column's data-p for SongNodes.tableFit: 1 never steps out; left out, 2 (INP-521). */ p?: number; }
export interface ListEditorOptions {
  /** "genre"; the plural is noun + "s" unless nouns is given. */
  noun: string;
  nouns?: string;
  file: ListFile;
  /** The signed-in person's name; "" when nobody is signed in. */
  person: () => string;
  /** false for someone who may not change the list: no button is drawn. */
  canEdit?: boolean;
  /** Read the file again, apply the change to it, write it and return it. A throw keeps the dialog open. */
  onSave: (change: ListChange) => ListFile | Promise<ListFile>;
  fields?: ListField[];
  /** How many records use the row, or words; left out, no Used by column. */
  uses?: (row: ListRow) => number | string;
  /** "track|tracks"; "record|records" when left out. */
  unit?: string;
  /** Words for an InfoTip after the Used by header. */
  usesTip?: string;
  /** false when the order means nothing: no Move up, Move down. */
  order?: boolean;
  /** A table of settings: changed and put back to the default only. */
  fixed?: boolean;
  now?: () => string;
}
export interface SongNodesListEditor {
  version: string;
  seed(list: Array<string | Partial<ListRow>>): ListFile;
  choices(file: ListFile, held?: string): ListRow[];
  find(file: ListFile, value: string): ListRow | null;
  label(file: ListFile, value: string): string;
  /** Throws an Error with code "duplicate", "gone", "last", "locked" or "empty". */
  apply(file: ListFile, change: ListChange): ListFile;
  mount(host: HTMLElement, options: ListEditorOptions): { draw(file?: ListFile): void; file(): ListFile; el: HTMLElement };
}
export interface SongNodesTipHold { version: string; /** Place one open InfoTip now; true when it is held by the window. */ place(tip: HTMLElement): boolean; }
export interface SongNodesListApi { listEditor: SongNodesListEditor; tipHold: SongNodesTipHold; }
