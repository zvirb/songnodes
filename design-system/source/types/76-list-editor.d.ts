// See ADR-093: field meanings
export interface ListRow {
  id: string;
  name: string;
  retired?: boolean;
  into?: string;
  aka?: string[];
  locked?: boolean | string;
  def?: Record<string, unknown>;
  [field: string]: unknown;
}
export interface ListLogEntry { at: string; by: string; type: ListChangeType; id: string; name: string; was: Record<string, unknown>; now: Record<string, unknown>; why: string; }
export interface ListFile { v: 1; rows: ListRow[]; log: ListLogEntry[]; }
export type ListChangeType = "add" | "edit" | "retire" | "restore" | "merge" | "move" | "default";
export interface ListChange { type: ListChangeType; id?: string; values?: Record<string, unknown>; into?: string; dir?: -1 | 1; newId?: string; why?: string; by?: string; at?: string; }
export interface ListField { key: string; label: string; type?: "text" | "number" | "select" | "check"; options?: Array<[string | number, string]>; unit?: string; min?: number; max?: number; required?: boolean; tip?: string; p?: number; }
export interface ListEditorOptions {
  noun: string;
  nouns?: string;
  file: ListFile;
  person: () => string;
  canEdit?: boolean;
  onSave: (change: ListChange) => ListFile | Promise<ListFile>;
  fields?: ListField[];
  uses?: (row: ListRow) => number | string;
  unit?: string;
  usesTip?: string;
  order?: boolean;
  fixed?: boolean;
  now?: () => string;
}
export interface SongNodesListEditor {
  version: string;
  seed(list: Array<string | Partial<ListRow>>): ListFile;
  choices(file: ListFile, held?: string): ListRow[];
  find(file: ListFile, value: string): ListRow | null;
  label(file: ListFile, value: string): string;
  apply(file: ListFile, change: ListChange): ListFile;
  mount(host: HTMLElement, options: ListEditorOptions): { draw(file?: ListFile): void; file(): ListFile; el: HTMLElement };
}
export interface SongNodesTipHold { version: string; place(tip: HTMLElement): boolean; }
export interface SongNodesListApi { listEditor: SongNodesListEditor; tipHold: SongNodesTipHold; }
