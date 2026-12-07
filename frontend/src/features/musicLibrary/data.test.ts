/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach, Mock } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
    readSavedSetsAsync,
    writeSavedSetsAsync,
    readSavedSets,
    writeSavedSets,
    SAVED_SETS_KEY,
    type SavedSet,
    loadLibrary,
    mapApiToLibraryTrack,
    countTracksNeedingReview,
    getReviewTracks,
    loadReviewQueue,
} from './data';
import LibraryPage from './LibraryPage';
import { ReviewQueuePage } from './ReviewQueuePage';

describe('loadLibrary', () => {
    beforeEach(() => {
        vi.stubGlobal('fetch', vi.fn());
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('maps missing fields to null correctly', () => {
        const row = {
            id: '123', a: 'Artist', t: 'Title'
        };
        const mapped = mapApiToLibraryTrack(row);
        expect(mapped.m).toBeNull();
        expect(mapped.rev).toBe(false);
        expect(mapped.tags).toEqual([]);
        expect(mapped.chart).toBeNull();
    });

    it('throws error on API failure without fallback', async () => {
        const fetchMock = fetch as Mock;
        fetchMock.mockRejectedValueOnce(new Error('Network Error'));

        await expect(loadLibrary(true)).rejects.toThrow('Network Error');
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledWith('/api/v1/library/search?limit=5000');
    });

    it('returns empty library when API returns empty array', async () => {
        const fetchMock = fetch as Mock;
        fetchMock.mockResolvedValueOnce({
            ok: true,
            json: async () => []
        });

        const lib = await loadLibrary(true);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledWith('/api/v1/library/search?limit=5000');
        expect(lib.tracks).toHaveLength(0);
        expect(lib.counts.tracks).toBe(0);
        expect(lib._source).toBe('backend');
    });

    it('uses API results when API returns tracks', async () => {
        const fetchMock = fetch as Mock;
        const apiTracks = [{ id: 'api-1', a: 'Api Artist', t: 'Api Track', m: null, d: 250, bpm: 128, k: '9A', e: 7, p: 'Techno', rot: 1, tags: [], src: [], first: null, last: null, g: null, lbl: null, sync: null, tidal: null, dz: null, bp: null, chart: null, rev: false, ovr: false, local: false }];
        fetchMock.mockResolvedValueOnce({
            ok: true,
            json: async () => apiTracks
        });

        const lib = await loadLibrary(true);
        expect(fetchMock).toHaveBeenCalledWith('/api/v1/library/search?limit=5000');
        expect(lib.tracks).toHaveLength(1);
        expect(lib.tracks[0].id).toBe('api-1');
    });
});

function buildTrackRow(index: number, rev: boolean, overrides: Record<string, unknown> = {}) {
    return {
        id: `trk-${index}`,
        a: `Artist ${index}`,
        t: `Track ${index}`,
        m: null,
        d: 240,
        bpm: 126,
        k: '8A',
        e: 7,
        p: 'House',
        rot: 2,
        tags: [],
        src: ['PBS_Elektrosophy'],
        first: '2026-11-01',
        last: '2026-12-01',
        g: 'House',
        lbl: null,
        sync: null,
        tidal: null,
        dz: null,
        bp: null,
        chart: null,
        rev,
        ovr: false,
        local: false,
        ...overrides,
    };
}

describe('Review queue and Library single source agreement (FP3)', () => {
    let fetchMock: Mock<typeof fetch>;

    beforeEach(() => {
        fetchMock = vi.fn<typeof fetch>();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('agrees on 38 flagged tracks between Library tile and Review queue and hides the empty state', async () => {
        const rows = Array.from({ length: 413 }, (_, i) => {
            const flagged = i < 38;
            if (!flagged) return buildTrackRow(i, false);
            if (i < 20) return buildTrackRow(i, true, { bpm: null });
            if (i < 30) return buildTrackRow(i, true, { bpm: 128, e: null });
            return buildTrackRow(i, true, { bpm: 130, e: 8 });
        });

        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => rows,
        } as Response);

        const lib = await loadLibrary(true);
        expect(countTracksNeedingReview(lib.tracks)).toBe(38);
        expect(getReviewTracks(lib.tracks).map((t) => t.id)).toEqual(
            (await loadReviewQueue()).map((item) => item.track_id)
        );

        const libRender = render(
            React.createElement(MemoryRouter, null, React.createElement(LibraryPage))
        );

        await waitFor(() => {
            const glance = screen.getByRole('list', { name: 'Library at a glance' });
            const reviewTile = within(glance).getByText('Need an energy check').closest('[role="listitem"]');
            if (!(reviewTile instanceof HTMLElement)) {
                throw new Error('Expected Need an energy check tile');
            }
            expect(within(reviewTile).getByText('38')).toBeTruthy();
            const reviewLink = within(reviewTile).getByRole('link', { name: 'Review' });
            expect(reviewLink.getAttribute('href')).toContain('checks=energy');
        });
        libRender.unmount();

        render(
            React.createElement(MemoryRouter, null, React.createElement(ReviewQueuePage))
        );

        await waitFor(() => {
            const allChip = screen.getByRole('button', { name: /All\s+38/i });
            expect(allChip).toBeTruthy();
        });

        expect(screen.getByRole('button', { name: /Missing BPM\s+20/i })).toBeTruthy();
        expect(screen.getByRole('button', { name: /Energy estimate\s+10/i })).toBeTruthy();
        expect(screen.getByRole('button', { name: /Needs check\s+8/i })).toBeTruthy();
        expect(screen.queryByText(/Review queue is clear/i)).toBeNull();
        expect(screen.queryByText(/All tracks have verified metadata/i)).toBeNull();

        const table = screen.getByRole('table', { name: 'Library review queue' });
        const bodyRows = table.querySelectorAll('tbody tr');
        expect(bodyRows).toHaveLength(38);
    });

    it('shows the empty-state sentence only when the one source has 0 flagged tracks', async () => {
        const rows = Array.from({ length: 10 }, (_, i) => buildTrackRow(i, false));
        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => rows,
        } as Response);

        const lib = await loadLibrary(true);
        expect(countTracksNeedingReview(lib.tracks)).toBe(0);
        expect(await loadReviewQueue()).toHaveLength(0);

        render(
            React.createElement(MemoryRouter, null, React.createElement(ReviewQueuePage))
        );

        await waitFor(() => {
            expect(screen.getByText('Review queue is clear')).toBeTruthy();
        });
        expect(screen.getByText(/All tracks have verified metadata\. The weekly run has no pending checks\./i)).toBeTruthy();
        expect(screen.getByRole('button', { name: /All\s+0/i })).toBeTruthy();
    });

    it('does not substitute constant defaults for missing energy, pillar, or rotation (DATA-165)', async () => {
        const rows = [
            buildTrackRow(1, true, { bpm: null, e: null, p: null, rot: null }),
        ];
        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => rows,
        } as Response);

        await loadLibrary(true);

        render(
            React.createElement(MemoryRouter, null, React.createElement(ReviewQueuePage))
        );

        await waitFor(() => {
            expect(screen.getByRole('table', { name: 'Library review queue' })).toBeTruthy();
        });

        const energyInput = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Energy for Artist 1 – Track 1' });
        expect(energyInput.value).toBe('');

        const pillarSelect = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Genre pillar for Artist 1 – Track 1' });
        expect(pillarSelect.value).toBe('');

        const rotationSelect = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Rotation for Artist 1 – Track 1' });
        expect(rotationSelect.value).toBe('');
    });
});

