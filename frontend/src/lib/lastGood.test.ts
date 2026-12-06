import { describe, it, expect } from 'vitest';
import { indexedDbStore, readLastGood, saveLastGood, withLastGood, type LastGoodStore } from './lastGood';

function memoryStore(): LastGoodStore & { map: Map<string, unknown> } {
  const map = new Map<string, unknown>();
  return {
    map,
    async get(key) { return map.get(key); },
    async set(key, value) { map.set(key, value); },
  };
}

const at = (iso: string) => () => new Date(iso);
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('lastGood', () => {
  it('returns live data unmarked and keeps a copy with the time it was saved', async () => {
    const store = memoryStore();
    const r = await withLastGood('library', async () => ({ tracks: [1, 2] }), store, at('2026-12-05T06:00:00Z'));
    expect(r).toEqual({ data: { tracks: [1, 2] }, stale: false, savedAt: null });
    await flush();
    expect(await readLastGood('library', store)).toEqual({ savedAt: '2026-12-05T06:00:00.000Z', data: { tracks: [1, 2] } });
  });

  it('returns the saved copy marked stale with its real timestamp when the load fails', async () => {
    const store = memoryStore();
    await saveLastGood('library', { tracks: [7] }, store, at('2026-12-01T19:00:00Z'));
    const r = await withLastGood('library', async () => { throw new Error('Library search failed with status 503'); }, store);
    expect(r.stale).toBe(true);
    expect(r.savedAt).toBe('2026-12-01T19:00:00.000Z');
    expect(r.data).toEqual({ tracks: [7] });
  });

  it('throws the original error when nothing was saved', async () => {
    await expect(withLastGood('library', async () => { throw new Error('down'); }, memoryStore())).rejects.toThrow('down');
  });

  it('throws the original error when the store itself fails or holds a malformed entry', async () => {
    const broken: LastGoodStore = { get: async () => { throw new Error('blocked'); }, set: async () => { throw new Error('blocked'); } };
    await expect(withLastGood('library', async () => { throw new Error('down'); }, broken)).rejects.toThrow('down');
    const bad = memoryStore();
    bad.map.set('library', { savedAt: 'not a date', data: {} });
    await expect(withLastGood('library', async () => { throw new Error('down'); }, bad)).rejects.toThrow('down');
  });

  it('a failing cache write never hides live data', async () => {
    const broken: LastGoodStore = { get: async () => undefined, set: async () => { throw new Error('quota'); } };
    const r = await withLastGood('library', async () => 'live', broken);
    expect(r).toEqual({ data: 'live', stale: false, savedAt: null });
  });

  it('keeps copies per key', async () => {
    const store = memoryStore();
    await saveLastGood('library', 'L', store, at('2026-12-02T00:00:00Z'));
    await saveLastGood('graph', 'G', store, at('2026-12-03T00:00:00Z'));
    expect((await readLastGood('graph', store))?.data).toBe('G');
    expect((await readLastGood('library', store))?.data).toBe('L');
  });

  it('with no store (no IndexedDB) it only passes live data and errors through', async () => {
    expect(indexedDbStore(undefined)).toBeNull();
    expect(await withLastGood('library', async () => 3, null)).toEqual({ data: 3, stale: false, savedAt: null });
    await expect(withLastGood('library', async () => { throw new Error('down'); }, null)).rejects.toThrow('down');
  });
});
