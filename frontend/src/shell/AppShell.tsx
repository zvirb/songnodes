/**
 * App shell: AppHeader + NavDrawer + page outlet (design-system AppHeader, NavDrawer).
 * Markup and classes follow design-system/components/AppHeader and NavDrawer exactly.
 */
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { SN, SnIcon, MODULE_ROUTES, MOTION_CHOICES, moduleOf, type ModuleKey, type MotionChoice } from '../lib/songnodes';
import { SlidersHorizontal } from 'lucide-react';
import { LoadingPanel, OverflowMenu, ToastRegion, type OverflowItem } from '../components/ds';
import { CreditsFooter } from './CreditsFooter';
import { useFailedRuns, type FailedRuns } from '../hooks/useFailedRuns';
import { ensureNetworkListeners, installFetchObserver, useConnectionState, type ConnectionState } from './connection';

interface HeaderState {
  lead: string;
  title: string;
  current: ModuleKey | 'home' | 'preferences';
  updatedAt?: Date | string;
}

const HeaderCtx = createContext<(s: HeaderState) => void>(() => {});

/** Pages call this once to set the AppHeader title and the drawer's current row. */
export function usePageHeader(s: HeaderState) {
  const set = useContext(HeaderCtx);
  const key = `${s.lead}|${s.title}|${s.current}|${s.updatedAt ? String(s.updatedAt) : ''}`;
  useEffect(() => {
    set(s);
    document.title = s.current === 'home' ? 'SongNodes' : `${s.title} · ${s.lead} · SongNodes`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, set]);
}

const GROUPS: [string, ModuleKey[]][] = [
  ['Make', ['sets', 'paths']],
  ['Explore', ['graph', 'library', 'harmony']],
  ['Collect', ['sources']],
  ['System', ['pipeline', 'services']],
];

const HEADER_ACTIONS: OverflowItem[] = [
  { id: 'display', label: 'Display preferences', icon: SlidersHorizontal, group: 'View' },
];

/** More menu items: Display preferences, then the three Motion choices as menuitemradio, the current one checked (AppHeader card, NAV-237). */
export const headerMenuItems = (motion: MotionChoice): OverflowItem[] => [
  ...HEADER_ACTIONS,
  ...MOTION_CHOICES.map((m) => ({ id: `motion-${m.value}`, label: m.label, checked: motion === m.value, group: 'Motion' })),
];

const isApple = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * The Pipeline row's badge (design-system NavDrawer, States): an attention pill with status bad when scrape runs
 * failed in the last 24 hours, the missing-value dash when the jobs API cannot be reached, nothing otherwise.
 */
const FailedRunsBadge: React.FC<{ failed: FailedRuns }> = ({ failed }) => {
  if (failed.state === 'unknown') {
    return <span className="sn-nav-drawer__count">–<span className="sn-sr"> failed runs unknown, the jobs API did not answer</span></span>;
  }
  if (failed.state !== 'known' || failed.count === 0) return null;
  return (
    <span className="sn-pill" data-status="bad">
      {SN.format.count(failed.count)}
      <span className="sn-sr"> {failed.count === 1 ? 'scrape run' : 'scrape runs'} failed in the last 24 hours</span>
    </span>
  );
};

