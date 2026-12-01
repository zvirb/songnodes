"""15 Nov 2026 SongNodes queue: backend tasks (Markus chose "Widen queue").
Rule Q016 / decision D011 opened only these paths to the queue: services/rest_api/routers/user_auth.py,
scrapers/pipelines/persistence_pipeline.py, scrapers/tests, docs/DATA_LAYER.md. Writes records-3.json.
Usage: python3 build_backend_records.py STATUS.json  (STATUS.json from queue.py status --json)"""
import json, sys
from pathlib import Path
HERE = Path(__file__).parent; W = 'wave-2026-11-15'
st = json.loads(Path(sys.argv[1]).read_text(encoding='utf8'))
COMMON = ['Role backend (rule Q016): the precheck/verify gates are the frontend ones (design-system check, tsc) and do not test Python, so the run must also run the named pytest files and paste their output into the proposal notes; the integrator re-runs them before apply and records "not run" honestly if it cannot',
          'Owned paths only, one job, about 400 changed lines (AGENTS.md 1-3); no container, service or database action; no .env']
def rec(code, prio, desc, resources, criteria, deps=()):
    return dict(origin=f'{W}:{code}', type='deviation', priority=prio, role='backend', description=desc, resources=resources,
                criteria=criteria + COMMON, dependencies=list(deps), source='TODO-ARCHITECTURAL-IMPROVEMENTS.md#' + code)
r1 = [rec('SN-T02', 1, 'SN-T02: no login succeeds without a configured user in the Duo/password auth router (PR #578): remove any default admin login',
          ['file:services/rest_api/routers/user_auth.py', 'file:tests/rest_api/test_user_auth_no_default.py'],
          ['Reproduce first: the router has changed since the 7 Nov report (#578, #602); if no default login exists, report a false positive with evidence and add the regression test only',
           'Test: tests/rest_api/test_user_auth_no_default.py proves no login without a configured user']),
      rec('SN-T05', 1, 'SN-T05: stop the unified scraper at bronze: a scrape writes bronze rows only and library/ingest creates silver once (also removes the Unknown Artist silver writes, standing-rule R8)',
          ['file:scrapers/pipelines/persistence_pipeline.py', 'file:scrapers/tests/test_scraper_bronze_only.py'],
          ['Gap sn-be-gap-scraper-bronze-only (high). Supersedes the MDB1 brief (linking scraper-written silver to bronze), which is not queued because silver writes leave the scraper',
           'Keep the BRZ1 per-row savepoints; check that ingestion already adopts bronze rows (docs/DATA_LAYER.md line 111) before removing the silver path, else stop and say what is missing',
           'Test: scrapers/tests/test_scraper_bronze_only.py plus the existing scrapers/tests suite'])]
out = r1
if '--with-docs' in sys.argv:
    t05 = {t['origin']: t['id'] for t in st['tasks']}[f'{W}:SN-T05']
    out = [rec('SN-T06', 2, 'SN-T06: document the real layer model in docs/DATA_LAYER.md after SN-T05 (scraper writes bronze only; one silver ETL; retire or keep data-transformer stated plainly)',
               ['file:docs/DATA_LAYER.md'], ['Docs and compose must name the same jobs; CLAUDE.md is read-only here, list any CLAUDE.md change as a follow-up'], deps=[t05])]
(HERE / ('records-3b.json' if '--with-docs' in sys.argv else 'records-3.json')).write_text(json.dumps(out, indent=1), encoding='utf8'); print(len(out))
