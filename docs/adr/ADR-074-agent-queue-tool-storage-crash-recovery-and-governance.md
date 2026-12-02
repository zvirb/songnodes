# ADR-074: Agent Queue Tool Storage, Crash Recovery, and Governance Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `plan/agent-queue/tools/monitor_refresh.py`
  - `plan/agent-queue/tools/queue.py`

## Context

The agent queue tool (`plan/agent-queue/tools/queue.py`) and Queue Monitor refresh utility (`monitor_refresh.py`) implement strict SQLite-backed transactional storage, crash recovery, and governance rules tested in `tests/test_agent_queue.py`:

1. **`qdb.py` schema parity & branch isolation (`queue.py`):**
   - `QDB_SCHEMA` matches Queue Monitor's `qdb.py` (`meta`, `tasks`, `status`) while persisting `state_meta`, `claims`, and `batches` so full state reconstructs byte-for-byte. Each checkout uses one SQLite store for one branch (default `main`).
2. **Windows/VM safe atomic replacement (`queue.py`):**
   - Private DB copies go to `QDB_TMP` or `/tmp` rather than shared VM mounts (which refuse deletion); `os.replace` retries on Windows `PermissionError` while concurrent readers copy `queue.db`.
3. **Crash-lag tolerance & Git catalog isolation (`queue.py`):**
   - `state.json` may lag `queue.db` by one write after a crash (`prev_state_sha`), whereas external edits are refused rather than silently overwriting either copy. Tasks merged via Git `QUEUE.md` exclude active leases.
   - Authoritative saves write `queue.db` (checked via optimistic `generation` guard) before regenerating views, and flip `queue-db.json` mode last only after byte-identical verification. `qdb-import` dispatches before generic load to allow store mismatch recovery. Views are derived artifacts for crash recovery, never authoritative state.
4. **Governance & ownership invariants (`queue.py`):**
   - `GOVERNANCE.md` prose edits (`WQ00210`) are noted while rule-row edits (`WQ00220`/`Q033`) are refused (ignoring whitespace padding). Pending `GOVERNANCE.md` updates restore prior text if `save()` fails.
   - Expensive checks run outside the metadata mutex with ownership rechecked inside; `role_writable` (`Q028`) restricts owned paths by role; `Q029` tooling tasks require a second run to close `Done` after review; recovered owners are blocked from token-gated calls.
5. **Dual-method count cross-check (`monitor_refresh.py`):**
   - Cross-checks task counts via task states against terminal events plus never-completed tasks, exiting `3` on disagreement.

## Decision

Keep all schema parity, temp-dir/retry replacement, crash-lag/generation checks, authoritative-first write ordering, governance immutability, mutex/token boundaries, and dual-method monitor verification intact, with one-line `# See ADR-074` pointers in code.

## Consequences

Violating write ordering risks corrupting queue state across concurrent agents or crashes; putting temp copies on shared VM mounts or skipping Windows retry replacement fails readers; and relaxing governance/token guards breaks `tests/test_agent_queue.py`.
