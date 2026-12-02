import { SN, type DesignStatus } from '../lib/songnodes';

export interface TargetSearchJobs {
  queued: number;
  running: number;
  succeeded: number;
  dead: number;
  finished_at: string | null;
  last_error: string | null;
}

export interface TargetSearchFields {
  last_searched?: string | null;
  playlists_found?: number;
  search_jobs?: TargetSearchJobs | null;
}

export type TargetSearchKind = 'never' | 'unrecorded' | 'queued' | 'running' | 'done' | 'partial' | 'failed';

export interface TargetSearchStatus {
  kind: TargetSearchKind;
  status: DesignStatus;
  label: string;
  detail: string | null;
  retry: boolean;
}

const playlists = (n: number) => `${SN.format.count(n)} ${n === 1 ? 'playlist' : 'playlists'} found`;
const sourcesDone = (done: number, total: number) => `${SN.format.count(done)} of ${SN.format.count(total)} sources done`;

// See ADR-090: derive status strictly from API fields without fake percentages
export function targetSearchStatus(target: TargetSearchFields): TargetSearchStatus {
  const started = target.last_searched;
  if (!started) return { kind: 'never', status: 'idle', label: 'Never searched', detail: null, retry: false };

  const jobs = target.search_jobs;
  const total = jobs ? jobs.queued + jobs.running + jobs.succeeded + jobs.dead : 0;
  if (!jobs || total === 0) {
    // See ADR-090: last_searched without job records indicates unknown job outcome
    return { kind: 'unrecorded', status: 'info', label: 'Search started', detail: `${SN.format.dateTime(started)} · no scrape job on record`, retry: false };
  }

  const finished = jobs.succeeded + jobs.dead;
  if (jobs.running > 0) {
    return { kind: 'running', status: 'running', label: 'Searching…', detail: total > 1 ? sourcesDone(finished, total) : `Started ${SN.format.dateTime(started)}`, retry: false };
  }
  if (jobs.queued > 0) {
    return { kind: 'queued', status: 'idle', label: 'Queued', detail: total > 1 ? sourcesDone(finished, total) : `Since ${SN.format.dateTime(started)}`, retry: false };
  }

  const found = playlists(target.playlists_found ?? 0);
  if (jobs.dead === 0) {
    return { kind: 'done', status: 'ok', label: 'Searched', detail: `${SN.format.dateTime(jobs.finished_at ?? started)} · ${found}`, retry: false };
  }
  if (jobs.succeeded > 0) {
    return { kind: 'partial', status: 'warn', label: 'Partly done', detail: `${SN.format.count(jobs.dead)} of ${SN.format.count(total)} sources failed · ${found}`, retry: true };
  }
  return { kind: 'failed', status: 'bad', label: 'Search failed', detail: jobs.last_error || SN.format.dateTime(jobs.finished_at ?? started), retry: true };
}

export const isPendingSearch = (target: TargetSearchFields) => targetSearchStatus(target).kind !== 'done';
