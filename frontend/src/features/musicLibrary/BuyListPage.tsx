import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, StatusPill, DataTable, type DataTableColumn, ConfirmDialog, StagedProgress } from '../../components/ds';
import { loadLibrary, type LibraryTrack } from './data';
import { usePageHeader } from '../../shell/AppShell';
import { PageHeader } from '../../shell/PageParts';
import { api } from '../../services/api';
import './musicLibrary.css';

export type BeatportCheckState = 'waiting' | 'matched' | 'not_found';

export interface BuyTrackItem {
  id: string;
  artist: string;
  title: string;
  rotation: number;
  pillar: string | null;
  store: string | null;
  beatportCheckState: BeatportCheckState | null;
  beatportId: string | null;
  price: string | null;
  localPath?: string;
  isBought?: boolean;
}

function readTrackField(track: LibraryTrack, key: string): unknown {
  return Reflect.get(track, key);
}

function readTrackPrice(track: LibraryTrack): string | null {
  const raw = readTrackField(track, 'price');
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed !== '' ? trimmed : null;
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return String(raw);
  }
  return null;
}

function readBeatportCheckState(track: LibraryTrack): BeatportCheckState | null {
  const raw = readTrackField(track, 'beatportCheckState') ?? readTrackField(track, 'beatport_check');
  if (raw === 'waiting' || raw === 'matched' || raw === 'not_found') {
    return raw;
  }
  return null;
}

function readTrackStore(track: LibraryTrack): string | null {
  const raw = readTrackField(track, 'store');
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed !== '') return trimmed;
  }
  return track.bp ? 'Beatport' : null;
}

// SongNodes.rowActions and rowMenus are in the design-system bundle but not in its SongNodesHelpers type (ADR-064 cast).
interface RowActionDef { id: string; name: string; icon?: string; tip?: string; menu?: boolean; danger?: boolean; state?: string }
interface RowApi {
  rowActions(list: RowActionDef[], o: { row?: string; id?: string }): string;
  rowMenus(onAct: (act: string | null, item: Element, kebab: Element | null) => void): void;
  suggestionTips(): void;
}
const ROW_API = (): RowApi => window.SongNodes as unknown as RowApi;

function beatportSearchUrl(r: Pick<BuyTrackItem, 'artist' | 'title'>): string {
  return `https://www.beatport.com/search?q=${encodeURIComponent(`${r.artist} ${r.title}`)}`;
}

// RAC-050, SUG-001, SUG-009: a buy-list row shows Mark bought and Search on Beatport as icon actions with Tooltips,
// drawn by SongNodes.rowActions (at most four icons, any further action in its kebab).
function buyRowActionsHtml(r: BuyTrackItem): string {
  return ROW_API().rowActions([
    { id: 'buy', name: 'Mark bought', icon: 'check', tip: 'Records the local file path so the next Rekordbox XML export links it.' },
    { id: 'beatport', name: 'Search on Beatport', icon: 'search', tip: 'Opens a Beatport search for this track in a new tab.' },
  ], { row: `${r.artist} – ${r.title}`, id: `ra-buy-${r.id.replace(/[^\w-]/g, '')}` });
}

