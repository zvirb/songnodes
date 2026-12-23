import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChartLine, Layers, Music } from 'lucide-react';
import { useUnifiedTracks } from '../../hooks/useUnifiedTracks';
import { PageHeader } from '../../shell/PageParts';
import { usePageHeader } from '../../shell/AppShell';
import { EmptyPanel } from '../../components/ds';
import { SN, Bpm, KeyBadge, EnergyBar, Title } from '../../lib/songnodes';
import { displayEnergy } from '../../utils/trackMetadata';
import { compatibleKeys } from './camelotLogic';
import { CamelotWheel } from '../../components/CamelotWheel';
import { HarmonicSet } from '../../components/HarmonicCompatibility';
import { MoveNext } from './MoveNext';
import './camelot.css';

const PHONE_FIRST_BATCH = 25;
const PHONE_NEXT_BATCH = 25;
const STACK_BREAKPOINT_QUERY = '(max-width: 599px)';
const ENERGY_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

interface EnergyBucket {
  level: number;
  tier: 'Low' | 'Building' | 'High';
  count: number;
}

function isStackedCardsViewport(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(STACK_BREAKPOINT_QUERY).matches
    : false;
}

function normalizedCamelotKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  return SN?.camelot ? SN.camelot(raw) : raw;
}

function resolvedTrackEnergy(raw: number | null | undefined): number | null {
  return displayEnergy(raw).value;
}

function energyTierWord(level: number): 'Low' | 'Building' | 'High' {
  if (level <= 4) return 'Low';
  if (level <= 7) return 'Building';
  return 'High';
}

function energyColourStyle(level: number): React.CSSProperties & Record<'--c', string> {
  return { '--c': `var(--energy-${level})` };
}

function cleanCountTicks(maxCount: number): number[] {
  const safeMax = Math.max(1, maxCount);
  if (safeMax <= 4) {
    return Array.from({ length: safeMax + 1 }, (_, idx) => idx);
  }
  const candidates = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  const step = candidates.find((s) => Math.ceil(safeMax / s) <= 4) ?? Math.ceil(safeMax / 4);
  const topCount = Math.ceil(safeMax / step);
  return Array.from({ length: topCount + 1 }, (_, idx) => idx * step);
}

interface HarmonyEnergyChartProps {
  buckets: EnergyBucket[];
  totalWithEnergy: number;
  totalDisplayed: number;
  minEnergy: number;
  maxEnergy: number;
  peakBucket: EnergyBucket;
}

