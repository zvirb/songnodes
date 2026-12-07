import { useSyncExternalStore } from 'react';
import { API_BASE_URL } from '../lib/apiBase';

export type ConnectionState = 'live' | 'partial' | 'offline';

type Listener = (state: ConnectionState) => void;

let apiFailed = false;
let browserOffline = false;
let listenersBound = false;
const listeners = new Set<Listener>();
const wrappedFetches = new WeakSet();

function computeState(): ConnectionState {
  if (browserOffline) return 'offline';
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
  return apiFailed ? 'partial' : 'live';
}

function notify(): void {
  const next = computeState();
  for (const listener of listeners) {
    listener(next);
  }
}

function handleOnline(): void {
  browserOffline = false;
  notify();
}

function handleOffline(): void {
  browserOffline = true;
  notify();
}

export function ensureNetworkListeners(): void {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;
  browserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
}

export function getConnectionState(): ConnectionState {
  return computeState();
}

export function subscribeConnectionState(listener: Listener): () => void {
  ensureNetworkListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useConnectionState(): ConnectionState {
  return useSyncExternalStore(subscribeConnectionState, getConnectionState, () => 'live');
}

export function recordApiSuccess(): void {
  if (!apiFailed) return;
  apiFailed = false;
  notify();
}

export function recordApiFailure(): void {
  if (apiFailed) return;
  apiFailed = true;
  notify();
}

export function recordApiResponse(status: number, ok: boolean = status >= 200 && status < 300): void {
  if (status >= 500) {
    recordApiFailure();
  } else if (ok) {
    recordApiSuccess();
  }
}

export function isApiRequestUrl(input: RequestInfo | URL): boolean {
  const raw = typeof input === 'string'
    ? input
    : input instanceof URL
      ? input.href
      : input.url;
  if (!raw) return false;
  try {
    const rawOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    const base = rawOrigin && rawOrigin !== 'null' ? rawOrigin : 'http://localhost';
    const parsed = new URL(raw, base);
    if (parsed.pathname !== '/api' && !parsed.pathname.startsWith('/api/')) {
      return false;
    }
    if (parsed.origin === base) return true;
    if (API_BASE_URL) {
      const apiOrigin = new URL(API_BASE_URL, base).origin;
      if (parsed.origin === apiOrigin) return true;
    }
    return false;
  } catch {
    return false;
  }
}

function isAbortError(error: unknown): boolean {
  if (typeof DOMException !== 'undefined' && error instanceof DOMException && error.name === 'AbortError') {
    return true;
  }
  return error instanceof Error && error.name === 'AbortError';
}

export function installFetchObserver(): () => void {
  if (typeof globalThis.fetch !== 'function') {
    return () => {};
  }
  const original = globalThis.fetch;
  if (wrappedFetches.has(original)) {
    return () => {};
  }

  const wrapped: typeof globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const track = isApiRequestUrl(input);
      try {
        const response = await original(input, init);
        if (track) {
          recordApiResponse(response.status, response.ok);
        }
        return response;
      } catch (error) {
        if (track && !isAbortError(error)) {
          recordApiFailure();
        }
        throw error;
      }
    },
    original
  );
  wrappedFetches.add(wrapped);
  globalThis.fetch = wrapped;

  return () => {
    if (globalThis.fetch === wrapped) {
      globalThis.fetch = original;
    }
  };
}

export function resetConnectionState(): void {
  apiFailed = false;
  browserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  notify();
}

if (typeof window !== 'undefined') {
  ensureNetworkListeners();
  installFetchObserver();
}
