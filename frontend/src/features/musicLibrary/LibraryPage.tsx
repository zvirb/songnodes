import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { usePageHeader } from '../../shell/AppShell';
import { PageHeader, EmptyState } from '../../shell/PageParts';
import { SN, SnIcon, EnergyBar, KeyBadge, Bpm, TIER_LABEL } from '../../lib/songnodes';
import { loadLibrary, type LibraryFile, type LibraryTrack } from './data';
import {
  DEFAULT_FILTERS, ROT, activeFilterCount, addTrack, filterTracks, filtersFromParams, filtersToParams, hasFilterParams,
  pillarLabel, sanitiseFilters, sortTracks, sourceName, type CrateFilters, type SortDir, type SortKey,
} from './setBuilder';
import { FILTERS_KEY, bannerKey, lsGet, lsSet, melbourneStamp, normaliseTracks, readDraft, writeDraft } from './storage';
import { OverflowMenu, TrackCell, copyText, trackFlagsHtml, useAnnouncer, useToaster } from './components/ui';
import { CrateFilterRail } from './components/CrateFilterRail';
import { useUnifiedTracks } from '../../hooks/useUnifiedTracks';
import type { SongNodesFlagsApi, SongNodesHelpers, SongNodesResp } from '../../styles/design-system/index';
import { LibraryImportDialog } from './components/LibraryImportDialog';
import { LibraryRowPreview } from './components/LibraryRowPreview';
import { DiscoveryBanner } from './targetAction/DiscoveryBanner';
import { useTableKeyboardNav } from '../../hooks/useTableKeyboardNav';
import {
  IDLE_BANDS, IDLE_PARAM, countIdleBands, filterByIdle, idleFilterLabel, idleFromParams, idleToParam, melbourneToday, weeksSincePlayed, type IdleBand,
} from './rotation';
import './musicLibrary.css';

// SongNodes.rowActions and rowMenus are in the design-system bundle but not in its SongNodesHelpers type.
interface RowActionDef { id: string; name: string; icon?: string; tip?: string; menu?: boolean; danger?: boolean; state?: string; reason?: string }
type RowApi = SongNodesHelpers & SongNodesFlagsApi & {
  rowActions(list: RowActionDef[], o: { row?: string; id?: string }): string;
  rowMenus(onAct: (act: string | null, item: Element, kebab: Element | null) => void): void;
};
const ROW_API = (): RowApi => window.SongNodes as unknown as RowApi;

const FIRST_BATCH = 150;
const NEXT_BATCH = 300;
const PHONE_FIRST_BATCH = 20;
const PHONE_NEXT_BATCH = 25;
const STACK_BREAKPOINT_QUERY = '(max-width: 599px)';
const DV_PAGE = 'library';
// Decision views (COG-117), named as on the DecisionViews card for the library; Everything is added last by the helper.
const CRATE_VIEWS: ReadonlyArray<{ id: string; label: string; hide: CrateColId[] }> = [
  { id: 'mix', label: 'Mix the next track', hide: ['last', 'idle', 'sources'] },
  { id: 'dig', label: 'Dig for new tracks', hide: ['e', 'bpm', 'k'] },
];

function isStackedCardsViewport(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(STACK_BREAKPOINT_QUERY).matches
    : false;
}

interface Stored { filters: CrateFilters; sort: { key: SortKey; dir: SortDir } }
const DEFAULT_SORT = { key: 'e' as SortKey, dir: 'descending' as SortDir };

type CrateColId = SortKey | 'flags' | 'idle' | 'sources' | 'preview';

interface CrateColDef {
  id: CrateColId;
  label: string;
  sortKey?: SortKey;
  num?: boolean;
  defaultVisible: boolean;
  fixed?: boolean;
}

const CRATE_COLS: readonly CrateColDef[] = [
  { id: 'e', label: 'Energy', sortKey: 'e', defaultVisible: true },
  { id: 'track', label: 'Track', sortKey: 'track', defaultVisible: true, fixed: true },
  { id: 'flags', label: 'Flags', defaultVisible: true, fixed: true },
  { id: 'bpm', label: 'BPM', sortKey: 'bpm', num: true, defaultVisible: true },
  { id: 'k', label: 'Key', sortKey: 'k', defaultVisible: true },
  { id: 'p', label: 'Pillar', sortKey: 'p', defaultVisible: true },
  { id: 'rot', label: 'Rotation', sortKey: 'rot', defaultVisible: true },
  { id: 'src', label: 'Heard', sortKey: 'src', num: true, defaultVisible: true },
  { id: 'last', label: 'Last heard', sortKey: 'last', num: true, defaultVisible: false },
  { id: 'idle', label: 'Not played', num: true, defaultVisible: false },
  { id: 'sources', label: 'Sources', defaultVisible: false },
  { id: 'preview', label: 'Preview', defaultVisible: true },
];

const SORTABLE_COL_KEYS: Readonly<Record<string, SortKey>> = {
  e: 'e',
  track: 'track',
  bpm: 'bpm',
  k: 'k',
  p: 'p',
  rot: 'rot',
  src: 'src',
  last: 'last',
};
const VALID_COL_IDS: Readonly<Record<string, CrateColId>> = {
  e: 'e',
  track: 'track',
  flags: 'flags',
  bpm: 'bpm',
  k: 'k',
  p: 'p',
  rot: 'rot',
  src: 'src',
  last: 'last',
  idle: 'idle',
  sources: 'sources',
  preview: 'preview',
};