const NavDrawer: React.FC<{ open: boolean; onClose: () => void; current: HeaderState['current']; failedRuns: FailedRuns }> = ({ open, onClose, current, failedRuns }) => {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const focusables = () => Array.from(panel.querySelectorAll<HTMLElement>('a[href],button:not([disabled])'));
    (panel.querySelector<HTMLElement>('[aria-current="page"]') ?? focusables()[0])?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab') return;
      const f = focusables();
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    panel.addEventListener('keydown', onKey);
    return () => panel.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const row = (key: ModuleKey) => {
    const m = moduleOf(key);
    return (
      <li key={key}>
        <Link className={`sn-nav-drawer__item sn-m-${key}`} to={MODULE_ROUTES[key]} aria-current={current === key ? 'page' : undefined} onClick={onClose}>
          <SnIcon name={m.icon} size={20} />
          <span className="sn-nav-drawer__label">{m.label}</span>
          {key === 'pipeline' ? <FailedRunsBadge failed={failedRuns} /> : null}
        </Link>
      </li>
    );
  };

  return (
    <div className="sn-nav-drawer" id="sn-nav" data-open={open ? '' : undefined}>
      <div className="sn-nav-drawer__scrim" onClick={onClose} />
      <div className="sn-nav-drawer__panel" role="dialog" aria-modal="true" aria-label="Site navigation" ref={panelRef}>
        <div className="sn-nav-drawer__head">
          <span className="sn-nav-drawer__wordmark">SongNodes</span>
          <button className="sn-btn sn-btn--quiet sn-btn--icon" type="button" aria-label="Close navigation" onClick={onClose}>
            <SnIcon name="x" />
          </button>
        </div>
        <nav className="sn-nav-drawer__nav" aria-label="Main">
          <ul className="sn-nav-drawer__list">
            <li>
              <Link className="sn-nav-drawer__item" to="/" aria-current={current === 'home' ? 'page' : undefined} onClick={onClose}>
                <SnIcon name="house" size={20} />
                <span className="sn-nav-drawer__label">Home</span>
              </Link>
            </li>
          </ul>
          {GROUPS.map(([heading, keys], gi) => (
            <div className="sn-nav-drawer__group" key={heading}>
              <h2 className="sn-nav-drawer__heading" id={`sn-nav-g${gi}`}>{heading}</h2>
              <ul className="sn-nav-drawer__list" aria-labelledby={`sn-nav-g${gi}`}>{keys.map(row)}</ul>
            </div>
          ))}
        </nav>
        <div className="sn-nav-drawer__foot">
          <Link className="sn-nav-drawer__item" to="/settings#display" onClick={onClose} aria-current={current === 'preferences' ? 'page' : undefined}>
            <SnIcon name="sliders-horizontal" size={20} />
            <span className="sn-nav-drawer__label">Preferences</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

const CONNECTION_LABEL: Record<Exclude<ConnectionState, 'live'>, string> = {
  partial: 'SongNodes API unreachable',
  offline: 'Offline',
};

const SIGNED_OUT_PATHS = new Set(['/login']);

const SignedOutHeader: React.FC = () => (
  <header className="sn-app-header">
    <div className="sn-app-header__bar">
      <div className="sn-app-header__start">
        <span className="sn-app-header__wordmark">SongNodes</span>
      </div>
    </div>
  </header>
);

const AppHeader: React.FC<{ state: HeaderState; connection: ConnectionState; drawerOpen: boolean; onOpenDrawer: () => void; menuRef: React.RefObject<HTMLButtonElement | null> }> = ({ state, connection, drawerOpen, onOpenDrawer, menuRef }) => {
  const navigate = useNavigate();
  const [motion, setMotion] = useState<MotionChoice>(() => SN.prefs.get().motion);
  const [announce, setAnnounce] = useState('');
  const onMenu = (id: string) => {
    if (id === 'display') { navigate('/settings#display'); return; }
    const choice = MOTION_CHOICES.find((m) => `motion-${m.value}` === id);
    if (!choice) return;
    SN.prefs.setMotion(choice.value);
    setMotion(choice.value);
    setAnnounce(choice.announce);
  };
  // Settings and PreferencesPanel change motion too: follow html[data-motion] so the check stays on the current choice.
  useEffect(() => {
    const sync = () => setMotion(SN.prefs.get().motion);
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    return () => mo.disconnect();
  }, []);
  const stamp = state.updatedAt ? new Date(state.updatedAt) : null;
  return (
    <header className="sn-app-header">
      <div className="sn-app-header__bar">
        <div className="sn-app-header__start">
          <button ref={menuRef} className="sn-btn sn-btn--quiet sn-btn--icon" type="button" aria-expanded={drawerOpen} aria-controls="sn-nav" aria-label="Open navigation" onClick={onOpenDrawer}>
            <SnIcon name="menu" />
          </button>
          <span className="sn-app-header__wordmark">SongNodes</span>
        </div>
        <span className="sn-app-header__divider" aria-hidden="true" />
        <p className="sn-app-header__title"><span className="sn-lead">{state.lead}:</span> {state.title}</p>
        <div className="sn-app-header__end">
          {stamp ? (
            <span className="sn-app-header__stamp">
              <SnIcon name="clock" size={14} />
              <span className="sn-app-header__stamp-text">Updated </span>
              <time dateTime={stamp.toISOString()} title={`Updated ${SN.format.stamp(stamp)}`}>{SN.format.relative(stamp)}</time>
            </span>
          ) : null}
          {connection !== 'live' ? (
            <span
              className="sn-connection-status sn-app-header__conn"
              data-state={connection}
              role="status"
              title={CONNECTION_LABEL[connection]}
            >
              <span className="sn-app-header__conn-text">{CONNECTION_LABEL[connection]}</span>
            </span>
          ) : null}
          <button className="sn-btn sn-btn--sm sn-app-header__search" type="button" aria-keyshortcuts="Control+K Meta+K /" onClick={() => navigate('/library?focus=search')}>
            <SnIcon name="search" size={16} />
            <span className="sn-app-header__search-label">Search</span>
            <kbd aria-hidden="true">{isApple ? '⌘K' : 'Ctrl K'}</kbd>
          </button>
          <OverflowMenu small items={headerMenuItems(motion)} onSelect={onMenu} />
          <p className="sn-sr" role="status">{announce}</p>
        </div>
      </div>
    </header>
  );
};

/** Shell used by every page except the OAuth return page. */
export const AppShell: React.FC = () => {
  const [state, setState] = useState<HeaderState>({ lead: 'SongNodes', title: 'Home', current: 'home' });
  const connection = useConnectionState();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const failedRuns = useFailedRuns();
  const signedOut = SIGNED_OUT_PATHS.has(location.pathname);

  const set = useCallback((s: HeaderState) => setState(s), []);
  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    requestAnimationFrame(() => menuRef.current?.focus());
  }, []);

  useEffect(() => { setDrawerOpen(false); }, [location.pathname]);

  useLayoutEffect(() => {
    ensureNetworkListeners();
    return installFetchObserver();
  }, []);

  // Ctrl/⌘ K, and / outside text fields while Single-key shortcuts is on, jump to search (AppHeader contract, A11Y-079).
  useEffect(() => {
    if (signedOut) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !SN.prefs.singleKeyBlocked(e))) {
        e.preventDefault();
        navigate('/library?focus=search');
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navigate, signedOut]);

  const ctx = useMemo(() => set, [set]);

  return (
    <HeaderCtx.Provider value={ctx}>
      <a className="sn-skip" href="#main">Skip to content</a>
      <div className="sn-shell" inert={drawerOpen ? true : undefined}>
        {signedOut ? (
          <SignedOutHeader />
        ) : (
          <AppHeader state={state} connection={connection} drawerOpen={drawerOpen} onOpenDrawer={() => setDrawerOpen(true)} menuRef={menuRef} />
        )}
        <React.Suspense
          fallback={(
            <main className="sn-page__main" id="main" tabIndex={-1} aria-busy="true">
              <LoadingPanel message="Loading page…" />
            </main>
          )}
        >
          <Outlet />
        </React.Suspense>
        <CreditsFooter />
      </div>
      {signedOut ? null : <NavDrawer open={drawerOpen} onClose={closeDrawer} current={state.current} failedRuns={failedRuns} />}
      {/* One toast region for the whole app, mounted at start (design-system Toast). */}
      <ToastRegion />
    </HeaderCtx.Provider>
  );
};