const serverRow = (id: number, name = 'New set', ids = ['h:aaa', 'h:bbb']) =>
    ({ id, name, description: '', tracks: ids.map((track_id, position) => ({ track_id, position })) });

describe('SavedSets', () => {
    let store: Record<string, string> = {};
    type FetchStub = (...args: unknown[]) => Promise<unknown>;
    let fetchStub: Mock<FetchStub> = vi.fn<FetchStub>();

    beforeEach(() => {
        store = {};
        vi.stubGlobal('localStorage', {
            getItem: (k: string) => store[k] || null,
            setItem: (k: string, v: string) => { store[k] = v; },
            clear: () => { store = {}; }
        });
        fetchStub = vi.fn<FetchStub>();
        vi.stubGlobal('fetch', fetchStub);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('can save, list after reload, delete, and handle an API error', async () => {
        const fetchMock = fetch as Mock;

        fetchMock.mockResolvedValueOnce({
            ok: true,
            json: async () => []
        });

        const initialSets = await readSavedSetsAsync();
        expect(initialSets.sets).toEqual([]);

        const newSet: SavedSet = {
            id: 'set-new123',
            name: 'My New Set',
            shape: 'peak',
            minutes: 60,
            mix: {},
            pool: 'crate',
            seed: 1,
            tracks: [{ id: 'track-123', tgt: 1 }],
            updated: '2023-01-01T00:00:00Z',
            created: '2023-01-01T00:00:00Z'
        };

        fetchMock.mockResolvedValueOnce({
            ok: true,
            json: async () => ({ id: 456 })
        });

        const savedSets = await writeSavedSetsAsync([newSet]);

        expect(fetchMock).toHaveBeenCalledWith('/api/v1/library/sets/0', expect.objectContaining({ method: 'PUT' }));
        expect(savedSets[0].id).toBe('456');
        expect(newSet.id).toBe('set-new123');

        expect(readSavedSets()).toHaveLength(1);
        expect(readSavedSets()[0].id).toBe('456');

        fetchMock.mockResolvedValueOnce({
            ok: true,
            json: async () => [{ id: 456, name: 'My New Set', tracks: [{ track_id: 'track-123' }] }]
        });

        const loaded = await readSavedSetsAsync();
        expect(loaded.sets).toHaveLength(1);
        expect(loaded.sets[0].id).toBe('456');
        expect(loaded.sets[0].tracks[0].id).toBe('track-123');
        expect(loaded.source).toBe('server');

        fetchMock.mockResolvedValueOnce({
            ok: true
        });

        await writeSavedSetsAsync([]);
        expect(fetchMock).toHaveBeenCalledWith('/api/v1/library/sets/456', expect.objectContaining({ method: 'DELETE' }));

        fetchMock.mockRejectedValueOnce(new Error('Network Error'));
        await writeSavedSetsAsync([{ ...newSet, id: '999' }]);

        expect(readSavedSets()).toHaveLength(1);
        expect(readSavedSets()[0].id).toBe('999');
    });

    it('merges server sets with local sets on reload correctly', async () => {
        const fetchMock = fetch as Mock;

        const localSets: SavedSet[] = [
            { id: '1', name: 'Server Set 1', shape: 'peak', minutes: 60, mix: {}, pool: 'crate', seed: 1, tracks: [], updated: '2023-01-01', created: '2023-01-01' },
            { id: 'set-local', name: 'Local Only', shape: 'peak', minutes: 60, mix: {}, pool: 'crate', seed: 1, tracks: [], updated: '2023-01-01', created: '2023-01-01' }
        ];
        writeSavedSets(localSets);

        fetchMock.mockResolvedValueOnce({
            ok: true,
            json: async () => [
                { id: 1, name: 'Server Set 1 (Updated)', tracks: [] },
                { id: 2, name: 'Server Set 2', tracks: [] }
            ]
        });

        const loaded = await readSavedSetsAsync();
        expect(loaded.sets).toHaveLength(3);
        expect(loaded.sets.find(s => s.id === '1')?.name).toBe('Server Set 1 (Updated)');
        expect(loaded.sets.find(s => s.id === '2')?.name).toBe('Server Set 2');
        expect(loaded.sets.find(s => s.id === 'set-local')?.name).toBe('Local Only');
    });

    describe('a set saved on this device and on the server is listed once after a reload', () => {
        const localSet: SavedSet = {
            id: 'set-mh2x9k', name: 'New set', shape: 'journey', minutes: 90, mix: { house: 40 }, pool: 'active',
            seed: 1, tracks: [{ id: 'h:aaa', tgt: 3 }, { id: 'h:bbb', tgt: 5 }],
            updated: '2026-10-28T11:29:03.000Z', created: '2026-10-28T11:29:03.000Z',
        };

        it('a create answered without a new id keeps the local id and is not counted as saved', async () => {
            const fetchMock = fetchStub;
            fetchMock.mockResolvedValueOnce({ ok: true, json: async () => [] });
            await readSavedSetsAsync();

            fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ id: 0 }) });
            const saved = await writeSavedSetsAsync([localSet]);
            expect(saved.map(s => s.id)).toEqual(['set-mh2x9k']);
            expect(readSavedSets().map(s => s.id)).toEqual(['set-mh2x9k']);
        });

        it('replaces the local copy with the server set, under the server id, in storage and the draft', async () => {
            const fetchMock = fetchStub;
            writeSavedSets([localSet]);
            store['sn-set-draft'] = JSON.stringify({ id: 'set-mh2x9k', name: 'New set' });
            fetchMock.mockResolvedValueOnce({ ok: true, json: async () => [serverRow(7)] });

            const loaded = await readSavedSetsAsync();

            expect(loaded.sets).toHaveLength(1);
            expect(loaded.sets[0].id).toBe('7');
            expect(loaded.sets[0].updated).toBe(localSet.updated);
            expect(loaded.sets[0].shape).toBe('journey');
            expect(loaded.remapped).toEqual({ 'set-mh2x9k': '7' });
            expect(readSavedSets().map(s => s.id)).toEqual(['7']);
            expect(JSON.parse(store['sn-set-draft']).id).toBe('7');

            fetchMock.mockResolvedValueOnce({ ok: true, json: async () => [serverRow(7)] });
            const again = await readSavedSetsAsync();
            expect(again.sets.map(s => s.id)).toEqual(['7']);
            expect(again.remapped).toEqual({});
        });

        it('keeps a local set whose name or running order differs from every server set', async () => {
            const fetchMock = fetchStub;
            writeSavedSets([localSet]);
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => [serverRow(7, 'Other set'), serverRow(8, 'New set', ['h:bbb', 'h:aaa'])],
            });

            const loaded = await readSavedSetsAsync();
            expect(loaded.sets.map(s => s.id)).toEqual(['7', '8', 'set-mh2x9k']);
            expect(loaded.remapped).toEqual({});
        });

        it('pairs each server set with at most one local copy', async () => {
            const fetchMock = fetchStub;
            const twin = { ...localSet, id: 'set-mh2xaa' };
            writeSavedSets([localSet, twin]);
            fetchMock.mockResolvedValueOnce({ ok: true, json: async () => [serverRow(7)] });

            const loaded = await readSavedSetsAsync();
            expect(loaded.sets.map(s => s.id)).toEqual(['7', 'set-mh2xaa']);
        });

        it('a create that returns the new id moves the stored draft to it', async () => {
            const fetchMock = fetchStub;
            fetchMock.mockResolvedValueOnce({ ok: true, json: async () => [] });
            await readSavedSetsAsync();
            store['sn-set-draft'] = JSON.stringify({ id: 'set-mh2x9k', name: 'New set' });

            fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ id: 7 }) });
            const saved = await writeSavedSetsAsync([localSet]);
            expect(saved.map(s => s.id)).toEqual(['7']);
            expect(JSON.parse(store['sn-set-draft']).id).toBe('7');

            fetchMock.mockResolvedValueOnce({ ok: true, json: async () => [serverRow(7)] });
            const loaded = await readSavedSetsAsync();
            expect(loaded.sets.map(s => s.id)).toEqual(['7']);
        });
    });

    it('deduplicates concurrent saves', async () => {
        const fetchMock = fetch as Mock;

        const newSet: SavedSet = {
            id: 'set-dedup',
            name: 'Dedup Set',
            shape: 'peak',
            minutes: 60,
            mix: {},
            pool: 'crate',
            seed: 1,
            tracks: [],
            updated: '2023-01-01T00:00:00Z',
            created: '2023-01-01T00:00:00Z'
        };

        fetchMock.mockImplementation((url, options) => {
            if (options.method === 'PUT') {
                return new Promise(resolve => setTimeout(() => resolve({
                    ok: true,
                    json: async () => ({ id: 789 })
                }), 10));
            }
            return Promise.resolve({ ok: true, json: async () => [] });
        });

        fetchMock.mockResolvedValueOnce({ ok: true, json: async () => [] });
        await readSavedSetsAsync();

        const [res1, res2] = await Promise.all([
            writeSavedSetsAsync([newSet]),
            writeSavedSetsAsync([newSet])
        ]);

        const putCalls = fetchMock.mock.calls.filter(call => call[1]?.method === 'PUT');
        expect(putCalls).toHaveLength(1);

        expect(res1[0].id).toBe('789');
        expect(res2[0].id).toBe('789');
    });
});
