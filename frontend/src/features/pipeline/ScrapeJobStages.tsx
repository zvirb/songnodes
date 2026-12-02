// See ADR-051: omit Cancel and Retry on running scrapes (no cancel API; retry is dead-jobs only)
import React, { useEffect, useState } from 'react';
import { ErrorPanel, LoadingPanel, StagedProgress } from '../../components/ds';
import { fetchJobStages, mapJobStages, type JobStagesResponse } from './jobStages';

export const STAGES_POLL_MS = 5000;
const SOURCE_NAMES: Record<string, string> = { mixesdb: 'MixesDB', '1001tracklists': '1001Tracklists' };

export interface ScrapeJobStagesProps {
  jobId: string;
  query: string;
  source: string;
}

export const ScrapeJobStages: React.FC<ScrapeJobStagesProps> = ({ jobId, query, source }) => {
  const [data, setData] = useState<JobStagesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const controller = new AbortController();
    let timer: number | undefined;
    let stopped = false;

    const load = async () => {
      window.clearTimeout(timer);
      if (document.hidden) return; // See ADR-051: visibilitychange listener resumes polling when tab becomes visible
      try {
        const res = await fetchJobStages(jobId, controller.signal);
        if (controller.signal.aborted) return;
        setData(res);
        setError(null);
        setNow(Date.now());
        stopped = mapJobStages(res).finished;
      } catch (e) {
        if (controller.signal.aborted) return;
        setData(null); // See ADR-051: clear stale stage data on error to avoid showing unreadable state
        setError(e instanceof Error && e.message ? e.message : 'The stages request failed');
      }
      if (!stopped) timer = window.setTimeout(load, STAGES_POLL_MS);
    };
    const onVisible = () => { if (!document.hidden && !stopped) void load(); };

    void load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [jobId]);

  const label = `Stages of the scrape for ${query || 'a job with no search'}`;
  if (error) {
    return (
      <ErrorPanel panel title="Could not read the stages of this scrape" aria-label={label}
        retry="Trying again every few seconds.">
        {error}
      </ErrorPanel>
    );
  }
  if (!data) return <LoadingPanel rows={4} message="Reading the stages of this scrape…" aria-label={label} />;

  const mapped = mapJobStages(data, now);
  return (
    <section className="sn-card sn-m-pipeline" aria-label={label}>
      <StagedProgress
        lead={source ? `Scrape on ${SOURCE_NAMES[source] ?? source}` : 'Scrape'}
        title={query || '–'}
        steps={mapped.steps}
        elapsedSeconds={mapped.elapsedSeconds}
        runsInBackground={!mapped.finished}
      />
    </section>
  );
};

export default ScrapeJobStages;
