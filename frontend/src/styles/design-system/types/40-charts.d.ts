
export interface ChartSeries {

  id: string;

  name: string;

  slot: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

  values: Array<number | null>;

  shape?: "circle" | "square" | "diamond";
}

export interface ChartFrameProps {

  lead?: string;

  title: string;

  subtitle: string;

  kind: "line" | "bar";

  categories: string[];

  series: ChartSeries[];

  yDomain?: [number, number];

  reference?: { value: number; label: string };

  nowAt?: number;

  previewFrom?: number;

  summary: string;

  emphasise?: number;

  loading?: boolean;

  empty?: { title: string; help: string; actionLabel?: string; onAction?: () => void };

  tableCaption: string;

  note?: string;
}

export interface EnergyWaveSlot {

  track: string;

  energy: number;

  target: number;
}

export interface EnergyWaveProps {

  setName: string;

  subtitle: string;

  slots: EnergyWaveSlot[];

  nowSlot?: number;

  previewFrom?: number;

  onUsePreview?: () => void;
  onDiscardPreview?: () => void;

  compact?: boolean;

  onSlotSelect?: (index: number) => void;
}

export interface ProgressStage {

  name: string;

  state: "done" | "current" | "queued" | "failed";

  percent?: number;
}

export interface ProgressBarProps {

  label: string;

  value?: number;

  total?: number;

  unit?: string;

  waitingFor?: string;

  stages?: ProgressStage[];

  size?: "sm" | "md" | "lg";

  detail?: string;

  health?: string;
}

export interface ProgressRingProps {

  value: number;

  size: 24 | 40 | 64;

  label: string;

  detail?: string;
}

export interface HeatmapProps {

  lead?: string;
  title: string;
  subtitle: string;

  rows: Array<{ label: string; ariaLabel?: string; camelot?: string }>;

  columns: Array<{ label: string; ariaLabel?: string }>;

  gapsAfter?: number[];

  values: Array<Array<number | null | "future">>;

  bins?: number[];

  noDataLabel?: string;

  cell?: { width: number; height: number };

  describe: (row: number, col: number, value: number | null | "future") => string;

  onCellSelect?: (row: number, col: number) => void;
}

export interface CamelotWheelProps {

  nowKey?: string;

  selected: string[];

  onSelectedChange: (keys: string[]) => void;

  counts?: Record<string, number>;

  showCounts?: boolean;

  showCompatible?: boolean;

  size?: number;
}

export type GraphColourMode = "none" | "energy" | "key" | "genre";
export type GraphEdgeType = "adjacency" | "similarity" | "key_compatibility" | "collaboration" | "genre";

export type GraphEdgeBand = 1 | 2 | 3 | 4;

export interface GraphSeat { x: number; y: number; ring: number; }

export interface GraphStylesProps {

  colourMode: GraphColourMode;

  strengthCuts?: [number, number, number];

  anchorId?: string;

  seats?: Record<string, GraphSeat>;

  genres?: string[];

  visibleEdgeTypes: GraphEdgeType[];

  hasPath?: boolean;

  collapsed?: boolean;
}

export interface GraphControlsProps {

  nodeCount: number;
  edgeCount: number;

  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;

  onFit: () => void;

  onReset: () => void;

  running: boolean;
  onToggleRunning: () => void;

  layers: Record<GraphEdgeType, boolean>;
  onLayersChange: (layers: Record<GraphEdgeType, boolean>) => void;

  dimension?: "2d" | "3d";
  onDimensionChange?: (d: "2d" | "3d") => void;

  viewport?: { x: number; y: number; width: number; height: number };

  view?: "neighbourhood" | "library";
  onViewChange?: (view: "neighbourhood" | "library") => void;
}

export interface SparklineProps {

  values: number[];

  labels: string[];

  measure: string;

  size?: "table" | "tile";

  showValue?: boolean;

  focusable?: boolean;
}

export interface WaveformStripProps {

  title: string;

  duration: number;

  bpm: number;

  camelot?: string;

  envelope: number[];

  sections: Array<{ start: number; end: number; kind: "intro" | "outro" | "breakdown"; label?: string }>;

  vocals: Array<{ start: number; end: number }>;

  cues: Array<{ at: number; letter: string; name: string }>;

  energy: Array<[number, number]>;

  position: number;
  onSeek?: (seconds: number) => void;

  zoom?: 1 | 2 | 4 | 8;
  onZoomChange?: (z: 1 | 2 | 4 | 8) => void;

  analysedAt?: string;
}
