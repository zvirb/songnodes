import React, { useEffect, useRef, useState } from 'react';
import { Title, Button } from './ds';
import { SnIcon } from '../lib/songnodes';
import { API_BASE_URL } from '../lib/apiBase';
import { useStore } from '../store/useStore';

export type OAuthMusicService = 'tidal' | 'spotify';

export interface OAuthSessionTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  tokenType?: string;
  scope?: string;
}

export function clearOAuthSessionTokens(service: OAuthMusicService): void {
  const storageKey = `${service}_oauth_tokens`;
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
  }
  try {
    localStorage.removeItem(storageKey);
  } catch {
  }
}

function parseOAuthSessionTokens(raw: string): OAuthSessionTokens | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  const accessToken = Reflect.get(parsed, 'access_token');
  if (typeof accessToken !== 'string' || accessToken.trim() === '') {
    return null;
  }

  const rawExpiresAt = Reflect.get(parsed, 'expires_at');
  let expiresAt: number | undefined;
  if (rawExpiresAt !== undefined && rawExpiresAt !== null) {
    if (
      typeof rawExpiresAt !== 'number' ||
      !Number.isFinite(rawExpiresAt) ||
      rawExpiresAt <= Date.now()
    ) {
      return null;
    }
    expiresAt = rawExpiresAt;
  }

  const refreshToken = Reflect.get(parsed, 'refresh_token');
  const tokenType = Reflect.get(parsed, 'token_type');
  const scope = Reflect.get(parsed, 'scope');

  return {
    accessToken,
    refreshToken: typeof refreshToken === 'string' ? refreshToken : undefined,
    expiresAt,
    tokenType: typeof tokenType === 'string' ? tokenType : undefined,
    scope: typeof scope === 'string' ? scope : undefined,
  };
}

// See ADR-094: migrate legacy localStorage tokens and purge bad ones
export function readOAuthSessionTokens(service: OAuthMusicService): OAuthSessionTokens | null {
  const storageKey = `${service}_oauth_tokens`;

  try {
    const sessionRaw = sessionStorage.getItem(storageKey);
    if (sessionRaw !== null) {
      const tokens = parseOAuthSessionTokens(sessionRaw);
      if (!tokens) {
        clearOAuthSessionTokens(service);
        return null;
      }
      return tokens;
    }

    const localRaw = localStorage.getItem(storageKey);
    if (localRaw !== null) {
      const tokens = parseOAuthSessionTokens(localRaw);
      if (!tokens) {
        clearOAuthSessionTokens(service);
        return null;
      }
      sessionStorage.setItem(storageKey, localRaw);
      localStorage.removeItem(storageKey);
      return tokens;
    }
  } catch {
    return null;
  }

  return null;
}

