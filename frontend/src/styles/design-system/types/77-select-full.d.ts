// See ADR-093: when to call measure

export interface SongNodesSelectFull { version: string; measure(): void; }
export interface SongNodesSelectFullApi { selectFull: SongNodesSelectFull; }
