"""Build the 15 Nov 2026 SongNodes queue wave (Markus: outstanding work, design checks,
checks of implemented features, invented features, full container rebuilds for e2e).
Phase 1 writes records-1.json (everything except the e2e rebuilds).
Phase 2 (--phase 2 STATUS.json) writes records-2.json: the e2e rebuild tasks, whose
dependencies are the IDs the queue assigned in phase 1. Re-running is safe: origins dedupe."""
import json, sys
from pathlib import Path
HERE = Path(__file__).parent
W = 'wave-2026-11-15'
FE = 'frontend/src/'
DS_CRIT = ("Follow the current design system in full (design-system/ cards, docs/design-system/CODE_REFERENCE.md): tokens and sn-* classes only, "
           "no hex/rgb/px or local overrides; if a needed pattern is missing, do not invent one: release with the exact remainder naming the missing pattern")
COMMON = ["Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
          "Never write a design-system version number into notes; say 'the current design system'"]

def rec(code, typ, prio, desc, resources, criteria, deps=(), role='frontend', source=None):
    return dict(origin=f'{W}:{code}', type=typ, priority=prio, role=role, description=desc,
                resources=resources, criteria=criteria + COMMON, dependencies=list(deps),
                source=source or 'plan/agent-queue/imports/2026-11-15-wave/build_records.py', code=code)

out = []
# ---- A. outstanding implementation found in the wider project ----
out += [
 rec('OT-AX1', 'deviation', 1, 'AX1: make /sources/targets and /pipeline pass axe WCAG 2.2 AA (contrast, button names, replace truncate/300px last-error cell) in dark, light and booth',
     ['file:'+FE+'components/TargetTracksManager.tsx', 'file:'+FE+'components/TargetTracksManager.css', 'file:'+FE+'components/MusicServiceSearch.tsx', 'file:'+FE+'pages/ScraperProgressPage.tsx', 'file:'+FE+'pages/ScraperProgressPage.css'],
     ['Brief: plan/agents/AX1_a11y_targets_pipeline.md (never merged; ScraperProgressPage still has className truncate with maxWidth 300px)', 'Reproduce with frontend/tests/e2e/accessibility.spec.ts -g "sources/targets|pipeline" where browsers are available', DS_CRIT, 'Update existing unit tests for changed labels only'],
     source='plan/agents/AX1_a11y_targets_pipeline.md'),
 rec('OT-SNT09', 'deviation', 1, 'SN-T09 (frontend part): OAuth tokens written by OAuthCallback to sessionStorage must have a reader; Send to TIDAL finds a token after a fresh login; no 404 in the graph page network log',
     ['file:'+FE+'components/OAuthCallback.tsx', 'file:'+FE+'pages/SettingsPage.tsx', 'file:'+FE+'pages/GraphPage.tsx'],
     ['Source: TODO-ARCHITECTURAL-IMPROVEMENTS.md SN-T09 (gap sn-fe-gap-oauth-session-tokens); not in git history', 'Reproduce first: it may be partly fixed; report a false positive with evidence', 'Unit test for the token reader; honest error when no token'],
     source='TODO-ARCHITECTURAL-IMPROVEMENTS.md#SN-T09'),
 rec('OT-SNT10', 'feature', 2, 'SN-T10: IndexedDB last-good-data cache: with the API down, /library shows the last data with a stale freshness stamp instead of an error (design-system 16-platform rule)',
     ['file:'+FE+'hooks/useDataLoader.ts', 'file:'+FE+'lib/lastGood.ts', 'file:'+FE+'lib/lastGood.test.ts'],
     ['Source: TODO-ARCHITECTURAL-IMPROVEMENTS.md SN-T10 (gap sn-fe-gap-indexeddb-cache)', DS_CRIT, 'Stale data is always labelled stale with its real timestamp; never shown as live', 'Unit tests with fake-indexeddb or an injected store'],
     source='TODO-ARCHITECTURAL-IMPROVEMENTS.md#SN-T10'),
 rec('OT-R2-SETS', 'deviation', 2, 'R2 one-primary on /sets: header Build set primary and empty-state Build set primary are both visible while the draft has no slots',
     ['file:'+FE+'features/musicLibrary/SetBuilderPage.tsx'],
     ['Source: TODO-ARCHITECTURAL-IMPROVEMENTS.md standing-rule violations (sn-fe-sets R2)', 'Reproduce first; the rule is the design system one-primary rule (UX-07)', DS_CRIT]),
 rec('OT-R2-PATHS', 'deviation', 2, 'R2 one-primary on /paths: Calculate primary and empty-state primaries (Choose start track / Find path / Open library) visible together before a result',
     ['file:'+FE+'features/pathfinder/PathfinderPage.tsx'],
     ['Source: TODO-ARCHITECTURAL-IMPROVEMENTS.md standing-rule violations (sn-fe-paths R2)', 'Reproduce first on the current page (PF01 #603 changed it)', DS_CRIT]),
]
# ---- B. design checks, one per route ----
routes = [('home','/','pages/HomePage.tsx'),('graph','/graph','pages/GraphPage.tsx'),('paths','/paths','features/pathfinder/PathfinderPage.tsx'),
 ('harmony','/harmony','features/camelot/CamelotPage.tsx'),('library','/library','features/musicLibrary/LibraryPage.tsx'),('library-buy','/library/buy','features/musicLibrary/BuyListPage.tsx'),
 ('library-review','/library/review','features/musicLibrary/ReviewQueuePage.tsx'),('sets','/sets','features/musicLibrary/SetBuilderPage.tsx'),('sources-targets','/sources/targets','pages/ModulePages.tsx'),
 ('sources-import','/sources/import','features/aiSetlists/AISetlistsPage.tsx'),('pipeline','/pipeline','pages/ScraperProgressPage.tsx'),('pipeline-runs','/pipeline/runs','features/pipeline/RunsPage.tsx'),
 ('settings','/settings','pages/SettingsPage.tsx'),('settings-detail','/settings/:settingId','pages/SettingsPage.tsx'),('login','/login','features/auth/LoginPage.tsx'),
 ('oauth-callback','/oauth/callback','components/OAuthCallback.tsx'),('service-callback','/callback/:service','components/OAuthCallback.tsx'),
 ('track-detail','/track/:id and /tracks/:id','features/trackDetail/TrackDetailPage.tsx'),('not-found','* (not found)','pages/ModulePages.tsx')]
