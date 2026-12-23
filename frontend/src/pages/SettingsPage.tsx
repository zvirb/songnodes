import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { usePageHeader } from '../shell/AppShell';
import { PageHeader } from '../shell/PageParts';
import { SN, SnIcon, MOTION_CHOICES } from '../lib/songnodes';
import {
  Button,
  Card,
  SearchField,
  SegmentedControl,
  Radio,
  ConfirmDialog,
  EmptyPanel,
  LoadingPanel,
  showToast,
  TextLink,
} from '../components/ds';
import { SecretField } from '../components/APIKeyManager';
import { ServiceStatus } from '../components/ServiceStatus';
import { readOAuthSessionTokens, clearOAuthSessionTokens } from '../components/OAuthCallback';
import { useStore } from '../store/useStore';
import { API_BASE_URL, oauthRedirectUri } from '../lib/apiBase';
import {
  getAIKeyConfig,
  saveAIKey,
  clearAIKey,
  validateAIKey,
  getMaskedKey,
  setPreferredAIProvider,
} from '../services/apiKeyService';
import type { AIProvider, AIKeyConfig, APIKeyRequirement, APIKey } from '../types';

export interface SettingMeta {
  id: string;
  lead: string;
  title: string;
  description: string;
  keywords: string[];
  kind: 'api' | 'display' | 'login' | 'about';
  weight?: number;
}

interface ServiceSetupField {
  label: string;
  value: string;
  mono?: boolean;
  copy?: boolean;
}

interface ServiceSetupInfo {
  intro: string;
  fields: ServiceSetupField[];
  note?: string;
}

export const SETTINGS_LIST: SettingMeta[] = [
  {
    id: 'theme',
    lead: 'Appearance',
    title: 'Theme',
    description: 'Choose the interface theme. Booth mode is pure black with high contrast and larger type for dark environments.',
    keywords: ['theme', 'dark', 'light', 'booth', 'system', 'monitor', 'appearance', 'display', 'mode', 'color', 'colour'],
    kind: 'display',
  },
  {
    id: 'text-size',
    lead: 'Appearance',
    title: 'Text size',
    description: 'Adjust global font scaling across the entire application (Small, Medium, Large, Extra large).',
    keywords: ['text', 'size', 'font', 'scaling', 'typography', 'reading', 'display', 'small', 'medium', 'large', 'extra large'],
    kind: 'display',
  },
  {
    id: 'row-density',
    lead: 'Appearance',
    title: 'Row density',
    description: 'Choose between comfortable 40px table rows or compact 32px rows for maximum data density.',
    keywords: ['row', 'density', 'height', 'comfortable', 'compact', 'table', 'list', 'spacing', 'padding'],
    kind: 'display',
  },
  {
    id: 'reduce-motion',
    lead: 'Accessibility',
    title: 'Motion',
    description: 'Follow this device’s setting, reduce motion, or keep full motion whatever the device says.',
    keywords: ['motion', 'reduce motion', 'full motion', 'accessibility', 'animation', 'transition', 'system', 'smooth'],
    kind: 'display',
  },
  {
    id: 'single-key-shortcuts',
    lead: 'Accessibility',
    title: 'Single-key shortcuts',
    description: '/ opens search without Ctrl or ⌘. Turn off if speech input or a stray key press sets it off.',
    keywords: ['keyboard', 'shortcuts', 'single-key', 'single key', 'hotkeys', 'speech', 'accessibility', 'slash'],
    kind: 'display',
  },
  {
    id: 'tidal-connection',
    lead: 'Music services',
    title: 'TIDAL connection',
    description: 'Connect your TIDAL account via OAuth 2.1 to export setlists, match audio tracks, and sync playlists.',
    keywords: ['tidal', 'oauth', 'connect', 'playlist', 'music', 'service', 'streaming', 'token', 'account', 'sync'],
    kind: 'login',
  },
  {
    id: 'spotify-connection',
    lead: 'Music services',
    title: 'Spotify connection',
    description: 'Connect your Spotify account via OAuth 2.1 PKCE to match library tracks and export playlists.',
    keywords: ['spotify', 'oauth', 'connect', 'playlist', 'music', 'service', 'streaming', 'token', 'account', 'sync'],
    kind: 'login',
  },
  {
    id: 'preferred-ai-provider',
    lead: 'AI assistants',
    title: 'Preferred AI provider',
    description: 'Select the default AI assistant provider used for set structure analysis and track recommendations.',
    keywords: ['ai', 'provider', 'preferred', 'assistant', 'claude', 'openai', 'gemini', 'model', 'llm'],
    kind: 'api',
    weight: 0,
  },
  {
    id: 'anthropic-api-key',
    lead: 'AI assistants',
    title: 'Anthropic (Claude) API key',
    description: 'API key for Anthropic Claude models, used for deep harmonic structure analysis and setlist planning.',
    keywords: ['anthropic', 'claude', 'api key', 'secret', 'sk-ant', 'assistant', 'model', 'ai'],
    kind: 'api',
    weight: 0,
  },
  {
    id: 'openai-api-key',
    lead: 'AI assistants',
    title: 'OpenAI API key',
    description: 'API key for OpenAI GPT models, used for metadata generation and audio feature extraction.',
    keywords: ['openai', 'gpt', 'api key', 'secret', 'sk-', 'assistant', 'model', 'ai'],
    kind: 'api',
    weight: 0,
  },
  {
    id: 'gemini-api-key',
    lead: 'AI assistants',
    title: 'Google (Gemini) API key',
    description: 'API key for Google Gemini models, used for multimodal music reasoning and set flow optimization.',
    keywords: ['google', 'gemini', 'api key', 'secret', 'aiza', 'assistant', 'model', 'ai'],
    kind: 'api',
    weight: 0,
  },
  {
    id: 'data-storage',
    lead: 'Storage and reset',
    title: 'Saved data and credentials',
    description: 'Clear local browser credentials, clear saved tokens, or reset preferences to defaults.',
    keywords: ['storage', 'credentials', 'tokens', 'clear', 'reset', 'defaults', 'localstorage', 'browser', 'data'],
    kind: 'login',
  },
  {
    id: 'about-system',
    lead: 'System information',
    title: 'About SongNodes',
    description: 'Design system version, locale, time zone and API address.',
    keywords: ['about', 'system', 'version', 'locale', 'timezone', 'songnodes', 'design system', 'melbourne', 'australia'],
    kind: 'about',
  },
];

