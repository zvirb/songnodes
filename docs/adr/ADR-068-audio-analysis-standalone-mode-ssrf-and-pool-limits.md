# ADR-068: Audio Analysis Standalone Mode, SSRF Guard, and Pool Limits

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/audio-analysis/main.py`
  - `services/audio-analysis/tests/unit/test_analyze_url.py`

## Context

`services/audio-analysis` runs both as a queue-backed worker (`/analyze`) and as a lightweight HTTP analyzer (`POST /analyze-url`):

1. **Optional DB & RabbitMQ startup (`main.py` lifespan):**
   - Both the `asyncpg` pool and RabbitMQ consumer setup are intentionally optional on startup so `POST /analyze-url` starts and reports healthy without Postgres or AMQP; only `/analyze` and queue consumption require them.
2. **Asyncpg connection recycling (`main.py`):**
   - Configures `max_queries=50000` and `max_inactive_connection_lifetime=1800` (30 minutes) to recycle long-lived pool connections and bound memory growth.
3. **Hardcoded Deezer CDN SSRF allowlist (`main.py` `PREVIEW_HOSTS`, `_preview_url`):**
   - Allowed download hosts are hardcoded in `PREVIEW_HOSTS` (`cdnt-preview.dzcdn.net`, `cdns-preview-[0-9a-f].dzcdn.net`) with no environment override, and `_preview_url` rebuilds requests onto `https://<matched_host><path>?<query>` while disabling redirects (`follow_redirects=False`) so callers cannot pivot the service toward internal or arbitrary hosts.
4. **Standalone `TestClient` fixture (`tests/unit/test_analyze_url.py`):**
   - `client()` intentionally returns `TestClient(main.app)` without entering a `with` context manager so FastAPI lifespan startup (DB pool and RabbitMQ connections) is skipped in standalone unit tests.

## Decision

Keep optional DB/RabbitMQ lifespan initialization, `max_queries`/`max_inactive_connection_lifetime` pool bounds, hardcoded Deezer `PREVIEW_HOSTS` SSRF rebuilding, and context-manager-free `TestClient(main.app)` instantiation in `test_analyze_url.py`, each documented via a one-line `# See ADR-068` pointer.

## Consequences

Making DB or RabbitMQ fatal on startup breaks standalone `/analyze-url` deployments; wrapping `TestClient` in `with` in `test_analyze_url.py` triggers unnecessary lifespan initialization; and loosening `PREVIEW_HOSTS` or enabling redirects opens SSRF vectors.
