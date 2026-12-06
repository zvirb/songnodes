
import { useEffect, useState, useCallback, useRef } from 'react';
import useStore from '../store/useStore';
import { API_BASE_URL } from '../lib/apiBase';
import { debugLog } from '../lib/debugLog';

interface TokenRefreshState {
  isRefreshing: boolean;
  lastRefresh: number | null;
  error: string | null;
}

interface UseTokenRefreshReturn extends TokenRefreshState {
  forceRefresh: (service: 'spotify' | 'tidal') => Promise<void>;
}


const REFRESH_BUFFER_MS = 5 * 60 * 1000;

const CHECK_INTERVAL_MS = 60 * 1000;

const withCrossTabLock = async <T>(lockName: string, action: () => Promise<T>): Promise<T> => {
  // See ADR-063: use Web Locks API for cross-tab OAuth refresh mutual exclusion
  if (typeof navigator !== 'undefined' && navigator.locks && typeof navigator.locks.request === 'function') {
    return navigator.locks.request(lockName, { mode: 'exclusive' }, async () => {
      return await action();
    });
  }

  // See ADR-063: fall back to localStorage TTL mutex when Web Locks is unavailable
  const lockKey = `mutex_lock_${lockName}`;
  const lockTimeoutMs = 10000;
  const lockId = Math.random().toString(36).substring(2);

  const acquireLock = (): boolean => {
    const now = Date.now();
    const existing = localStorage.getItem(lockKey);
    if (existing) {
      try {
        const { id, expiresAt } = JSON.parse(existing);
        if (id !== lockId && now < expiresAt) {
          return false;
        }
      } catch (e) {
      }
    }
    localStorage.setItem(lockKey, JSON.stringify({ id: lockId, expiresAt: now + lockTimeoutMs }));
    return true;
  };

  const start = Date.now();
  while (!acquireLock()) {
    if (Date.now() - start > 12000) {
      throw new Error(`Timeout acquiring cross-tab lock for ${lockName}`);
    }
    await new Promise(res => setTimeout(res, 100));
  }

  try {
    return await action();
  } finally {
    const existing = localStorage.getItem(lockKey);
    if (existing) {
      try {
        const { id } = JSON.parse(existing);
        if (id === lockId) {
          localStorage.removeItem(lockKey);
        }
      } catch (e) {
        localStorage.removeItem(lockKey);
      }
    }
  }
};

