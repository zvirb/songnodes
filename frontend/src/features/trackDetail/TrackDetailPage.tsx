import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Copy, Check, ExternalLink, Disc, Music } from 'lucide-react';
import { SN, SnIcon, Bpm, KeyBadge, EnergyBar } from '../../lib/songnodes';
import { readLastGood } from '../../lib/lastGood';
import { Button, EmptyPanel, SectionHeading } from '../../components/ds';
import { HarmonicCompatibility } from '../../components/HarmonicCompatibility';
import { useGraphNodes, useGraphEdges } from '../../store/useStore';
import { usePageHeader } from '../../shell/AppShell';
import { PageHeader } from '../../shell/PageParts';

interface LibraryTrackRow {
  id: string;
  a: string;
  t: string;
  m?: string | null;
  d?: number | null;
  bpm?: number | null;
  k?: string | null;
  e?: number | null;
  src?: string[];
  g?: string | null;
  lbl?: string | null;
  tidal?: string | null;
}

function formatSourceName(id: string): string {
  if (id === 'ARIA_Club') return 'ARIA Club Chart';
  return id
    .replace(/^PBS_/, 'PBS ')
    .replace(/^RRR_/, '3RRR ')
    .replace(/^triplej_/, 'triple j ')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2');
}

function isTrackRow(value: unknown): value is LibraryTrackRow {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'a' in value &&
    typeof value.a === 'string' &&
    't' in value &&
    typeof value.t === 'string'
  );
}

function extractTrackRows(json: unknown): LibraryTrackRow[] {
  if (Array.isArray(json)) {
    return json.filter(isTrackRow);
  }
  if (typeof json === 'object' && json !== null && 'tracks' in json && Array.isArray(json.tracks)) {
    return json.tracks.filter(isTrackRow);
  }
  return [];
}

async function fetchLibraryTrackById(id: string): Promise<LibraryTrackRow | null> {
  const findTrack = (rows: LibraryTrackRow[]) => rows.find((t) => t.id === id) ?? null;
  try {
    const res = await fetch('/api/v1/library/search?limit=5000');
    if (!res.ok) {
      throw new Error(`Library search failed with status ${res.status}`);
    }
    const json: unknown = await res.json();
    return findTrack(extractTrackRows(json));
  } catch (err) {
    const saved = await readLastGood<{ tracks?: unknown }>('library').catch(() => null);
    if (saved?.data && Array.isArray(saved.data.tracks)) {
      return findTrack(saved.data.tracks.filter(isTrackRow));
    }
    throw err;
  }
}

function getCompatibleKeys(key: string | null): string[] {
  if (!key) return [];
  const m = key.match(/^(\d{1,2})([AB])$/i);
  if (!m) return [];
  const num = parseInt(m[1], 10);
  const letter = m[2].toUpperCase();
  const otherLetter = letter === 'A' ? 'B' : 'A';
  const prevNum = num === 1 ? 12 : num - 1;
  const nextNum = num === 12 ? 1 : num + 1;
  return [`${prevNum}${letter}`, `${nextNum}${letter}`, `${num}${otherLetter}`];
}

const CopyField: React.FC<{ value?: string | null; label: string }> = ({ value, label }) => {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="sn-none">–</span>;

  const handleCopy = () => {
    void navigator.clipboard?.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)' }}>
      <code className="data">{value}</code>
      <button
        type="button"
        className="sn-btn sn-btn--quiet sn-btn--icon sn-btn--sm"
        aria-label={`Copy ${label} ${value}`}
        onClick={handleCopy}
        title={copied ? 'Copied' : `Copy ${label}`}
      >
        {copied ? <Check size={14} color="var(--status-ok)" /> : <Copy size={14} />}
      </button>
    </div>
  );
};