interface CardGridCssVars extends React.CSSProperties {
  '--sn-card-min'?: string;
}

const CARD_GRID_STYLE: CardGridCssVars = {
  '--sn-card-min': 'var(--card-grid-min)',
};

const HIDDEN_SERVICES = new Set(['beatport']);

const SERVICE_SETUP: Record<string, ServiceSetupInfo> = {
  spotify: {
    intro: 'The Spotify Developer Dashboard app registration asks for:',
    fields: [
      { label: 'App name', value: 'SongNodes', copy: true },
      { label: 'App description', value: 'Personal DJ library and harmonic mixing assistant', copy: true },
      { label: 'Website', value: 'https://github.com/zvirb/songnodes', copy: true },
      { label: 'Redirect URI', value: 'http://127.0.0.1:3006/callback/spotify', mono: true, copy: true },
      { label: 'APIs used', value: 'Web API' },
    ],
    note: 'Redirect URI is mandatory for OAuth. Spotify requires loopback redirects as 127.0.0.1 (not localhost). Copy the Client ID, and click "View client secret" to copy the Client Secret.',
  },
  discogs: {
    intro: 'Generating a Personal Access Token on Discogs requires:',
    fields: [
      { label: 'Action', value: 'Log in and click "Generate new token"' },
      { label: 'Token description', value: 'SongNodes', copy: true },
    ],
    note: 'No application registration or redirect URI is required for Personal Access Tokens. Authenticated requests allow up to 60 queries per minute.',
  },
  lastfm: {
    intro: 'The Last.fm API account creation form asks for:',
    fields: [
      { label: 'Email', value: 'Your email address' },
      { label: 'Application name', value: 'SongNodes', copy: true },
      { label: 'Description', value: 'Personal music library and DJ setlist assistant', copy: true },
      { label: 'Application homepage', value: 'https://github.com/zvirb/songnodes', copy: true },
      { label: 'Callback URL', value: 'http://127.0.0.1:3006/callback/lastfm', mono: true, copy: true },
    ],
    note: 'Submitting the form generates both an API Key and a 32-character Shared Secret. Copy both values into the fields below.',
  },
  musicbrainz: {
    intro: 'MusicBrainz does not use API keys; it requires an identifying User-Agent header:',
    fields: [
      { label: 'Required format', value: 'AppName/Version ( contact-url-or-email )', mono: true, copy: true },
      { label: 'Recommended value', value: 'SongNodes/1.0 ( https://github.com/zvirb/songnodes )', mono: true, copy: true },
    ],
    note: 'Parentheses and valid contact info are mandatory under MusicBrainz terms. Generic User-Agents are blocked or throttled to 1 request per second.',
  },
  youtube: {
    intro: 'Creating a YouTube Data API key in Google Cloud Console asks for:',
    fields: [
      { label: 'Project', value: 'Create or select a project (e.g. SongNodes)' },
      { label: 'API library', value: 'Enable "YouTube Data API v3"' },
      { label: 'Credentials', value: 'Click "Create Credentials" → "API key"' },
    ],
    note: 'Under API restrictions, you can optionally restrict the key to "YouTube Data API v3". Copy the generated AIza... key.',
  },
  setlistfm: {
    intro: 'The Setlist.fm API key application form asks for:',
    fields: [
      { label: 'Account', value: 'Free account on setlist.fm' },
      { label: 'Application name', value: 'SongNodes', copy: true },
      { label: 'Application website', value: 'https://github.com/zvirb/songnodes', copy: true },
      { label: 'Description', value: 'Tracklist and setlist matching for DJ library management', copy: true },
    ],
    note: 'Free for non-commercial personal use. The key is provided immediately in your user profile under API settings.',
  },
  reddit: {
    intro: 'The Reddit app registration form asks for:',
    fields: [
      { label: 'App name', value: 'SongNodes', copy: true },
      { label: 'App type', value: 'Select "script" (for personal script / background scraper)' },
      { label: 'About URL', value: 'https://github.com/zvirb/songnodes', copy: true },
      { label: 'Redirect URI', value: 'http://127.0.0.1:3006/callback/reddit', mono: true, copy: true },
    ],
    note: 'The redirect URI is mandatory on the Reddit form even for script apps. Copy the Client ID (shown under the app name) and the Client Secret (labeled "secret").',
  },
  '1001tracklists': {
    intro: '1001Tracklists scraping requires an authenticated user account:',
    fields: [
      { label: 'Username', value: 'Your 1001tracklists.com account username' },
      { label: 'Email', value: 'Your email address' },
      { label: 'Password', value: 'Your 1001tracklists.com account password' },
    ],
    note: '1001Tracklists has no public developer API; SongNodes authenticates directly with your account credentials to scrape setlists and track tracklists.',
  },
  getsongbpm: {
    intro: 'The sign-up form behind Get key asks for three things:',
    fields: [
      { label: 'Website URL', value: 'https://github.com/zvirb/songnodes', copy: true },
      { label: 'Backlink URL', value: 'https://github.com/zvirb/songnodes#9-data-sources-and-attribution', copy: true },
      { label: 'Email', value: 'Your email address (the activation link is sent there)' },
    ],
    note: 'The backlink is mandatory: GetSongBPM suspends keys whose page no longer links to getsongbpm.com, so keep the credits line in the README.',
  },
};

