# ADR-049: Playwright Request Blocking Allowlist Precedence and Route Order

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `scrapers/utils/playwright_helpers.py`

## Context

`scrapers/utils/playwright_helpers.py` intercepts Playwright page requests to drop images, stylesheets, fonts, analytics, and ads while keeping API/JSON/framework traffic intact:

1. **Allowlist precedence (`should_abort_request`):** Patterns in `ALLOW_LIST_PATTERNS` (`/api/`, `/graphql`, `.json`, `react`, `vue`, etc.) can overlap with blocked resource types or URL patterns. Checking the allowlist first guarantees critical data endpoints and scripts are never aborted.
2. **Route-first registration (`page_methods_with_blocking`):** Playwright executes `playwright_page_methods` in sequence. The `route` interception call must be registered first so blocking rules take effect before `wait_for_selector` or `wait_for_load_state` triggers or waits on network traffic.

## Decision

Keep `ALLOW_LIST_PATTERNS` evaluated ahead of `BLOCKED_RESOURCE_TYPES` and `BLOCKED_URL_PATTERNS`, and keep the `route` interception entry first in `page_methods_with_blocking`.

## Consequences

Reordering allowlist vs blocklist checks or moving `route` after navigation/wait calls would drop required API payloads or leak unblocked asset traffic before interception attaches.
