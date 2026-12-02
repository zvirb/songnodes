# ADR-070: API Gateway Proxy, Backup, and Fail-Open Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `services/api-gateway/backup.js`
  - `services/api-gateway/middleware/rateLimit.js`
  - `services/api-gateway/middleware/security.js`
  - `services/api-gateway/server-simple.js`
  - `services/api-gateway/server.js`

## Context

`services/api-gateway` handles proxying, rate limiting, security validation, and Postgres backup/restore operations with several subtle operational invariants:

1. **Shell-free `execFile` and `pg_restore` warning tolerance (`backup.js`):**
   - `pg_dump`, `psql`, and `pg_restore` are invoked via `child_process.execFile` with argument arrays rather than shell commands to prevent command injection.
   - `pg_restore` frequently exits non-zero on non-fatal warnings, so errors are rejected only when `stderr` contains `'ERROR'`.
2. **Fail-open Redis rate limiting & IP blocklist (`middleware/rateLimit.js`):**
   - When the Redis client is unavailable, rate-limit lookups return default allowance counters and IP blocklist checks skip blocking so gateway traffic continues rather than failing closed on cache outages.
3. **JSON-safe SQLi detection regexes (`middleware/security.js`):**
   - SQL-injection request checks use targeted patterns to avoid false positives on valid JSON request bodies.
4. **Express proxy mounting & CORS loopback parity (`server.js`, `server-simple.js`):**
   - Proxy routes register via `app.use(createProxyMiddleware({ pathFilter: path, ... }))` rather than `app.use(path, ...)` because Express strips the mount path when using `app.use(path, ...)`, preventing `pathRewrite` from matching the prefix.
   - Per-service `...config` spread is placed after default options (`changeOrigin`, `secure`) so service entries can override defaults (e.g., extended timeouts for heavy imports).
   - CORS configuration allows both `localhost` and `127.0.0.1` origins for browser compatibility.

## Decision

Preserve `execFile` invocations and `pg_restore` warning handling in `backup.js`, fail-open Redis rate/IP checks in `rateLimit.js`, JSON-safe SQLi regexes in `security.js`, `pathFilter`-based proxy registration, trailing `...config` spread, and loopback CORS origins, leaving one-line `// See ADR-070` pointers at each site.

## Consequences

Switching back to shell execution opens command-injection risks; rejecting any non-zero `pg_restore` exit code fails restores on harmless warnings; failing closed on Redis outage takes down API routing; and mounting proxies with `app.use(path, ...)` breaks downstream `pathRewrite` rules.
