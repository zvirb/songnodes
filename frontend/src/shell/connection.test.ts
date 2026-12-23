// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  getConnectionState,
  installFetchObserver,
  resetConnectionState,
  subscribeConnectionState,
} from './connection';
import { AppShell } from './AppShell';

function renderShell() {
  return render(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/'] },
      React.createElement(
        Routes,
        null,
        React.createElement(
          Route,
          { element: React.createElement(AppShell) },
          React.createElement(Route, { index: true, element: React.createElement('div', null, 'Home') })
        )
      )
    )
  );
}

describe('connection status tracker', () => {
  let uninstallFetch: (() => void) | null = null;

  beforeEach(() => {
    vi.restoreAllMocks();
    resetConnectionState();
  });

  afterEach(() => {
    uninstallFetch?.();
    uninstallFetch = null;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    resetConnectionState();
    cleanup();
  });

  it('starts live when online and no API request has failed', () => {
    expect(getConnectionState()).toBe('live');
  });

  it('reports partial when API requests answer 502 and clears to live on a later 200', async () => {
    const fetchMock = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
      .mockResolvedValueOnce(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    uninstallFetch = installFetchObserver();

    const seen: string[] = [];
    const unsubscribe = subscribeConnectionState((s) => seen.push(s));

    await fetch('/api/v1/jobs?limit=200');
    expect(getConnectionState()).toBe('partial');

    await fetch('/api/graph/stats');
    expect(getConnectionState()).toBe('partial');

    await fetch('/api/v1/library/search?limit=5000');
    expect(getConnectionState()).toBe('live');
    expect(seen).toEqual(['partial', 'live']);

    unsubscribe();
  });

  it('reports partial on network error and ignores aborted requests and non-API URLs', async () => {
    const fetchMock = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
      .mockRejectedValueOnce(new DOMException('Aborted', 'AbortError'))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);
    uninstallFetch = installFetchObserver();

    await fetch('/assets/chunk.js');
    expect(getConnectionState()).toBe('live');

    await fetch('https://example.com/api/v1/health');
    expect(getConnectionState()).toBe('live');

    await expect(fetch('/api/v1/attributions')).rejects.toThrow('Aborted');
    expect(getConnectionState()).toBe('live');

    await expect(fetch('/api/v1/jobs')).rejects.toThrow('Failed to fetch');
    expect(getConnectionState()).toBe('partial');
  });

  it('reports offline when browser is offline and keeps partial on reconnect until an API call succeeds', async () => {
    const fetchMock = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
      .mockResolvedValueOnce(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    uninstallFetch = installFetchObserver();

    const onLineSpy = vi.spyOn(navigator, 'onLine', 'get');
    onLineSpy.mockReturnValue(false);
    window.dispatchEvent(new Event('offline'));
    expect(getConnectionState()).toBe('offline');

    onLineSpy.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    expect(getConnectionState()).toBe('live');

    await fetch('/api/v1/jobs');
    expect(getConnectionState()).toBe('partial');

    onLineSpy.mockReturnValue(false);
    window.dispatchEvent(new Event('offline'));
    expect(getConnectionState()).toBe('offline');

    onLineSpy.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    expect(getConnectionState()).toBe('partial');

    await fetch('/api/v1/jobs');
    expect(getConnectionState()).toBe('live');
  });

  it('the AppShell header pill says the API is unreachable while requests fail, and Live once they succeed (FBK-072, FBK-226)', async () => {
    const fetchMock = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => new Response('[]', { status: 502 }));
    vi.stubGlobal('fetch', fetchMock);

    renderShell();

    await waitFor(() => {
      const status = document.querySelector('.sn-pill.sn-app-header__conn');
      expect(status).not.toBeNull();
      expect(status?.getAttribute('role')).toBe('status');
      expect(status?.getAttribute('data-status')).toBe('warn');
      expect(status?.textContent).toContain('SongNodes API unreachable');
    });
    expect(document.querySelector('.sn-app-header__conn[data-status="ok"]')).toBeNull();
    expect(screen.queryByText('Live')).toBeNull();

    cleanup();
    resetConnectionState();

    const okFetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => new Response('[]', { status: 200 }));
    vi.stubGlobal('fetch', okFetch);

    renderShell();

    await waitFor(() => {
      expect(okFetch).toHaveBeenCalled();
    });
    const live = document.querySelector('.sn-pill.sn-app-header__conn');
    expect(live?.getAttribute('data-status')).toBe('ok');
    expect(live?.textContent).toBe('Live');
  });
});