// The view SongNodes.decisionViews remembered for this page (sn-view:library), read before the first paint (COG-118).
function storedHiddenCols(): CrateColId[] {
  const saved = lsGet<{ view?: unknown; hidden?: unknown } | null>(`sn-view:${DV_PAGE}`, null);
  if (saved && saved.view === 'custom' && Array.isArray(saved.hidden)) {
    return saved.hidden.flatMap((id) => (typeof id === 'string' && VALID_COL_IDS[id] ? [VALID_COL_IDS[id]] : []));
  }
  if (saved && saved.view === 'everything') return [];
  const view = CRATE_VIEWS.find((v) => v.id === saved?.view) ?? CRATE_VIEWS[0];
  return [...view.hide];
}

const RotationTag: React.FC<{ rot: number | null }> = ({ rot }) =>
  rot == null ? <span className="sn-none">–</span>
    : <span className={`sn-tag sn-category-tag${rot === 1 ? ' sn-category-tag--high' : rot === 3 ? ' sn-category-tag--vault' : ''}`}>{ROT[rot]}</span>;

const Heard: React.FC<{ t: LibraryTrack }> = ({ t }) => {
  const names = t.src.map(sourceName).join(', ');
  const chartInfo = t.chart ? ` · ARIA Club Chart #${t.chart.rank}, ${t.chart.weeks} weeks in` : '';
  return (
    <span className="sn-source-badge">
      <span className="sn-source-badge__name" title={`${names}${chartInfo}`}>
        <SnIcon name="radio-tower" size={14} />{SN.format.count(t.src.length)}
        <span className="sn-sr"> {t.src.length === 1 ? 'show' : 'shows'}: {names}{chartInfo}</span>
      </span>
    </span>
  );
};

const SourcesCell: React.FC<{ t: LibraryTrack }> = ({ t }) => {
  if (!t.src.length && !t.chart) return <span className="sn-none">–</span>;
  const names = t.src.map(sourceName);
  return (
    <span className="sn-source-badge">
      {names.length ? (
        <span className="sn-source-badge__name" title={names.join(', ')}>
          {names[0]}
          {names.length > 1 ? <span className="sn-source-badge__detail">+{names.length - 1}</span> : null}
        </span>
      ) : null}
      {t.chart ? (
        <span className="sn-source-badge__detail" title={`ARIA Club Chart: number ${t.chart.rank}, ${t.chart.weeks} weeks in`}>
          #{t.chart.rank} · {t.chart.weeks}w
        </span>
      ) : null}
    </span>
  );
};