const SERVICE_LABEL_MAP: Record<string, string> = {
  spotify: 'Spotify',
  discogs: 'Discogs',
  lastfm: 'Last.fm',
  musicbrainz: 'MusicBrainz',
  youtube: 'YouTube',
  setlistfm: 'Setlist.fm',
  reddit: 'Reddit',
  '1001tracklists': '1001Tracklists',
  getsongbpm: 'GetSongBPM',
};

const getModuleForKind = (kind: SettingMeta['kind']): 'paths' | 'harmony' | 'library' | undefined => {
  if (kind === 'api') return 'paths';
  if (kind === 'display') return 'harmony';
  if (kind === 'login') return 'library';
  return undefined;
};

const isTokenExpired = (expiresAt?: number): boolean => {
  if (!expiresAt) return true;
  return Date.now() >= (expiresAt - 5 * 60 * 1000);
};

const resolveTheme = (val: string): 'system' | 'dark' | 'light' | 'booth' => {
  if (val === 'dark' || val === 'light' || val === 'booth') return val;
  return 'system';
};

const resolveTextSize = (val: string): 's' | 'm' | 'l' | 'xl' => {
  if (val === 's' || val === 'l' || val === 'xl') return val;
  return 'm';
};

const resolveDensity = (val: string): 'comfortable' | 'compact' => {
  return val === 'compact' ? 'compact' : 'comfortable';
};

function insertSorted<T>(items: readonly T[], compare: (a: T, b: T) => number): T[] {
  const out: T[] = [];
  for (const item of items) {
    let idx = out.length;
    while (idx > 0 && compare(out[idx - 1], item) > 0) {
      idx -= 1;
    }
    out.splice(idx, 0, item);
  }
  return out;
}

const readDisclosureOpen = (rememberKey: string, fallback: boolean): boolean => {
  try {
    const saved = localStorage.getItem(`sn-disclosure:${rememberKey}`);
    if (saved === '1') return true;
    if (saved === '0') return false;
  } catch {
    return fallback;
  }
  return fallback;
};

interface SetupDisclosureProps {
  rememberKey: string;
  summary: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

const SetupDisclosure: React.FC<SetupDisclosureProps> = ({
  rememberKey,
  summary,
  defaultOpen = false,
  children,
}) => {
  const [open, setOpen] = useState<boolean>(() => readDisclosureOpen(rememberKey, defaultOpen));

  return (
    <details
      className="sn-disclosure"
      data-remember={rememberKey}
      open={open}
      onToggle={(e) => {
        const nextOpen = e.currentTarget.open;
        setOpen(nextOpen);
        try {
          localStorage.setItem(`sn-disclosure:${rememberKey}`, nextOpen ? '1' : '0');
        } catch {
          return;
        }
      }}
    >
      <summary>
        <span className="sn-disclosure__chev">
          <SnIcon name="chevron-right" size={16} />
        </span>
        {summary}
      </summary>
      <div className="sn-disclosure__body">
        {children}
      </div>
    </details>
  );
};

interface SetupFieldRowProps {
  field: ServiceSetupField;
}

const SetupFieldRow: React.FC<SetupFieldRowProps> = ({ field }) => {
  const [copied, setCopied] = useState(false);
  const [refused, setRefused] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const btnRef = useRef<HTMLButtonElement>(null);
  const fallbackRef = useRef<HTMLTextAreaElement>(null);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (timerRef.current !== undefined) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (refused && fallbackRef.current) {
      fallbackRef.current.focus();
      fallbackRef.current.select();
    }
  }, [refused]);

  const markCopied = () => {
    setRefused(false);
    setCopied(true);
    setAnnouncement(`${field.label} copied`);
    btnRef.current?.focus();
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  const tryLegacyCopy = (): boolean => {
    if (typeof document.execCommand !== 'function') return false;
    const ta = document.createElement('textarea');
    ta.value = field.value;
    ta.setAttribute('readonly', '');
    ta.className = 'sn-sr';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  };

  const handleCopy = async () => {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(field.value);
        markCopied();
        return;
      } catch {
        if (tryLegacyCopy()) {
          markCopied();
          return;
        }
      }
    } else if (tryLegacyCopy()) {
      markCopied();
      return;
    }
    setCopied(false);
    setRefused(true);
    setAnnouncement(`Copy isn’t allowed in this browser. The ${field.label.toLowerCase()} is selected for manual copy.`);
  };

  const isExternalLink = field.value.startsWith('https://');

  return (
    <>
      <dt>{field.label}</dt>
      <dd style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            minWidth: 0,
            maxWidth: '100%',
          }}
        >
          {isExternalLink ? (
            <TextLink
              href={field.value}
              external
              path
              breakAnywhere
              style={{ minWidth: 0, overflowWrap: 'anywhere' }}
            >
              {field.value}
            </TextLink>
          ) : field.mono ? (
            <code className="data" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              {field.value}
            </code>
          ) : (
            <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{field.value}</span>
          )}
          {field.copy ? (
            <>
              <button
                ref={btnRef}
                type="button"
                className="sn-btn sn-btn--quiet sn-btn--sm sn-btn--icon sn-copy-button sn-key-value-grid__copy"
                style={{ flexShrink: 0 }}
                aria-label={`Copy ${field.label}`}
                title={`Copy ${field.label}`}
                data-copy={field.value}
                data-state={copied ? 'copied' : undefined}
                onClick={() => {
                  void handleCopy();
                }}
              >
                <span className="sn-copy-button__idle">
                  <SnIcon name="copy" size={15} />
                </span>
                <span className="sn-copy-button__done">
                  <SnIcon name="check" size={15} />
                </span>
              </button>
              {copied ? (
                <span className="sn-key-value-grid__copied" style={{ flexShrink: 0 }} aria-hidden="true">
                  Copied
                </span>
              ) : null}
              <span className="sn-sr" aria-live="polite">
                {announcement}
              </span>
            </>
          ) : null}
        </div>
        {refused ? (
          <div className="sn-copy-button__fallback">
            <p>
              Copy isn’t allowed in this browser. The {field.label.toLowerCase()} is selected below: press <kbd>Ctrl</kbd> + <kbd>C</kbd> (<kbd>⌘</kbd> + <kbd>C</kbd> on Mac) to copy it.
            </p>
            <textarea
              ref={fallbackRef}
              readOnly
              value={field.value}
              aria-label={`${field.label} to copy`}
            />
            <div className="sn-row">
              <button
                type="button"
                className="sn-btn sn-btn--sm sn-copy-button"
                onClick={() => {
                  void handleCopy();
                }}
              >
                <span className="sn-copy-button__idle">
                  <SnIcon name="copy" size={15} />
                </span>
                <span className="sn-copy-button__done">
                  <SnIcon name="check" size={15} />
                </span>
                <span>Try copy again</span>
              </button>
            </div>
          </div>
        ) : null}
      </dd>
    </>
  );
};

