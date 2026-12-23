
/** 2.5.0 (20 Dec 2026), ported from Bean Alliance LS_FIT 1.2.0: a SelectField's chosen option shown in full under a select that is narrower than it (SongNodes.selectFull, INP-519, INP-520). */
export interface SongNodesSelectFull { version: string; /** Measure every SelectField again now; call it after a script sets a select's value with nothing else changing. */ measure(): void; }
export interface SongNodesSelectFullApi { selectFull: SongNodesSelectFull; }