for slug, path, page in routes:
    out.append(rec(f'DC-{slug}', 'design-check', 2, f'Design check {path}: full design-system conformance audit of the page as it is now (after the 110 applied queue fixes and the pages added since the 13 Nov audit)',
        [f'file:docs/design-system/audits/DC-{slug}.md'],
        [f'Read-only for {FE}{page} and everything else; the only output is the audit report docs/design-system/audits/DC-{slug}.md',
         'Check every applicable design-system card for this page: page pattern, header/drawer/skip link/connection status/More actions, one h1, one primary (R2/UX-07), freshness stamp on data pages (UX-10), honest loading/empty/error states, Title Case and Unknown-value rules (UX-08), print rules where the page prints',
         'Full display matrix: dark, light and booth themes x 390 and 1440 widths x m and xl text sizes; axe WCAG 2.2 AA where browsers are available (else record not run with the reason)',
         'Run scripts/check_design_system.py --check --strict and frontend/tests/e2e/design-rules.spec.ts for this route where possible',
         'Report each confirmed deviation with rule, card, file:line, matrix occurrences and a ready-to-import follow-up record (origin design-check:<slug>:<rule>) for the planner; report false positives with evidence; zero findings is a valid result']))
# ---- C. checks of features apparently already implemented ----
fc = [
 ('search-history','UX1, UX2, UX7','search history and favourite queries persist, list, reuse and clear'),
 ('autocomplete','UX3, UX4, UX5, UX6','lexicon autocomplete in the search field, crate filter and pathfinder fields (keyboard selection, no results state)'),
 ('quick-search-palette','UX8','quick search palette opens by shortcut, searches, navigates and closes with Escape'),
 ('target-suggestions','TG1, TG2, TG3, TG4, FE9','target suggestions deck and crate discovery banner; add a library track to targets'),
 ('keyboard-nav','FL1, FL5','table and library keyboard navigation (arrows, Enter, focus visible)'),
 ('set-transitions-presets','FL2, FL3','set transition suggestions and crate filter presets (save, apply, delete)'),
 ('audio-preview','FL4, AA2','instant audio preview strip plays, pauses and shows an honest state when no preview exists'),
 ('set-export-reorder','SB1, SB2, SB3','set exporters, export dialog formats and drag/keyboard reorder'),
 ('saved-sets','SB4, SV1, L3','saved sets load from and save to the per-set API with outbox UUIDs'),
 ('send-to-tidal','TX1, TX1C, TV1','Send set to TIDAL dialog, track-level TIDAL ids and no set-level tidal flag'),
 ('pathfinder','P1, PF1, PF01, HS6','route finder multi-mode search, key matching, track ID resolution and path cost'),
 ('harmony','P2, HM1','Camelot page and key/mood move-next suggestions'),
 ('ai-setlists','P3, LY1, NV1, SEC6A, SEC6B','AI setlists import page via the AI proxy (no browser-held keys), prompt, parse, dedupe, import'),
 ('pipeline-stages-window','DS23, DS24C, TT1, FE12','scrape job StagedProgress, scheduled-scrape window card, target real progress and live telemetry'),
 ('pipeline-runs','UX-T03','pipeline health page and run history with run monitor'),
 ('review-queue','UX-T01','review queue page, overrides written and the count endpoint (REL01)'),
 ('track-detail','UX-T02','track detail page from library, graph and sets links'),
 ('buy-list','UX-T04','buy list page'),
 ('home-launcher','HOMESTATS','home launcher cards show live module state and figures, with honest unknown states'),
 ('graph-view','GV1, GV2, GR1, GR2','graph view control, node spacing, anchor edge bands and controls dock; strength shown mainly by line thickness with regular readable spacing'),
 ('library-import-search','L8, LS1, IB1, S3','library import dialog, search with energy, track row reasons and search UI errors'),
 ('settings-auth','ST1, AK1, SEC5','settings cards by kind, saved AI keys server and REST token auth from the UI'),
 ('queue-applied-fixes','WQ00001-WQ00110','the 110 applied queue fixes hold in a real browser: connection status, More actions, one AppHeader, skip link, sticky header after scroll, one h1, target sizes, scrollable regions, no 401 console error on /login'),
]
for slug, codes, what in fc:
    out.append(rec(f'FC-{slug}', 'feature-check', 2, f'Feature check ({codes}): {what}',
        [f'file:frontend/tests/e2e/features/{slug}.spec.ts', f'file:tests/feature-checks/FC-{slug}.md'],
        [f'Read the briefs in plan/agents/ and the merged PRs for {codes}; turn their acceptance criteria into a Playwright spec at frontend/tests/e2e/features/{slug}.spec.ts',
         'API responses come from test fixtures via page.route (fixtures live only in test code; no mock data in source); the e2e rebuild task re-runs the spec against the live stack',
         'Run it where browsers are available (chromium at least); a criterion the app fails is kept as test.fixme with the reason, and listed in tests/feature-checks/FC-' + slug + '.md with a ready-to-import fix record for the planner',
         'Source is read-only for this task: outputs are the spec and the report only']))
