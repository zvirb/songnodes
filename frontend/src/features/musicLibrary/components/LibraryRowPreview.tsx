// See ADR-080: fetch Deezer preview URLs lazily on play so crate rows make no upfront requests
import React, { useEffect, useRef, useState } from 'react';
import { MiniAudioPreview, previewAudioManager } from '../../../components/ds/MiniAudioPreview';
import { SN, SnIcon } from '../../../lib/songnodes';

type Lookup =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; url: string }
  | { kind: 'none' }
  | { kind: 'error'; cause: string };

export class PreviewLookupError extends Error {}

export async function fetchPreviewUrl(trackId: string, signal?: AbortSignal): Promise<string | null> {
  const res = await fetch(`/api/v1/library/tracks/${encodeURIComponent(trackId)}/preview`, { signal });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = typeof body?.detail === 'string' ? body.detail : `Preview lookup failed (HTTP ${res.status})`;
    throw new PreviewLookupError(detail);
  }
  return typeof body?.url === 'string' && body.url ? body.url : null;
}

export interface LibraryRowPreviewProps {
  trackId: string;
  title: string;
}

export const LibraryRowPreview: React.FC<LibraryRowPreviewProps> = ({ trackId, title }) => {
  const [lookup, setLookup] = useState<Lookup>({ kind: 'idle' });
  const abortRef = useRef<AbortController | null>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const startWhenReady = useRef(false);

  useEffect(() => () => abortRef.current?.abort(), []);

  // See ADR-080: auto-start clip once mounted when play was pressed before URL resolved
  useEffect(() => {
    if (lookup.kind !== 'ready' || !startWhenReady.current) return;
    startWhenReady.current = false;
    playerRef.current?.querySelector<HTMLButtonElement>('.sn-mini-preview__btn')?.click();
  }, [lookup]);

  const press = () => {
    if (lookup.kind === 'loading') {
      abortRef.current?.abort();
      startWhenReady.current = false;
      setLookup({ kind: 'idle' });
      return;
    }
    previewAudioManager.stopAll();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    startWhenReady.current = true;
    setLookup({ kind: 'loading' });
    fetchPreviewUrl(trackId, ctrl.signal)
      .then((url) => { if (!ctrl.signal.aborted) setLookup(url ? { kind: 'ready', url } : { kind: 'none' }); })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        setLookup({ kind: 'error', cause: err instanceof PreviewLookupError ? err.message : 'Preview lookup failed: the server could not be reached' });
      });
  };

  if (lookup.kind === 'ready') return <MiniAudioPreview ref={playerRef} src={lookup.url} title={title} />;
  if (lookup.kind === 'none') return <MiniAudioPreview src={null} title={title} />;
  if (lookup.kind === 'error') return <span title={lookup.cause}><MiniAudioPreview src={null} title={title} /></span>;

  const loading = lookup.kind === 'loading';
  return (
    <div className="sn-mini-preview" data-state={loading ? 'loading' : 'paused'}>
      <button
        type="button"
        className="sn-mini-preview__btn"
        aria-label={`${loading ? 'Pause' : 'Play'} preview of ${title}`}
        aria-pressed={false}
        aria-busy={loading || undefined}
        onClick={press}
      >
        {loading ? <span className="sn-spinner" aria-hidden="true" /> : <SnIcon name="play" size={14} />}
      </button>
      <span className="sn-mini-preview__track" aria-hidden="true"><span className="sn-mini-preview__fill" /></span>
      <span className="sn-mini-preview__time">{`${SN.format.duration(0)} / ${SN.format.duration(30)}`}</span>
    </div>
  );
};
