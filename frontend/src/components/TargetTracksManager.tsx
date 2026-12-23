import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { useTargetSuggestions, type TargetSuggestion } from '../hooks/useTargetSuggestions';
import MusicServiceSearch from './MusicServiceSearch';
import { Plus, Upload, Download, Search, Trash2, Target, SearchX, Server, ChevronRight } from 'lucide-react';
import { SN } from '../lib/songnodes';
import { copyToClipboard } from '../lib/utils';
import { SegmentedControl, SelectField, OverflowMenu, StatusPill, ConfirmDialog, Dialog, EmptyPanel, LoadingPanel, showToast, Card, Title, Text } from './ds';
import { targetSearchStatus, isPendingSearch, type TargetSearchJobs } from './targetSearchStatus';
import type { SongNodesResp } from '../styles/design-system/index';
import './TargetTracksManager.css';

// SongNodes.rowActions, rowMenus and suggestionTips are in the design-system bundle but not in its SongNodesHelpers type (ADR-064 cast).
interface RowActionDef { id: string; name: string; icon?: string; tip?: string; menu?: boolean; danger?: boolean; state?: string }
interface RowApi {
  rowActions(list: RowActionDef[], o: { row?: string; id?: string }): string;
  rowMenus(onAct: (act: string | null, item: Element, kebab: Element | null) => void): void;
  suggestionTips(): void;
}
const ROW_API = (): RowApi => window.SongNodes as unknown as RowApi;
const domId = (v: string) => v.replace(/[^\w-]/g, '');
// The raw ID stays off the row (DATA-165) and is copied from More actions (WRT-071 "Copy <identifier>"); the result is
// announced in the polite Toast region (A11Y-195). Where the browser refuses the clipboard the Toast carries the ID.
const copyTargetId = async (trackId: string) => {
  const ok = await copyToClipboard(trackId);
  showToast(ok ? 'ID copied' : `Copy isn’t allowed in this browser. ID: ${trackId}`);
};

export interface TargetTrack {
  track_id?: string;
  title: string;
  artist: string;
  priority: 'high' | 'medium' | 'low';
  search_terms?: string[];
  genres?: string[];
  is_active: boolean;
  last_searched?: string;
  playlists_found?: number;
  adjacencies_found?: number;
  archived?: boolean;
  search_jobs?: TargetSearchJobs | null;
}

export type SuggestionRecord = TargetSuggestion & {
  mix?: string | null;
  version?: string | null;
};

export interface SuggestionDisplayItem {
  key: string;
  fingerprint: string;
  displayTitle: string;
  suggestion: TargetSuggestion;
  duplicateIds: string[];
}

// SUG-001, SUG-009: a suggestion card's actions are icon actions with Tooltips, add first and dismiss last.
const suggestionActionsHtml = (entry: SuggestionDisplayItem) => ROW_API().rowActions([
  { id: 'promote', name: 'Add to target tracks', icon: 'plus', tip: 'SongNodes starts hunting for it in tracklists.' },
  { id: 'dismiss', name: 'Dismiss', icon: 'x', tip: 'Hides this suggestion.' },
], { row: entry.displayTitle, id: `ra-sug-${domId(entry.key)}` });

