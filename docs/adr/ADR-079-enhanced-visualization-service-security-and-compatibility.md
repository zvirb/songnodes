# ADR-079: Enhanced Visualization Service Security and Compatibility

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/enhanced-visualization-service/minimal-server.js`
  - `services/enhanced-visualization-service/src/index.ts`
  - `services/enhanced-visualization-service/src/services/auth.ts`
  - `services/enhanced-visualization-service/src/utils/logger.ts`
  - `services/enhanced-visualization-service/src/utils/middleware.ts`
  - `services/enhanced-visualization-service/websocket-stress-test.js`

## Context

`services/enhanced-visualization-service` maintains several compatibility shims and security defaults for Fastify, WebSockets, WebGL, and Elasticsearch logging:

1. **WebSocket query-parameter JWT fallback (`minimal-server.js`, `src/services/auth.ts`):**
   - Extracts bearer JWTs from `Authorization` headers first and falls back to query-string tokens on WebSocket upgrades because browser `WebSocket` APIs cannot set arbitrary request headers during the HTTP upgrade handshake.
2. **Fastify logger cast, Helmet WebGL policies, and env init (`src/index.ts`):**
   - Casts the custom Pino-compatible Winston adapter to satisfy Fastify's strict logger interface; relaxes Helmet policies (`crossOriginEmbedderPolicy`/`crossOriginResourcePolicy`) needed for WebGL/Web Worker execution; and reads Docker Compose environment variables directly at service init.
3. **Elasticsearch client typing escape (`src/utils/logger.ts`):**
   - Applies targeted type assertions around optional `tls` and `apm` options to remain compatible across Elasticsearch client versions.
4. **Production error redaction (`src/utils/middleware.ts`):**
   - Strips stack traces from HTTP error responses when running in production.
5. **High-concurrency listener limit (`websocket-stress-test.js`):**
   - Increases `EventEmitter.defaultMaxListeners` so load tests can open up to 10,000 concurrent WebSocket clients without listener warnings/failures.

## Decision

Preserve query-string JWT fallback for WebSockets, Fastify logger compatibility casting, Helmet WebGL relaxation, Elasticsearch TLS/APM type escapes, production stack redaction, and stress-test listener limits, marking each site with a one-line `// See ADR-079` pointer.

## Consequences

Removing the query-token fallback breaks browser WebSocket authentication; re-enabling strict Helmet COEP breaks worker/WebGL loading; removing the Fastify/Elasticsearch type escapes breaks compilation against upstream type definitions; and leaking stack traces in production exposes internal paths.