const OAuthCallback: React.FC = () => {
  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
  const [message, setMessage] = useState('Processing authentication...');
  const [service, setService] = useState<'tidal' | 'spotify' | string>('tidal');

  // See ADR-090: ref guard prevents duplicate callback handling in Strict Mode
  const hasProcessed = useRef(false);

  useEffect(() => {
    const handleOAuthCallback = async () => {
      if (hasProcessed.current) {
        return;
      }
      hasProcessed.current = true;

      try {
        const pathname = window.location.pathname;
        console.log('[OAuth] Callback pathname:', pathname);

        let detectedService: string;
        if (pathname.includes('/callback/spotify') || pathname.includes('spotify')) {
          detectedService = 'spotify';
        } else if (pathname.includes('/oauth/callback') || pathname.includes('tidal')) {
          detectedService = 'tidal';
        } else if (pathname.includes('reddit')) {
          detectedService = 'reddit';
        } else if (pathname.includes('lastfm')) {
          detectedService = 'lastfm';
        } else {
          const match = pathname.match(/\/callback\/([^/?#]+)/);
          if (match && match[1]) {
            detectedService = match[1].toLowerCase();
          } else {
            console.error('[OAuth] Unable to determine service from path:', pathname);
            throw new Error('Unable to determine authentication service. Please try again.');
          }
        }

        setService(detectedService);
        console.log('[OAuth] Detected service:', detectedService);

        const serviceName = detectedService.charAt(0).toUpperCase() + detectedService.slice(1);

        if (detectedService !== 'spotify' && detectedService !== 'tidal') {
          setStatus('success');
          setMessage(`${serviceName} callback received. SongNodes authenticates using the API credentials saved in Settings.`);
          if (window.opener) {
            window.opener.postMessage({
              type: 'oauth-success',
              service: detectedService,
            }, window.location.origin);
            setTimeout(() => {
              if (window.opener) window.close();
            }, 3000);
          }
          return;
        }

        const urlParams = new URLSearchParams(window.location.search);
        const code = urlParams.get('code');
        const state = urlParams.get('state');
        const error = urlParams.get('error');
        const errorDescription = urlParams.get('error_description');

        // See ADR-090: strip OAuth params from URL history immediately to prevent leakage
        if (window.location.search || window.location.hash) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }

        if (error) {
          setStatus('error');
          setMessage(`Authentication failed: ${errorDescription || error}`);

          if (window.opener) {
            window.opener.postMessage({
              type: 'oauth-error',
              service: detectedService,
              error: error,
              error_description: errorDescription
            }, window.location.origin);
          }

          setTimeout(() => {
            if (window.opener) {
              window.close();
            } else {
              window.location.href = '/';
            }
          }, 3000);
          return;
        }

        if (!code || !state) {
          setStatus('error');
          setMessage('Missing required OAuth parameters');
          setTimeout(() => window.location.href = '/', 3000);
          return;
        }

        // See ADR-090: consume pre-flight nonce from sessionStorage for OAuth CSRF check
        const candidateKeys = [
          `${detectedService}_auth_state`,
          'spotify_auth_state',
          'tidal_auth_state',
          'oauth_state',
          `${detectedService}_oauth_state`,
          `oauth_state_${detectedService}`
        ];

        let storedState: string | null = null;
        for (const key of candidateKeys) {
          const stored = sessionStorage.getItem(key) || localStorage.getItem(key);
          if (stored) {
            storedState = stored;
            sessionStorage.removeItem(key);
            localStorage.removeItem(key);
            break;
          }
        }

        if ((storedState && state !== storedState) || (!storedState && detectedService === 'spotify')) {
          console.error('[OAuth] CSRF state verification failed:', { returnedState: state, expectedState: storedState });
          setStatus('error');
          setMessage('Authentication failed: OAuth state mismatch or invalid nonce (potential CSRF attack).');

          if (window.opener) {
            window.opener.postMessage({
              type: 'oauth-error',
              service: detectedService,
              error: 'state_mismatch',
              error_description: 'OAuth state parameter verification failed'
            }, window.location.origin);
          }

          setTimeout(() => {
            if (window.opener) {
              window.close();
            } else {
              window.location.href = '/';
            }
          }, 3000);
          return;
        }

        setMessage(`Exchanging authorization code for ${serviceName} access token...`);

        // See ADR-090: exchange code server-side so client secret never reaches browser
        const callbackEndpoint = detectedService === 'spotify'
          ? `${API_BASE_URL}/api/v1/music-auth/spotify/callback`
          : `${API_BASE_URL}/api/v1/music-auth/tidal/oauth/callback`;

        console.log(`[OAuth] Calling ${detectedService} callback endpoint:`, callbackEndpoint);
        console.log(`[OAuth] Authorization code: ${code.substring(0, 10)}...`);
        console.log(`[OAuth] State: ${state.substring(0, 10)}...`);

        const response = await fetch(
          `${callbackEndpoint}?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`,
          {
            method: 'GET'
          }
        );

        console.log(`[OAuth] ${serviceName} callback response status:`, response.status);

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ detail: 'Unknown error' }));
          console.error('[OAuth] Token exchange failed:', errorData);

          let userMessage = errorData.detail || `HTTP ${response.status}`;
          if (userMessage.includes('Invalid or expired state')) {
            userMessage = 'OAuth session expired. This can happen if you took too long to authorize or if the backend restarted. Please try connecting again.';
          }
          throw new Error(userMessage);
        }

        const tokenData = await response.json();
        console.log(`[OAuth] ${serviceName} token data received:`, {
          success: tokenData.success,
          hasAccessToken: !!tokenData.access_token,
          hasRefreshToken: !!tokenData.refresh_token,
          expiresIn: tokenData.expires_in
        });

        if (!tokenData.success || !tokenData.access_token) {
          throw new Error('Invalid token response from server');
        }

        setStatus('success');
        setMessage(`${serviceName} authentication successful! Closing window...`);

        const now = Date.now();
        const expiresAt = now + ((tokenData.expires_in || 3600) * 1000);
        if (expiresAt <= now) {
          throw new Error('Received expired token from authentication server');
        }

        const tokens = {
          access_token: tokenData.access_token,
          refresh_token: tokenData.refresh_token,
          expires_in: tokenData.expires_in,
          expires_at: expiresAt,
          token_type: tokenData.token_type,
          scope: tokenData.scope
        };

        // See ADR-090: persist tokens with explicit expiry rather than indefinite storage
        const storageKey = `${detectedService}_oauth_tokens`;
        sessionStorage.setItem(storageKey, JSON.stringify(tokens));
        localStorage.removeItem(storageKey);
        console.log(`[OAuth] Stored ${serviceName} tokens in sessionStorage with key:`, storageKey);

        if (detectedService === 'tidal' || detectedService === 'spotify') {
          useStore.getState().credentials.updateCredentials(detectedService, {
            accessToken: tokenData.access_token,
            refreshToken: tokenData.refresh_token,
            expiresAt,
            tokenType: tokenData.token_type || 'Bearer',
            isConnected: true,
            lastValidated: now,
          });
        }

        try {
          const storeResponse = await fetch(`${API_BASE_URL}/api/v1/music-auth/store-token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              service: detectedService,
              access_token: tokenData.access_token,
              refresh_token: tokenData.refresh_token,
              expires_in: tokenData.expires_in,
              token_type: tokenData.token_type,
              scope: tokenData.scope
            })
          });

          if (storeResponse.ok) {
            console.log(`[OAuth] ✅ Stored ${serviceName} tokens in database for enrichment service`);
          } else {
            console.warn(`[OAuth] ⚠️ Failed to store ${serviceName} tokens in database (enrichment may not work)`);
          }
        } catch (dbError) {
          console.error(`[OAuth] Failed to store tokens in database:`, dbError);
        // See ADR-090: backend token sync failure is non-fatal when client tokens succeed
        }

        if (window.opener) {
          console.log(`[OAuth] Posting success message to parent window for service: ${detectedService}`);
          window.opener.postMessage({
            type: 'oauth-success',
            service: detectedService,
            tokens: tokens
          }, window.location.origin);

          setTimeout(() => window.close(), 1500);
        } else {
          setTimeout(() => window.location.href = '/', 1500);
        }

      } catch (error) {
        console.error('OAuth callback error:', error);
        setStatus('error');
        setMessage(`Authentication failed: ${error instanceof Error ? error.message : 'Unknown error'}`);

        if (window.opener) {
          window.opener.postMessage({
            type: 'oauth-error',
            error: error instanceof Error ? error.message : 'Unknown error'
          }, window.location.origin);
        }

        setTimeout(() => {
          if (window.opener) {
            window.close();
          } else {
            window.location.href = '/';
          }
        }, 3000);
      }
    };

    handleOAuthCallback();
  }, []);

  return (
    <main
      className="sn-page-auth"
      id="main"
      tabIndex={-1}
      aria-busy={status === 'processing' ? 'true' : undefined}
    >
      {status === 'error' ? (
        <section className="sn-error-state sn-error-state--panel" data-status="bad" aria-labelledby="oauth-error-title" role="alert">
          <div className="sn-error-state__icon" aria-hidden="true"><SnIcon name="alert-triangle" size={20} /></div>
          <Title size="title-s" as="h1" className="sn-error-state__title" id="oauth-error-title">Authentication failed</Title>
          <div className="sn-error-state__text">{message}</div>
          <div className="sn-error-state__actions">
            <Button
              kind="primary"
              onClick={() => window.opener ? window.close() : window.location.href = '/'}
            >
              Try again
            </Button>
          </div>
        </section>
      ) : (
        <section
          className="sn-card sn-page-auth__card"
          aria-labelledby="oauth-status-title"
          aria-busy={status === 'processing' ? 'true' : undefined}
        >
          <div className="sn-card__head">
            <Title size="title-s" as="h1" className="sn-card__primary" id="oauth-status-title">
              {status === 'processing' && `Connecting: ${service.charAt(0).toUpperCase() + service.slice(1)}`}
              {status === 'success' && `${service.charAt(0).toUpperCase() + service.slice(1)}: Connected`}
            </Title>
          </div>

          <div className="sn-card__body">
            {status === 'processing' && (
              <span className="sn-spinner" aria-hidden="true" />
            )}
            <p className="body">{message}</p>
          </div>
        </section>
      )}
    </main>
  );
};

export default OAuthCallback;