function normalizeSuggestionText(value?: string | null): string {
  return (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function formatSuggestionDisplayTitle(item: SuggestionRecord): string {
  const rawTitle = item.title.trim();
  const mixDetail = (item.mix ?? item.version ?? '').trim();
  if (!mixDetail) return item.title;
  if (normalizeSuggestionText(rawTitle).includes(normalizeSuggestionText(mixDetail))) {
    return item.title;
  }
  const parenthesised = mixDetail.startsWith('(') && mixDetail.endsWith(')') ? mixDetail : `(${mixDetail})`;
  return `${rawTitle} ${parenthesised}`;
}

export function dedupeSuggestions(
  items: readonly SuggestionRecord[],
  hiddenFingerprints?: ReadonlySet<string>,
): SuggestionDisplayItem[] {
  const byFingerprint = new Map<string, SuggestionDisplayItem>();
  const usedKeys = new Set<string>();

  for (const item of items) {
    const displayTitle = formatSuggestionDisplayTitle(item);
    const artistNorm = normalizeSuggestionText(item.artist);
    const titleNorm = normalizeSuggestionText(displayTitle);
    const fingerprint = `${artistNorm}\u0000${titleNorm}`;
    if (hiddenFingerprints?.has(fingerprint)) continue;

    const existing = byFingerprint.get(fingerprint);
    if (existing) {
      if (item.id && !existing.duplicateIds.includes(item.id)) {
        existing.duplicateIds.push(item.id);
      }
      continue;
    }

    const preferredKey = item.id || item.source_track_id || `${artistNorm}::${titleNorm}`;
    if (usedKeys.has(preferredKey)) continue;
    usedKeys.add(preferredKey);

    byFingerprint.set(fingerprint, {
      key: preferredKey,
      fingerprint,
      displayTitle,
      suggestion: item,
      duplicateIds: item.id ? [item.id] : [],
    });
  }

  return Array.from(byFingerprint.values());
}

const SEARCH_POLL_MS = 10_000;

// See ADR-090: target queue uses numbered Pagination pages (ShowMore card)
const PAGE_SIZE = 50;

export function pageItems(current: number, count: number): (number | null)[] {
  const keep = [...new Set([0, count - 1, current - 1, current, current + 1])].filter((i) => i >= 0 && i < count).sort((a, b) => a - b);
  const out: (number | null)[] = [];
  keep.forEach((i, n) => {
    if (n > 0 && i - keep[n - 1] > 1) out.push(null);
    out.push(i);
  });
  return out;
}

interface TargetTracksManagerProps {
  embedded?: boolean;
  filterStatus?: 'all' | 'pending' | 'failed' | 'active';
}

const TargetTracksManager: React.FC<TargetTracksManagerProps> = ({ embedded = false, filterStatus = 'all' }) => {
  const { suggestions, promoteSuggestion, dismissSuggestion } = useTargetSuggestions();

  const [tracks, setTracks] = useState<TargetTrack[]>([]);
  const [loading, setLoading] = useState(true);
  // RSP-060: a reload after the person's own change keeps the list on screen as a stale slot instead of blanking it.
  const [reloading, setReloading] = useState(false);
  const listSlotRef = useRef<HTMLDivElement>(null);
  const tracksOnScreenRef = useRef(0);
  useEffect(() => { tracksOnScreenRef.current = tracks.length; }, [tracks.length]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPriority, setSelectedPriority] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingTrack, setEditingTrack] = useState<TargetTrack | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [selectedTracks, setSelectedTracks] = useState<Set<string>>(new Set());
  const [importData, setImportData] = useState('');
  const [activeTab, setActiveTab] = useState<'manage' | 'search'>('manage');
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [hiddenSuggestionFingerprints, setHiddenSuggestionFingerprints] = useState<Set<string>>(() => new Set());

  const [formData, setFormData] = useState<Partial<TargetTrack>>({
    title: '',
    artist: '',
    priority: 'medium',
    genres: [],
    search_terms: [],
    is_active: true
  });

  const [newGenre, setNewGenre] = useState('');
  const [newSearchTerm, setNewSearchTerm] = useState('');

  useEffect(() => {
    void loadTracks();
  }, []);

  // See ADR-090: poll quietly only while any search job is queued or running
  const searching = tracks.some((t) => ['queued', 'running'].includes(targetSearchStatus(t).kind));
  useEffect(() => {
    if (!searching) return undefined;
    const timer = window.setInterval(() => { void loadTracks({ quiet: true }); }, SEARCH_POLL_MS);
    return () => window.clearInterval(timer);
  }, [searching]);

  const loadTracks = async ({ quiet = false } = {}) => {
    try {
      if (!quiet) {
        if (tracksOnScreenRef.current > 0) setReloading(true);
        else setLoading(true);
      }
      const response = await api.get('/target-tracks');
      setTracks(Array.isArray(response.data) ? response.data : []);
      setLoadFailed(false);
      setLoadError(null);
    } catch (error) {
      setLoadFailed(true);
      setLoadError(error instanceof Error && error.message ? error.message : 'The request did not complete.');
      console.error('Error loading tracks:', error);
      setTracks([]);
    } finally {
      setLoading(false);
      setReloading(false);
    }
  };

  useEffect(() => {
    const resp = (window.SongNodes as unknown as { resp?: SongNodesResp } | undefined)?.resp;
    resp?.stale(listSlotRef.current, reloading);
  }, [reloading]);

  const showNotification = (type: 'success' | 'error', message: string) => {
    if (type === 'success') {
      setNotification(null);
      showToast(message);
    } else {
      setNotification({ type, message });
    }
  };

  const handleAddTrack = () => {
    setFormData({
      title: '',
      artist: '',
      priority: 'medium',
      genres: [],
      search_terms: [],
      is_active: true
    });
    setNewGenre('');
    setNewSearchTerm('');
    setEditingTrack(null);
    setIsAddModalOpen(true);
  };

  const handleEditTrack = (track: TargetTrack) => {
    setFormData(track);
    setNewGenre('');
    setNewSearchTerm('');
    setEditingTrack(track);
    setIsAddModalOpen(true);
  };

  const [pendingDelete, setPendingDelete] = useState<{ ids: string[]; label: string; bulk?: boolean } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteTrack = async (trackId: string) => {
    try {
      await api.delete(`/target-tracks/${trackId}`);
      showNotification('success', 'Target track deleted');
      void loadTracks();
    } catch (error) {
      showNotification('error', 'Couldn’t delete the target track.');
      console.error('Error deleting track:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (editingTrack) {
        await api.put(`/target-tracks/${editingTrack.track_id}`, formData);
        showNotification('success', 'Target track saved');
      } else {
        await api.post('/target-tracks', formData);
        showNotification('success', 'Target track added');
      }
      setIsAddModalOpen(false);
      void loadTracks();
    } catch (error) {
      showNotification('error', 'Couldn’t save the target track.');
      console.error('Error saving track:', error);
    }
  };

  const handleArchiveTrack = async (trackId: string, archived: boolean) => {
    try {
      await api.put(`/target-tracks/${trackId}`, { archived });
      showNotification('success', `Target track ${archived ? 'archived' : 'restored'}`);
      void loadTracks();
    } catch (error) {
      showNotification('error', `Couldn’t ${archived ? 'archive' : 'restore'} the target track.`);
      console.error('Error archiving track:', error);
    }
  };

  const handleSearchNow = async (trackId: string) => {
    try {
      await api.post(`/target-tracks/${trackId}/search`);
      showNotification('success', 'Search started');
      void loadTracks();
    } catch (error) {
      showNotification('error', 'Couldn’t start the search.');
      console.error('Error triggering search:', error);
    }
  };

  const handleSetActive = async (track: TargetTrack, active: boolean) => {
    if (!track.track_id) return;
    try {
      await api.put(`/target-tracks/${track.track_id}`, { ...track, is_active: active });
      showNotification('success', active ? 'Search resumed' : 'Search paused');
      void loadTracks();
    } catch (error) {
      showNotification('error', `Couldn’t ${active ? 'resume' : 'pause'} the search.`);
      console.error('Error updating track:', error);
    }
  };

  const handleExportTracks = () => {
    const exportData = tracks.map(track => ({
      title: track.title,
      artist: track.artist,
      priority: track.priority,
      genres: track.genres || [],
      search_terms: track.search_terms || [],
      is_active: track.is_active
    }));

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = `target_tracks_${new Date().toISOString().split('T')[0]}.json`;

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    showNotification('success', 'Target tracks exported');
  };

  const handleImportTracks = async () => {
    try {
      const parsedData = JSON.parse(importData);
      if (!Array.isArray(parsedData)) {
        throw new Error('Invalid format: Expected array of tracks');
      }

      let successCount = 0;
      let errorCount = 0;

      for (const track of parsedData) {
        try {
          await api.post('/target-tracks', track);
          successCount++;
        } catch (error) {
          errorCount++;
          console.error('Failed to import track:', track, error);
        }
      }

      setIsImportModalOpen(false);
      setImportData('');
      void loadTracks();
      showNotification('success', `Imported ${successCount} tracks${errorCount > 0 ? `, ${errorCount} failed` : ''}`);
    } catch (error) {
      showNotification('error', 'That isn’t a JSON array of tracks.');
      console.error('Import error:', error);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedTracks.size === 0) return;

    let successCount = 0;
    let errorCount = 0;

    for (const trackId of selectedTracks) {
      try {
        await api.delete(`/target-tracks/${trackId}`);
        successCount++;
      } catch (error) {
        errorCount++;
        console.error('Failed to delete track:', trackId, error);
      }
    }

    setSelectedTracks(new Set());
    void loadTracks();
    showNotification('success', `Deleted ${successCount} tracks${errorCount > 0 ? `, ${errorCount} failed` : ''}`);
  };

  const handleBulkActivate = async (activate: boolean) => {
    if (selectedTracks.size === 0) return;

    let successCount = 0;
    let errorCount = 0;

    for (const trackId of selectedTracks) {
      try {
        const track = tracks.find(t => t.track_id === trackId);
        if (track) {
          await api.put(`/target-tracks/${trackId}`, { ...track, is_active: activate });
          successCount++;
        }
      } catch (error) {
        errorCount++;
        console.error('Failed to update track:', trackId, error);
      }
    }

    setSelectedTracks(new Set());
    void loadTracks();
    showNotification('success', `${activate ? 'Activated' : 'Deactivated'} ${successCount} tracks${errorCount > 0 ? `, ${errorCount} failed` : ''}`);
  };

  const toggleTrackSelection = (trackId: string) => {
    const newSelected = new Set(selectedTracks);
    if (newSelected.has(trackId)) {
      newSelected.delete(trackId);
    } else {
      newSelected.add(trackId);
    }
    setSelectedTracks(newSelected);
  };

  const selectAllTracks = () => {
    setSelectedTracks(new Set(filteredTracks.flatMap(t => (t.track_id ? [t.track_id] : []))));
  };

  const clearSelection = () => {
    setSelectedTracks(new Set());
  };

  const handleAddFromMusicService = async (musicTracks: { title: string; artist: string }[]) => {
    let successCount = 0;
    let errorCount = 0;

    for (const track of musicTracks) {
      try {
        await api.post('/target-tracks', {
          title: track.title,
          artist: track.artist,
          priority: 'medium',
          genres: [],
          is_active: true
        });
        successCount++;
      } catch (error) {
        errorCount++;
        console.error('Failed to add track from music service:', track, error);
      }
    }

    void loadTracks();
    showNotification('success', `Added ${successCount} track${successCount !== 1 ? 's' : ''} to targets${errorCount > 0 ? `, ${errorCount} failed` : ''}`);
    setActiveTab('manage');
  };

  const addGenre = () => {
    if (newGenre.trim() && !formData.genres?.includes(newGenre.trim())) {
      setFormData({
        ...formData,
        genres: [...(formData.genres || []), newGenre.trim()]
      });
      setNewGenre('');
    }
  };

  const removeGenre = (genre: string) => {
    setFormData({
      ...formData,
      genres: formData.genres?.filter(g => g !== genre) || []
    });
  };

  const addSearchTerm = () => {
    if (newSearchTerm.trim() && !formData.search_terms?.includes(newSearchTerm.trim())) {
      setFormData({
        ...formData,
        search_terms: [...(formData.search_terms || []), newSearchTerm.trim()]
      });
      setNewSearchTerm('');
    }
  };

  const removeSearchTerm = (term: string) => {
    setFormData({
      ...formData,
      search_terms: formData.search_terms?.filter(t => t !== term) || []
    });
  };

  const filteredTracks = tracks?.filter(track => {
    if (!showArchived && track.archived) {
      return false;
    }

    if (filterStatus === 'pending' && !isPendingSearch(track)) return false;
    if (filterStatus === 'failed' && track.is_active) return false;
    if (filterStatus === 'active' && !track.is_active) return false;

    const query = searchQuery.toLowerCase();
    const title = track.title?.toLowerCase() || '';
    const artist = track.artist?.toLowerCase() || '';
    const matchesSearch = !searchQuery ||
      title.includes(query) ||
      artist.includes(query);

    const matchesPriority = selectedPriority === 'all' || track.priority === selectedPriority;

    return matchesSearch && matchesPriority;
  }) || [];

  // See ADR-090: reset to page 1 on filter change; clamp to last page on shrink
  useEffect(() => { setPage(0); }, [searchQuery, selectedPriority, showArchived, filterStatus]);
  const pageCount = Math.max(1, Math.ceil(filteredTracks.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const pageTracks = filteredTracks.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const visibleSuggestions = dedupeSuggestions(suggestions ?? [], hiddenSuggestionFingerprints);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    if (!pendingDelete.bulk) {
      await handleDeleteTrack(pendingDelete.ids[0]);
    } else {
      await handleBulkDelete();
    }
    setDeleting(false);
    setPendingDelete(null);
  };

  const priorityPill = (priority: 'high' | 'medium' | 'low') => {
    const label = priority === 'high' ? 'High priority' : priority === 'medium' ? 'Medium priority' : 'Low priority';
    const status = priority === 'high' ? 'bad' : priority === 'medium' ? 'warn' : 'ok';
    return <StatusPill raw={status} label={label} />;
  };

  const hideSuggestionFingerprint = (fingerprint: string) => {
    setHiddenSuggestionFingerprints((prev) => {
      const next = new Set(prev);
      next.add(fingerprint);
      return next;
    });
  };

  const handleDismissSuggestion = (entry: SuggestionDisplayItem) => {
    hideSuggestionFingerprint(entry.fingerprint);
    if (entry.duplicateIds.length > 0) {
      for (const id of entry.duplicateIds) {
        dismissSuggestion(id);
      }
    }
  };

  const handlePromoteSuggestion = async (entry: SuggestionDisplayItem) => {
    try {
      await promoteSuggestion(entry.suggestion);
      hideSuggestionFingerprint(entry.fingerprint);
      showToast(`Added ${entry.displayTitle} to targets`);
      void loadTracks();
    } catch {
      showToast('Could not add the target');
    }
  };

  // RAC-050, SUG-001: target track rows and suggestion cards draw their actions with SongNodes.rowActions
  // (icon actions with Tooltips, the rest in a kebab); one delegated listener runs them.
  const targetRowActionsHtml = (track: TargetTrack, id: string, name: string) => {
    const search = targetSearchStatus(track);
    const inFlight = search.kind === 'queued' || search.kind === 'running';
    return ROW_API().rowActions([
      { id: 'edit', name: 'Edit…', icon: 'pencil', tip: 'Opens its priority, genres and search terms.' },
      inFlight
        ? { id: 'search', name: 'Search now', icon: 'search', state: 'unavailable', tip: 'A search for this track is already queued or running.' }
        : { id: 'search', name: search.retry ? 'Retry search' : 'Search now', icon: search.retry ? 'refresh-cw' : 'search', tip: 'Looks for this track in tracklists now.' },
      track.is_active
        ? { id: 'pause', name: 'Pause', icon: 'pause', tip: 'Stops searching for this track until you resume it.' }
        : { id: 'resume', name: 'Resume', icon: 'play', tip: 'Starts searching for this track again.' },
      track.archived
        ? { id: 'archive', name: 'Restore from archive', icon: 'archive-restore', tip: 'Brings it back to the active list.' }
        : { id: 'archive', name: 'Archive', icon: 'archive', tip: 'Moves it out of the active list; you can restore it.' },
      ...(track.track_id ? [{ id: 'copy-id', name: 'Copy ID', icon: 'copy', menu: true }] : []),
      { id: 'delete', name: 'Delete target track…', danger: true },
    ], { row: name, id: `ra-ttm-${domId(id)}` });
  };

  const runRowAction = (act: string | null, host: Element | null) => {
    if (!act || !host) return;
    const sugKey = host.getAttribute('data-sug-key');
    if (sugKey != null) {
      const entry = visibleSuggestions.find((e) => e.key === sugKey);
      if (!entry) return;
      if (act === 'promote') void handlePromoteSuggestion(entry);
      else if (act === 'dismiss') handleDismissSuggestion(entry);
      return;
    }
    const id = host.getAttribute('data-target-id');
    const track = pageTracks.find((t) => (t.track_id ?? `${t.artist}-${t.title}`) === id);
    if (!id || !track) return;
    if (act === 'edit') handleEditTrack(track);
    else if (act === 'search') void handleSearchNow(id);
    else if (act === 'pause' || act === 'resume') void handleSetActive(track, act === 'resume');
    else if (act === 'archive') void handleArchiveTrack(id, !track.archived);
    else if (act === 'copy-id' && track.track_id) void copyTargetId(track.track_id);
    else if (act === 'delete') setPendingDelete({ ids: [id], label: `${track.artist} – ${track.title}` });
  };
  const runRowActionRef = useRef(runRowAction);
  useEffect(() => { runRowActionRef.current = runRowAction; });
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    const onClick = (e: MouseEvent) => {
      const btn = e.target instanceof Element ? e.target.closest('.sn-sugact__btn[data-act]') : null;
      if (!btn || btn.getAttribute('aria-disabled') === 'true' || btn.getAttribute('data-state') === 'done') return;
      runRowActionRef.current(btn.getAttribute('data-act'), btn.closest('[data-target-id], [data-sug-key]'));
    };
    root?.addEventListener('click', onClick);
    const rowApi = ROW_API();
    rowApi.suggestionTips();
    rowApi.rowMenus((act, _item, kebab) => {
      const host = kebab?.closest('[data-target-id]') ?? null;
      if (host && rootRef.current?.contains(host)) runRowActionRef.current(act, host);
    });
    return () => { root?.removeEventListener('click', onClick); };
  }, []);

  return (
    <div className={`ttm ${embedded ? 'ttm--embedded' : ''}`} ref={rootRef}>
      {!embedded && activeTab === 'manage' && visibleSuggestions.length > 0 && (
        <section aria-labelledby="ttm-suggestions-title" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', minWidth: 0 }}>
          <Title size="title-m" as="h2" id="ttm-suggestions-title">Suggested for discovery</Title>
          <div style={{ display: 'flex', overflowX: 'auto', gap: 'var(--space-3)', paddingBottom: 'var(--space-2)', marginBottom: 'var(--space-4)' }}>
            {visibleSuggestions.map((entry) => {
              const s = entry.suggestion;
              return (
                <Card key={entry.key} style={{ flex: '0 0 var(--rail-w)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                    <Text variant="body-strong">{entry.displayTitle}</Text>
                    <Text variant="body-s" className="sn-muted">{s.artist}</Text>
                    {s.reason && (
                      <div style={{ marginTop: 'var(--space-2)' }}>
                        <StatusPill raw="info" label={s.reason} />
                      </div>
                    )}
                  </div>
                  <div
                    style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'auto' }}
                    data-sug-key={entry.key}
                    dangerouslySetInnerHTML={{ __html: suggestionActionsHtml(entry) }}
                  />
                </Card>
              );
            })}
          </div>
        </section>
      )}

      <div className="ttm__head">
        {loading ? (
          <span className="sn-skel" aria-hidden="true" style={{ width: '8rem', height: '0.875rem' }} />
        ) : loadFailed ? (
          <span aria-hidden="true" />
        ) : (
          <p className="body-s sn-muted">
            <span className="data-strong">{SN.format.count(filteredTracks.length)}</span> target {filteredTracks.length === 1 ? 'track' : 'tracks'}
          </p>
        )}
        <div className="ttm__actions">
          <button type="button" className="sn-btn sn-btn--sm" onClick={handleAddTrack}>
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            Add target track
          </button>
          <OverflowMenu
            small
            label="More target track actions"
            onSelect={(id) => {
              if (id === 'import') setIsImportModalOpen(true);
              else if (id === 'export') handleExportTracks();
            }}
            items={[
              { id: 'import', label: 'Import from JSON', icon: Upload },
              { id: 'export', label: 'Export as JSON', icon: Download, disabledReason: loading ? 'Wait for target tracks to load' : tracks.length ? undefined : 'Add a target track first' },
            ]}
          />
        </div>
      </div>

      {!embedded && (
        <SegmentedControl<'manage' | 'search'>
          label="Target tracks view"
          size="sm"
          className="ttm__view"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: 'manage', label: 'Your targets', icon: Target },
            { value: 'search', label: 'Find in services', icon: Search },
          ]}
        />
      )}

      {notification?.type === 'error' && (
        <p className="sn-inline-message sn-inline-message--boxed" data-status="bad" role="alert">{notification.message}</p>
      )}

      {activeTab === 'manage' && (
        <>
          <div className="ttm__filters">
            <input
              type="search"
              className="sn-input"
              placeholder="Search target tracks"
              aria-label="Search target tracks"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <SelectField
              label="Priority"
              inline
              className="sn-select-field__narrow"
              value={selectedPriority}
              onChange={(v) => {
                if (v === 'all' || v === 'high' || v === 'medium' || v === 'low') setSelectedPriority(v);
              }}
              options={[
                { value: 'all', label: 'All priorities' },
                { value: 'high', label: 'High priority' },
                { value: 'medium', label: 'Medium priority' },
                { value: 'low', label: 'Low priority' },
              ]}
            />
            <label className="sn-checkbox">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
              <span className="sn-checkbox__text"><span>Show archived</span></span>
            </label>
          </div>

          {selectedTracks.size > 0 ? (
            <div className="ttm__bulk" role="region" aria-label="Selected target tracks">
              <span role="status" className="data"><strong className="data-strong">{selectedTracks.size}</strong> selected</span>
              <button type="button" className="sn-btn sn-btn--sm" onClick={() => { void handleBulkActivate(true); }}>Turn on</button>
              <button type="button" className="sn-btn sn-btn--sm" onClick={() => { void handleBulkActivate(false); }}>Turn off</button>
              <button type="button" className="sn-btn sn-btn--sm sn-btn--danger-quiet" onClick={() => setPendingDelete({ ids: Array.from(selectedTracks), label: `${selectedTracks.size} target tracks`, bulk: true })}>
                <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                Delete…
              </button>
              <button type="button" className="sn-btn sn-btn--sm sn-btn--quiet" onClick={clearSelection}>Clear selection</button>
            </div>
          ) : !loading && !loadFailed && filteredTracks.length > 1 ? (
            <button type="button" className="sn-btn sn-btn--sm sn-btn--quiet ttm__selectall" onClick={selectAllTracks}>
              Select all <span className="data-strong">{filteredTracks.length}</span> tracks
            </button>
          ) : null}

          {loading ? (
            <LoadingPanel message="Loading target tracks…" rows={4} />
          ) : loadFailed ? (
            <section
              className={`sn-error-state${embedded ? ' sn-error-state--panel' : ''}`}
              data-status="bad"
              aria-labelledby="ttm-error-title"
            >
              <div className="sn-error-state__icon" aria-hidden="true">
                <Server size={20} strokeWidth={2} />
              </div>
              {embedded ? (
                <h3 className="sn-error-state__title" id="ttm-error-title">
                  SongNodes couldn’t load target tracks
                </h3>
              ) : (
                <h2 className="sn-error-state__title" id="ttm-error-title">
                  SongNodes couldn’t load target tracks
                </h2>
              )}
              <div className="sn-error-state__text">
                The target tracks service didn’t answer. Your saved target tracks are unaffected.
              </div>
              <p className="sn-error-state__retry">
                Try again in a few minutes.
              </p>
              <div className="sn-error-state__actions">
                <button type="button" className="sn-btn" onClick={() => { void loadTracks(); }}>
                  Try again
                </button>
              </div>
              {loadError ? (
                <details className="sn-disclosure" style={{ gridColumn: '1 / -1', marginTop: 'var(--space-2)' }}>
                  <summary>
                    <span className="sn-disclosure__chev" aria-hidden="true">
                      <ChevronRight size={16} strokeWidth={2} />
                    </span>
                    Technical details
                  </summary>
                  <div className="sn-disclosure__body">
                    <p className="sn-mono">{loadError}</p>
                  </div>
                </details>
              ) : null}
            </section>
          ) : filteredTracks.length === 0 ? (
            tracks.length === 0 ? (
              <EmptyPanel
                compact
                icon={Target}
                title="No target tracks yet"
                actions={<button type="button" className="sn-btn" onClick={handleAddTrack}>Add target track</button>}
              >
                Target tracks are the songs the scrapers look for in DJ playlists.
              </EmptyPanel>
            ) : (
              <EmptyPanel
                compact
                icon={SearchX}
                title="No target tracks match these filters"
                actions={<button type="button" className="sn-btn" onClick={() => { setSearchQuery(''); setSelectedPriority('all'); }}>Clear filters</button>}
              >
                None of the {tracks.length} target tracks match.
              </EmptyPanel>
            )
          ) : (
            <div ref={listSlotRef}>
            <ul className="ttm__list">
              {pageTracks.map((track) => {
                const id = track.track_id ?? `${track.artist}-${track.title}`;
                const name = `${track.artist} – ${track.title}`;
                const search = targetSearchStatus(track);
                return (
                  <li key={id} className="ttm__item" data-selected={selectedTracks.has(id) ? 'true' : undefined}>
                    <label className="sn-checkbox sn-checkbox--bare">
                      <input type="checkbox" checked={selectedTracks.has(id)} onChange={() => toggleTrackSelection(id)} aria-label={`Select ${name}`} />
                    </label>
                    <div className="ttm__main">
                      <div className="sn-track-cell">
                        <span className="sn-track-cell__title">
                          <span className="sn-track-cell__name" title={name}>
                            <span className="sn-track-cell__artist">{track.artist} –</span> {track.title}
                          </span>
                        </span>
                        <span className="sn-track-cell__meta">
                          <span className="data"><strong className="data-strong">{SN.format.count(track.adjacencies_found || 0)}</strong> transitions</span>
                        </span>
                      </div>
                      <div className="ttm__tags">
                        {priorityPill(track.priority)}
                        {!track.is_active && <StatusPill raw="info" label="Disabled" />}
                        {track.archived && <span className="sn-tag">Archived</span>}
                        {track.genres?.map((genre, idx) => <span key={idx} className="sn-tag">{genre}</span>)}
                      </div>
                      <div className="ttm__search">
                        <StatusPill status={search.status} label={search.label} />
                        {search.detail ? <span className="ttm__search-detail body-s" title={search.detail}>{search.detail}</span> : null}
                      </div>
                    </div>
                    <div className="ttm__row-actions" data-target-id={id} dangerouslySetInnerHTML={{ __html: targetRowActionsHtml(track, id, name) }} />
                  </li>
                );
              })}
            </ul>
            </div>
          )}
          {!loading && !loadFailed && pageCount > 1 ? (
            <div className="sn-show-more">
              <span className="sn-show-more__count" role="status">
                Targets <b>{SN.format.count(currentPage * PAGE_SIZE + 1)}–{SN.format.count(currentPage * PAGE_SIZE + pageTracks.length)}</b> of <b>{SN.format.count(filteredTracks.length)}</b>
              </span>
              <nav aria-label="Target track pages">
                <ul className="sn-show-more__pages">
                  <li>
                    <button type="button" className="sn-show-more__page" aria-label="Previous page" aria-disabled={currentPage === 0 ? true : undefined} onClick={() => { if (currentPage > 0) setPage(currentPage - 1); }}>‹</button>
                  </li>
                  {pageItems(currentPage, pageCount).map((i, n) => (i === null ? (
                    <li key={`gap-${n}`} className="sn-show-more__gap" aria-hidden="true">…</li>
                  ) : (
                    <li key={i}>
                      <button type="button" className="sn-show-more__page" aria-label={`Page ${i + 1}`} aria-current={i === currentPage ? 'page' : undefined} onClick={() => setPage(i)}>{SN.format.count(i + 1)}</button>
                    </li>
                  )))}
                  <li>
                    <button type="button" className="sn-show-more__page" aria-label="Next page" aria-disabled={currentPage === pageCount - 1 ? true : undefined} onClick={() => { if (currentPage < pageCount - 1) setPage(currentPage + 1); }}>›</button>
                  </li>
                </ul>
              </nav>
            </div>
          ) : null}
        </>
      )}

      {activeTab === 'search' && !embedded && (
        <MusicServiceSearch onAddToTargets={handleAddFromMusicService} />
      )}

      <Dialog
        open={isAddModalOpen}
        title={editingTrack ? 'Edit target track' : 'Add target track'}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleSubmit}
        footer={
          <>
            <button type="button" className="sn-btn" onClick={() => setIsAddModalOpen(false)}>Cancel</button>
            <button type="submit" className="sn-btn sn-btn--primary">{editingTrack ? 'Save target track' : 'Add target track'}</button>
          </>
        }
      >
        <div className="sn-field">
          <label htmlFor="ttm-title">Title</label>
          <input id="ttm-title" className="sn-input" type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} required />
        </div>
        <div className="sn-field">
          <label htmlFor="ttm-artist">Artist</label>
          <input id="ttm-artist" className="sn-input" type="text" value={formData.artist} onChange={(e) => setFormData({ ...formData, artist: e.target.value })} required />
        </div>
        <div className="sn-field">
          <label htmlFor="ttm-priority">Priority</label>
          <select
            id="ttm-priority"
            className="sn-input"
            value={formData.priority}
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'high' || v === 'medium' || v === 'low') setFormData({ ...formData, priority: v });
            }}
          >
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>
        </div>
        <div className="sn-field">
          <label htmlFor="ttm-genre">Genres</label>
          <div className="ttm__add">
            <input id="ttm-genre" className="sn-input" type="text" value={newGenre} onChange={(e) => setNewGenre(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addGenre(); } }} placeholder="House" />
            <button type="button" className="sn-btn sn-btn--sm" onClick={addGenre}>Add genre</button>
          </div>
          {formData.genres && formData.genres.length > 0 && (
            <div className="ttm__chips">
              {formData.genres.map((genre, idx) => (
                <span key={idx} className="sn-tag">
                  {genre}
                  <button type="button" className="sn-chip-input__remove" onClick={() => removeGenre(genre)} aria-label={`Remove genre ${genre}`}>×</button>
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="sn-field">
          <label htmlFor="ttm-term">Search terms</label>
          <div className="ttm__add">
            <input id="ttm-term" className="sn-input" type="text" value={newSearchTerm} onChange={(e) => setNewSearchTerm(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSearchTerm(); } }} placeholder="Extended mix" />
            <button type="button" className="sn-btn sn-btn--sm" onClick={addSearchTerm}>Add term</button>
          </div>
          {formData.search_terms && formData.search_terms.length > 0 && (
            <div className="ttm__chips">
              {formData.search_terms.map((term, idx) => (
                <span key={idx} className="sn-tag">
                  {term}
                  <button type="button" className="sn-chip-input__remove" onClick={() => removeSearchTerm(term)} aria-label={`Remove search term ${term}`}>×</button>
                </span>
              ))}
            </div>
          )}
        </div>
        <label className="sn-checkbox">
          <input type="checkbox" checked={formData.is_active} onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })} />
          <span className="sn-checkbox__text"><span>Search for this track</span></span>
        </label>
      </Dialog>

      <Dialog
        open={isImportModalOpen}
        title="Import target tracks"
        sub="Paste a JSON array with title, artist, priority, genres, search_terms and is_active."
        onClose={() => { setIsImportModalOpen(false); setImportData(''); }}
        footer={
          <>
            <button type="button" className="sn-btn" onClick={() => { setIsImportModalOpen(false); setImportData(''); }}>Cancel</button>
            <button type="button" className="sn-btn sn-btn--primary" onClick={() => { void handleImportTracks(); }} disabled={!importData.trim()}>Import tracks</button>
          </>
        }
      >
        <div className="sn-field">
          <label htmlFor="ttm-json">JSON</label>
          <textarea
            id="ttm-json"
            className="sn-input ttm__json"
            value={importData}
            onChange={(e) => setImportData(e.target.value)}
            placeholder={`[\n  { "title": "Glue", "artist": "Bicep", "priority": "medium" }\n]`}
            rows={10}
          />
        </div>
      </Dialog>

      <ConfirmDialog
        open={!!pendingDelete}
        title={pendingDelete?.bulk ? `Delete ${pendingDelete.ids.length} target tracks?` : `Delete “${pendingDelete?.label ?? ''}”?`}
        confirmLabel={pendingDelete?.bulk ? `Delete ${pendingDelete.ids.length} tracks` : 'Delete target track'}
        busy={deleting}
        busyLabel="Deleting…"
        onConfirm={() => { void confirmDelete(); }}
        onCancel={() => setPendingDelete(null)}
        facts={['Playlists and transitions already scraped stay in the graph.']}
      >
        The scrapers stop looking for {pendingDelete?.bulk ? 'these tracks' : 'this track'}. This can’t be undone; archive instead to pause it.
      </ConfirmDialog>
    </div>
  );
};

export default TargetTracksManager;