be = [
 ('jobs-window','JOBDATE, DS24B','jobs created_from/created_to Melbourne-day filter and the scheduled-scrape window (nothing queued outside it, manual scrapes unlimited)'),
 ('bronze-integrity','BRZ1, SC2B','one savepoint per bronze row (bad row skipped and counted) and playlists_found recount after a target scrape'),
 ('ingest-transitions','SN-T03, SN-T04, SN-T08','library ingest keeps energy, rotation, pillar and ISRC; 5 MB import is accepted; transitions/1 feed for library ISRCs'),
 ('api-auth','SN-T01, SEC5','write and admin routes return 401 without the API token and pass with it'),
 ('graph-apis','U17B, GV3, HS5','GraphQL HTTP and websocket mounted on /graphql; graph neighbourhood API; projected edge scoring'),
]
for slug, codes, what in be:
    out.append(rec(f'FC-{slug}', 'feature-check', 2, f'Feature check ({codes}): {what}',
        [f'file:tests/feature_checks/test_{slug}.py', f'file:tests/feature-checks/FC-{slug}.md'],
        [f'Read the briefs/PRs for {codes}; write pytest checks at tests/feature_checks/test_{slug}.py against the code as merged (services/ and scrapers/ are read-only)',
         'Parts that need the live stack are marked skip with the reason; the e2e rebuild task runs them live',
         'Run pytest for the new file and record the result; failures stay as xfail with reason and a ready-to-import fix record in tests/feature-checks/FC-' + slug + '.md']))