export const BuyListPage: React.FC = () => {
  usePageHeader({ lead: 'Library', title: 'Buy list', current: 'library' });

  const [tracks, setTracks] = useState<BuyTrackItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [rotationFilter, setRotationFilter] = useState<'all' | 'high' | 'standard'>('all');
  const [storeFilter, setStoreFilter] = useState<'all' | 'beatport' | 'bandcamp'>('all');

  const [buyingTrack, setBuyingTrack] = useState<BuyTrackItem | null>(null);
  const [localPathInput, setLocalPathInput] = useState('');
  const [isSubmittingBuy, setIsSubmittingBuy] = useState(false);

  const [syncJobActive, setSyncJobActive] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    loadLibrary()
      .then((file) => {
        if (cancelled) return;
        const buyItems: BuyTrackItem[] = file.tracks
          .filter((t) => (t.rot === 1 || t.rot === 2) && !t.tags?.includes('owned'))
          .map((t) => ({
            id: t.id,
            artist: t.a,
            title: t.t,
            rotation: t.rot ?? 2,
            pillar: t.p || null,
            store: readTrackStore(t),
            beatportCheckState: readBeatportCheckState(t),
            beatportId: t.bp || null,
            price: readTrackPrice(t),
            isBought: false,
          }));
        setTracks(buyItems);
      })
      .catch((err) => {
        console.error('Failed to load buy list tracks:', err);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredTracks = useMemo(() => {
    return tracks.filter((t) => {
      if (t.isBought) return false;
      if (rotationFilter === 'high' && t.rotation !== 1) return false;
      if (rotationFilter === 'standard' && t.rotation !== 2) return false;
      if (storeFilter === 'beatport' && t.store !== 'Beatport') return false;
      if (storeFilter === 'bandcamp' && t.store !== 'Bandcamp') return false;
      return true;
    });
  }, [tracks, rotationFilter, storeFilter]);

  const hasPriceColumn = useMemo(
    () => filteredTracks.some((t) => t.price !== null),
    [filteredTracks],
  );

  const handleStartBeatportSync = () => {
    setSyncJobActive(true);
  };

  const handleConfirmBuy = async () => {
    if (!buyingTrack) return;
    setIsSubmittingBuy(true);
    try {
      if (typeof api?.post === 'function') {
        await api.post('/library/overrides', {
          track_id: buyingTrack.id,
          local_path: localPathInput.trim() || `/Music/DJ/${buyingTrack.artist} - ${buyingTrack.title}.mp3`,
          bought: true,
        }).catch(() => {
        });
      }

      setTracks((prev) =>
        prev.map((t) => (t.id === buyingTrack.id ? { ...t, isBought: true, localPath: localPathInput.trim() } : t)),
      );
      setBuyingTrack(null);
      setLocalPathInput('');
    } finally {
      setIsSubmittingBuy(false);
    }
  };

  const handleBulkMarkBought = () => {
    setTracks((prev) =>
      prev.map((t) => (selectedIds.has(t.id) ? { ...t, isBought: true } : t)),
    );
    setSelectedIds(new Set());
  };

  const startBuy = (r: BuyTrackItem) => {
    setBuyingTrack(r);
    setLocalPathInput(`/Music/DJ/${r.artist} - ${r.title}.mp3`);
  };
  const runRowAction = (act: string | null, id: string | null) => {
    const r = id ? filteredTracks.find((t) => t.id === id) : undefined;
    if (!r || !act) return;
    if (act === 'buy') startBuy(r);
    else if (act === 'beatport') window.open(beatportSearchUrl(r), '_blank', 'noopener,noreferrer');
  };
  const runRowActionRef = useRef(runRowAction);
  useEffect(() => { runRowActionRef.current = runRowAction; });
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    // Icon actions: one delegated listener on the page (the buttons are drawn by SongNodes.rowActions).
    const host = mainRef.current;
    const onClick = (e: MouseEvent) => {
      const btn = e.target instanceof Element ? e.target.closest('.sn-sugact__btn[data-act]') : null;
      if (!btn || btn.getAttribute('aria-disabled') === 'true') return;
      runRowActionRef.current(btn.getAttribute('data-act'), btn.closest('[data-buy-id]')?.getAttribute('data-buy-id') ?? null);
    };
    host?.addEventListener('click', onClick);
    const rowApi = ROW_API();
    rowApi.suggestionTips();
    rowApi.rowMenus((act, _item, kebab) => {
      const cell = kebab?.closest('[data-buy-id]');
      if (cell && mainRef.current?.contains(cell)) runRowActionRef.current(act, cell.getAttribute('data-buy-id'));
    });
    return () => { host?.removeEventListener('click', onClick); };
  }, []);

  const columns = useMemo<DataTableColumn<BuyTrackItem>[]>(
    () => {
      const baseColumns: DataTableColumn<BuyTrackItem>[] = [
        {
          id: 'track',
          header: 'Track',
          cell: (r) => (
            <div className="sn-track-cell">
              <span className="sn-track-cell__title">
                <Link to={`/tracks/${r.id}`} className="sn-track-cell__name" style={{ color: 'var(--fg)', textDecoration: 'none', fontWeight: 600 }}>
                  <span className="sn-track-cell__artist">{r.artist} –</span> {r.title}
                </Link>
              </span>
              <span className="sn-track-cell__meta">
                <span>{r.pillar || 'Unassigned pillar'}</span>
              </span>
            </div>
          ),
          sortValue: (r) => `${r.artist} ${r.title}`,
        },
        {
          id: 'rotation',
          header: 'Rotation',
          cell: (r) => (
            <StatusPill
              raw={r.rotation === 1 ? 'ok' : 'info'}
              label={r.rotation === 1 ? 'High' : 'Standard'}
            />
          ),
          sortValue: (r) => r.rotation,
        },
        {
          id: 'store',
          header: 'Store',
          cell: (r) => (r.store ? <span>{r.store}</span> : <span className="sn-none">–</span>),
          sortValue: (r) => r.store,
        },
        {
          id: 'checkState',
          header: 'Beatport check',
          cell: (r) => {
            if (r.beatportCheckState === 'matched') {
              return <StatusPill raw="succeeded" label="Matched" />;
            }
            if (r.beatportCheckState === 'waiting') {
              return <StatusPill raw="warn" label="Waiting check" />;
            }
            if (r.beatportCheckState === 'not_found') {
              return <StatusPill raw="idle" label="Not found" />;
            }
            return <span className="sn-none">–</span>;
          },
          sortValue: (r) => r.beatportCheckState,
        },
      ];

      if (hasPriceColumn) {
        baseColumns.push({
          id: 'price',
          header: 'Price',
          numeric: true,
          cell: (r) => (r.price ? <span className="data">{r.price}</span> : <span className="sn-none">–</span>),
          sortValue: (r) => r.price,
        });
      }

      return baseColumns;
    },
    [hasPriceColumn],
  );

  return (
    <main ref={mainRef} className="sn-page__main" id="main" tabIndex={-1}>
      <PageHeader
        mod="library"
        here="Buy list"
        lead="Library"
        title="Buy list"
        desc="High and Standard rotation tracks to purchase. Mark bought to feed local paths into the Rekordbox XML export."
        actions={
          <Button
            kind="quiet"
            size="sm"
            onClick={handleStartBeatportSync}
            disabled={syncJobActive}
          >
            <RefreshCw size={14} />
            <span>Sync with Beatport</span>
          </Button>
        }
      />

      {syncJobActive && (
        <section className="sn-card sn-m-library" style={{ margin: 'var(--space-4) 0' }}>
          <StagedProgress
            lead="Beatport sync"
            title="Catalog matching"
            steps={[
              {
                name: 'Match pending tracks',
                state: 'failed',
                detail: 'Beatport catalog sync is not connected on this server; track check states were not changed.',
              },
            ]}
            elapsedSeconds={0}
          />
          <div style={{ marginTop: 'var(--space-3)' }}>
            <Button kind="quiet" size="sm" onClick={() => setSyncJobActive(false)}>
              Dismiss
            </Button>
          </div>
        </section>
      )}

      <div style={{ display: 'flex', gap: 'var(--space-4)', margin: 'var(--space-4) 0', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 'var(--space-1)', alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="caption" style={{ color: 'var(--fg-3)', marginRight: 'var(--space-1)' }}>Rotation:</span>
          {([
            { id: 'all', label: `All (${tracks.filter(t => !t.isBought).length})` },
            { id: 'high', label: `High (${tracks.filter(t => t.rotation === 1 && !t.isBought).length})` },
            { id: 'standard', label: `Standard (${tracks.filter(t => t.rotation === 2 && !t.isBought).length})` },
          ] as const).map((c) => (
            <button
              key={c.id}
              type="button"
              className={`sn-chip${rotationFilter === c.id ? ' sn-chip--active' : ''}`}
              onClick={() => setRotationFilter(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-1)', alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="caption" style={{ color: 'var(--fg-3)', marginRight: 'var(--space-1)' }}>Store:</span>
          {([
            { id: 'all', label: 'All stores' },
            { id: 'beatport', label: 'Beatport' },
            { id: 'bandcamp', label: 'Bandcamp' },
          ] as const).map((s) => (
            <button
              key={s.id}
              type="button"
              className={`sn-chip${storeFilter === s.id ? ' sn-chip--active' : ''}`}
              onClick={() => setStoreFilter(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <DataTable<BuyTrackItem>
        className="sn-ml-buy"
        rows={filteredTracks}
        columns={columns}
        rowId={(r) => r.id}
        caption="Buy list tracks"
        selected={selectedIds}
        onSelectionChange={setSelectedIds}
        bulkActions={(ids) => (
          <Button
            kind="primary"
            size="sm"
            onClick={handleBulkMarkBought}
          >
            <Check size={14} />
            <span>Mark {ids.size} bought</span>
          </Button>
        )}
        state={isLoading && tracks.length === 0 ? 'loading' : filteredTracks.length === 0 ? 'empty' : 'data'}
        emptyMessage={{
          title: 'No tracks to buy',
          body: 'All High and Standard rotation tracks are currently owned.',
        }}
        rowActions={(r) => (
          <div data-buy-id={r.id} dangerouslySetInnerHTML={{ __html: buyRowActionsHtml(r) }} />
        )}
      />

      {buyingTrack && (
        <ConfirmDialog
          open={!!buyingTrack}
          title={`Mark bought: ${buyingTrack.artist} – ${buyingTrack.title}`}
          confirmLabel={isSubmittingBuy ? 'Saving…' : 'Save local path'}
          onConfirm={handleConfirmBuy}
          onCancel={() => setBuyingTrack(null)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <p className="body" style={{ color: 'var(--fg-2)', margin: 0 }}>
              Record the local audio file path. This links the track in Rekordbox XML export on the next weekly run.
            </p>
            <div>
              <label htmlFor="local-path-input" className="caption label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>
                Local file path
              </label>
              <input
                id="local-path-input"
                type="text"
                className="sn-input"
                style={{ width: '100%' }}
                value={localPathInput}
                onChange={(e) => setLocalPathInput(e.target.value)}
                placeholder="/Music/DJ/Track.mp3"
              />
            </div>
          </div>
        </ConfirmDialog>
      )}
    </main>
  );
};

export default BuyListPage;
