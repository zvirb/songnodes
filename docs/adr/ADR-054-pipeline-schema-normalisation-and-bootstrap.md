# ADR-054: Pipeline SQLite Column Upgrade, NFKD Normalisation, and Script Bootstrap

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `pipeline/build_db.py`
  - `pipeline/djlib/normalise.py`
  - `pipeline/djlib/ref_mb_resolver.py`
  - `pipeline/run_weekly.py`

## Context

Four non-obvious runtime constraints govern the standalone `pipeline/` tooling:

1. **In-place SQLite schema upgrades (`build_db.py`):** Existing local SQLite track DBs created before `isrc`, `mbid`, `camelot_key`, and `preview` columns were added are upgraded in place via `PRAGMA table_info(tracks)` + `ALTER TABLE` instead of requiring full DB regeneration.
2. **Stdlib NFKD normalisation (`djlib/normalise.py`):** `unicodedata.normalize('NFKD', ...).encode('ascii', 'ignore')` provides a zero-dependency approximation of `unidecode` for Latin diacritics while avoiding extra binary/third-party runtime requirements (accepting reduced fidelity on complex non-Latin transliterations).
3. **Default password file path (`djlib/ref_mb_resolver.py`):** `_PASSWORD_FILE_PATH` (`ref_mb/secrets/ref_mb_admin_password.txt`) names the local filesystem location where `ref_mb` setup writes its password file — it is a path convention, not an embedded credential.
4. **Script `sys.path` bootstrap (`run_weekly.py`):** Prepends the repository root to `sys.path` when invoked directly (`python pipeline/run_weekly.py`) so `pipeline.djlib.*` imports resolve without editable installation.

## Decision

Preserve the in-place `ALTER TABLE` migration in `build_db.py`, stdlib NFKD ASCII folding in `normalise.py`, `_PASSWORD_FILE_PATH` default path convention in `ref_mb_resolver.py`, and repo-root `sys.path` bootstrap in `run_weekly.py`.

## Consequences

Dropping the `PRAGMA` column check breaks existing SQLite track DBs; changing NFKD folding alters deduplication keys; removing the `sys.path` bootstrap breaks direct `python pipeline/run_weekly.py` invocations.
