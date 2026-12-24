/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { SettingsPage } from './SettingsPage';
import { useStore } from '../store/useStore';

const jsonResponse = (body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

global.fetch = vi.fn<typeof fetch>().mockImplementation((input) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  if (url.includes('/api/v1/api-keys/requirements')) {
    return Promise.resolve(
      jsonResponse([
        {
          service_name: 'beatport',
          key_name: 'api_key',
          display_name: 'Beatport API Key',
          description: 'Key for Beatport metadata scraper.',
          documentation_url: 'https://beatport.com',
          required: false,
          display_order: 1,
        },
        {
          service_name: 'spotify',
          key_name: 'client_id',
          display_name: 'Spotify Client ID',
          description: 'Spotify API Client ID.',
          documentation_url: 'https://developer.spotify.com',
          required: true,
          display_order: 2,
        },
        {
          service_name: 'discogs',
          key_name: 'token',
          display_name: 'Discogs Token',
          description: 'Discogs API Token.',
          documentation_url: 'https://discogs.com',
          required: true,
          display_order: 3,
        },
        {
          service_name: 'getsongbpm',
          key_name: 'api_key',
          display_name: 'GetSongBPM API Key',
          description: 'GetSongBPM key.',
          documentation_url: 'https://getsongbpm.com/api',
          required: false,
          display_order: 5,
        },
        {
          service_name: '1001tracklists',
          key_name: 'password',
          display_name: '1001Tracklists Password',
          description: '1001Tracklists Password.',
          documentation_url: 'https://1001tracklists.com',
          required: true,
          display_order: 4,
        },
        {
          service_name: 'lastfm',
          key_name: 'api_key',
          display_name: 'Last.fm API Key',
          description: 'Last.fm API Key.',
          documentation_url: 'https://last.fm/api',
          required: false,
          display_order: 6,
        },
        {
          service_name: 'musicbrainz',
          key_name: 'user_agent',
          display_name: 'MusicBrainz User-Agent',
          description: 'MusicBrainz User-Agent.',
          documentation_url: 'https://musicbrainz.org/doc/MusicBrainz_API',
          required: true,
          display_order: 7,
        },
        {
          service_name: 'youtube',
          key_name: 'api_key',
          display_name: 'YouTube Data API Key',
          description: 'YouTube Data API Key.',
          documentation_url: 'https://console.cloud.google.com/apis/credentials',
          required: true,
          display_order: 8,
        },
        {
          service_name: 'setlistfm',
          key_name: 'api_key',
          display_name: 'Setlist.fm API Key',
          description: 'Setlist.fm API Key.',
          documentation_url: 'https://setlist.fm',
          required: false,
          display_order: 9,
        },
        {
          service_name: 'reddit',
          key_name: 'client_id',
          display_name: 'Reddit Client ID',
          description: 'Reddit Client ID.',
          documentation_url: 'https://reddit.com/prefs/apps',
          required: false,
          display_order: 10,
        },
      ])
    );
  }
  if (url.includes('/api/v1/api-keys')) {
    return Promise.resolve(jsonResponse([]));
  }
  return Promise.resolve(jsonResponse({}));
});

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/:settingId" element={<SettingsPage />} />
      </Routes>
    </MemoryRouter>
  );