const LastHeard: React.FC<{ d: string | null }> = ({ d }) => {
  if (!d) return <span className="sn-none">–</span>;
  const noon = melbourneStamp(d, (x) => SN.format.time(x));
  const days = noon ? Math.floor((Date.now() - (noon.getTime() - 12 * 3600000)) / 86400000) : null;
  const label = days == null || days < 0 || days >= 7 ? SN.format.date(d) : days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} d ago`;
  return <time dateTime={d} title={`Last heard ${SN.format.date(d)}`}>{label}</time>;
};

/** Whole weeks since the last play (WQ00166); en dash when the library has no play date. The date is in the tooltip. */
const IdleWeeks: React.FC<{ d: string | null; today: string }> = ({ d, today }) => {
  const w = weeksSincePlayed(d, today);
  if (w == null || !d) return <span className="sn-none" title="No play date">–</span>;
  return <span title={`Last played ${SN.format.date(d)}`}>{SN.format.count(w)} wk</span>;
};

const LibraryPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [lib, setLib] = useState<LibraryFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // RSP-060: while a reload the person started (import, Try again) is out, the crate on screen stays as a stale slot.
  const [reloading, setReloading] = useState(false);
  const crateSlotRef = useRef<HTMLDivElement>(null);

  const stored = useMemo(() => lsGet<Partial<Stored> | null>(FILTERS_KEY, null), []);
  const [filters, setFilters] = useState<CrateFilters>(() => (hasFilterParams(params) ? filtersFromParams(params) : sanitiseFilters(stored?.filters ?? DEFAULT_FILTERS)));
  const [query, setQuery] = useState(filters.q);
  const [idle, setIdle] = useState<IdleBand[]>(() => idleFromParams(params));
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>(() => {
    const s = params.get('sort');
    if (s) {
      const candidate = SORTABLE_COL_KEYS[s.replace(/^-/, '')];
      if (candidate) return { key: candidate, dir: s.startsWith('-') ? 'descending' : 'ascending' };
    }
    return stored?.sort && SORTABLE_COL_KEYS[stored.sort.key] ? stored.sort : DEFAULT_SORT;
  });
  // Decision views (COG-117, COG-118): a view only hides columns; hidden cells keep their place in the DOM.
  const [hiddenColIds, setHiddenColIds] = useState<CrateColId[]>(storedHiddenCols);
  const viewsHostRef = useRef<HTMLDivElement>(null);
  const [isPhone, setIsPhone] = useState(isStackedCardsViewport);
  const firstBatch = isPhone ? PHONE_FIRST_BATCH : FIRST_BATCH;
  const nextBatch = isPhone ? PHONE_NEXT_BATCH : NEXT_BATCH;
  const [limit, setLimit] = useState(firstBatch);
  const [focusRow, setFocusRow] = useState<number | null>(null);
  const [newFrom, setNewFrom] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [bannerGone, setBannerGone] = useState<number | null>(() => lsGet<number | null>(bannerKey('library'), null));
  const [bannerMore, setBannerMore] = useState(false);
  const bannerContentId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const { toast, region } = useToaster();
  const { say, node: liveNode } = useAnnouncer();

  useEffect(() => {
    setError(null);
    setReloading(attempt > 0);
    const t = window.setTimeout(() => setSlow(true), 1000);
    loadLibrary(attempt > 0).then(setLib).catch(() => setError('load')).finally(() => { window.clearTimeout(t); setReloading(false); });
    return () => { window.clearTimeout(t); };
  }, [attempt]);

  useEffect(() => {
    const resp = (window.SongNodes as unknown as { resp?: SongNodesResp } | undefined)?.resp;
    resp?.stale(crateSlotRef.current, reloading && lib !== null);
  }, [reloading, lib]);

  useEffect(() => {
    const host = viewsHostRef.current;
    const api = window.SongNodes as Partial<SongNodesHelpers> | undefined;
    if (!host || typeof api?.decisionViews !== 'function') return undefined;
    const dv = api.decisionViews(host, {
      page: DV_PAGE,
      scope: host,
      views: CRATE_VIEWS.map((v) => ({ id: v.id, label: v.label, hide: [...v.hide] })),
      parts: CRATE_COLS.map((c) => ({ id: c.id, label: c.label, optional: !c.defaultVisible, fixed: c.fixed })),
      onChange: (state) => setHiddenColIds(state.hidden.flatMap((id) => (VALID_COL_IDS[id] ? [VALID_COL_IDS[id]] : []))),
    });
    return () => { dv.el.remove(); };
  }, []);

  const tracks = useMemo(() => (lib ? normaliseTracks(lib.tracks, (k) => SN.camelot(k)) : []), [lib]);
  const generated = useMemo(() => melbourneStamp(lib?.generated, (x) => SN.format.time(x)), [lib]);
  // The API did not answer: the crate is the copy saved on this device, labelled stale with when it was saved.
  const savedCopyAt = lib?._savedCopyAt ?? null;
  usePageHeader({ lead: 'Library', title: 'Melbourne crate', current: 'library', updatedAt: generated ?? undefined });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia(STACK_BREAKPOINT_QUERY);
    const onChange = (e: MediaQueryListEvent) => {
      setIsPhone(e.matches);
      setLimit(e.matches ? PHONE_FIRST_BATCH : FIRST_BATCH);
      setNewFrom(null);
    };
    mq.addEventListener?.('change', onChange);
    return () => { mq.removeEventListener?.('change', onChange); };
  }, []);

  useEffect(() => {
    if (query === filters.q) return;
    const t = window.setTimeout(() => {
      setFilters((f) => ({ ...f, q: query }));
      setLimit(firstBatch);
    }, 150);
    return () => { window.clearTimeout(t); };
  }, [query, filters.q, firstBatch]);

  useEffect(() => {
    lsSet(FILTERS_KEY, { filters, sort });
    const next = filtersToParams(filters);
    if (sort.key !== DEFAULT_SORT.key || sort.dir !== DEFAULT_SORT.dir) next.set('sort', `${sort.dir === 'descending' ? '-' : ''}${sort.key}`);
    const idleParam = idleToParam(idle);
    if (idleParam) next.set(IDLE_PARAM, idleParam);
    const focusParam = params.get('focus');
    if (focusParam) next.set('focus', focusParam);
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, sort, idle]);

  // See ADR-080: URL filter parameters override stored per-device filters
  useEffect(() => {
    if (!hasFilterParams(params)) return;
    const fromUrl = filtersFromParams(params);
    if (filtersToParams(fromUrl).toString() !== filtersToParams(filters).toString()) { setFilters(fromUrl); setQuery(fromUrl.q); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  useEffect(() => {
    if (params.get('focus') !== 'search') return;
    const sheet = window.matchMedia?.('(max-width: 1023.98px)').matches;
    if (sheet) setSheetOpen(true);
    const t = window.setTimeout(() => { searchRef.current?.focus(); searchRef.current?.select(); }, sheet ? 60 : 0);
    const next = new URLSearchParams(params);
    next.delete('focus');
    setParams(next, { replace: true });
    return () => { window.clearTimeout(t); };
  }, [params, setParams]);

  // Weeks since played are counted from today's date in Melbourne, fixed when the crate loads.
  const today = useMemo(() => melbourneToday(new Date()), [lib]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = useMemo(() => filterTracks(tracks, filters), [tracks, filters]);
  const idleCounts = useMemo(() => countIdleBands(filtered, today), [filtered, today]);
  const rows = useMemo(() => sortTracks(filterByIdle(filtered, idle, today), sort.key, sort.dir), [filtered, idle, today, sort]);
  const visible = rows.slice(0, limit);

  // Never hide the column a sort or filter is applied to (05-layout).
  const hiddenCols = useMemo(() => {
    const set = new Set<CrateColId>(hiddenColIds);
    set.delete('track');
    set.delete('flags');
    set.delete(sort.key);
    if (idle.length > 0) set.delete('idle');
    return set;
  }, [hiddenColIds, sort.key, idle.length]);
  const partProps = (id: CrateColId) => ({ 'data-part': id, hidden: hiddenCols.has(id) || undefined });

  useEffect(() => {
    if (activeId && !visible.some((t) => t.id === activeId)) {
      setActiveId(null);
    }
  }, [visible, activeId]);

  useEffect(() => {
    if (focusRow == null) return;
    document.querySelector<HTMLElement>(`[data-row="${focusRow}"]`)?.focus();
    setFocusRow(null);
  }, [focusRow, limit]);

  useEffect(() => {
    if (activeId) {
      document.querySelector<HTMLElement>(`tr[data-id="${activeId}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeId]);

  const changeFilters = useCallback((f: CrateFilters) => { setFilters(f); setQuery(f.q); setLimit(firstBatch); setNewFrom(null); }, [firstBatch]);
  const toggleIdle = (id: IdleBand, label: string) => {
    const on = !idle.includes(id);
    setIdle((cur) => (on ? [...cur, id] : cur.filter((b) => b !== id)));
    setLimit(firstBatch); setNewFrom(null);
    say(`Not played in ${label} ${on ? 'on' : 'off'}`);
  };
  const clearIdle = () => {
    setIdle([]); setLimit(firstBatch); setNewFrom(null);
    document.querySelector<HTMLButtonElement>('#idle-chips .sn-filter-chip')?.focus();
  };
  const onSort = (key: SortKey, label: string) => {
    const dir: SortDir = sort.key === key ? (sort.dir === 'ascending' ? 'descending' : 'ascending') : 'ascending';
    setSort({ key, dir });
    say(`Sorted by ${label}, ${dir}, then by artist`);
  };

  const addToSet = (t: LibraryTrack) => {
    const before = readDraft();
    const { draft, result } = addTrack(before, t);
    const name = before.name || 'Untitled set';
    if (result === 'exists') { toast(<>Already in <q>{name}</q></>); return; }
    writeDraft(draft);
    toast(<>Added <q>{t.a} – {t.t}</q> to <q>{name}</q></>, { label: 'Undo', run: () => writeDraft(before) });
  };

  const unified = useUnifiedTracks();
  const { targetTracks } = unified;
  // Match existing targets by id, then by artist and title (as TargetActionButton does, ADR-080).
  const isTarget = (t: LibraryTrack) => targetTracks.some((x) => x.id === t.id
    || (x.artist.toLowerCase() === t.a.toLowerCase() && x.title.toLowerCase() === t.t.toLowerCase()));
  const addTarget = async (t: LibraryTrack) => {
    const name = `${t.a} – ${t.t}`;
    if (isTarget(t)) { say(`${name} is already in target tracks`); return; }
    try {
      unified.setTrackAsTarget(t.id, 'medium');
    } catch {
      say(`Could not add ${name} to target tracks`);
      return;
    }
    let synced = false;
    try {
      const res = await fetch('/api/v1/target-tracks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: t.t, artist: t.a, priority: 'medium', is_active: true,
          search_terms: [t.a, t.t, t.m].filter(Boolean), genres: t.g ? [t.g] : undefined,
        }),
      });
      synced = res.ok;
    } catch { synced = false; }
    say(synced ? `Added ${name} to target tracks` : `Added ${name} to target tracks on this device; it syncs when the API answers`);
  };
  const copyName = async (t: LibraryTrack) => {
    const name = `${t.a} – ${t.t}`;
    if (await copyText(name)) say(`${name} copied`);
    else toast(<>The browser refused to copy. Select the name in the row to copy it.</>);
  };

  // RAC-050, RAC-070, SUG-001, SUG-009: SongNodes.rowActions draws up to four icon actions with Tooltips
  // ("Add to set" first) and the rest in a kebab; one delegated handler on the tbody runs them.
  const draftName = readDraft().name || 'Untitled set';
  const crateRowActionsHtml = (t: LibraryTrack, i: number) => ROW_API().rowActions([
    { id: 'add', name: 'Add to set', icon: 'plus', tip: `Adds it to the end of ${draftName}.` },
    isTarget(t)
      ? { id: 'target', name: 'In target tracks', icon: 'star', state: 'done', tip: 'Already in your target tracks.' }
      : { id: 'target', name: 'Add to target tracks', icon: 'star', tip: 'Adds it to your target tracks.' },
    { id: 'open', name: 'Open track detail', icon: 'file-text', tip: 'Key, BPM, energy and sources for this track.' },
    { id: 'copy', name: 'Copy artist and title', icon: 'copy', menu: true },
    { id: 'artist', name: `Show only ${t.a}`, icon: 'user', menu: true },
  ], { row: `${t.a} – ${t.t}`, id: `ra-lib-${i}` });
  const tbodyRef = useRef<HTMLTableSectionElement>(null);
  const runRowAction = (act: string | null, id: string | null) => {
    const t = id ? visible.find((x) => x.id === id) : undefined;
    if (!t || !act) return;
    if (act === 'add') addToSet(t);
    else if (act === 'target') void addTarget(t);
    else if (act === 'open') void navigate(`/tracks/${encodeURIComponent(t.id)}`);
    else if (act === 'copy') void copyName(t);
    else if (act === 'artist') { changeFilters({ ...filters, q: t.a }); say(`Showing tracks by ${t.a}`); }
  };
  const runRowActionRef = useRef(runRowAction);
  useEffect(() => { runRowActionRef.current = runRowAction; });
  useEffect(() => {
    // Icon actions: one delegated listener on the tbody (the buttons are drawn by SongNodes.rowActions).
    const body = tbodyRef.current;
    const onClick = (e: MouseEvent) => {
      const btn = e.target instanceof Element ? e.target.closest('.sn-sugact__btn[data-act]') : null;
      if (!btn || btn.getAttribute('aria-disabled') === 'true' || btn.getAttribute('data-state') === 'done') return;
      runRowActionRef.current(btn.getAttribute('data-act'), btn.closest('tr[data-id]')?.getAttribute('data-id') ?? null);
    };
    body?.addEventListener('click', onClick);
    const api = ROW_API();
    api.suggestionTips();
    api.infoTips();
    api.rowMenus((act, _item, kebab) => {
      const tr = kebab?.closest('tr[data-id]');
      if (tr && tbodyRef.current?.contains(tr)) runRowActionRef.current(act, tr.getAttribute('data-id'));
    });
    return () => { body?.removeEventListener('click', onClick); };
  }, []);

  const { boxProps, announcement } = useTableKeyboardNav({
    rowIds: visible.map((t) => t.id),
    activeId,
    onActiveChange: setActiveId,
    // DataTable keyboard table: Enter opens the active track, T adds it to target tracks, A adds it to the set.
    onOpen: (id) => { runRowActionRef.current('open', id); },
    shortcuts: {
      t: (id) => { runRowActionRef.current('target', id); },
      a: (id) => {
        const t = visible.find((x) => x.id === id);
        if (t) addToSet(t);
      },
      ' ': (id) => {
        document.querySelector<HTMLButtonElement>(`tr[data-id="${id}"] .sn-mini-preview__btn:not(:disabled)`)?.click();
      }
    },
    describe: (id) => {
      const t = visible.find((x) => x.id === id);
      return t ? `${t.a} – ${t.t}` : '';
    }
  });

  boxProps['aria-keyshortcuts'] = 'J K ArrowDown ArrowUp Enter T A Space';

  const buildFromCrate = () => {
    const p = filtersToParams(filters);
    p.set('pool', 'crate');
    void navigate(`/sets?${p.toString()}`);
  };

  const keyed = tracks.filter((t) => t.k && t.bpm).length;
  const review = tracks.filter((t) => t.rev).length;
  const lastRun = lib?.runs?.[lib.runs.length - 1];
  const weekAgo = lib ? new Date((generated ?? new Date()).getTime() - 7 * 86400000) : null;
  const thisWeek = weekAgo ? tracks.filter((t) => { const d = melbourneStamp(t.last, (x) => SN.format.time(x)); return d && d >= weekAgo; }) : [];
  const weekShows = new Set(thisWeek.flatMap((t) => t.src)).size;
  const highRot = tracks.filter((t) => t.rot === 1).length, stdRot = tracks.filter((t) => t.rot === 2).length, vault = tracks.filter((t) => t.rot === 3).length;
  const firstPlay = tracks.reduce<string | null>((a, t) => (t.first && (!a || t.first < a) ? t.first : a), null);
  const historyDays = firstPlay && lib?.ledger_updated ? Math.round((Date.parse(lib.ledger_updated) - Date.parse(firstPlay)) / 86400000) : null;
  const showBanner = !!lib && tracks.length > 0 && keyed < tracks.length * 0.5 && bannerGone !== keyed;
  const nActive = activeFilterCount(filters);

  const rotationNote = (
    <details className="sn-disclosure">
      <summary><span className="sn-disclosure__chev"><SnIcon name="chevron-right" size={16} /></span>How rotation is worked out</summary>
      <div className="sn-disclosure__body">
        <p>High rotation and Vault are worked out by the weekly run from the library’s own play data.</p>
        <p>High: heard on 2 or more different shows in the run window, or on the ARIA Club Chart for 4 weeks or fewer. Everything else heard is Standard. This run: {SN.format.count(highRot)} High, {SN.format.count(stdRot)} Standard.</p>
        <p>Vault: learned once there are 8 weeks of plays{historyDays != null ? ` (${SN.format.count(historyDays)} days so far)` : ''}, so {vault ? `${SN.format.count(vault)} tracks are` : 'no track is'} in the Vault yet.</p>
      </div>
    </details>
  );

  const hidden = tracks.length - rows.length;
  const activeFilterTags = [
    ...filters.pillar.map((p) => ({ key: `pillar-${p}`, label: `Pillar: ${pillarLabel(p)}` })),
    ...filters.tier.map((t) => ({ key: `tier-${t}`, label: `Energy: ${TIER_LABEL[t]}` })),
    ...(filters.rot.join() !== DEFAULT_FILTERS.rot.join() ? [{ key: 'rot', label: filters.rot.length ? `Rotation: ${filters.rot.map((r) => ROT[r]).join(', ')}` : 'Any rotation' }] : []),
    ...(filters.src ? [{ key: 'src', label: `Heard on: ${sourceName(filters.src)}` }] : []),
    ...filters.tags.map((t) => ({ key: `tag-${t}`, label: t })),
    ...(filters.key ? [{ key: 'key', label: 'Has key and BPM' }] : []),
    ...(filters.rev ? [{ key: 'rev', label: 'Needs an energy check' }] : []),
    ...(filters.multi ? [{ key: 'multi', label: 'Played on 2+ shows' }] : []),
    ...(filters.q ? [{ key: 'q', label: `Search: “${filters.q}”` }] : []),
    ...(idle.length ? [{ key: 'idle', label: idleFilterLabel(idle) }] : []),
  ];
  const hiddenBy = [
    ...filters.pillar.map((p) => `Pillar: ${pillarLabel(p)}`),
    ...filters.tier.map((t) => `Energy ${t === 'low' ? '1–4' : t === 'building' ? '5–7' : '8–10'}`),
    filters.q ? `search “${filters.q}”` : null,
    idle.length ? idleFilterLabel(idle) : null,
  ].filter(Boolean).join(' and ');

  const renderCell = (c: CrateColDef, t: LibraryTrack, name: string) => {
    switch (c.id) {
      case 'e': return <td key={c.id} {...partProps(c.id)} data-label={c.label}><EnergyBar value={t.e} /></td>;
      case 'track': return <td key={c.id} {...partProps(c.id)} className="sn-data-table__track"><TrackCell t={t} flag={false} /></td>;
      // CFL-015, DATA-122: the row's flags sit in one Flags cell; the TrackCell carries none.
      case 'flags': return <td key={c.id} {...partProps(c.id)} className="sn-cflags-cell" data-label={c.label} dangerouslySetInnerHTML={{ __html: trackFlagsHtml(t, 'lib') }} />;
      case 'bpm': return <td key={c.id} {...partProps(c.id)} className="num" data-label={c.label}><Bpm value={t.bpm} /></td>;
      case 'k': return <td key={c.id} {...partProps(c.id)} data-label={c.label}><KeyBadge value={t.k} /></td>;
      case 'p': return <td key={c.id} {...partProps(c.id)} data-label={c.label}>{t.p ? <span className="sn-tag sn-category-tag">{pillarLabel(t.p)}</span> : <span className="sn-none">–</span>}</td>;
      case 'rot': return <td key={c.id} {...partProps(c.id)} data-label={c.label}><RotationTag rot={t.rot} /></td>;
      case 'src': return <td key={c.id} {...partProps(c.id)} className="num" data-label={c.label}><Heard t={t} /></td>;
      case 'last': return <td key={c.id} {...partProps(c.id)} className="num" data-label={c.label}><LastHeard d={t.last} /></td>;
      case 'idle': return <td key={c.id} {...partProps(c.id)} className="num" data-label={c.label}><IdleWeeks d={t.last} today={today} /></td>;
      case 'sources': return <td key={c.id} {...partProps(c.id)} data-label={c.label}><SourcesCell t={t} /></td>;
      case 'preview': return <td key={c.id} {...partProps(c.id)} className="sn-ml-preview" data-label={c.label}><LibraryRowPreview trackId={t.id} title={name} /></td>;
      default: return null;
    }
  };

  return (
    <main className="sn-page__main" id="main" tabIndex={-1}>
      <PageHeader
        mod="library"
        lead="Library"
        title="Melbourne crate"
        desc={lib ? <>{SN.format.count(tracks.length)} tracks heard on PBS, 3RRR and triple j, plus the ARIA Club Chart, with TIDAL and Beatport links.</> : 'Every track heard on PBS, 3RRR and triple j, plus the ARIA Club Chart.'}
        stampVerb={savedCopyAt ? 'Saved copy from' : 'Built'}
        stamp={savedCopyAt ?? generated}
        stampUnknown={!savedCopyAt && !generated && !!lib}
        staleAfterDays={savedCopyAt ? 0 : undefined}
        staleMessage={savedCopyAt ? 'The library API did not answer, so this is the last copy saved on this device. Reload the page to try again.' : undefined}
        actions={
          <>
            <button className="sn-btn sn-btn--quiet sn-page-header__secondary" type="button" onClick={() => setImportOpen(true)}>
              <SnIcon name="upload" />Import library
            </button>
            {/* See ADR-080: <=600px hides secondary button and moves action into More menu */}
            <div className="sn-page-header__narrow-only">
              <OverflowMenu label="More actions" heading="Library" items={[{ id: 'import', icon: 'upload', label: 'Import library' }]} onSelect={(id) => { if (id === 'import') setImportOpen(true); }} />
            </div>
            {tracks.length > 0 && (
              <button className="sn-btn sn-btn--primary" type="button" onClick={buildFromCrate} disabled={!lib}>
                <SnIcon name="list-music" />Build set from crate
              </button>
            )}
          </>
        }
      />

      <LibraryImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onReload={() => {
          setAttempt(a => a + 1);
        }}
      />

      {lib ? (
        <div className="sn-figure-tile-row" role="list" aria-label="Library at a glance">
          <div className="sn-figure-tile" role="listitem">
            <span className="sn-figure-tile__figure">{SN.format.count(tracks.length)}</span>
            <span className="sn-figure-tile__label">Tracks in the library</span>
            {lastRun ? <span className="sn-figure-tile__delta">+{SN.format.count(lastRun.added)} added last run</span> : null}
          </div>
          <div className="sn-figure-tile" role="listitem">
            <span className="sn-figure-tile__figure">{SN.format.count(thisWeek.length)}</span>
            <span className="sn-figure-tile__label">Heard this week</span>
            <span className="sn-figure-tile__delta">on {SN.format.count(weekShows)} {weekShows === 1 ? 'show' : 'shows'}</span>
          </div>
          <div className="sn-figure-tile" role="listitem">
            <span className="sn-figure-tile__figure">{SN.format.count(review)}</span>
            <span className="sn-figure-tile__label">Need an energy check</span>
            {review ? (
              <div className="sn-figure-tile__foot">
                <span className="sn-pill sn-status-pill" data-status="warn">To check</span>
                <Link className="sn-link sn-m-library" to={`/library?${filtersToParams({ ...filters, rev: true }).toString()}`}>Review</Link>
              </div>
            ) : null}
          </div>
          <div className="sn-figure-tile" role="listitem">
            <span className="sn-figure-tile__figure">{SN.format.percent(tracks.length ? keyed / tracks.length : 0)}</span>
            <span className="sn-figure-tile__label">Have key and BPM</span>
            <span className="sn-figure-tile__delta">{SN.format.count(keyed)} of {SN.format.count(tracks.length)}</span>
          </div>
        </div>
      ) : (
        <div className="sn-figure-tile-row" role="list" aria-label="Library at a glance" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div className="sn-figure-tile sn-figure-tile--skeleton" role="listitem" key={i}>
              <span className="sn-skel" style={{ ['--w' as string]: '64px', ['--h' as string]: '28px' }} />
              <span className="sn-skel" style={{ ['--w' as string]: '120px', ['--h' as string]: '12px' }} />
            </div>
          ))}
        </div>
      )}

      {showBanner ? (
        <div className="sn-banner" data-status="warn">
          <span className="sn-banner__icon"><SnIcon name="triangle-alert" /></span>
          <div className="sn-banner__body">
            <p className="sn-banner__content" id={bannerContentId}>
              <span className="sn-banner__title">Sets are shaped on energy alone.</span>{' '}
              {keyed === 0 ? 'None of the' : `Only ${SN.format.count(keyed)} of the`} {SN.format.count(tracks.length)} tracks {keyed === 0 ? 'has' : 'have'} a key and BPM yet.
              {bannerMore ? ' Key moves show as unknown. TIDAL and Deezer don’t supply key or BPM; they fill in once a key and BPM source is added to the weekly run.' : null}
            </p>
            <div className="sn-banner__actions">
              <button
                className="sn-btn sn-btn--sm"
                type="button"
                aria-expanded={bannerMore}
                aria-controls={bannerContentId}
                onClick={() => setBannerMore((m) => !m)}
              >
                {bannerMore ? 'Show less' : 'Show more'}
              </button>
            </div>
          </div>
          <button
            className="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-banner__dismiss"
            type="button"
            aria-label="Dismiss: key and BPM notice"
            onClick={() => { setBannerGone(keyed); lsSet(bannerKey('library'), keyed); document.querySelector<HTMLElement>('#main h1')?.focus(); }}
          >
            <SnIcon name="x" />
          </button>
        </div>
      ) : null}

      <div className="sn-page-library__body">
        <CrateFilterRail
          tracks={tracks}
          filters={filters}
          onChange={changeFilters}
          query={query}
          onQuery={setQuery}
          shown={rows.length}
          searchRef={searchRef}
          open={sheetOpen}
          setOpen={setSheetOpen}
          rotationNote={rotationNote}
        />
        <div className="sn-page-library__crate">
          {lib && tracks.length > 0 ? (
            <div className="sn-filter-chip-group" role="group" aria-labelledby="lg-idle" id="idle-chips">
              <div className="sn-filter-chip-group__head">
                <span className="sn-filter-chip-group__legend" id="lg-idle">Not played in</span>
                {idle.length ? (
                  <button className="sn-filter-chip-group__clear" type="button" aria-label={`Clear ${idle.length} not played in ${idle.length === 1 ? 'filter' : 'filters'}`} onClick={clearIdle}>Clear ({idle.length})</button>
                ) : null}
              </div>
              <ul className="sn-filter-chip-group__list">
                {IDLE_BANDS.map((b) => (
                  <li key={b.id}>
                    <button className="sn-chip sn-filter-chip" type="button" aria-pressed={idle.includes(b.id)} data-empty={idleCounts[b.id] === 0 ? '' : undefined} onClick={() => toggleIdle(b.id, b.label)}>
                      <span>{b.label}</span><span className="sn-filter-chip__count"><span className="sn-sr">, </span>{SN.format.count(idleCounts[b.id])}<span className="sn-sr"> tracks</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="sn-data-table sn-data-table--stack" ref={crateSlotRef}>
            <div className="sn-data-table__bar">
              <span className="sn-data-table__count" aria-live="polite">
                {lib ? `${SN.format.count(rows.length)} of ${SN.format.count(tracks.length)} tracks · showing ${SN.format.count(visible.length)}` : 'Loading the crate…'}
              </span>
              <div className="sn-data-table__bar-end" ref={viewsHostRef} />
            </div>
            <div className="sn-tablebox sn-data-table__box" {...boxProps}>
              <p className="sn-sr" aria-live="polite">{announcement}</p>
              <table className="sn-table" aria-busy={!lib && !error ? true : undefined}>
                <caption className="sn-sr">Crate, {SN.format.count(visible.length)} of {SN.format.count(rows.length)} matching tracks. Column headers with buttons are sortable.</caption>
                <thead>
                  <tr>
                    {CRATE_COLS.map((c) => {
                      const sortKey = c.sortKey;
                      if (sortKey) {
                        return (
                          <th key={c.id} {...partProps(c.id)} scope="col" className={c.num ? 'num' : undefined} data-sortable="" aria-sort={sort.key === sortKey ? sort.dir : undefined}>
                            <button type="button" onClick={() => onSort(sortKey, c.label)} disabled={!lib}>{c.label}</button>
                          </th>
                        );
                      }
                      if (c.id === 'preview') {
                        return <th key={c.id} {...partProps(c.id)} scope="col"><span className="sn-sr">{c.label}</span></th>;
                      }
                      return <th key={c.id} {...partProps(c.id)} scope="col" className={c.num ? 'num' : undefined}>{c.label}</th>;
                    })}
                    <th scope="col" className="sn-data-table__actions"><span className="sn-sr">Actions</span></th>
                  </tr>
                </thead>
                <tbody ref={tbodyRef}>
                  {error ? (
                    <tr className="sn-data-table__state">
                      <td colSpan={CRATE_COLS.length + 1}>
                        <section className="sn-error-state sn-error-state--panel" data-status="warn" role="alert" aria-labelledby="crate-err">
                          <div className="sn-error-state__icon"><SnIcon name="cloud-off" /></div>
                          <h3 className="sn-error-state__title" id="crate-err">The library file didn’t load</h3>
                          <div className="sn-error-state__text">The crate is republished by the weekly run. Your filters are kept.</div>
                          <p className="sn-error-state__retry">Retrying usually works within a minute.</p>
                          <div className="sn-error-state__actions"><button className="sn-btn" type="button" onClick={() => setAttempt((a) => a + 1)}>Try again</button></div>
                        </section>
                      </td>
                    </tr>
                  ) : !lib ? (
                    [0, 1, 2, 3, 4].map((i) => (
                      <tr className="sn-data-table__skel" aria-hidden="true" key={i}>
                        {CRATE_COLS.map((c) => (
                          c.id === 'track' ? (
                            <td key={c.id} {...partProps(c.id)} className="sn-data-table__track">
                              <span className="sn-loading-state__lines">
                                <span className="sn-skel" style={{ ['--w' as string]: '220px', ['--h' as string]: '12px' }} />
                                <span className="sn-skel" style={{ ['--w' as string]: '140px', ['--h' as string]: '10px' }} />
                              </span>
                            </td>
                          ) : (
                            <td key={c.id} {...partProps(c.id)}><span className="sn-skel" style={{ ['--w' as string]: c.id === 'e' ? '96px' : '40px', ['--h' as string]: '10px' }} /></td>
                          )
                        ))}
                        <td className="sn-data-table__actions" />
                      </tr>
                    ))
                  ) : tracks.length === 0 ? (
                    <tr className="sn-data-table__state">
                      <td colSpan={CRATE_COLS.length + 1}>
                        <EmptyState
                          icon="list-music"
                          title="The library has not been imported yet"
                          actions={<button className="sn-btn sn-btn--primary" type="button" onClick={() => setImportOpen(true)}><SnIcon name="upload" />Import library</button>}
                        >
                          Import the weekly library export to fill the crate.
                        </EmptyState>
                      </td>
                    </tr>
                  ) : visible.length === 0 ? (
                    <tr className="sn-data-table__state">
                      <td colSpan={CRATE_COLS.length + 1}>
                        <EmptyState
                          icon="funnel"
                          title="No tracks match these filters"
                          actions={nActive || filters.q || idle.length ? <button className="sn-btn" type="button" onClick={() => { changeFilters({ ...DEFAULT_FILTERS }); setIdle([]); }}>Clear filters</button> : undefined}
                          meta={activeFilterTags.length ? (
                            <div className="sn-row" style={{ justifyContent: 'center', flexWrap: 'wrap', gap: 'var(--space-1)' }}>
                              {activeFilterTags.map((tag) => (
                                <span key={tag.key} className="sn-tag sn-category-tag">{tag.label}</span>
                              ))}
                            </div>
                          ) : undefined}
                        >
                          {SN.format.count(hidden)} tracks are hidden{hiddenBy ? ` by ${hiddenBy}` : ' by the current filters'}.
                        </EmptyState>
                      </td>
                    </tr>
                  ) : (
                    visible.map((t, i) => {
                      const name = `${t.a} – ${t.t}`;
                      return (
                        <tr key={t.id} data-id={t.id} data-active={activeId === t.id ? '' : undefined} data-flag={t.rev ? '' : undefined} data-row={i} tabIndex={i >= firstBatch ? -1 : undefined} className={newFrom != null && i >= newFrom ? 'sn-show-more__new' : undefined}>
                          {CRATE_COLS.map((c) => renderCell(c, t, name))}
                          <td className="sn-data-table__actions" dangerouslySetInnerHTML={{ __html: crateRowActionsHtml(t, i) }} />
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {!lib && !error && slow ? <p className="sn-loading-state__msg" role="status">Loading the crate…</p> : null}
          </div>
          {lib && rows.length > 0 ? (
            <div className="sn-show-more">
              <span className="sn-show-more__count" role="status">Showing <b>{SN.format.count(visible.length)}</b> of <b>{SN.format.count(rows.length)}</b> tracks</span>
              {rows.length > visible.length ? (
                <div className="sn-show-more__actions">
                  <button className="sn-btn sn-btn--sm" type="button" onClick={() => { setFocusRow(limit); setNewFrom(limit); setLimit((l) => l + nextBatch); }}>
                    {rows.length - visible.length <= nextBatch ? `Show the last ${SN.format.count(rows.length - visible.length)}` : `Show ${SN.format.count(nextBatch)} more`}
                  </button>
                  {rows.length <= 2000 && rows.length - visible.length > nextBatch ? (
                    <button className="sn-btn sn-btn--sm sn-btn--quiet" type="button" onClick={() => { setFocusRow(limit); setNewFrom(limit); setLimit(rows.length); }}>Show all {SN.format.count(rows.length)}</button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
      <DiscoveryBanner tracks={rows} />
      <div className="sn-attribution body-s">Data from MusicBrainz (musicbrainz.org); tags CC BY-NC-SA 3.0</div>
      {liveNode}
      {region}
    </main>
  );
};

export default LibraryPage;
