/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import OAuthCallback, {
  readOAuthSessionTokens,
  clearOAuthSessionTokens,
} from './OAuthCallback';
import GraphPage from '../pages/GraphPage';
import { sendSetToTidal } from '../features/setBuilder/sendToTidal';
import { useStore } from '../store/useStore';
import type { SavedSet } from '../features/musicLibrary/data';

vi.mock('../shell/AppShell', () => ({
  usePageHeader: vi.fn<() => void>(),
}));

vi.mock('../hooks/useTokenRefresh', () => ({
  useTokenRefresh: () => ({
    isRefreshing: false,
    lastRefresh: null,
    error: null,
    forceRefresh: vi.fn<() => Promise<void>>(),
  }),
}));

vi.mock('../components/DJInterface', () => ({
  DJInterface: () => <div data-testid="dj-interface-mock" />,
}));

vi.mock('../components/QuickSearch', () => ({
  QuickSearch: () => null,
}));

const sampleSet: SavedSet = {
  id: 'set-1',
  name: 'Peak time Friday',
  shape: 'warmup',
  minutes: 60,
  mix: { House: 100 },
  pool: 'all',
  seed: 1,
  updated: '2026-12-01T00:00:00Z',
  created: '2026-12-01T00:00:00Z',
  tracks: [
    {
      id: 't-1',
      tgt: 7,
      a: 'Bicep',
      t: 'Glue',
      bpm: 130,
      k: '8A',
      e: 7,
      tidal: 'tidal-123',
    },
  ],
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function getRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

describe('OAuthCallback and sessionStorage token hydration', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    cleanup();
    sessionStorage.clear();
    localStorage.clear();
    useStore.getState().credentials.clearCredentials();
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllTimers();
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
    sessionStorage.clear();
    localStorage.clear();
    useStore.getState().credentials.clearCredentials();
  });

  it('same-tab TIDAL callback stores session tokens, updates useStore, and sendSetToTidal sends Bearer token', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    window.history.replaceState({}, '', '/oauth/callback?code=auth-code-123&state=state-xyz');
    sessionStorage.setItem('tidal_auth_state', 'state-xyz');

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = getRequestUrl(input);
      if (url.includes('/api/v1/music-auth/tidal/oauth/callback')) {
        return jsonResponse({
          success: true,
          access_token: 'tidal-fresh-token',
          refresh_token: 'tidal-refresh-token',
          expires_in: 3600,
          token_type: 'Bearer',
          scope: 'r_usr w_usr',
        });
      }
      if (url.includes('/api/v1/music-auth/store-token')) {
        return jsonResponse({ success: true });
      }
      if (url === '/api/v1/tidal/sets/send') {
        return jsonResponse({
          playlist_id: 'pl-42',
          url: 'https://tidal.com/playlist/pl-42',
          added: 1,
          unmatched: [],
        });
      }
      return jsonResponse({});
    });
    globalThis.fetch = fetchMock;

    render(<OAuthCallback />);

    await waitFor(() => {
      expect(screen.getByText('Tidal: Connected')).toBeTruthy();
    });

    const rawStored = sessionStorage.getItem('tidal_oauth_tokens');
    expect(rawStored).toBeTruthy();
    const parsedStored: unknown = JSON.parse(rawStored ?? '{}');
    expect(typeof parsedStored === 'object' && parsedStored !== null ? Reflect.get(parsedStored, 'access_token') : undefined).toBe('tidal-fresh-token');

    expect(useStore.getState().musicCredentials.tidal?.accessToken).toBe('tidal-fresh-token');
    expect(useStore.getState().musicCredentials.tidal?.isConnected).toBe(true);

    const result = await sendSetToTidal(sampleSet, 'Club warmup');
    expect(result.playlist_id).toBe('pl-42');

    const sendCall = fetchMock.mock.calls.find(
      (call) => getRequestUrl(call[0]) === '/api/v1/tidal/sets/send'
    );
    expect(sendCall).toBeDefined();
    expect(new Headers(sendCall?.[1]?.headers).get('Authorization')).toBe('Bearer tidal-fresh-token');
  });

  it('readOAuthSessionTokens reads sessionStorage, migrates localStorage, and purges expired or malformed entries', () => {
    const validExpiry = Date.now() + 3600_000;
    sessionStorage.setItem(
      'tidal_oauth_tokens',
      JSON.stringify({
        access_token: 'session-tok',
        refresh_token: 'session-ref',
        expires_at: validExpiry,
        token_type: 'Bearer',
        scope: 'r_usr',
      })
    );

    expect(readOAuthSessionTokens('tidal')).toEqual({
      accessToken: 'session-tok',
      refreshToken: 'session-ref',
      expiresAt: validExpiry,
      tokenType: 'Bearer',
      scope: 'r_usr',
    });

    // Legacy localStorage migration
    sessionStorage.clear();
    localStorage.setItem(
      'tidal_oauth_tokens',
      JSON.stringify({
        access_token: 'legacy-tok',
        refresh_token: 'legacy-ref',
        expires_at: validExpiry,
        token_type: 'Bearer',
      })
    );
    const migrated = readOAuthSessionTokens('tidal');
    expect(migrated?.accessToken).toBe('legacy-tok');
    expect(localStorage.getItem('tidal_oauth_tokens')).toBeNull();
    expect(sessionStorage.getItem('tidal_oauth_tokens')).toBeTruthy();

    // Expired token is rejected and purged from both storages
    sessionStorage.setItem(
      'tidal_oauth_tokens',
      JSON.stringify({
        access_token: 'expired-tok',
        expires_at: Date.now() - 1000,
      })
    );
    localStorage.setItem('tidal_oauth_tokens', JSON.stringify({ access_token: 'stale-copy' }));
    expect(readOAuthSessionTokens('tidal')).toBeNull();
    expect(sessionStorage.getItem('tidal_oauth_tokens')).toBeNull();
    expect(localStorage.getItem('tidal_oauth_tokens')).toBeNull();

    // Malformed JSON is rejected and purged
    sessionStorage.setItem('tidal_oauth_tokens', '{not-valid-json');
    expect(readOAuthSessionTokens('tidal')).toBeNull();
    expect(sessionStorage.getItem('tidal_oauth_tokens')).toBeNull();

    // clearOAuthSessionTokens removes both
    sessionStorage.setItem('tidal_oauth_tokens', '{"access_token":"x"}');
    localStorage.setItem('tidal_oauth_tokens', '{"access_token":"y"}');
    clearOAuthSessionTokens('tidal');
    expect(sessionStorage.getItem('tidal_oauth_tokens')).toBeNull();
    expect(localStorage.getItem('tidal_oauth_tokens')).toBeNull();
  });

  it('surfaces honest errors when no token is present and when OAuth token exchange fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    useStore.getState().credentials.clearCredentials();

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = getRequestUrl(input);
      if (url === '/api/v1/tidal/sets/send') {
        return jsonResponse({ detail: 'TIDAL authentication required' }, 401);
      }
      if (url.includes('/api/v1/music-auth/tidal/oauth/callback')) {
        return jsonResponse({ detail: 'Token exchange rejected by TIDAL' }, 400);
      }
      return jsonResponse({ detail: 'Unexpected error' }, 500);
    });
    globalThis.fetch = fetchMock;

    await expect(sendSetToTidal(sampleSet, 'No auth')).rejects.toThrow(
      'TIDAL authentication required'
    );
    const sendCall = fetchMock.mock.calls.find(
      (call) => getRequestUrl(call[0]) === '/api/v1/tidal/sets/send'
    );
    expect(new Headers(sendCall?.[1]?.headers).get('Authorization')).toBeNull();

    window.history.replaceState({}, '', '/oauth/callback?code=bad-code&state=state-fail');
    sessionStorage.setItem('tidal_auth_state', 'state-fail');

    render(<OAuthCallback />);

    await waitFor(() => {
      const alert = screen.getByRole('alert');
      expect(alert).toBeTruthy();
      expect(screen.getByText('Authentication failed')).toBeTruthy();
      expect(screen.getByText(/Token exchange rejected by TIDAL/)).toBeTruthy();
    });
  });

  it('GraphPage hydrates TIDAL credentials from sessionStorage on mount when store lacks a token', async () => {
    const validExpiry = Date.now() + 3600_000;
    sessionStorage.setItem(
      'tidal_oauth_tokens',
      JSON.stringify({
        access_token: 'graph-hydrated-token',
        refresh_token: 'graph-refresh-token',
        expires_at: validExpiry,
        token_type: 'Bearer',
      })
    );

    expect(useStore.getState().musicCredentials.tidal?.accessToken).toBeUndefined();

    render(<GraphPage />);

    await waitFor(() => {
      expect(useStore.getState().musicCredentials.tidal?.accessToken).toBe(
        'graph-hydrated-token'
      );
    });
    expect(useStore.getState().musicCredentials.tidal?.isConnected).toBe(true);
    expect(useStore.getState().musicCredentials.tidal?.refreshToken).toBe(
      'graph-refresh-token'
    );
  });
});