export const SettingsPage: React.FC = () => {
  const { settingId } = useParams<{ settingId?: string }>();
  const searchFieldRef = useRef<HTMLDivElement>(null);

  const [prefs, setPrefs] = useState(() => SN.prefs.get());
  const { musicCredentials, credentials, general } = useStore();
  const [aiConfig, setAiConfig] = useState<AIKeyConfig>(() => getAIKeyConfig());
  const [searchQuery, setSearchQuery] = useState('');

  const [connectError, setConnectError] = useState<string | null>(null);
  const [confirmClearCredentials, setConfirmClearCredentials] = useState(false);
  const [confirmResetPrefs, setConfirmResetPrefs] = useState(false);

  const [scraperReqs, setScraperReqs] = useState<APIKeyRequirement[]>([]);
  const [scraperKeys, setScraperKeys] = useState<APIKey[]>([]);
  const [loadingScrapers, setLoadingScrapers] = useState(false);

  const refreshPrefs = (msg?: string) => {
    setPrefs(SN.prefs.get());
    if (msg) showToast(msg);
  };

  useEffect(() => {
    let isMounted = true;
    const fetchScrapers = async () => {
      setLoadingScrapers(true);
      try {
        const [reqRes, keysRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/v1/api-keys/requirements`),
          fetch(`${API_BASE_URL}/api/v1/api-keys`),
        ]);
        if (reqRes.ok && isMounted) {
          const reqData = await reqRes.json();
          setScraperReqs(reqData);
        }
        if (keysRes.ok && isMounted) {
          const keysData = await keysRes.json();
          setScraperKeys(keysData);
        }
      } catch (err) {
        console.error('Failed to fetch scraper keys info:', err);
      } finally {
        if (isMounted) setLoadingScrapers(false);
      }
    };
    void fetchScrapers();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const store = useStore.getState();
    for (const service of ['tidal', 'spotify'] as const) {
      if (!store.musicCredentials[service]?.accessToken) {
        const tokens = readOAuthSessionTokens(service);
        if (tokens) {
          store.credentials.updateCredentials(service, {
            ...tokens,
            isConnected: true,
            lastValidated: Date.now(),
          });
        }
      }
    }
  }, []);

  useEffect(() => {
    const handleOAuthMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const { type, tokens, error, service } = event.data || {};
      if (type === 'oauth-success' && tokens) {
        const serviceName = service || 'tidal';
        credentials.updateCredentials(serviceName, {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          expiresAt: tokens.expires_at,
          isConnected: true,
          lastValidated: Date.now(),
        });
        const name = serviceName === 'tidal' ? 'TIDAL' : serviceName.charAt(0).toUpperCase() + serviceName.slice(1);
        setConnectError(null);
        showToast(`${name} connected successfully`);
      } else if (type === 'oauth-error') {
        const serviceName = service || 'music service';
        setConnectError(`Couldn’t connect ${serviceName === 'tidal' ? 'TIDAL' : serviceName}: ${error}`);
      }
    };

    window.addEventListener('message', handleOAuthMessage);
    return () => window.removeEventListener('message', handleOAuthMessage);
  }, [credentials]);

  const connectTidal = async () => {
    try {
      general.setLoading(true);
      setConnectError(null);
      const redirectUri = oauthRedirectUri('/oauth/callback');
      const response = await fetch(`${API_BASE_URL}/api/v1/music-auth/tidal/oauth/init`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ redirect_uri: redirectUri }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({ detail: 'Failed to initialize' }));
        throw new Error(err.detail || 'Failed to initialize OAuth');
      }
      const data = await response.json();
      window.location.href = data.authorization_url;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection failed';
      setConnectError(`Couldn’t start the TIDAL connection: ${msg}`);
      general.setLoading(false);
    }
  };

  const connectSpotify = () => {
    setConnectError(null);
    const state = Array.from(crypto.getRandomValues(new Uint8Array(32)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    sessionStorage.setItem('spotify_auth_state', state);

    const redirectUri = oauthRedirectUri('/callback/spotify');
    const authorizeUrl = `${API_BASE_URL}/api/v1/music-auth/spotify/authorize?` + new URLSearchParams({
      redirect_uri: redirectUri,
      state: state,
    });
    window.location.href = authorizeUrl;
  };

  const handleSaveScraperKey = async (serviceName: string, keyName: string, keyValue: string) => {
    const response = await fetch(`${API_BASE_URL}/api/v1/api-keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_name: serviceName,
        key_name: keyName,
        key_value: keyValue,
        description: null,
      }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({ detail: 'Failed to save key' }));
      throw new Error(errData.detail || 'Failed to save key');
    }
    showToast(`${serviceName} API key saved`);
    const updated = await fetch(`${API_BASE_URL}/api/v1/api-keys`);
    if (updated.ok) setScraperKeys(await updated.json());
  };

  const handleTestScraperKey = async (serviceName: string, keyName: string) => {
    const response = await fetch(`${API_BASE_URL}/api/v1/api-keys/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ service_name: serviceName, key_name: keyName }),
    });
    const result = await response.json();
    const updated = await fetch(`${API_BASE_URL}/api/v1/api-keys`);
    if (updated.ok) setScraperKeys(await updated.json());
    if (response.ok && result.valid) {
      showToast(`${serviceName} key is valid`);
      return { ok: true, message: result.message || 'Key verified', testedAt: new Date().toISOString() };
    }
    return { ok: false, message: result.detail || result.message || 'Key test failed', testedAt: new Date().toISOString() };
  };

  const handleClearScraperKey = async (serviceName: string, keyName: string) => {
    const response = await fetch(`${API_BASE_URL}/api/v1/api-keys/${serviceName}/${keyName}`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({ detail: 'Failed to delete key' }));
      throw new Error(err.detail || 'Failed to delete key');
    }
    showToast(`${serviceName} API key removed`);
    const updated = await fetch(`${API_BASE_URL}/api/v1/api-keys`);
    if (updated.ok) setScraperKeys(await updated.json());
  };

  const isSpotifyConnected =
    Boolean(musicCredentials.spotify?.accessToken) &&
    musicCredentials.spotify?.isConnected === true &&
    !isTokenExpired(musicCredentials.spotify?.expiresAt);

  const isTidalConnected =
    Boolean(musicCredentials.tidal?.accessToken) &&
    musicCredentials.tidal?.isConnected === true &&
    !isTokenExpired(musicCredentials.tidal?.expiresAt);

  const renderServiceKeys = (service?: string) => {
    const visibleReqs = scraperReqs.filter(
      (req) => !HIDDEN_SERVICES.has(req.service_name) && (!service || req.service_name === service)
    );
    if (loadingScrapers) {
      return <LoadingPanel message="Loading scraper service keys…" rows={2} />;
    }
    if (!visibleReqs.length) {
      return <p className="sn-muted">No scraper API key requirements configured.</p>;
    }
    const shownSetup = new Set<string>();
    return (
      <div className="sn-page-settings__keys">
        {visibleReqs.map((req) => {
          const setup = SERVICE_SETUP[req.service_name];
          const serviceLabel = SERVICE_LABEL_MAP[req.service_name] || req.service_name;
          const setupBlock = setup && !shownSetup.has(req.service_name) ? (
            <SetupDisclosure
              rememberKey={`settings.setup.${req.service_name}`}
              summary={`${serviceLabel} setup instructions`}
            >
              <div className="sn-stack body-s">
                <p style={{ margin: 0 }}>{setup.intro}</p>
                <dl className="sn-key-value-grid">
                  {setup.fields.map((f) => (
                    <SetupFieldRow key={f.label} field={f} />
                  ))}
                </dl>
                {setup.note ? <p className="sn-muted" style={{ margin: 0 }}>{setup.note}</p> : null}
              </div>
            </SetupDisclosure>
          ) : null;
          if (setup) shownSetup.add(req.service_name);
          const existing = scraperKeys.find(
            (k) => k.service_name === req.service_name && k.key_name === req.key_name
          );
          const status: 'valid' | 'invalid' | 'unconfigured' =
            existing?.is_valid === true
              ? 'valid'
              : existing?.is_valid === false
              ? 'invalid'
              : 'unconfigured';

          return (
            <React.Fragment key={`${req.service_name}:${req.key_name}`}>
              {setupBlock}
              <SecretField
                label={req.display_name}
                savedMask={existing ? existing.masked_value : null}
                status={status}
                description={req.description}
                getKeyUrl={req.documentation_url}
                getKeyLabel="Get key"
                placeholder={`Paste ${req.display_name}`}
                onSave={async (keyVal) => {
                  await handleSaveScraperKey(req.service_name, req.key_name, keyVal);
                }}
                onTest={async () => {
                  return await handleTestScraperKey(req.service_name, req.key_name);
                }}
                onClear={async () => {
                  await handleClearScraperKey(req.service_name, req.key_name);
                }}
                lastTest={
                  existing?.last_tested_at
                    ? {
                        ok: existing.is_valid === true,
                        message: existing.test_error || (existing.is_valid ? 'Valid key' : 'Invalid key'),
                        testedAt: existing.last_tested_at,
                      }
                    : undefined
                }
              />
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  const renderSettingControl = (id: string, isSinglePage = false) => {
    switch (id) {
      case 'theme': {
        return (
          <div>
            <SegmentedControl
              label="Theme"
              value={resolveTheme(prefs.theme)}
              options={[
                { value: 'system', label: 'System' },
                { value: 'dark', label: 'Dark' },
                { value: 'light', label: 'Light' },
                { value: 'booth', label: 'Booth' },
              ]}
              onChange={(v) => {
                SN.prefs.setTheme(v);
                refreshPrefs(`Theme set to ${v.charAt(0).toUpperCase() + v.slice(1)}`);
              }}
              block={isSinglePage}
            />
          </div>
        );
      }

      case 'text-size': {
        return (
          <div>
            <SegmentedControl
              label="Text size"
              value={resolveTextSize(prefs.textSize)}
              options={[
                { value: 's', label: 'S', ariaLabel: 'Small' },
                { value: 'm', label: 'M', ariaLabel: 'Medium' },
                { value: 'l', label: 'L', ariaLabel: 'Large' },
                { value: 'xl', label: 'XL', ariaLabel: 'Extra large' },
              ]}
              onChange={(v) => {
                SN.prefs.setTextSize(v);
                refreshPrefs(`Text size set to ${v.toUpperCase()}`);
              }}
              block={isSinglePage}
            />
          </div>
        );
      }

      case 'row-density': {
        return (
          <div>
            <SegmentedControl
              label="Row density"
              value={resolveDensity(prefs.density)}
              options={[
                { value: 'comfortable', label: 'Comfortable', ariaLabel: 'Comfortable (40px)' },
                { value: 'compact', label: 'Compact', ariaLabel: 'Compact (32px)' },
              ]}
              onChange={(v) => {
                SN.prefs.setDensity(v);
                refreshPrefs(`Row density set to ${v}`);
              }}
              block={isSinglePage}
            />
          </div>
        );
      }

      case 'reduce-motion': {
        return (
          <fieldset className="sn-preferences-panel__set">
            <legend className="sn-sr">Motion</legend>
            <div className="sn-preferences-panel__radios">
              {MOTION_CHOICES.map((m) => (
                <Radio
                  key={m.value}
                  name="motion"
                  value={m.value}
                  label={m.label}
                  checked={prefs.motion === m.value}
                  onChange={() => {
                    SN.prefs.setMotion(m.value);
                    refreshPrefs(m.announce);
                  }}
                />
              ))}
            </div>
          </fieldset>
        );
      }

      case 'single-key-shortcuts': {
        const on = prefs.singleKey === 'on';
        return (
          <ul className="sn-switch-list">
            <li className="sn-switch">
              <div className="sn-switch__text">
                <span className="sn-switch__label" id="set-singlekey">Single-key shortcuts</span>
              </div>
              <button type="button" role="switch" className="sn-switch__control" aria-checked={on} aria-labelledby="set-singlekey"
                onClick={() => {
                  SN.prefs.setSingleKey(!on);
                  refreshPrefs(on ? 'Single-key shortcuts off' : 'Single-key shortcuts on');
                }}>
                <span className="sn-switch__state" aria-hidden="true">{on ? 'On' : 'Off'}</span>
                <span className="sn-switch__track" aria-hidden="true"><span className="sn-switch__thumb" /></span>
              </button>
            </li>
          </ul>
        );
      }

      case 'tidal-connection': {
        const creds = musicCredentials.tidal;
        const isExpired = Boolean(creds?.accessToken) && isTokenExpired(creds?.expiresAt);
        const isConn = isTidalConnected;
        const statusState: 'connected' | 'expired' | 'not-connected' | 'error' = connectError
          ? 'error'
          : isConn
          ? 'connected'
          : isExpired
          ? 'expired'
          : 'not-connected';

        return (
          <ServiceStatus
            service="TIDAL"
            state={statusState}
            expiresAt={creds?.expiresAt}
            detail={connectError || undefined}
            onConnect={connectTidal}
            onDisconnect={() => {
              clearOAuthSessionTokens('tidal');
              credentials.updateCredentials('tidal', {
                isConnected: false,
                accessToken: undefined,
                refreshToken: undefined,
                expiresAt: undefined,
              });
              showToast('TIDAL disconnected');
            }}
          />
        );
      }

      case 'spotify-connection': {
        const creds = musicCredentials.spotify;
        const isExpired = Boolean(creds?.accessToken) && isTokenExpired(creds?.expiresAt);
        const isConn = isSpotifyConnected;
        const statusState: 'connected' | 'expired' | 'not-connected' | 'error' = connectError
          ? 'error'
          : isConn
          ? 'connected'
          : isExpired
          ? 'expired'
          : 'not-connected';

        return (
          <ServiceStatus
            service="Spotify"
            state={statusState}
            expiresAt={creds?.expiresAt}
            detail={connectError || undefined}
            onConnect={connectSpotify}
            onDisconnect={() => {
              clearOAuthSessionTokens('spotify');
              credentials.updateCredentials('spotify', {
                isConnected: false,
                accessToken: undefined,
                refreshToken: undefined,
                expiresAt: undefined,
              });
              showToast('Spotify disconnected');
            }}
          />
        );
      }

      case 'preferred-ai-provider': {
        return (
          <div>
            <SegmentedControl<AIProvider>
              label="Preferred AI Provider"
              options={[
                { value: 'claude', label: 'Claude' },
                { value: 'openai', label: 'OpenAI' },
                { value: 'gemini', label: 'Gemini' },
              ]}
              value={aiConfig.preferredProvider || 'claude'}
              onChange={(val) => {
                const updated = setPreferredAIProvider(val);
                setAiConfig(updated);
                showToast(`Preferred AI provider set to ${val.toUpperCase()}`);
              }}
              block={isSinglePage}
            />
          </div>
        );
      }

      case 'anthropic-api-key': {
        return (
          <div>
            <SecretField
              label="Anthropic (Claude) API key"
              savedMask={getMaskedKey(aiConfig.claudeApiKey)}
              status={aiConfig.claudeStatus || 'unconfigured'}
              onSave={async (key) => {
                const updated = await saveAIKey('claude', key);
                setAiConfig(updated);
                showToast('Anthropic API key saved');
              }}
              onTest={async () => {
                const res = await validateAIKey('claude');
                setAiConfig(getAIKeyConfig());
                if (res.ok) showToast('Anthropic API key is valid');
                return res;
              }}
              onClear={async () => {
                const updated = await clearAIKey('claude');
                setAiConfig(updated);
                showToast('Anthropic API key removed');
              }}
              lastTest={
                aiConfig.lastTestedAt?.claude
                  ? { ok: aiConfig.claudeStatus === 'valid', testedAt: aiConfig.lastTestedAt.claude }
                  : undefined
              }
              getKeyUrl="https://console.anthropic.com/settings/keys"
              getKeyLabel="Get Anthropic key"
              placeholder="sk-ant-..."
            />
          </div>
        );
      }

      case 'openai-api-key': {
        return (
          <div>
            <SecretField
              label="OpenAI API key"
              savedMask={getMaskedKey(aiConfig.openaiApiKey)}
              status={aiConfig.openaiStatus || 'unconfigured'}
              onSave={async (key) => {
                const updated = await saveAIKey('openai', key);
                setAiConfig(updated);
                showToast('OpenAI API key saved');
              }}
              onTest={async () => {
                const res = await validateAIKey('openai');
                setAiConfig(getAIKeyConfig());
                if (res.ok) showToast('OpenAI API key is valid');
                return res;
              }}
              onClear={async () => {
                const updated = await clearAIKey('openai');
                setAiConfig(updated);
                showToast('OpenAI API key removed');
              }}
              lastTest={
                aiConfig.lastTestedAt?.openai
                  ? { ok: aiConfig.openaiStatus === 'valid', testedAt: aiConfig.lastTestedAt.openai }
                  : undefined
              }
              getKeyUrl="https://platform.openai.com/api-keys"
              getKeyLabel="Get OpenAI key"
              placeholder="sk-..."
            />
          </div>
        );
      }

      case 'gemini-api-key': {
        return (
          <div>
            <SecretField
              label="Google (Gemini) API key"
              savedMask={getMaskedKey(aiConfig.geminiApiKey)}
              status={aiConfig.geminiStatus || 'unconfigured'}
              onSave={async (key) => {
                const updated = await saveAIKey('gemini', key);
                setAiConfig(updated);
                showToast('Gemini API key saved');
              }}
              onTest={async () => {
                const res = await validateAIKey('gemini');
                setAiConfig(getAIKeyConfig());
                if (res.ok) showToast('Gemini API key is valid');
                return res;
              }}
              onClear={async () => {
                const updated = await clearAIKey('gemini');
                setAiConfig(updated);
                showToast('Gemini API key removed');
              }}
              lastTest={
                aiConfig.lastTestedAt?.gemini
                  ? { ok: aiConfig.geminiStatus === 'valid', testedAt: aiConfig.lastTestedAt.gemini }
                  : undefined
              }
              getKeyUrl="https://aistudio.google.com/app/apikey"
              getKeyLabel="Get Gemini key"
              placeholder="AIza..."
            />
          </div>
        );
      }

      case 'scraper-keys':
        return renderServiceKeys();

      case 'data-storage': {
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
              <Button
                kind="danger-quiet"
                onClick={() => setConfirmClearCredentials(true)}
              >
                Clear saved credentials…
              </Button>
              <Button
                kind="quiet"
                onClick={() => setConfirmResetPrefs(true)}
              >
                Reset preferences to defaults
              </Button>
            </div>
            <p className="sn-muted body-s" style={{ margin: 0 }}>
              Clearing credentials removes stored TIDAL and Spotify OAuth tokens in this browser.
            </p>
          </div>
        );
      }

      case 'about-system': {
        return (
          <div>
            <dl className="sn-key-value-grid">
              <dt>Design system</dt>
              <dd className="sn-mono">{SN.version || '2.0'}</dd>
              <dt>Locale</dt>
              <dd className="sn-mono">{SN.locale || 'en-AU'} · {SN.timeZone || 'Australia/Melbourne'}</dd>
              <dt>API endpoint</dt>
              <dd className="sn-mono" style={{ overflowWrap: 'anywhere' }}>{API_BASE_URL || '/api'}</dd>
            </dl>
          </div>
        );
      }

      default:
        if (id.startsWith('service-')) return renderServiceKeys(id.slice('service-'.length));
        return null;
    }
  };

  const filteredSettings = useMemo(() => {
    const serviceCards: SettingMeta[] = [];
    const seenServices = new Set<string>();
    const keyCounts = new Map<string, number>();

    for (const req of scraperReqs) {
      if (HIDDEN_SERVICES.has(req.service_name)) continue;
      keyCounts.set(req.service_name, (keyCounts.get(req.service_name) ?? 0) + 1);
    }

    const sortedReqs = insertSorted(scraperReqs, (a, b) => a.display_order - b.display_order);

    for (const req of sortedReqs) {
      if (HIDDEN_SERVICES.has(req.service_name)) continue;
      if (!seenServices.has(req.service_name)) {
        seenServices.add(req.service_name);
        const name = SERVICE_LABEL_MAP[req.service_name] || req.service_name;
        serviceCards.push({
          id: `service-${req.service_name}`,
          lead: 'Pipeline services',
          title: `${name} API keys`,
          description: `Manage API keys required by the ${name} background enrichment scraper.`,
          keywords: ['scraper', 'api keys', req.service_name, name.toLowerCase(), 'enrichment', 'data', 'pipeline'],
          kind: req.service_name === '1001tracklists' ? 'login' : 'api',
          weight: keyCounts.get(req.service_name) ?? 1,
        });
      }
    }

    const kindOrder: Record<SettingMeta['kind'], number> = { api: 1, display: 2, login: 3, about: 4 };
    const allSettings = insertSorted([...SETTINGS_LIST, ...serviceCards], (a, b) => {
      if (kindOrder[a.kind] !== kindOrder[b.kind]) {
        return kindOrder[a.kind] - kindOrder[b.kind];
      }
      return (a.weight ?? 0) - (b.weight ?? 0);
    });

    if (!searchQuery.trim()) return allSettings;
    const q = searchQuery.toLowerCase().trim();
    return allSettings.filter((item) => {
      const matchText = [
        item.lead,
        item.title,
        item.description,
        ...item.keywords,
      ].join(' ').toLowerCase();
      return matchText.includes(q);
    });
  }, [searchQuery, scraperReqs]);

  const currentSetting = useMemo<SettingMeta | null>(() => {
    if (!settingId) return null;

    const foundStatic = SETTINGS_LIST.find((s) => s.id === settingId);
    if (foundStatic) return foundStatic;

    if (settingId === 'scraper-keys') {
      return {
        id: 'scraper-keys',
        lead: 'Pipeline services',
        title: 'Service API keys',
        description: 'API keys used by the background enrichment and scrapers, one section per service.',
        keywords: ['scraper', 'api keys', 'enrichment', 'pipeline'],
        kind: 'api',
      };
    }

    if (settingId.startsWith('service-')) {
      const serviceName = settingId.replace('service-', '');
      if (HIDDEN_SERVICES.has(serviceName)) return null;

      const req = scraperReqs.find((r) => r.service_name === serviceName);
      if (req || settingId === 'service-1001tracklists' || settingId === 'service-spotify' || settingId === 'service-discogs') {
        const name = SERVICE_LABEL_MAP[serviceName] || serviceName;
        return {
          id: settingId,
          lead: 'Pipeline services',
          title: `${name} API keys`,
          description: `Manage API keys required by the ${name} background enrichment scraper.`,
          keywords: ['scraper', 'api keys', serviceName, name.toLowerCase(), 'enrichment', 'data', 'pipeline'],
          kind: serviceName === '1001tracklists' ? 'login' : 'api',
        };
      }
    }

    return null;
  }, [settingId, scraperReqs]);

  usePageHeader({
    lead: 'Services',
    title: currentSetting ? currentSetting.title : settingId ? 'Setting not found' : 'Settings',
    current: 'services',
  });

  const renderDialogs = () => (
    <>
      <ConfirmDialog
        open={confirmClearCredentials}
        title="Clear saved credentials?"
        confirmLabel="Clear credentials"
        typedValue="clear"
        onConfirm={() => {
          clearOAuthSessionTokens('tidal');
          clearOAuthSessionTokens('spotify');
          credentials.clearCredentials();
          setConfirmClearCredentials(false);
          showToast('Saved credentials cleared');
        }}
        onCancel={() => setConfirmClearCredentials(false)}
        facts={['TIDAL and Spotify disconnect in this browser.', 'Server-side secrets are unaffected.']}
      >
        This removes saved music service tokens in this browser. You will need to connect services again.
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmResetPrefs}
        title="Reset preferences to defaults?"
        confirmLabel="Reset preferences"
        onConfirm={() => {
          SN.prefs.setTheme('system');
          SN.prefs.setTextSize('m');
          SN.prefs.setDensity('comfortable');
          SN.prefs.setMotion('system');
          SN.prefs.setSingleKey(true);
          refreshPrefs('Preferences reset to defaults');
          setConfirmResetPrefs(false);
        }}
        onCancel={() => setConfirmResetPrefs(false)}
      >
        This will restore theme, text size, density, motion and single-key shortcut settings to default values.
      </ConfirmDialog>
    </>
  );

  if (settingId) {
    if (!currentSetting) {
      return (
        <main className="sn-page__main sn-page-settings" id="main" tabIndex={-1}>
          <PageHeader
            mod="services"
            here="Setting not found"
            lead="Services"
            title="Setting not found"
            desc="The requested setting page does not exist."
          />
        </main>
      );
    }

    return (
      <main className="sn-page__main sn-page-settings" id="main" tabIndex={-1}>
        <PageHeader
          mod="services"
          here={currentSetting.title}
          lead="Services"
          title={currentSetting.title}
          desc={currentSetting.description}
        />

        <Card
          className="sn-page-settings__detail"
          variant={currentSetting.kind === 'about' ? 'neutral' : 'tonal'}
          module={getModuleForKind(currentSetting.kind)}
          eyebrow={currentSetting.lead}
          title={currentSetting.title}
        >
          <p className="body-s sn-muted" style={{ margin: 0 }}>
            {currentSetting.description}
          </p>
          {renderSettingControl(currentSetting.id, true)}
        </Card>

        {renderDialogs()}
      </main>
    );
  }

  return (
    <main className="sn-page__main sn-page-settings" id="main" tabIndex={-1}>
      <PageHeader
        mod="services"
        lead="Services"
        title="Settings"
        desc="Manage streaming connections, API keys, appearance, display preferences, and local data."
      />

      <div className="sn-page-settings__overview">
        <SearchField
          ref={searchFieldRef}
          className="sn-page-settings__search"
          value={searchQuery}
          onChange={setSearchQuery}
          label="Search settings and preferences"
          placeholder="Search settings, API keys, appearance…"
          shortcut
        />

        {filteredSettings.length === 0 ? (
          <EmptyPanel
            icon={Search}
            title="No settings found"
            actions={
              <Button
                onClick={() => {
                  setSearchQuery('');
                  requestAnimationFrame(() => {
                    searchFieldRef.current?.querySelector('input')?.focus();
                  });
                }}
              >
                Clear search filter
              </Button>
            }
          >
            No setting cards match “{searchQuery}”. Try searching for “theme”, “key”, “spotify”, or “density”.
          </EmptyPanel>
        ) : (
          <div
            className="sn-card-grid sn-page-settings__grid"
            style={CARD_GRID_STYLE}
          >
            {filteredSettings.map((item) => (
              <Card
                key={item.id}
                className="sn-page-settings__card"
                variant={item.kind === 'about' ? 'neutral' : 'tonal'}
                module={getModuleForKind(item.kind)}
                eyebrow={item.lead}
                title={item.title}
              >
                <p className="body-s sn-muted" style={{ margin: 0 }}>
                  {item.description}
                </p>
                {renderSettingControl(item.id, false)}
                <div
                  className="sn-card__foot"
                  style={{
                    justifyContent: 'flex-end',
                  }}
                >
                  <Link className="sn-link sn-m-services" to={`/settings/${item.id}`}>
                    Open setting page →
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {renderDialogs()}
    </main>
  );
};

export default SettingsPage;