export const TrackDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const graphNodes = useGraphNodes();
  const graphEdges = useGraphEdges();

  const [libraryTrack, setLibraryTrack] = useState<LibraryTrackRow | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLibraryTrack(null);
    setIsLoading(true);

    if (id) {
      fetchLibraryTrackById(id)
        .then((found) => {
          if (!cancelled && found) {
            setLibraryTrack(found);
          }
        })
        .catch((err) => {
          console.error('Failed to load library:', err);
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    } else {
      setIsLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [id]);

  const graphNode = useMemo(() => {
    if (!id) return null;
    return graphNodes.find((n) => n.id === id || n.track?.id === id) ?? null;
  }, [graphNodes, id]);

  const rawArtist = libraryTrack?.a || graphNode?.track?.artist || graphNode?.artist || '';
  const rawTitle = libraryTrack?.t || graphNode?.track?.name || graphNode?.title || graphNode?.label || '';
  const hasTrack = Boolean(libraryTrack || graphNode);
  const trackName = hasTrack
    ? (rawArtist && rawTitle ? `${rawArtist} – ${rawTitle}` : (rawTitle || rawArtist))
    : '';
  const artist = rawArtist || '–';
  const title = rawTitle || '–';
  const rawBpm = libraryTrack?.bpm ?? graphNode?.track?.bpm ?? graphNode?.bpm ?? null;
  const bpm = rawBpm != null && Number.isFinite(rawBpm) && rawBpm > 0
    ? Math.round(rawBpm * 10) / 10
    : null;
  const rawKey = libraryTrack?.k ?? graphNode?.track?.key ?? graphNode?.key ?? null;
  const key = rawKey ? (SN.camelot ? SN.camelot(rawKey) : rawKey) : null;
  const energy = libraryTrack?.e ?? graphNode?.track?.energy ?? null;
  const durationSec = libraryTrack?.d ?? graphNode?.track?.duration ?? null;
  const genre = libraryTrack?.g ?? graphNode?.track?.genre ?? null;
  const label = libraryTrack?.lbl ?? null;
  const tidalUrl = libraryTrack?.tidal || null;
  const sources = useMemo(() => {
    if (!Array.isArray(libraryTrack?.src)) return [];
    return libraryTrack.src
      .filter((s): s is string => typeof s === 'string' && s.trim().length > 0 && s !== 'library-fixture')
      .map(formatSourceName);
  }, [libraryTrack]);

  usePageHeader(
    trackName
      ? { lead: 'Track', title: trackName, current: 'library' }
      : { lead: 'Library', title: 'Melbourne crate', current: 'library' }
  );

  const connectedEdges = useMemo(() => {
    if (!id) return [];
    return graphEdges.filter((e) => e.source === id || e.target === id);
  }, [graphEdges, id]);

  const transitions = useMemo(() => {
    return connectedEdges.map((e, idx) => {
      const neighborId = e.source === id ? e.target : e.source;
      const neighbor = graphNodes.find((n) => n.id === neighborId);
      return {
        id: e.id || `edge-${idx}`,
        neighborId,
        artist: neighbor?.track?.artist || neighbor?.artist || '–',
        name: neighbor?.track?.name || neighbor?.title || neighbor?.label || '–',
        key: neighbor?.track?.key || neighbor?.key || null,
        bpm: neighbor?.track?.bpm || neighbor?.bpm || null,
        energy: neighbor?.track?.energy || null,
        type: e.type || 'Proven transition',
        weight: e.weight || 1,
      };
    });
  }, [connectedEdges, graphNodes, id]);

  const compatibleKeys = useMemo(() => getCompatibleKeys(key), [key]);

  if (isLoading && !libraryTrack && !graphNode) {
    return (
      <main className="sn-page__main sn-page-track" id="main" tabIndex={-1}>
        <div className="sn-page__section">
          <PageHeader mod="library" lead="Track" title="Loading track…" />
          <div className="sn-skel" style={{ height: '120px', borderRadius: 'var(--radius-card)', marginTop: 'var(--space-4)' }} />
        </div>
      </main>
    );
  }

  if (!libraryTrack && !graphNode) {
    return (
      <main className="sn-page__main sn-page-track" id="main" tabIndex={-1}>
        <div className="sn-page__section">
          <PageHeader mod="library" lead="Track" title="Track not found" />
          <div style={{ marginTop: 'var(--space-6)' }}>
            <EmptyPanel icon={Disc} title="Track not found in library">
              No track matching ID <code>{id}</code> was found in the library or current graph session.
              <span style={{ display: 'block', marginTop: 'var(--space-4)' }}>
                <Link to="/library" className="sn-btn sn-btn--primary">
                  Return to Library
                </Link>
              </span>
            </EmptyPanel>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="sn-page__main sn-page-track" id="main" tabIndex={-1}>
      <div className="sn-page__section">
        <PageHeader
          mod="library"
          here={rawTitle || rawArtist || undefined}
          lead="Track"
          title={trackName || `${artist} – ${title}`}
          actions={
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <Link to={`/graph?select=${id}`} className="sn-btn sn-btn--quiet sn-btn--sm">
                Open in graph
              </Link>
              <Button
                kind="primary"
                size="sm"
                onClick={() => {
                  void navigate(`/sets?add=${id}`);
                }}
              >
                Add to set
              </Button>
            </div>
          }
        />

        <div
          className="sn-card sn-page-track__identity"
          role="group"
          aria-label="Key, tempo, energy and length"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: 'var(--space-4)',
            padding: 'var(--space-4)',
            backgroundColor: 'var(--surface-1)',
            border: '1px solid var(--line)',
            borderRadius: 'var(--radius-card)',
            margin: 'var(--space-4) 0 var(--space-6)',
          }}
        >
          <div>
            <span className="label caption" style={{ color: 'var(--fg-3)', display: 'block', marginBottom: 'var(--space-1)' }}>
              Musical key
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              {key ? (
                <>
                  <KeyBadge value={key} />
                  {SN.keyName(key) ? <span className="body-strong">{SN.keyName(key)}</span> : null}
                </>
              ) : (
                <span className="sn-none">–</span>
              )}
            </div>
          </div>

          <div>
            <span className="label caption" style={{ color: 'var(--fg-3)', display: 'block', marginBottom: 'var(--space-1)' }}>
              Tempo
            </span>
            <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>
              {bpm ? <Bpm value={bpm} /> : <span className="sn-none">–</span>}
            </div>
          </div>

          <div>
            <span className="label caption" style={{ color: 'var(--fg-3)', display: 'block', marginBottom: 'var(--space-1)' }}>
              Energy tier
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              {energy !== null ? (
                <>
                  <EnergyBar value={energy} />
                  <span className="body-strong">{energy} / 10</span>
                </>
              ) : (
                <span className="sn-none">–</span>
              )}
            </div>
          </div>

          <div>
            <span className="label caption" style={{ color: 'var(--fg-3)', display: 'block', marginBottom: 'var(--space-1)' }}>
              Length
            </span>
            <span className="data body-strong">
              {durationSec ? SN.format.duration(durationSec) : <span className="sn-none">–</span>}
            </span>
          </div>

          <div>
            <span className="label caption" style={{ color: 'var(--fg-3)', display: 'block', marginBottom: 'var(--space-1)' }}>
              Source
            </span>
            {sources.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-1)' }}>
                {sources.map((srcLabel, idx) => (
                  <span key={`${srcLabel}-${idx}`} className="sn-source-badge__name">
                    <SnIcon name="radio-tower" size={14} />
                    {srcLabel}
                  </span>
                ))}
              </div>
            ) : (
              <span className="sn-none">–</span>
            )}
          </div>
        </div>
      </div>

      <div className="sn-page__cols">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <section className="sn-card" style={{ padding: 'var(--space-4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' }}>
              <SectionHeading
                title="Plays well with: Connected tracks"
                count={`${transitions.length} ${transitions.length === 1 ? 'connection' : 'connections'}`}
              />
              <Link to={`/graph?select=${id}`} className="sn-link sn-m-graph" style={{ fontSize: '0.875rem' }}>
                Open in the graph
              </Link>
            </div>

            {transitions.length > 0 ? (
              <div className="sn-tablebox" tabIndex={0} role="region" aria-label={`Tracks connected to ${artist} – ${title}`}>
                <table className="sn-table">
                  <caption className="sn-sr">Tracks connected to {artist} – {title}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Connected track</th>
                      <th scope="col">Relation</th>
                      <th scope="col" className="num">Weight</th>
                      <th scope="col">Key</th>
                      <th scope="col" className="num">BPM</th>
                      <th scope="col">Energy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transitions.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <div className="sn-track-cell">
                            <span className="sn-track-cell__title">
                              <Link to={`/tracks/${t.neighborId}`} className="sn-track-cell__name" style={{ color: 'var(--fg)', textDecoration: 'none' }}>
                                <span className="sn-track-cell__artist">{t.artist} –</span> {t.name}
                              </Link>
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className="sn-tag">{t.type}</span>
                        </td>
                        <td className="num data">{t.weight.toFixed(1)}</td>
                        <td>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                            {t.key ? <KeyBadge value={t.key} /> : <span className="sn-none">–</span>}
                            {key && t.key && <HarmonicCompatibility currentKey={key} targetKey={t.key} />}
                          </div>
                        </td>
                        <td className="num data">{t.bpm ? Math.round(t.bpm) : <span className="sn-none">–</span>}</td>
                        <td>
                          {t.energy !== null ? <EnergyBar value={t.energy} /> : <span className="sn-none">–</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyPanel compact icon={Music} title="No proven connections yet">
                No recorded DJ transitions link this track to another in the library. Import a tracklist containing this track to build edges.
              </EmptyPanel>
            )}
          </section>

          <section className="sn-card" style={{ padding: 'var(--space-4)' }} aria-label="Heard on">
            <SectionHeading
              title="Heard on"
              count={`${sources.length} ${sources.length === 1 ? 'source' : 'sources'}`}
            />
            {sources.length > 0 ? (
              <div className="sn-tablebox" style={{ marginTop: 'var(--space-3)' }}>
                <table className="sn-table">
                  <caption className="sn-sr">Sources for {artist} – {title}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sources.map((srcLabel, idx) => (
                      <tr key={`${srcLabel}-${idx}`}>
                        <td>
                          <span className="sn-source-badge">
                            <span className="sn-source-badge__name">
                              <SnIcon name="radio-tower" size={14} />
                              {srcLabel}
                            </span>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ marginTop: 'var(--space-3)', marginBottom: 0 }}>
                <span className="sn-none">–</span>
              </p>
            )}
          </section>

          <details className="sn-disclosure sn-disclosure--boxed">
            <summary>
              <h2 className="sn-title title-s" style={{ margin: 0, display: 'inline' }}>Raw stored data</h2>
              <span className="sn-disclosure__hint">Metadata attributes as ingested</span>
            </summary>
            <div className="sn-disclosure__body" style={{ marginTop: 'var(--space-3)' }}>
              <dl className="sn-key-value-grid" style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: 'var(--space-2) var(--space-4)' }}>
                <dt style={{ color: 'var(--fg-3)' }}>Track ID</dt>
                <dd><CopyField value={id} label="Track ID" /></dd>
                <dt style={{ color: 'var(--fg-3)' }}>Artist</dt>
                <dd>{artist}</dd>
                <dt style={{ color: 'var(--fg-3)' }}>Title</dt>
                <dd>{title}</dd>
                <dt style={{ color: 'var(--fg-3)' }}>Genre</dt>
                <dd>{genre || <span className="sn-none">–</span>}</dd>
                <dt style={{ color: 'var(--fg-3)' }}>Record label</dt>
                <dd>{label || <span className="sn-none">–</span>}</dd>
                <dt style={{ color: 'var(--fg-3)' }}>TIDAL URL</dt>
                <dd>
                  {tidalUrl ? (
                    <a href={tidalUrl} target="_blank" rel="noopener noreferrer" className="sn-link sn-link--ext">
                      {tidalUrl}
                    </a>
                  ) : (
                    <span className="sn-none">–</span>
                  )}
                </dd>
              </dl>
            </div>
          </details>
        </div>

        <aside className="sn-page-track__aside" aria-label="Key, identifiers and links" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <section className="sn-card sn-m-harmony" style={{ padding: 'var(--space-4)' }}>
            <h2 className="sn-title title-s" style={{ marginBottom: 'var(--space-2)' }}>
              <span className="sn-lead">Key:</span> {key || '–'}{key && SN.keyName(key) ? `, ${SN.keyName(key)}` : ''}
            </h2>
            <div style={{ marginTop: 'var(--space-3)' }}>
              <span className="label caption" style={{ color: 'var(--fg-3)', display: 'block', marginBottom: 'var(--space-1)' }}>
                Compatible keys:
              </span>
              <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                {compatibleKeys.length > 0 ? (
                  compatibleKeys.map((ck) => (
                    <div key={ck} style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                      <KeyBadge value={ck} />
                      <span className="caption">{SN.keyName(ck) || ck}</span>
                    </div>
                  ))
                ) : (
                  <span className="sn-none">–</span>
                )}
              </div>
            </div>
          </section>

          <section className="sn-card" style={{ padding: 'var(--space-4)' }}>
            <h2 className="sn-title title-s" style={{ marginBottom: 'var(--space-3)' }}>
              Identifiers
            </h2>
            <dl className="sn-key-value-grid" style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: 'var(--space-2) var(--space-3)', margin: 0 }}>
              <dt style={{ color: 'var(--fg-3)' }}>ISRC</dt>
              <dd><CopyField value={null} label="ISRC" /></dd>
              <dt style={{ color: 'var(--fg-3)' }}>SongNodes ID</dt>
              <dd><CopyField value={id} label="ID" /></dd>
              <dt style={{ color: 'var(--fg-3)' }}>TIDAL ID</dt>
              <dd><CopyField value={tidalUrl ? tidalUrl.split('/').pop() : null} label="TIDAL ID" /></dd>
              <dt style={{ color: 'var(--fg-3)' }}>Beatport ID</dt>
              <dd><span className="sn-none">–</span></dd>
            </dl>
          </section>

          <section className="sn-card" style={{ padding: 'var(--space-4)' }}>
            <h2 className="sn-title title-s" style={{ marginBottom: 'var(--space-3)' }}>
              Listen and buy
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              {tidalUrl ? (
                <a href={tidalUrl} target="_blank" rel="noopener noreferrer" className="sn-link sn-link--ext" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                  <span>Open on TIDAL</span>
                  <ExternalLink size={14} />
                </a>
              ) : (
                <a
                  href={`https://listen.tidal.com/search?q=${encodeURIComponent(`${artist} ${title}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sn-link sn-link--ext"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)' }}
                >
                  <span>Search on TIDAL</span>
                  <ExternalLink size={14} />
                </a>
              )}
              <a
                href={`https://www.beatport.com/search?q=${encodeURIComponent(`${artist} ${title}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="sn-link sn-link--ext"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)' }}
              >
                <span>Search on Beatport</span>
                <ExternalLink size={14} />
              </a>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
};

export default TrackDetailPage;
