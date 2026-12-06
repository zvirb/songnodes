
export type FigureTileState = "not-connected" | "awaiting" | "implausible";

export interface FigureTileStateProps {

  state: FigureTileState;

  label: string;

  note: string;
}

export interface FigureTileLinkProps {

  href: string;

  goLabel: string;
}

export interface FigureTileFigurePageProps {

  link?: FigureTileLinkProps;

  state?: FigureTileStateProps;

  estimate?: boolean;
}

export interface FigureBandProps {

  label: string;

  tiles: Array<{ figure?: string; unit?: string; label: string; delta?: string } & FigureTileFigurePageProps>;

  read: string;

  rest?: string;
}

export interface HeldProgressProps {

  label: string;

  length: number;

  planned: number;

  removed?: number;

  removedTracks?: number;

  emptySlots?: number;
}

export type HeatmapCellValue = number | null | "future" | "unmeasured";

export interface HeatmapNotMeasured {
  row: number;
  column: number;
  reason: string;
}
