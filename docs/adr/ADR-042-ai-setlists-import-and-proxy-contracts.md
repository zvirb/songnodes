# ADR-042: AI Setlists Deduplication, Ledger Writes, and AI Proxy Contracts

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/features/aiSetlists/api/dedupe.ts`
  - `frontend/src/features/aiSetlists/api/importRun.ts`
  - `frontend/src/features/aiSetlists/api/proxyRun.ts`

## Context

Three invariants in `frontend/src/features/aiSetlists/api/` govern correctness and security:

1. **Batch track deduplication (`dedupe.ts`):** A generated payload can contain multiple setlists that share previously unseen tracks. Without updating the in-memory `existingTrackKeys` set as new setlists are processed, `tracksNew` would count the same new track once per setlist.
2. **Retry-safe ledger updates (`importRun.ts`):** `importSetlists` tracks imported setlists in browser `localStorage` via the returned `ledger` list. Recording non-`2xx` or thrown failures in `ledger` would permanently suppress retries on subsequent dedupe passes.
3. **Server-side AI proxy & web search gating (`proxyRun.ts`):** Provider API keys live on the backend proxy (`aiProxyComplete`), never in the browser bundle, and `web_search: true` is only supported/honoured for the `gemini` provider.

## Decision

1. Mutate `existingTrackKeys.add(tk)` inside `dedupe` whenever an unseen track is counted toward `tracksNew` so duplicates within the same batch are only counted once.
2. Only increment `created`/`replayed` and push `ledgerKey(sl)` to `outcome.ledger` in `importSetlists` when `res.ok` (`2xx`) is true; non-`2xx` responses and network errors push to `outcome.failed` and omit the ledger entry.
3. Route setlist generation queries through `aiProxyComplete` and pass `web_search: provider === 'gemini' && options.webSearch === true` so non-Gemini providers never receive `web_search: true` and credentials remain on the server.

## Consequences

Future refactors to AI setlist deduplication, batch importing, or provider routing must preserve single-count track accounting per batch, `2xx`-only ledger recording, server-side key custody, and Gemini-only `web_search` forwarding.