export const useTokenRefresh = (): UseTokenRefreshReturn => {
  const { musicCredentials, credentials } = useStore();
  const [state, setState] = useState<TokenRefreshState>({
    isRefreshing: false,
    lastRefresh: null,
    error: null
  });

  const refreshInProgress = useRef<Map<string, Promise<void>>>(new Map());

  const needsRefresh = useCallback((expiresAt?: number): boolean => {
    if (!expiresAt) return false;
    return Date.now() >= (expiresAt - REFRESH_BUFFER_MS);
  }, []);

  const refreshToken = useCallback(async (service: 'spotify' | 'tidal'): Promise<void> => {
    if (refreshInProgress.current.has(service)) {
      debugLog(`[useTokenRefresh] Refresh already in progress for ${service}, waiting...`);
      return refreshInProgress.current.get(service);
    }

    const serviceData = musicCredentials[service];

    if (!serviceData?.refreshToken) {
      console.warn(`[useTokenRefresh] No refresh token available for ${service}`);
      return;
    }

    if (!needsRefresh(serviceData.expiresAt)) {
      debugLog(`[useTokenRefresh] ${service} token still valid, skipping refresh`);
      return;
    }

    debugLog(`[useTokenRefresh] Refreshing ${service} access token...`);
    setState(prev => ({ ...prev, isRefreshing: true, error: null }));

    const refreshPromise = (async () => {
      try {
        await withCrossTabLock(`token_refresh_${service}`, async () => {
          // See ADR-063: re-verify token expiry inside cross-tab lock to prevent refresh storms
          const currentStoreState = useStore.getState();
          const currentData = currentStoreState.musicCredentials[service];

          if (!currentData?.refreshToken) {
            console.warn(`[useTokenRefresh] No refresh token available for ${service}`);
            return;
          }

          if (!needsRefresh(currentData.expiresAt)) {
            debugLog(`[useTokenRefresh] ${service} token was refreshed by another tab/session, skipping network request`);
            return;
          }

          debugLog(`[useTokenRefresh] Refreshing ${service} access token under lock...`);
          setState(prev => ({ ...prev, isRefreshing: true, error: null }));

          const response = await fetch(
            `${API_BASE_URL}/api/v1/music-auth/${service}/refresh?refresh_token=${encodeURIComponent(currentData.refreshToken!)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' }
            }
          );

          if (!response.ok) {
            const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
            throw new Error(error.detail || `HTTP ${response.status}`);
          }

          const data = await response.json();

          if (!data.success || !data.access_token) {
            throw new Error('Invalid token response from server');
          }

          const expiresInSeconds = Number(data.expires_in) || 3600;
          const newExpiresAt = Date.now() + (expiresInSeconds * 1000);

          if (newExpiresAt <= Date.now()) {
            throw new Error('Refreshed token has already expired');
          }

          currentStoreState.credentials.updateCredentials(service, {
            accessToken: data.access_token,
            refreshToken: data.refresh_token || currentData.refreshToken,
            expiresAt: newExpiresAt,
            tokenType: data.token_type || 'Bearer',
            isConnected: true,
            lastValidated: Date.now()
          });

          try {
            await fetch(`${API_BASE_URL}/api/v1/music-auth/store-token`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                service,
                access_token: data.access_token,
                refresh_token: data.refresh_token || currentData.refreshToken,
                expires_in: expiresInSeconds,
                token_type: data.token_type,
                scope: data.scope
              })
            });
            debugLog(`[useTokenRefresh] ${service} token refreshed and stored in database`);
          } catch (dbError) {
            console.warn(`[useTokenRefresh] Failed to store ${service} token in database:`, dbError);
          }

          setState(prev => ({
            ...prev,
            isRefreshing: false,
            lastRefresh: Date.now(),
            error: null
          }));

          debugLog(`[useTokenRefresh] ${service} token refreshed successfully`);
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error(`[useTokenRefresh] ❌ Failed to refresh ${service} token:`, errorMessage);

        setState(prev => ({
          ...prev,
          isRefreshing: false,
          error: errorMessage
        }));

        if (
          errorMessage.includes('invalid_grant') ||
          errorMessage.includes('Invalid refresh token') ||
          errorMessage.includes('expired') ||
          errorMessage.includes('401')
        ) {
          console.warn(`[useTokenRefresh] ${service} refresh token is invalid/expired, clearing credentials`);
          const currentStoreState = useStore.getState();
          const currentData = currentStoreState.musicCredentials[service];
          currentStoreState.credentials.updateCredentials(service, {
            ...currentData,
            isConnected: false,
            accessToken: undefined,
            refreshToken: undefined,
            expiresAt: undefined
          });
        }

        throw error;
      } finally {
        refreshInProgress.current.delete(service);
      }
    })();

    refreshInProgress.current.set(service, refreshPromise);

    return refreshPromise;
  }, [musicCredentials, credentials, needsRefresh]);

  const forceRefresh = useCallback(async (service: 'spotify' | 'tidal'): Promise<void> => {
    debugLog(`[useTokenRefresh] Force refresh requested for ${service}`);
    return refreshToken(service);
  }, [refreshToken]);

  const checkAllTokens = useCallback(async () => {
    const services: Array<'spotify' | 'tidal'> = ['spotify', 'tidal'];

    for (const service of services) {
      const serviceData = musicCredentials[service];

      if (!serviceData?.accessToken || !serviceData?.isConnected) {
        continue;
      }

      if (needsRefresh(serviceData.expiresAt)) {
        try {
          await refreshToken(service);
        } catch (error) {
          console.warn(`[useTokenRefresh] Failed to refresh ${service}, will retry on next interval`);
        }
      }
    }
  }, [musicCredentials, needsRefresh, refreshToken]);

  useEffect(() => {
    debugLog('[useTokenRefresh] Automatic token refresh enabled');

    checkAllTokens();

    const intervalId = setInterval(() => {
      checkAllTokens();
    }, CHECK_INTERVAL_MS);

    return () => {
      debugLog('[useTokenRefresh] Automatic token refresh disabled');
      clearInterval(intervalId);
    };
  }, [checkAllTokens]);

  useEffect(() => {
    const services: Array<'spotify' | 'tidal'> = ['spotify', 'tidal'];

    services.forEach(service => {
      const serviceData = musicCredentials[service];
      if (serviceData?.accessToken && serviceData?.isConnected) {
        const expiresIn = serviceData.expiresAt ? Math.floor((serviceData.expiresAt - Date.now()) / 1000) : 'unknown';
        debugLog(`[useTokenRefresh] ${service} token status: ${serviceData.isConnected ? 'connected' : 'disconnected'}, expires in: ${expiresIn}s`);
      }
    });
  }, [musicCredentials]);

  return {
    ...state,
    forceRefresh
  };
};

export default useTokenRefresh;
