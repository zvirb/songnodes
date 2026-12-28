export interface LastGoodStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

export interface LastGoodEntry<T> {
  savedAt: string;
  data: T;
}

export interface LastGoodResult<T> {
  data: T;
  stale: boolean;
  savedAt: string | null;
}

const DB_NAME = 'songnodes-last-good';
const STORE_NAME = 'last-good';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.addEventListener('success', () => resolve(req.result));
    req.addEventListener('error', () => reject(req.error));
  });
}

export function indexedDbStore(factory: IDBFactory | undefined = globalThis.indexedDB): LastGoodStore | null {
  if (!factory) return null;
  let db: Promise<IDBDatabase> | null = null;
  const open = () => {
    if (!db) {
      const req = factory.open(DB_NAME, 1);
      req.addEventListener('upgradeneeded', () => { req.result.createObjectStore(STORE_NAME); });
      db = request(req).catch((err) => { db = null; throw err; });
    }
    return db;
  };
  return {
    async get(key) {
      const d = await open();
      return request(d.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(key));
    },
    async set(key, value) {
      const d = await open();
      await request(d.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).put(value, key));
    },
  };
}

let defaultStore: LastGoodStore | null | undefined;
const storeOrDefault = (store?: LastGoodStore | null) => {
  if (store !== undefined) return store;
  if (defaultStore === undefined) defaultStore = indexedDbStore();
  return defaultStore;
};

export async function saveLastGood(key: string, data: unknown, store?: LastGoodStore | null, now: () => Date = () => new Date()): Promise<void> {
  const s = storeOrDefault(store);
  if (!s) return;
  const entry: LastGoodEntry<unknown> = { savedAt: now().toISOString(), data };
  await s.set(key, entry);
}

export async function readLastGood<T>(key: string, store?: LastGoodStore | null): Promise<LastGoodEntry<T> | null> {
  const s = storeOrDefault(store);
  if (!s) return null;
  const v = await s.get(key);
  return isEntry<T>(v) ? v : null;
}

function isEntry<T>(v: unknown): v is LastGoodEntry<T> {
  if (typeof v !== 'object' || v === null || !('savedAt' in v) || !('data' in v)) return false;
  return typeof v.savedAt === 'string' && !Number.isNaN(new Date(v.savedAt).getTime()) && v.data !== undefined;
}

// See ADR-094: a failing cache never hides live data or the original error
export async function withLastGood<T>(key: string, load: () => Promise<T>, store?: LastGoodStore | null, now?: () => Date): Promise<LastGoodResult<T>> {
  try {
    const data = await load();
    saveLastGood(key, data, store, now).catch(() => {  });
    return { data, stale: false, savedAt: null };
  } catch (err) {
    let saved: LastGoodEntry<T> | null = null;
    try { saved = await readLastGood<T>(key, store); } catch { saved = null; }
    if (!saved) throw err;
    return { data: saved.data, stale: true, savedAt: saved.savedAt };
  }
}
