# ADR-075: Jules Launcher and Prompt Builder Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `plan/build_ds_prompts.py`
  - `plan/build_rs_prompts.py`
  - `plan/build_upgrade_prompts.py`
  - `plan/launch_jules.py`
  - `plan/work-queue-2026-10-30/seed.py`

## Context

Batch dispatch and prompt-generation scripts under `plan/` encode several non-obvious ordering and CLI safeguards:

1. **Dependency claiming order & Graph split (`build_ds_prompts.py`):**
   - Sorts `DS2` (the Graph page) last when computing transitive component ownership so smaller pages claim their own components first; splits `DS2` (~70 files) into `DS2A` and `DS2B` so one agent session is not overloaded.
2. **Restructure wave ordering (`build_rs_prompts.py`, `launch_jules.py`):**
   - `L1`–`L4` are scoped as one-job repairs of merged `PR #158` code; `RETIRED` packages replaced by `plan/RESTRUCTURE.md` are blocked from dispatch; `DS16` and `U7` (Postgres 18 migration) are held unless explicitly named via `--only`; `U8` stays in wave 4 after waves 1–3 edit workflows.
3. **Jules CLI silent-failure detection (`launch_jules.py`):**
   - `jules remote new` can exit `0` even when session creation fails, so output text must be checked for `"Session is created"` rather than trusting exit code alone.
4. **Source-build compiler dependencies & per-doc JSON seeding (`build_upgrade_prompts.py`, `work-queue-2026-10-30/seed.py`):**
   - Upgrades retain build-stage compilers for Python packages without `cp315` PyPI wheels; `seed.py` writes one JSON file per document so `ArtifactData` batches can reference each by `file_path`.

## Decision

Preserve ownership ordering, `DS2` splitting, `RETIRED`/`HOLD` dispatch guards, Jules output checking, compiler stage notes, and per-document JSON emission, leaving one-line `# See ADR-075` pointers in code.

## Consequences

Dispatching retired or held packages creates conflicting PRs; claiming `DS2` before smaller pages leaves pages without component ownership; and relying solely on `jules` exit code `0` misses failed remote session starts.
