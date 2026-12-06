# ADR-056: Frontend AI Services Honest Metadata and Server-Side Key Custody

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `frontend/src/services/aiService.ts`
  - `frontend/src/services/apiKeyService.ts`

## Context

The frontend AI integration layer enforces data integrity and credential isolation invariants:

1. **Honest unknown metadata (`aiService.ts`):** When building LLM transition prompts (`formatTrackInfo`), missing track titles are reported explicitly (`A track with no title recorded`) and missing artists omit the `by ...` clause rather than synthesizing placeholder metadata.
2. **Server-side AI proxy (`aiService.ts`):** `executeClaude` sends completion requests through `POST /api/v1/ai/complete` via `aiProxyComplete` so raw provider API keys remain exclusively on the backend.
3. **Key storage isolation & legacy cleanup (`apiKeyService.ts`):**
   - `AI_KEY_SERVICE` maps each frontend provider (`claude`, `openai`, `gemini`) to the exact server service/key names expected by `services/rest_api/routers/ai_proxy.py`; the browser stores only masked values (`masked_value`) for display.
   - `purgeRawAIKeys` strips any legacy unmasked keys stored in `localStorage` by older builds when reading saved configuration.
   - `validateAIKey` performs lightweight format validation locally when given a key, while `/api/v1/api-keys/test` always validates the key stored server-side.

## Decision

Keep honest missing-metadata prompt formatting, server-side AI proxy routing, `ai_proxy.py`-aligned `AI_KEY_SERVICE` names, `purgeRawAIKeys` cleanup on read, and server-side key validation.

## Consequences

Never persist raw provider API keys in browser storage, never bypass `aiProxyComplete` to call provider APIs directly from the browser, and keep `purgeRawAIKeys` in place while older clients may retain legacy storage entries.