describe('SettingsPage', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('renders main settings overview page with search field and even sn-card-grid structure', () => {
    const { container } = renderAt('/settings');

    const h1 = container.querySelector('h1');
    expect(h1?.textContent).toContain('Services: Settings');

    const searchInput = screen.getByPlaceholderText(/Search settings, API keys, appearance/i);
    expect(searchInput).toBeDefined();

    const grid = container.querySelector('.sn-card-grid.sn-page-settings__grid');
    expect(grid).not.toBeNull();
    expect(grid?.getAttribute('style')).toContain('--sn-card-min: var(--card-grid-min)');
    expect(grid?.getAttribute('style') ?? '').not.toContain('grid-template-columns');

    expect(screen.getByText('Theme')).toBeDefined();
    expect(screen.getByText('Text size')).toBeDefined();
    expect(screen.getByText('TIDAL connection')).toBeDefined();
    expect(screen.getByText('Spotify connection')).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Anthropic (Claude) API key' })).toBeDefined();
  });

  it('renders one card per service and none for Beatport', async () => {
    renderAt('/settings');

    const spotifyCards = await screen.findAllByText('Spotify API keys');
    expect(spotifyCards.length).toBeGreaterThan(0);

    expect(screen.getByText('Discogs API keys')).toBeDefined();
    expect(screen.getByText('1001Tracklists API keys')).toBeDefined();
    expect(screen.queryByText(/Beatport/i)).toBeNull();
    expect(screen.queryByText(/API status/i)).toBeNull();

    const ttCardTitle = screen.getByText('1001Tracklists API keys');
    const ttCard = ttCardTitle.closest('.sn-card');
    expect(ttCard?.className).toContain('sn-m-library');

    const themeCardTitle = screen.getByText('Theme');
    const themeCard = themeCardTitle.closest('.sn-card');
    expect(themeCard?.className).toContain('sn-m-harmony');

    const aiCardTitle = screen.getAllByText('Anthropic (Claude) API key')[0];
    const aiCard = aiCardTitle.closest('.sn-card');
    expect(aiCard?.className).toContain('sn-m-paths');

    const aboutCardTitle = screen.getByText('About SongNodes');
    const aboutCard = aboutCardTitle.closest('.sn-card');
    expect(aboutCard?.className).not.toContain('sn-m-');
  });

  it('keeps service setup instructions inside collapsed disclosures on initial load', async () => {
    const { container } = renderAt('/settings');

    await screen.findByText('MusicBrainz API keys');

    const disclosures = Array.from(container.querySelectorAll<HTMLDetailsElement>('details.sn-disclosure'));
    expect(disclosures.length).toBe(9);
    for (const disclosure of disclosures) {
      expect(disclosure.open).toBe(false);
      expect(disclosure.querySelector('summary .sn-disclosure__chev')).not.toBeNull();
      expect(disclosure.querySelector('.sn-disclosure__body')).not.toBeNull();
    }
  });

  it('shows untruncated MusicBrainz User-Agent copy-me values with working CopyButtons', async () => {
    const writeText = vi.fn<(value: string) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const { container } = renderAt('/settings/service-musicbrainz');
    expect(await screen.findByText('Required format')).toBeTruthy();

    expect(container.querySelector('.sn-key-value-grid__id')).toBeNull();

    const requiredCode = screen.getByText('AppName/Version ( contact-url-or-email )');
    const recommendedCode = screen.getByText('SongNodes/1.0 ( https://github.com/zvirb/songnodes )');
    expect(requiredCode.tagName.toLowerCase()).toBe('code');
    expect(recommendedCode.tagName.toLowerCase()).toBe('code');
    expect(requiredCode.style.overflowWrap).toBe('anywhere');
    expect(recommendedCode.style.overflowWrap).toBe('anywhere');

    const copyRecommended = screen.getByRole('button', { name: 'Copy Recommended value' });
    expect(copyRecommended.className).toContain('sn-copy-button');
    fireEvent.click(copyRecommended);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('SongNodes/1.0 ( https://github.com/zvirb/songnodes )');
      expect(copyRecommended.getAttribute('data-state')).toBe('copied');
    });
    expect(screen.getByText('Recommended value copied')).toBeTruthy();
  });

  it('filters setting cards live when typing in the search box', () => {
    renderAt('/settings');

    const searchInput = screen.getByPlaceholderText(/Search settings, API keys, appearance/i);

    fireEvent.change(searchInput, { target: { value: 'spotify' } });

    expect(screen.getByText('Spotify connection')).toBeDefined();
    expect(screen.queryByText('Theme')).toBeNull();
    expect(screen.queryByText('Text size')).toBeNull();

    fireEvent.change(searchInput, { target: { value: 'xyz123nonexistent' } });
    expect(screen.getByText('No settings found')).toBeDefined();
  });

  it('renders dedicated setting page at /settings/:settingId with module band link and no back actions', () => {
    const { container } = renderAt('/settings/theme');

    const h1 = container.querySelector('h1');
    expect(h1?.textContent).toContain('Services: Theme');

    const band = container.querySelector('.sn-page-header__band');
    expect(band).toBeInstanceOf(HTMLElement);
    if (!(band instanceof HTMLElement)) return;
    const bandLink = within(band).getByRole('link', { name: 'Services' });
    expect(bandLink.getAttribute('href')).toBe('/settings');
    expect(band.querySelector('.sn-page-header__band-sep')?.textContent).toBe('›');
    expect(band.querySelector('.sn-page-header__band-here')?.textContent).toBe('Theme');

    expect(screen.queryByText(/Back to all settings/i)).toBeNull();
    expect(screen.queryByText(/^All settings$/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /back to|all settings/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /back to|all settings/i })).toBeNull();
    expect(Array.from(container.querySelectorAll('a[href="/settings"]'))).toEqual([bandLink]);

    fireEvent.click(bandLink);
    expect(container.querySelector('h1')?.textContent).toContain('Services: Settings');
  });

  it('renders error state when visiting invalid setting ID with module band link and no back button', () => {
    const { container } = renderAt('/settings/unknown-id');

    const h1 = container.querySelector('h1');
    expect(h1?.textContent).toContain('Services: Setting not found');
    expect(screen.getByText('The requested setting page does not exist.')).toBeDefined();

    const band = container.querySelector('.sn-page-header__band');
    expect(band).toBeInstanceOf(HTMLElement);
    if (!(band instanceof HTMLElement)) return;
    const bandLink = within(band).getByRole('link', { name: 'Services' });
    expect(bandLink.getAttribute('href')).toBe('/settings');
    expect(band.querySelector('.sn-page-header__band-sep')?.textContent).toBe('›');
    expect(band.querySelector('.sn-page-header__band-here')?.textContent).toBe('Setting not found');

    expect(screen.queryByText(/Back to all settings/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /back to|all settings/i })).toBeNull();
    expect(Array.from(container.querySelectorAll('a[href="/settings"]'))).toEqual([bandLink]);
  });

  it("a service card holds that service's key fields", async () => {
    renderAt('/settings');
    expect(await screen.findByText('Discogs Token')).toBeTruthy();
    expect(screen.getByText('Spotify Client ID')).toBeTruthy();
    expect(screen.queryByText('Beatport API Key')).toBeNull();
  });

  it("a service page shows only that service's key fields", async () => {
    renderAt('/settings/service-discogs');
    expect(await screen.findByText('Discogs Token')).toBeTruthy();
    expect(screen.queryByText('Spotify Client ID')).toBeNull();
  });

  it('the combined service keys page still loads', async () => {
    renderAt('/settings/scraper-keys');
    expect(await screen.findByText('Discogs Token')).toBeTruthy();
    expect(screen.queryByText('Setting not found')).toBeNull();
    expect(screen.queryByText('Beatport API Key')).toBeNull();
  });

  it('the GetSongBPM card says what its sign-up form needs, including the backlink', async () => {
    renderAt('/settings/service-getsongbpm');
    expect(await screen.findByText('Backlink URL')).toBeTruthy();
    expect(screen.getByText('https://github.com/zvirb/songnodes#9-data-sources-and-attribution')).toBeTruthy();
    expect(screen.queryByText('Discogs Token')).toBeNull();
  });

  it('the Spotify card displays app registration requirements and callback URL', async () => {
    renderAt('/settings/service-spotify');
    expect(await screen.findByText('Redirect URI')).toBeTruthy();
    expect(screen.getByText('http://127.0.0.1:3006/callback/spotify')).toBeTruthy();
    expect(screen.getByText('Web API')).toBeTruthy();
  });

  it('the Reddit card displays app requirements and callback URL', async () => {
    renderAt('/settings/service-reddit');
    expect(await screen.findByText('Redirect URI')).toBeTruthy();
    expect(screen.getByText('http://127.0.0.1:3006/callback/reddit')).toBeTruthy();
  });

  it('the MusicBrainz card displays User-Agent format guidelines', async () => {
    renderAt('/settings/service-musicbrainz');
    expect(await screen.findByText('Required format')).toBeTruthy();
    expect(screen.getByText('AppName/Version ( contact-url-or-email )')).toBeTruthy();
  });

  it('the Last.fm card displays API account requirements and callback URL', async () => {
    renderAt('/settings/service-lastfm');
    expect(await screen.findByText('Callback URL')).toBeTruthy();
    expect(screen.getByText('http://127.0.0.1:3006/callback/lastfm')).toBeTruthy();
  });

  it('the Discogs card displays Personal Access Token instructions', async () => {
    renderAt('/settings/service-discogs');
    expect(await screen.findByText('Token description')).toBeTruthy();
    expect(screen.getByText('SongNodes')).toBeTruthy();
  });

  it('the YouTube card displays Google Cloud Console instructions', async () => {
    renderAt('/settings/service-youtube');
    expect(await screen.findByText('API library')).toBeTruthy();
    expect(screen.getByText('Enable "YouTube Data API v3"')).toBeTruthy();
  });

  it('the Setlist.fm card displays application requirements', async () => {
    renderAt('/settings/service-setlistfm');
    expect(await screen.findByText('Application website')).toBeTruthy();
    expect(screen.getByText('https://github.com/zvirb/songnodes')).toBeTruthy();
  });

  it('the 1001Tracklists card displays account credentials note', async () => {
    renderAt('/settings/service-1001tracklists');
    expect(await screen.findByText('Username')).toBeTruthy();
    expect(screen.getByText('Your 1001tracklists.com account username')).toBeTruthy();
  });

  it('renders honest OAuth states: Expired when token is expired, Connected when valid, and Not connected', () => {
    const { unmount } = renderAt('/settings/tidal-connection');
    expect(screen.getByText('Not connected')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Connect TIDAL' })).toBeTruthy();
    unmount();

    useStore.getState().credentials.updateCredentials('tidal', {
      accessToken: 'expired-token',
      expiresAt: Date.now() - 100000,
      isConnected: true,
    });
    const { unmount: unmountExpired } = renderAt('/settings/tidal-connection');
    expect(screen.getByText('Expired')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reconnect TIDAL' })).toBeTruthy();
    expect(screen.getByText(/Sunday’s “Send to TIDAL” run will skip until you reconnect/i)).toBeTruthy();
    unmountExpired();

    useStore.getState().credentials.updateCredentials('tidal', {
      accessToken: 'valid-token',
      expiresAt: Date.now() + 10000000,
      isConnected: true,
    });
    const { unmount: unmountConnected } = renderAt('/settings/tidal-connection');
    expect(screen.getByText('Connected')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeTruthy();
    unmountConnected();

    useStore.getState().credentials.clearCredentials();
  });
});