const HarmonyEnergyChart: React.FC<HarmonyEnergyChartProps> = ({
  buckets,
  totalWithEnergy,
  totalDisplayed,
  minEnergy,
  maxEnergy,
  peakBucket,
}) => {
  const uid = useId().replace(/:/g, '');
  const titleId = `harmony-energy-chart-${uid}`;
  const hostRef = useRef<HTMLDivElement>(null);
  const [plotWidth, setPlotWidth] = useState(640);
  const [remPx, setRemPx] = useState(16);
  const [focusIdx, setFocusIdx] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const [liveText, setLiveText] = useState('');

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return () => {};
    const measure = () => {
      setPlotWidth(Math.max(280, Math.round(el.clientWidth || 640)));
      setRemPx(parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return () => {};
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const ticks = useMemo(() => {
    const maxBucket = Math.max(...buckets.map((b) => b.count), 1);
    return cleanCountTicks(maxBucket);
  }, [buckets]);

  const yMax = ticks[ticks.length - 1] || 1;
  const chartHeight = Math.round(remPx * 13);
  const marginLeft = Math.round(remPx * 2.5);
  const marginRight = Math.round(remPx * 1);
  const marginTop = Math.round(remPx * 1);
  const marginBottom = Math.round(remPx * 2.1);
  const innerWidth = Math.max(120, plotWidth - marginLeft - marginRight);
  const innerHeight = Math.max(80, chartHeight - marginTop - marginBottom);
  const stepWidth = innerWidth / buckets.length;
  const barWidth = Math.max(6, Math.min(Math.round(stepWidth * 0.7), 24));

  const yFor = (count: number) => marginTop + innerHeight - (count / yMax) * innerHeight;
  const xFor = (idx: number) => marginLeft + idx * stepWidth + (stepWidth - barWidth) / 2;
  const midFor = (idx: number) => marginLeft + idx * stepWidth + stepWidth / 2;

  const activeIdx = focusIdx ?? hoverIdx;
  const activeBucket = activeIdx != null ? buckets[activeIdx] : null;

  const describeBucket = (idx: number) => {
    const b = buckets[idx];
    return `Energy ${b.level} (${b.tier}): ${SN.format.count(b.count)} ${b.count === 1 ? 'track' : 'tracks'}.`;
  };

  const moveFocus = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(buckets.length - 1, nextIdx));
    setFocusIdx(clamped);
    setLiveText(describeBucket(clamped));
  };

  const findingText =
    minEnergy === maxEnergy
      ? `${SN.format.count(totalWithEnergy)} ${totalWithEnergy === 1 ? 'track sits' : 'tracks sit'} at energy ${minEnergy}`
      : `Energy ${minEnergy}–${maxEnergy}, peaking at energy ${peakBucket.level} (${SN.format.count(peakBucket.count)})`;

  const subtitleText =
    totalWithEnergy === totalDisplayed
      ? `Tracks per energy level, 1–10 · ${SN.format.count(totalWithEnergy)} ${totalWithEnergy === 1 ? 'track' : 'tracks'}`
      : `Tracks per energy level, 1–10 · ${SN.format.count(totalWithEnergy)} of ${SN.format.count(totalDisplayed)} tracks with energy`;

  const chartDesc =
    minEnergy === maxEnergy
      ? `All ${SN.format.count(totalWithEnergy)} analysed tracks in view sit at energy ${minEnergy} (${energyTierWord(minEnergy)}).`
      : `Analysed tracks in view span energy ${minEnergy} to ${maxEnergy}, with the highest count at energy ${peakBucket.level} (${SN.format.count(peakBucket.count)} ${peakBucket.count === 1 ? 'track' : 'tracks'}).`;

  const tipLeft = activeIdx != null ? Math.min(Math.max(Math.round(midFor(activeIdx) - 80), 0), Math.max(0, plotWidth - 180)) : 0;
  const tipTop = activeBucket ? Math.max(0, Math.round(yFor(activeBucket.count) - remPx * 4.2)) : 0;

  return (
    <figure className="sn-chart-frame" aria-labelledby={titleId}>
      <div className="sn-chart-frame__head">
        <div className="sn-chart-frame__titles">
          <Title lead="Energy" size="title-s" as="h3" id={titleId}>
            {findingText}
          </Title>
          <p className="sn-chart-frame__sub">{subtitleText}</p>
        </div>
        <div className="sn-chart-frame__actions">
          <button
            className="sn-btn sn-btn--sm sn-btn--quiet"
            type="button"
            aria-pressed={showTable}
            onClick={() => setShowTable((prev) => !prev)}
          >
            {showTable ? 'View as chart' : 'View as table'}
          </button>
        </div>
      </div>

      <div
        className="sn-chart-frame__plot"
        ref={hostRef}
        hidden={showTable}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <svg
          width={plotWidth}
          height={chartHeight}
          viewBox={`0 0 ${plotWidth} ${chartHeight}`}
          tabIndex={0}
          role="group"
          aria-roledescription="energy distribution chart"
          aria-labelledby={titleId}
          aria-describedby={`${titleId}-desc`}
          onFocus={() => {
            if (focusIdx == null) moveFocus(minEnergy - 1);
          }}
          onBlur={() => setFocusIdx(null)}
          onKeyDown={(e) => {
            const current = focusIdx ?? minEnergy - 1;
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              moveFocus(current + 1);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              moveFocus(current - 1);
            } else if (e.key === 'Home') {
              e.preventDefault();
              moveFocus(0);
            } else if (e.key === 'End') {
              e.preventDefault();
              moveFocus(buckets.length - 1);
            } else if (e.key === 'Escape') {
              setFocusIdx(null);
            }
          }}
        >
          <desc id={`${titleId}-desc`}>{chartDesc}</desc>

          {ticks.map((tick) => {
            const y = Math.round(yFor(tick)) + 0.5;
            return (
              <g key={tick}>
                {tick > 0 ? (
                  <line x1={marginLeft} x2={plotWidth - marginRight} y1={y} y2={y} className="sn-chart-frame__grid" />
                ) : null}
                <text x={marginLeft - 8} y={y + 4} className="sn-chart-frame__tick" textAnchor="end">
                  {SN.format.count(tick)}
                </text>
              </g>
            );
          })}

          <line
            x1={marginLeft}
            x2={plotWidth - marginRight}
            y1={Math.round(yFor(0)) + 0.5}
            y2={Math.round(yFor(0)) + 0.5}
            className="sn-chart-frame__base"
          />

          {buckets.map((bucket, idx) => {
            const barX = xFor(idx);
            const barTop = yFor(bucket.count);
            const barHeight = yFor(0) - barTop;
            const corner = Math.min(4, barWidth / 2, barHeight / 2);
            const isActive = activeIdx === idx;
            return (
              <g
                key={bucket.level}
                data-energy={bucket.level}
                data-count={bucket.count}
                onMouseEnter={() => setHoverIdx(idx)}
              >
                <rect
                  x={marginLeft + idx * stepWidth}
                  y={marginTop}
                  width={stepWidth}
                  height={innerHeight}
                  className="sn-chart-frame__hit"
                />
                {bucket.count > 0 ? (
                  <path
                    d={`M${barX},${barTop + barHeight}V${barTop + corner}Q${barX},${barTop} ${barX + corner},${barTop}H${barX + barWidth - corner}Q${barX + barWidth},${barTop} ${barX + barWidth},${barTop + corner}V${barTop + barHeight}Z`}
                    className="sn-chart-frame__bar"
                    data-active={isActive ? '' : undefined}
                    style={energyColourStyle(bucket.level)}
                  />
                ) : null}
                <text
                  x={midFor(idx)}
                  y={chartHeight - marginBottom + Math.round(remPx * 1.15)}
                  className="sn-chart-frame__tick"
                  textAnchor="middle"
                >
                  {bucket.level}
                </text>
              </g>
            );
          })}

          <text
            x={marginLeft - 8}
            y={chartHeight - marginBottom + Math.round(remPx * 1.15)}
            className="sn-chart-frame__axis-title"
            textAnchor="end"
          >
            Energy
          </text>
        </svg>

        {activeBucket ? (
          <div className="sn-chart-frame__tip" style={{ left: `${tipLeft}px`, top: `${tipTop}px` }}>
            <span className="sn-chart-frame__tip-title">
              Energy {activeBucket.level} · {activeBucket.tier}
            </span>
            <span className="sn-chart-frame__tip-row">
              <span
                className="sn-chart-frame__tip-key sn-chart-frame__tip-key--rect"
                style={energyColourStyle(activeBucket.level)}
              />
              <span className="sn-chart-frame__tip-value">{SN.format.count(activeBucket.count)}</span>
              <span className="sn-chart-frame__tip-label">{activeBucket.count === 1 ? 'track' : 'tracks'}</span>
            </span>
          </div>
        ) : null}
      </div>

      {showTable ? (
        <div className="sn-chart-frame__table">
          <div className="sn-tablebox">
            <table className="sn-table">
              <caption>Tracks per energy level in view</caption>
              <thead>
                <tr>
                  <th scope="col">Energy</th>
                  <th scope="col">Tier</th>
                  <th scope="col" className="sn-num">Tracks</th>
                </tr>
              </thead>
              <tbody>
                {buckets.map((bucket) => (
                  <tr key={bucket.level}>
                    <th scope="row"><EnergyBar value={bucket.level} /></th>
                    <td>{bucket.tier}</td>
                    <td className="sn-num">{SN.format.count(bucket.count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <p className="sn-sr" aria-live="polite">{liveText}</p>
    </figure>
  );
};

const CamelotPage: React.FC = () => {
  usePageHeader({ lead: 'Key & mood', title: 'Camelot wheel', current: 'harmony' });
  const { tracks } = useUnifiedTracks();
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
    const keyCounts: Record<string, number> = {};
    let withoutKeyCount = 0;

    for (const track of tracks) {
      const code = normalizedCamelotKey(track.key);
      if (!code) {
        withoutKeyCount++;
      } else {
        keyCounts[code] = (keyCounts[code] || 0) + 1;
      }
    }

    return { counts: keyCounts, tracksWithoutKey: withoutKeyCount };
  }, [tracks]);

  const displayedTracks = useMemo(() => {
    if (selectedKeys.length === 0) return tracks;

    const keysToShow = [...selectedKeys];
    selectedKeys.forEach((key) => {
      compatibleKeys(key).forEach((compatKey) => {
        if (!keysToShow.includes(compatKey)) keysToShow.push(compatKey);
      });
    });

    return tracks.filter((t) => {
      const code = normalizedCamelotKey(t.key);
      return code !== null && keysToShow.includes(code);
    });
  }, [tracks, selectedKeys]);

  const visibleTracks = isPhone ? displayedTracks.slice(0, limit) : displayedTracks;

  const {
    hasAnyBpm,
    hasAnyKey,
    hasAnyEnergy,
    keyedTracksInView,
    unkeyedTracksInView,
    energyBuckets,
    totalWithEnergy,
    energyStats,
  } = useMemo(() => {
    let bpmPresent = false;
    let keyPresent = false;
    let keyedCount = 0;
    const bucketCounts = Array.from({ length: 10 }, () => 0);
    let energyTotal = 0;
    let minE = Infinity;
    let maxE = -Infinity;

    for (const track of displayedTracks) {
      if (track.bpm != null) bpmPresent = true;
      if (normalizedCamelotKey(track.key)) {
        keyPresent = true;
        keyedCount++;
      }
      const energy = resolvedTrackEnergy(track.energy);
      if (energy != null) {
        bucketCounts[energy - 1] += 1;
        energyTotal += 1;
        if (energy < minE) minE = energy;
        if (energy > maxE) maxE = energy;
      }
    }

    const buckets: EnergyBucket[] = ENERGY_LEVELS.map((level) => ({
      level,
      tier: energyTierWord(level),
      count: bucketCounts[level - 1],
    }));

    const peak = buckets.reduce((best, cur) => (cur.count > best.count ? cur : best), buckets[0]);

    return {
      hasAnyBpm: bpmPresent,
      hasAnyKey: keyPresent,
      hasAnyEnergy: energyTotal > 0,
      keyedTracksInView: keyedCount,
      unkeyedTracksInView: displayedTracks.length - keyedCount,
      energyBuckets: buckets,
      totalWithEnergy: energyTotal,
      energyStats: energyTotal > 0 ? { min: minE, max: maxE, peak } : null,
    };
  }, [displayedTracks]);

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
      const newKey = keys.find((k) => !selectedKeys.includes(k));
      if (newKey) setActiveKey(newKey);
    } else {
      setActiveKey(null);
    }
  };

  const wheelKeys = [...selectedKeys];
  selectedKeys.forEach((k) => {
    compatibleKeys(k).forEach((compatKey) => {
      if (!wheelKeys.includes(compatKey)) wheelKeys.push(compatKey);
    });
  });

  const activeTracksForSet = useMemo(() => {
    if (!activeKey) return [];
    return tracks.flatMap((t) => {
      const code = normalizedCamelotKey(t.key);
      return code === activeKey
        ? [{ id: t.id, key: code, name: `${t.artist} - ${t.title}` }]
        : [];
    });
  }, [tracks, activeKey]);

  return (
    <main className="sn-page__main" id="main" tabIndex={-1}>
      <PageHeader
        mod="harmony"
        lead="Key & mood"
        title="Camelot wheel"
        desc="Keys, mood and energy across the library."
      />

      <div className="sn-camelot-page__grid sn-camelot-page__section">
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

          {tracksWithoutKey > 0 ? (
            <div className="sn-camelot-page__stats body-s">
              <p>{SN.format.count(tracksWithoutKey)} {tracksWithoutKey === 1 ? 'track' : 'tracks'} without key</p>
            </div>
          ) : null}
        </section>

        <section className="sn-card">
          <div className="sn-camelot-page__card-head">
            <Layers size={18} aria-hidden="true" />
            <Title size="title-s" as="h2">
              {selectedKeys.length > 0
                ? `${SN.format.count(displayedTracks.length)} tracks compatible with selected keys`
                : `${SN.format.count(displayedTracks.length)} tracks total`}
            </Title>
          </div>

          {displayedTracks.length === 0 ? (
            <EmptyPanel
              icon={Music}
              title="No tracks found"
              compact
              actions={
                selectedKeys.length > 0 ? (
                  <button
                    type="button"
                    className="sn-btn sn-btn--sm"
                    onClick={() => handleSelectedChange([])}
                  >
                    Clear selection
                  </button>
                ) : undefined
              }
            >
              {selectedKeys.length > 0
                ? 'No tracks match the selected keys.'
                : 'Tracks appear here once the library loads.'}
            </EmptyPanel>
          ) : (
            <>
              {/* See ADR-016: keep tabIndex=0 and aria-label on scrollable tablebox for axe */}
              <div className="sn-data-table sn-data-table--stack">
                <section ref={tableBoxRef} className="sn-tablebox sn-data-table__box" tabIndex={0} aria-label="Tracks by key">
                  <table className="sn-table">
                    <thead>
                      <tr>
                        <th>Track</th>
                        {hasAnyBpm ? <th className="sn-num">BPM</th> : null}
                        {hasAnyKey ? <th>Key</th> : null}
                        {hasAnyEnergy ? <th>Energy</th> : null}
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
                          {hasAnyBpm ? <td className="sn-num" data-label="BPM"><Bpm value={track.bpm} /></td> : null}
                          {hasAnyKey ? <td data-label="Key"><KeyBadge value={track.key} /></td> : null}
                          {hasAnyEnergy ? <td data-label="Energy"><EnergyBar value={resolvedTrackEnergy(track.energy)} /></td> : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </div>
              {isPhone ? (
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
            </>
          )}
        </section>
      </div>

      <MoveNext activeKey={activeKey} counts={counts} onMove={setActiveKey} />

      <section className="sn-card sn-camelot-page__section" aria-labelledby="harmony-energy-heading">
        <div className="sn-camelot-page__card-head">
          <Title size="title-m" as="h2" id="harmony-energy-heading">
            Acoustic mood and energy profile
          </Title>
        </div>

        {displayedTracks.length > 0 ? (
          <dl className="sn-camelot-page__summary">
            <div>
              <dt className="body-s">Tracks in view</dt>
              <dd className="data-strong">{SN.format.count(displayedTracks.length)}</dd>
            </div>
            {keyedTracksInView > 0 ? (
              <div>
                <dt className="body-s">Keys found</dt>
                <dd className="data-strong">{SN.format.count(keyedTracksInView)}</dd>
              </div>
            ) : null}
            {energyStats ? (
              <div>
                <dt className="body-s">Energy range</dt>
                <dd className="data-strong">
                  {energyStats.min === energyStats.max
                    ? String(energyStats.min)
                    : `${energyStats.min}–${energyStats.max}`}
                </dd>
              </div>
            ) : null}
            {unkeyedTracksInView > 0 ? (
              <div>
                <dt className="body-s">Without key</dt>
                <dd className="data-strong">{SN.format.count(unkeyedTracksInView)}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        {!energyStats ? (
          <EmptyPanel compact icon={ChartLine} title="No energy to plot">
            None of these tracks has an energy value yet. Energy appears once tracks are analysed.
          </EmptyPanel>
        ) : (
          <HarmonyEnergyChart
            buckets={energyBuckets}
            totalWithEnergy={totalWithEnergy}
            totalDisplayed={displayedTracks.length}
            minEnergy={energyStats.min}
            maxEnergy={energyStats.max}
            peakBucket={energyStats.peak}
          />
        )}
      </section>

      {activeKey && activeTracksForSet.length > 0 && (
        <section className="sn-card">
          <div className="sn-camelot-page__card-head">
            <Music size={20} className="sn-camelot-page__brand-icon" aria-hidden="true" />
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
