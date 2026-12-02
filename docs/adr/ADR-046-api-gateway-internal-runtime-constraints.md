# ADR-046: Internal API Gateway Runtime Constraints and Adapter Contracts

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/api-gateway-internal/main.py`
  - `services/api-gateway-internal/adapters/lastfm.py`
  - `services/api-gateway-internal/adapters/musicbrainz.py`
  - `services/api-gateway-internal/adapters/spotify.py`

## Context

Five runtime and integration constraints govern `services/api-gateway-internal`:

1. **`sys.path` bootstrap (`main.py`, `adapters/lastfm.py`, `adapters/musicbrainz.py`, `adapters/spotify.py`):** When running or importing from inside `services/api-gateway-internal`, Python needs the parent `services/` directory on `sys.path` so `common.secrets_manager` and `common.api_gateway` resolve without installing `services` as a wheel.
2. **Spotify search list contract (`adapters/spotify.py`):** `common.api_gateway.SpotifyClient.search_track` returns a single dict (or `None`), whereas FastAPI `/api/spotify/search` consumers expect a list; `SpotifyAdapter.search_track` wraps a truthy single dict as `[result]`.
3. **Plaintext internal OTLP export (`main.py`):** `OTLPSpanExporter` exports trace spans over gRPC to Tempo on the internal cluster network (`http://tempo:4317`) without TLS (`insecure=True`).
4. **MusicBrainz rate limit (`main.py`):** MusicBrainz strictly enforces 1 request/second per User-Agent/IP and blocks clients that exceed it; `rate_limiter.configure_provider("musicbrainz", rate=1.0, capacity=1)` caps throughput accordingly.
5. **Non-fatal cache warming (`main.py`):** Startup `warm_cache()` failures are logged and caught inside `lifespan` so transient external provider outages do not block the API gateway from starting.

## Decision

Keep the `services/` `sys.path` bootstrap in `main.py` and the unified adapters until `services/common` is packaged as an installable distribution, preserve the `[result]` list wrapper in `SpotifyAdapter.search_track`, retain `insecure=True` for in-cluster Tempo OTLP, enforce `1.0` req/s on MusicBrainz, and keep startup cache warming non-fatal.

## Consequences

Removing `sys.path.insert(0, ...)` without packaging `services/common` breaks runtime imports; unwrapping `[result]` breaks `/api/spotify/search` callers; raising MusicBrainz above `1.0` req/s risks upstream bans; letting `warm_cache()` crash startup couples gateway availability to external APIs.