# ---- D. invented new features ----
nf = [
 ('NF1-energy-wave-target', 'Energy-wave target curve on /sets: pick a target shape (warm-up, build, peak, wave, cool-down) and see each slot\'s energy against it with deviation badges and a set-level fit score',
  ['file:'+FE+'features/setBuilder/energyWave.ts','file:'+FE+'features/setBuilder/energyWave.test.ts','file:'+FE+'features/setBuilder/EnergyWaveTarget.tsx','file:'+FE+'features/musicLibrary/SetBuilderPage.tsx'], []),
 ('NF2-key-clash', 'Key-clash checker on /sets: flag each adjacent pair outside Camelot compatibility or the BPM window, and offer up to three library swaps that fix it',
  ['file:'+FE+'features/setBuilder/keyClash.ts','file:'+FE+'features/setBuilder/keyClash.test.ts','file:'+FE+'features/setBuilder/KeyClashPanel.tsx','file:'+FE+'features/musicLibrary/SetBuilderPage.tsx'], ['NF1-energy-wave-target']),
 ('NF3-cue-sheet', 'Printable cue sheet for a saved set: track, key, BPM, energy, planned transition and running time, laid out by the design-system print rules, from the export dialog',
  ['file:'+FE+'features/setBuilder/cueSheet.ts','file:'+FE+'features/setBuilder/cueSheet.test.ts','file:'+FE+'features/setBuilder/CueSheet.tsx','file:'+FE+'features/setBuilder/ExportDialog.tsx'], []),
 ('NF4-graph-strength-legend', 'Graph strength legend and minimum-strength filter: a legend for line thickness bands and a slider that hides links below a chosen strength, keeping node spacing regular',
  ['file:'+FE+'components/GraphStrengthLegend.tsx','file:'+FE+'components/GraphStrengthLegend.test.tsx','file:'+FE+'components/GraphControlsDock.tsx'], []),
 ('NF5-rotation-freshness', 'Rotation freshness on /library: a "Not played in N weeks" filter chip and column from the rotation/last-played fields that ingest now keeps; Unknown where no history exists',
  ['file:'+FE+'features/musicLibrary/rotation.ts','file:'+FE+'features/musicLibrary/rotation.test.ts','file:'+FE+'features/musicLibrary/LibraryPage.tsx'], []),
 ('NF6-proven-transitions', 'Proven transitions on track detail: top incoming and outgoing transitions from the transitions feed, with play counts and the Camelot move label, each linking to the other track',
  ['file:'+FE+'features/trackDetail/ProvenTransitions.tsx','file:'+FE+'features/trackDetail/ProvenTransitions.test.tsx','file:'+FE+'features/trackDetail/TrackDetailPage.tsx'], []),
 ('NF7-failed-runs-badge', 'Failed-runs badge in the AppHeader: count of scrape jobs that failed in the last 24 hours, linking to /pipeline/runs; Unknown when the API cannot be reached',
  ['shell','file:'+FE+'hooks/useFailedRuns.ts','file:'+FE+'hooks/useFailedRuns.test.ts'], []),
]
for code, desc, res, deps in nf:
    out.append(rec(code, 'feature', 3, desc, res,
        ['Invented feature (Markus, 15 Nov 2026: "if no new feature tasks exist then invent some new ones"); one job, about 400 changed lines at most (AGENTS.md 1-3)', DS_CRIT,
         'Real data or honest empty/unknown/error states only; no mock data in source', 'Unit tests for the logic module; mount edits in existing files are limited to mounting the new component',
         'Add a short Follow-ups list for anything left out'], deps=[f'{W}:{d}' for d in deps]))

