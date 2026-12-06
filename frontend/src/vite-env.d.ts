/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_OAUTH_REDIRECT_ORIGIN?: string;
  readonly VITE_WS_URL?: string;
  readonly VITE_SPOTIFY_CLIENT_ID?: string;
  readonly VITE_TIDAL_CLIENT_ID?: string;
  readonly VITE_PROMETHEUS_URL?: string;
  // See ADR-006: keep VITE_ENABLE_WAVE_ROUTING off until milestone-6 validation
  readonly VITE_ENABLE_WAVE_ROUTING?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
