import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Music, Layers } from 'lucide-react';
import { useUnifiedTracks } from '../../hooks/useUnifiedTracks';
import { PageHeader } from '../../shell/PageParts';
import { usePageHeader } from '../../shell/AppShell';
import { EmptyPanel } from '../../components/ds';
import { SN, Bpm, KeyBadge, EnergyBar, Title } from '../../lib/songnodes';
import { compatibleKeys } from './camelotLogic';
import { CamelotWheel } from '../../components/CamelotWheel';
import { KeyMoodPanel } from '../../components/KeyMoodPanel';
import { HarmonicSet } from '../../components/HarmonicCompatibility';
import { MoveNext } from './MoveNext';
import './camelot.css';

const PHONE_FIRST_BATCH = 25;
const PHONE_NEXT_BATCH = 25;
const STACK_BREAKPOINT_QUERY = '(max-width: 599px)';

function isStackedCardsViewport(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(STACK_BREAKPOINT_QUERY).matches
    : false;
}

const CamelotPage: React.FC = () => {
  usePageHeader({ lead: 'Key & mood', title: 'Camelot wheel', current: 'harmony' });
  const { tracks, isLoading, source } = useUnifiedTracks();
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [isPhone, setIsPhone] = useState(isStackedCardsViewport);
  const [limit, setLimit] = useState(PHONE_FIRST_BATCH);
  const [newFrom, setNewFrom] = useState<number | null>(null);
  const pendingFocusRowRef = useRef<number | null>(null);
  const tableBoxRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return () => {};
    }
    const mq = window.matchMedia(STACK_BREAKPOINT_QUERY);
    const onChange = (e: MediaQueryListEvent) => {
      setIsPhone(e.matches);
      setLimit(PHONE_FIRST_BATCH);
      setNewFrom(null);
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const { counts, tracksWithoutKey } = useMemo(() => {
    const counts: Record<string, number> = {};
    let tracksWithoutKey = 0;

    for (const track of tracks) {
      if (!track.key) {
        tracksWithoutKey++;
      } else {
        counts[track.key] = (counts[track.key] || 0) + 1;
      }
    }

    return { counts, tracksWithoutKey };
  }, [tracks]);

  const displayedTracks = useMemo(() => {
    if (selectedKeys.length === 0) return tracks;

    let keysToShow = [...selectedKeys];

    selectedKeys.forEach(key => {
        const compat = compatibleKeys(key);
        compat.forEach(c => {
            if (!keysToShow.includes(c)) keysToShow.push(c);
        });
    });

    return tracks.filter(t => t.key && keysToShow.includes(t.key));
  }, [tracks, selectedKeys]);

  const visibleTracks = isPhone ? displayedTracks.slice(0, limit) : displayedTracks;

  useEffect(() => {
    const row = pendingFocusRowRef.current;
    if (row == null || row >= visibleTracks.length) return;
    tableBoxRef.current?.querySelector<HTMLElement>(`tr[data-row="${row}"]`)?.focus();
    pendingFocusRowRef.current = null;
  }, [visibleTracks.length]);

  const handleSelectedChange = (keys: string[]) => {
    setSelectedKeys(keys);
    setLimit(PHONE_FIRST_BATCH);
    setNewFrom(null);
    if (keys.length > 0) {
      const newKey = keys.find(k => !selectedKeys.includes(k));
      if (newKey) setActiveKey(newKey);
    } else {
      setActiveKey(null);
    }
  };

  let wheelKeys = [...selectedKeys];
  selectedKeys.forEach(k => {
      const compat = compatibleKeys(k);
      compat.forEach(c => {
          if (!wheelKeys.includes(c)) wheelKeys.push(c);
      });
  });

  const activeTracksForSet = useMemo(() => {
    if (!activeKey) return [];
    return tracks
      .filter(t => t.key === activeKey)
      .map(t => ({
        id: t.id,
        key: t.key!,
        name: `${t.artist} - ${t.title}`
      }));
  }, [tracks, activeKey]);

  return (
    <main className="sn-page__main" id="main" tabIndex={-1}>
      <PageHeader
        mod="harmony"
        lead="Key & mood"
        title="Camelot wheel"
        desc="Keys, mood and energy across the library."
      />

      <div className="sn-camelot-page__grid" style={{ marginBottom: 'var(--space-6)' }}>
        <section className="sn-card sn-camelot-page__wheel-card">
          <CamelotWheel
            selectedKeys={wheelKeys}
            onKeySelect={handleSelectedChange}
            activeKey={activeKey}
            onActiveKeyChange={setActiveKey}
            counts={counts}
            size={420}
            showHarmonicSuggestions={true}
          />

          <div className="sn-camelot-page__stats body-s">
            <p>Data source: {source === 'library-fixture' ? 'Music library' : source}</p>
            <p>{SN.format.count(tracksWithoutKey)} tracks without key</p>
          </div>
        </section>

        <section className="sn-card">
          <div style={{ marginBottom: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <Layers size={18} />
            <Title size="title-s" as="h2">
              {selectedKeys.length > 0
                ? `${SN.format.count(displayedTracks.length)} tracks compatible with selected keys`
                : `${SN.format.count(displayedTracks.length)} tracks total`}
            </Title>
          </div>

          {/* See ADR-016: keep tabIndex=0 and aria-label on scrollable tablebox for axe */}
          <div className="sn-data-table sn-data-table--stack">
          <section ref={tableBoxRef} className="sn-tablebox sn-data-table__box" tabIndex={0} aria-label="Tracks by key">
            <table className="sn-table">
              <thead>
                <tr>
                  <th>Track</th>
                  <th className="sn-num">BPM</th>
                  <th>Key</th>
                  <th>Energy</th>
                </tr>
              </thead>
              <tbody>
                {visibleTracks.map((track, i) => (
                  <tr
                    key={track.id}
                    data-row={i}
                    tabIndex={isPhone && i >= PHONE_FIRST_BATCH ? -1 : undefined}
                    className={newFrom != null && i >= newFrom ? 'sn-show-more__new' : undefined}
                  >
                    <td className="sn-data-table__track">
                      <div className="sn-track-cell">
                        <div className="sn-track-cell__title">
                          <span className="sn-track-cell__name"><span className="sn-track-cell__artist">{track.artist} –</span> {track.title}</span>
                        </div>
                        <div className="sn-track-cell__meta">
                          {track.mix ? <span className="sn-track-cell__mix">{track.mix}</span> : null}
                          {track.mix && track.label ? <span className="sn-track-cell__sep" aria-hidden="true">·</span> : null}
                          {track.label ? <span>{track.label}</span> : (!track.mix ? <span className="sn-none">–</span> : null)}
                        </div>
                      </div>
                    </td>
                    <td className="sn-num" data-label="BPM"><Bpm value={track.bpm} /></td>
                    <td data-label="Key"><KeyBadge value={track.key} /></td>
                    <td data-label="Energy"><EnergyBar value={track.energy} /></td>
                  </tr>
                ))}
                {displayedTracks.length === 0 && (
                  <tr>
                    <td colSpan={4}>
                      <EmptyPanel icon={Music} title="No tracks found" compact>
                        No tracks match the selected keys.
                      </EmptyPanel>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
          </div>
          {isPhone && displayedTracks.length > 0 ? (
            <div className="sn-show-more">
              <span className="sn-show-more__count" role="status">
                Showing <b>{SN.format.count(visibleTracks.length)}</b> of <b>{SN.format.count(displayedTracks.length)}</b> tracks
              </span>
              {displayedTracks.length > visibleTracks.length ? (
                <div className="sn-show-more__actions">
                  <button
                    className="sn-btn sn-btn--sm"
                    type="button"
                    onClick={() => {
                      pendingFocusRowRef.current = limit;
                      setNewFrom(limit);
                      setLimit((l) => l + PHONE_NEXT_BATCH);
                    }}
                  >
                    {displayedTracks.length - visibleTracks.length <= PHONE_NEXT_BATCH
                      ? `Show the last ${SN.format.count(displayedTracks.length - visibleTracks.length)}`
                      : `Show ${SN.format.count(PHONE_NEXT_BATCH)} more`}
                  </button>
                  {displayedTracks.length <= 2000 && displayedTracks.length - visibleTracks.length > PHONE_NEXT_BATCH ? (
                    <button
                      className="sn-btn sn-btn--sm sn-btn--quiet"
                      type="button"
                      onClick={() => {
                        pendingFocusRowRef.current = limit;
                        setNewFrom(limit);
                        setLimit(displayedTracks.length);
                      }}
                    >
                      Show all {SN.format.count(displayedTracks.length)}
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>

      <MoveNext activeKey={activeKey} counts={counts} onMove={setActiveKey} />

      <section className="sn-card" style={{ marginBottom: 'var(--space-6)' }}>
        <div style={{ marginBottom: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <Title size="title-m" as="h2">
            Acoustic mood and energy profile
          </Title>
        </div>
        <KeyMoodPanel defaultExpanded={true} />
      </section>

      {activeKey && activeTracksForSet.length > 0 && (
        <section className="sn-card">
          <div style={{ marginBottom: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <Music size={20} style={{ color: 'var(--brand)' }} />
            <Title size="title-m" as="h2">
              Tracks in <KeyBadge value={activeKey} withName />
            </Title>
          </div>
          <HarmonicSet currentKey={activeKey} tracks={activeTracksForSet} />
        </section>
      )}
    </main>
  );
};

export default CamelotPage;
