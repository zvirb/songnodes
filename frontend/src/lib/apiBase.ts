// See ADR-064: validate origin against SSRF and open-redirect injection
export function isTrustedOrigin(originOrUrl: string): boolean {
  if (!originOrUrl) return true;

  const trimmed = originOrUrl.trim();

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }

  if (trimmed.includes('\\') || trimmed.includes('@')) {
    return false;
  }

  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
    const url = new URL(trimmed, base);
    const protocol = url.protocol.toLowerCase();

    if (protocol !== 'http:' && protocol !== 'https:') {
      return false;
    }

    const allowedEnv = import.meta.env.VITE_ALLOWED_ORIGINS;
    if (allowedEnv && allowedEnv.trim() !== '*') {
      const allowedOrigins = allowedEnv.split(',').map((o: string) => o.trim().toLowerCase());

      const isSameOrigin = typeof window !== 'undefined' && url.origin.toLowerCase() === window.location.origin.toLowerCase();
      const hostname = url.hostname.toLowerCase();
      const isLoopback = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';

      const isAllowed = allowedOrigins.some((allowed: string) => {
        if (!allowed) return false;
        if (allowed.startsWith('http://') || allowed.startsWith('https://')) {
          return url.origin.toLowerCase() === allowed.replace(/\/$/, '').toLowerCase();
        }
        return hostname === allowed.toLowerCase();
      });

      return isSameOrigin || isLoopback || isAllowed;
    }

    return true;
  } catch {
    return false;
  }
}

export function validateApiBaseUrl(rawUrl: string | undefined): string {
  if (!rawUrl) return '';

  const trimmed = rawUrl.trim().replace(/\/$/, '');
  if (!trimmed) return '';

  if (isTrustedOrigin(trimmed)) {
    return trimmed;
  }

  console.warn(`[Security] Untrusted API_BASE_URL rejected: "${rawUrl}". Falling back to same-origin.`);
  return '';
}

// See ADR-064: default to same-origin /api proxy; validate explicit cross-origin overrides
export const API_BASE_URL = validateApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

// See ADR-064: allow VITE_OAUTH_REDIRECT_ORIGIN because Spotify requires 127.0.0.1 loopback
export function oauthRedirectUri(path: string): string {
  const safePath = path.startsWith('/') ? path : `/${path}`;
  const rawOrigin = import.meta.env.VITE_OAUTH_REDIRECT_ORIGIN;
  const fallbackOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  let origin = fallbackOrigin;
  if (rawOrigin && isTrustedOrigin(rawOrigin)) {
    origin = rawOrigin.trim().replace(/\/$/, '');
  } else if (rawOrigin) {
    console.warn(`[Security] Untrusted VITE_OAUTH_REDIRECT_ORIGIN rejected: "${rawOrigin}". Falling back to current origin.`);
  }

  return `${origin}${safePath}`;
}