if len(sys.argv) > 2 and sys.argv[1] == '--phase':
    st = json.loads(Path(sys.argv[2]).read_text(encoding='utf8'))
    byorigin = {t['origin']: t['id'] for t in st['tasks']}
    def ids(prefixes): return sorted(i for o, i in byorigin.items() if o.startswith(W) and any(o[len(W)+1:].startswith(p) for p in prefixes))
    E2E_CRIT = ['Role e2e only (rule Q015): needs a shell where Docker on tuf-boi is reachable (Claude Code on tuf-boi or Markus). The scheduled cloud runs keep role frontend and never take this task',
        'Full rebuild from the current checkout: scripts/start-dev.sh (or docker compose -f compose.dev.yaml build for every application service then up -d --force-recreate); every application image is newly built and its container uses the new image ID',
        'Persistent data is kept: never down -v, volume rm, prune or a database reset; only the idempotent migrations start-dev applies; infrastructure images are not pulled or upgraded; no .env edits, push, merge or deploy',
        'After the rebuild: all Compose services healthy; frontend, REST, graph and scraper health return 200; then run the e2e scope below in chromium, firefox and webkit against the live stack and pytest for the repo',
        'Output is the run report tests/e2e-runs/<task>.md only: image IDs, health results, every suite with pass/fail counts, each failure with file and error, and a ready-to-import fix record per failure for the planner; anything not run is recorded as not run with the reason']
    phase2 = [
     ('E2E-0-baseline', 1, 'Full container rebuild and e2e baseline from current main: first live check of the 110 applied queue fixes and everything merged since the 25 Oct rebuild', [],
      'Scope: the whole Playwright suite (frontend/tests/e2e incl. accessibility, design-rules, visual, smoke) and the full pytest suite'),
     ('E2E-1-outstanding', 1, 'Full container rebuild and e2e of the outstanding fixes (AX1, SN-T09, SN-T10, R2 on /sets and /paths)', ids(['OT-']),
      'Scope: accessibility.spec.ts for /sources/targets and /pipeline, settings/graph/library specs, design-rules for /sets and /paths, then the full suite'),
     ('E2E-2-feature-checks', 2, 'Full container rebuild and live run of every new feature-check spec and pytest check', ids(['FC-']),
      'Scope: frontend/tests/e2e/features/*.spec.ts with fixtures switched off (live API) and tests/feature_checks against the stack; skipped live parts are now run'),
     ('E2E-3-design-checks', 2, 'Full container rebuild and live design-rules, accessibility and visual run on every route after the design checks', ids(['DC-']),
      'Scope: design-rules.spec.ts, accessibility.spec.ts and visual.spec.ts on every route in the full theme/width/size matrix; compare with the DC-* audit reports'),
     ('E2E-4-new-features', 3, 'Full container rebuild and e2e of the invented features (energy-wave target, key clash, cue sheet, graph strength legend, rotation freshness, proven transitions, failed-runs badge)', ids(['NF']),
      'Scope: sets, library, graph, track detail and shell specs plus a print-preview check of the cue sheet, then the full suite'),
    ]
    recs = [rec(c, 'e2e-rebuild', p, d, [f'file:tests/e2e-runs/{c}.md'], E2E_CRIT + [scope], role='e2e') for c, p, d, deps_, scope in phase2]
    for r, (c, p, d, deps_, scope) in zip(recs, phase2):
        r['dependencies'] = deps_
    for r in recs: r.pop('code')
    (HERE / 'records-2.json').write_text(json.dumps(recs, indent=1), encoding='utf8'); print(len(recs), 'phase-2 records')
else:
    # resolve intra-wave deps after phase 1 add: keep only phase-1 records without deps first
    first = [r for r in out if not r['dependencies']]; later = [r for r in out if r['dependencies']]
    for r in out: r.pop('code')
    (HERE / 'records-1.json').write_text(json.dumps(first, indent=1), encoding='utf8')
    (HERE / 'records-1b.json').write_text(json.dumps(later, indent=1), encoding='utf8')
    print(len(first), 'phase-1 records,', len(later), 'with in-wave dependencies (records-1b.json)')
