# Design-System Rule Coverage Method

Executable test strategy for the current design system (`design-system/rules/rules.yaml`), covering how to give every automatable rule a deterministic, falsifiable test across 3,333 active rules without overwhelming the work queue or CI runtime budgets.

---

## 1. Prerequisite Verification (Criterion 1)

Verified on `main` before starting:

- **`design-system/rules/rules.yaml`**: Present with **3,333 active rules** using the stripped schema (`id`, `statement`, `scope`, `check_type`, `test`, `owner`, `section`, `aliases`, plus optional `check` validated by `design-system/source/validate.py`).
- **Runners and gates on `main`**:
  - `design-system/tests/coverage.py` — counts automatable vs judgement rules, merges YAML checks from `design-system/tests/checks/*.yaml` and `tests/design-system/checks/*.yaml`, and scans `*.spec.ts` test titles for `[ID]`.
  - `design-system/tests/rule-engine.ts` — defines the declarative `Check`, `Step`, and `Expect` types (`css`, `count`, `attr`, `box`, `text`, `contrast`, `overflow`, `js`) and `variants()` theme/width matrix expander.
  - `design-system/tests/rule-checks.spec.ts` — loads YAML checks from both `design-system/tests/checks` and `tests/design-system/checks` and executes `layer: ds` checks via `https://ds.test`.
  - `design-system/tests/rule_lint.py` — loads YAML checks from both directories and executes `layer: src` regex `must` / `mustNot` assertions against `root: ds` or `root: app`.
  - `design-system/linters/check.py` (with companion scripts `linters/check_alignment.js` and `linters/load_budget.js`) — static and page-level reference linters.
  - Note on `design-system/tests/checks/`: Git does not track empty directories, so `loadChecks()` in `rule-checks.spec.ts` filters with `fs.existsSync(d)` and `coverage.py` / `rule_lint.py` use `glob.glob(...)`, reading `tests/design-system/checks/*.yaml` at the repository root without needing any files inside `design-system/tests/checks/`.

Baseline output of `python -X utf8 design-system/tests/coverage.py` on `main` prior to adding worked examples:

```text
3333 active rules: 2832 automatable, 9 checked ({'titled': 9}), 2823 without a check; 501 judgement
without a check, by family: INP 403, DATA 321, A11Y 242, FBK 189, NAV 186, PAT 172, LAY 169, COL 130, WRT 99, PRT 85, COG 83, TYP 69, PLT 66, MUS 59, MOT 58, ICO 53, IA 45, FIG 41, RAC 34, DIA 31, MIG 31, QSV 29, RSP 29, SKL 24, LIV 23, CFL 22, SUG 22, WKQ 20, GOV 19, KPG 18, SVM 18, OBX 17, BRD 10, TSK 3, BAN 1, INT 1, PSZ 1
```

The 9 rules currently counted as checked (`A11Y-278`, `LIV-029`, `MOT-080`, `MOT-084`, `MOT-086`, `MOT-088`, `OBX-034`, `QSV-037`, `QSV-038`) come from `[ID]` test titles in `design-system/tests/motion-live.spec.ts` and `design-system/tests/save-resp.spec.ts`. Six additional `[ID]`-titled tests in those two files (`LIV-030`, `MOT-085`, `MOT-087`, `MOT-089`, `QSV-039`, `SVM-028`) target rules whose `check_type` in `rules.yaml` is `judgement`.

---

## 2. Industry Best Practices for Large Rule Sets and Design Systems (Criterion 2)

Scaling executable conformance across ~2,832 automatable rules requires treating rules as data rather than hand-authoring 2,832 imperative test files. Seven established practices govern this architecture:

1. **Atomic rule structure and bidirectional rule-to-test traceability (W3C ACT Rules Format; ISO/IEC/IEEE 29119)**:
   - In the W3C *Accessibility Conformance Testing (ACT) Rules Format 1.0 / 1.1* Recommendation, each conformance rule declares explicit **Input Aspects** (DOM tree, CSS styling, source code, or HTTP/navigation state), an **Applicability** selector (which targets are in scope), and deterministic **Expectations** mapped 1-to-1 to a stable rule identifier (`[ID]`), separating **Atomic Rules** from **Composite Rules** ([W3C ACT Rules Format 1.0](https://www.w3.org/TR/act-rules-format/); [W3C ACT Rules Format 1.1](https://www.w3.org/TR/act-rules-format-1.1/)).
   - Bidirectional traceability (`rules.yaml` ID <-> YAML check key or `[ID]` test title, enforced by `coverage.py` rejecting both uncovered rule IDs and orphan check keys) satisfies requirements-traceability-matrix (RTM) completeness without maintaining a separate spreadsheet.

2. **Table-driven and data-driven conformance suites (Go TableDrivenTests; Playwright Parameterized Tests)**:
   - Table-driven testing separates declarative test vectors from execution machinery so adding a rule adds a data record (`8-12` lines of YAML), not boilerplate setup/teardown ([Go Wiki: TableDrivenTests](https://go.dev/wiki/TableDrivenTests); [Playwright Parameterized Tests](https://playwright.dev/docs/test-parameterize)).
   - Generating individual `[ID]` Playwright tests from structured YAML keeps failure diagnostics pinpoint-accurate while centralizing browser setup, theme switching, console-error traps, and viewport sizing in one engine.

3. **Reusable check templates vs bespoke evaluators (Deque `axe-core` rule/check architecture)**:
   - Deque Systems' `axe-core` engine separates high-level **Rules** (`id`, `selector`, metadata) from a small library of **reusable Checks** (`any`, `all`, `none` evaluators such as `aria-required-attr`, `color-contrast`, `has-visible-text`) shared across dozens of rules ([Deque axe-core Rule Development](https://github.com/dequelabs/axe-core/blob/develop/doc/rule-development.md)).
   - In SongNodes, `design-system/tests/rule-engine.ts` already implements 8 core `Expect` primitives (`css`, `count`, `attr`, `box`, `text`, `contrast`, `overflow`, `js`). Adding 6 domain-specific templates (Section 4.2) avoids arbitrary inline `js:` strings for ~90% of component and layout rules.

4. **Component interaction and geometry checks over fragile pixel diffs (Storybook Interaction Testing; Playwright Visual Comparisons)**:
   - Modern design-system testing validates component states and keyboard/pointer flows in isolated component harnesses (`play` interactions over component stories/previews) rather than booting the full application stack for every component variant ([Storybook Interaction Testing](https://storybook.js.org/docs/writing-tests/interaction-testing)).
   - Pixel-diff visual regression (`toHaveScreenshot`) is sensitive to OS font rasterization, subpixel anti-aliasing, and GPU drivers (`ADR-073` already restricts SongNodes pixel baselines in `frontend/tests/e2e/visual.spec.ts` to Linux Chromium) ([Playwright Visual Comparisons](https://playwright.dev/docs/test-snapshots)). Rules tagged `check_type: visual` in `rules.yaml` that specify geometric relationships (alignment within `1.5px`, element ordering, non-clipping, aspect/size bounds, computed tokens) should be asserted via deterministic `getBoundingClientRect()` and `getComputedStyle()` predicates in `layer: ds`, reserving pixel snapshots for holistic smoke views.

5. **Automated accessibility and paired `valid`/`invalid` static lint verification (`@axe-core/playwright`; ESLint `RuleTester`)**:
   - Running `@axe-core/playwright` across previews (`design-system/tests/a11y.spec.ts`) and routes (`frontend/tests/e2e/accessibility.spec.ts`) catches baseline WCAG A/AA structural regressions, while custom rules cover SongNodes-specific contracts ([Playwright Accessibility Testing](https://playwright.dev/docs/accessibility-testing)).
   - Every static lint rule should follow ESLint's `RuleTester` discipline: a lint check is incomplete unless paired with both a passing (`valid`) input and a failing (`invalid`) fixture asserting the exact rule ID ([ESLint `RuleTester` Documentation](https://eslint.org/docs/latest/integrate/nodejs-api#ruletester)).

6. **Mutation testing to eliminate vacuous checks (Stryker Mutator; Jia & Harman)**:
   - High rule-count coverage creates a "coverage illusion" if a check passes vacuously (for example, asserting `count: { selector: '.sn-typo-class', eq: 0 }`, which passes even when the selector is misspelled, or `each()` over an optional state that was never opened). Mutation testing injects a deliberate defect (a *mutant*) into the target CSS, HTML, or TSX and verifies the check *kills* the mutant by failing with the expected rule ID ([Stryker Mutator Concepts](https://stryker-mutator.io/docs/mutation-testing-elements/supported-mutators/); Y. Jia and M. Harman, "An Analysis and Survey of the Development of Mutation Testing", *IEEE Transactions on Software Engineering*, 37(5):649-678, 2011, `https://doi.org/10.1109/TSE.2010.62`).

7. **Page-load batching, sharding, and tiered runtime budgets (Playwright Sharding)**:
   - Browser navigation + font readiness (`openPreview`: ~600 ms; `openRoute`: ~1,500 ms) dominates DOM assertion evaluation (`runExpects`: < 5 ms). Grouping non-mutating read-only assertions by `(preview, theme, width)` and sharding Playwright runs horizontally with `--shard=x/y`, `fullyParallel: true`, and `--reporter=blob` + `npx playwright merge-reports` keeps wall-clock CI budgets under 2 minutes ([Playwright Test Sharding](https://playwright.dev/docs/test-sharding)).

---

## 3. Classification of the 2,823 Uncovered Rules (Criterion 3)

Running `python -X utf8 design-system/tests/coverage.py --list` yields **2,823 uncovered rules** across **37 families** (`dom`: 1,902; `lint`: 689; `visual`: 172; `ast`: 60; `1,604` owned by `components/*/README.md` across 111 component cards and `1,219` owned by the 23 foundation/pattern documents).

### 3.1 Summary by Check Mechanism

| Check group | Count | Share | Runner / mechanism |
| --- | ---: | ---: | --- |
| **Design-system previews (`layer: ds`)** | **1,998** | 70.78% | `design-system/tests/rule-checks.spec.ts` (`openPreview` across 112 component and `*Page` pattern previews, or `openBlank` + `window.SongNodes` helpers) |
| **Source text (`layer: src`)** | **536** | 18.99% | `design-system/tests/rule_lint.py` (`must` / `mustNot` over named files/globs in `root: ds` or `root: app`) |
| **The linter (`linters/check.py` citing `[ID]`)** | **172** | 6.09% | `design-system/linters/check.py` (+ `tests/design-system/linter_checks.py`, `linters/check_alignment.js`, `linters/load_budget.js`) |
| **The running app (`layer: app`)** | **69** | 2.44% | `tests/design-system/app-rule-checks.spec.ts` (live React routes, router navigation, route-specific column sets, `MIG-*` mounted pages) |
| **Existing spec tests titled `[ID]`** | **38** | 1.35% | Already tested in `design-system/tests/*.spec.ts` or `frontend/tests/e2e/*.spec.ts`; need `[ID]` in `test()` title (and `--app .` on `coverage.py`) |
| **Rules that are really judgement** | **10** | 0.35% | Require human semantic, domain-glossary, or holistic usability judgement; propose reclassifying `check_type` to `judgement` in `rules.yaml` |
| **Total uncovered** | **2,823** | **100.00%** | Matches `coverage.py --list` (`2,832 automatable - 9 checked`) |

### 3.2 Exact Counts per Family and Check Group

| Family | Uncovered | `ds` | `app` | `src` | `linter` | `[ID]` spec | Judgement |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `INP` | 403 | 343 | 0 | 41 | 18 | 0 | 1 |
| `DATA` | 321 | 248 | 2 | 63 | 4 | 1 | 3 |
| `A11Y` | 242 | 224 | 1 | 13 | 1 | 2 | 1 |
| `FBK` | 189 | 161 | 1 | 14 | 10 | 3 | 0 |
| `NAV` | 186 | 139 | 6 | 35 | 6 | 0 | 0 |
| `PAT` | 172 | 149 | 5 | 13 | 2 | 3 | 0 |
| `LAY` | 169 | 122 | 1 | 38 | 7 | 1 | 0 |
| `COL` | 130 | 41 | 0 | 68 | 20 | 1 | 0 |
| `WRT` | 99 | 34 | 0 | 31 | 33 | 0 | 1 |
| `PRT` | 85 | 37 | 2 | 43 | 2 | 1 | 0 |
| `COG` | 83 | 43 | 26 | 2 | 10 | 2 | 0 |
| `TYP` | 69 | 28 | 0 | 33 | 7 | 0 | 1 |
| `PLT` | 66 | 38 | 0 | 23 | 2 | 3 | 0 |
| `MUS` | 59 | 27 | 1 | 26 | 2 | 0 | 3 |
| `MOT` | 58 | 37 | 0 | 11 | 10 | 0 | 0 |
| `ICO` | 53 | 34 | 0 | 10 | 5 | 4 | 0 |
| `IA` | 45 | 22 | 16 | 4 | 3 | 0 | 0 |
| `FIG` | 41 | 37 | 0 | 4 | 0 | 0 | 0 |
| `RAC` | 34 | 29 | 1 | 2 | 0 | 2 | 0 |
| `DIA` | 31 | 18 | 0 | 7 | 3 | 3 | 0 |
| `MIG` | 31 | 0 | 6 | 16 | 9 | 0 | 0 |
| `QSV` | 29 | 16 | 0 | 8 | 1 | 4 | 0 |
| `RSP` | 29 | 23 | 1 | 4 | 0 | 1 | 0 |
| `SKL` | 24 | 21 | 0 | 2 | 0 | 1 | 0 |
| `LIV` | 23 | 16 | 0 | 6 | 1 | 0 | 0 |
| `CFL` | 22 | 18 | 0 | 0 | 2 | 2 | 0 |
| `SUG` | 22 | 19 | 0 | 0 | 2 | 1 | 0 |
| `WKQ` | 20 | 17 | 0 | 2 | 1 | 0 | 0 |
| `GOV` | 19 | 2 | 0 | 10 | 6 | 1 | 0 |
| `KPG` | 18 | 18 | 0 | 0 | 0 | 0 | 0 |
| `SVM` | 18 | 16 | 0 | 0 | 1 | 1 | 0 |
| `OBX` | 17 | 16 | 0 | 0 | 1 | 0 | 0 |
| `BRD` | 10 | 2 | 0 | 5 | 3 | 0 | 0 |
| `TSK` | 3 | 2 | 0 | 1 | 0 | 0 | 0 |
| `BAN` | 1 | 1 | 0 | 0 | 0 | 0 | 0 |
| `INT` | 1 | 0 | 0 | 0 | 0 | 1 | 0 |
| `PSZ` | 1 | 0 | 0 | 1 | 0 | 0 | 0 |
| **Total** | **2,823** | **1,998** | **69** | **536** | **172** | **38** | **10** |

### 3.3 Details on Special Groups

- **38 rules already covered in existing spec files (`[ID]` spec)**:
  - Parenthesized `(ID)` titles in `design-system/tests/settled-rules.spec.ts`, `contrast.spec.ts`, `helpers.spec.ts`, and `save-resp.spec.ts` (13 rules): `A11Y-079`, `COG-117`, `COG-118`, `DATA-133`, `FBK-084`, `PAT-163`, `PAT-165`, `PAT-166`, `PLT-090`, `PRT-067`, `QSV-021`, `RSP-004`, `SKL-010`. Changing `(ID)` to `[ID]` in their `test()` titles immediately registers them in `coverage.py`.
  - Unbracketed existing assertions in `design-system/tests/{tokens,contrast,helpers,save-resp}.spec.ts` (19 rules): `CFL-010`, `CFL-020`, `COL-110`, `DIA-019`, `DIA-020`, `DIA-023`, `FBK-031`, `FBK-156`, `GOV-001`, `ICO-051`, `PLT-084`, `PLT-091`, `QSV-008`, `QSV-013`, `QSV-026`, `RAC-057`, `RAC-058`, `SUG-009`, `SVM-005`.
  - Unbracketed existing E2E assertions in `frontend/tests/e2e/{design-rules,shell}.spec.ts` (6 rules, counted when running `coverage.py --app .`): `A11Y-033`, `ICO-012`, `ICO-014`, `ICO-045`, `INT-001`, `LAY-003`.
- **21 rules already implemented in `design-system/linters/` (`linter`)**:
  - `design-system/linters/check.py` already enforces `COG-103`, `FBK-077`, `GOV-038`, `INP-125`, `INP-148`, `INP-149` (plus `FBK-084` and `MOT-080` and 20 shorthand checks such as `COL-HEX`/`COL-002`, `TYP-PX`/`TYP-001`, `WRT-EMO`, `WRT-BANG`/`WRT-007`, `DATA-NULL`/`DATA-034`).
  - `design-system/linters/check_alignment.js` already enforces `INP-150`, `INP-151`, `INP-152`, `INP-153`, `INP-156`.
  - `design-system/linters/load_budget.js` already enforces `COG-090` through `COG-098` and `NAV-069`.
  - Because `coverage.py` currently scans only `checks/*.yaml` and `*.spec.ts`, none of these 21 linter-enforced rules are credited yet.
- **10 uncovered rules that are really human judgement (`judgement`)**:
  - `A11Y-083` (holistic layout usability across portrait and landscape orientations), `DATA-003` (`TrackCell` not used for free text), `DATA-004` (`EnergyBar` not used for completion/progress/confidence), `DATA-005` (`KeyBadge` not used for compatibility), `INP-004` (native HTML element used wherever a native equivalent exists), `MUS-002` ("Track" for a recording, not Song/item/node — `node` and `item` have valid technical meanings elsewhere), `MUS-003` ("Crate" for the full library track list, not Database/collection), `MUS-004` ("Set" for a DJ performance order, not Playlist — "Playlist" is valid for Spotify/TIDAL streaming objects), `TYP-009` (italic used only for titles of musical works in prose, never rhetorical emphasis), and `WRT-004` (domain glossary consistency without synonym substitution across prose). Automating these via naive keyword bans produces false positives on valid domain copy; they already carry `test:` prose and fit `check_type: judgement`.

---

## 4. Proposed Coverage Method (Criterion 4)

### 4.1 Where Checks Live and How Runners Discover Them

- **Default check location**: `tests/design-system/checks/<FAMILY>.yaml` (or sharded `tests/design-system/checks/<FAMILY>-<NN>.yaml`) at the repository root, alongside app-repo runners in `tests/design-system/`.
- **Why at the repository root**: Under `Q039`, changing `design-system/` requires rebuilding its generated artifacts (`build_tokens.py`, `build_bundle.py`, `build_docs.py`) and passing `design-system/source/validate.py` and the full design-system suite. Keeping rule checks in `tests/design-system/checks/` lets standard `frontend` queue runs add checks safely without touching `design-system/`.
- **Accurate audit of current discovery in `design-system/tests/`**:
  1. `design-system/tests/coverage.py` (line 10): **Already reads** `glob.glob(os.path.join(ds, '..', 'tests', 'design-system', 'checks', '*.yaml'))`.
  2. `design-system/tests/rule_lint.py` (line 11): **Already reads** `glob.glob(os.path.join(a.ds, '..', 'tests', 'design-system', 'checks', '*.yaml'))`.
  3. `design-system/tests/rule-checks.spec.ts` (line 20): **Already reads** `path.join(DS_ROOT, '..', 'tests', 'design-system', 'checks')` and supports prefix filtering via `CHECKS=<prefix>`.
  4. **Missing `layer: app` runner (built in this package)**: `design-system/tests/rule-checks.spec.ts` line 23 filters strictly on `x.check?.layer === 'ds'`. This package adds `tests/design-system/app-rule-checks.spec.ts` and `tests/design-system/playwright.app.config.ts` to execute all `layer: app` checks against either stack-shaped fixtures or the live stack.
  5. **Missing `linter` repo extension (built in this package)**: Because `frontend` queue runs do not edit `design-system/linters/check.py`, `tests/design-system/linter_checks.py` wraps `design-system/linters/check.py` and hosts canonical rule-ID static checks (`REPO_CHECKS`, demonstrated with `WRT-006`) over `.html`, `.css`, `.js`, and `.tsx` files with comment stripping.

### 4.2 Small Proposed Enhancements to `design-system/` (for Markus to Authorize as One `design-system/` Task)

Queue coverage rows must not edit `design-system/` directly. However, one small upfront `design-system/` tooling package (~65 lines across 3 files, validated under `Q039`) unlocks massive YAML reuse across the 2,823 rules:

1. **`design-system/tests/rule-engine.ts` — 5 reusable check templates**:
   - **`visible?: boolean` on `count` and `attr`** (default `true`): `rule-engine.ts` line 45 filters every query through `vis(e)`. Structural rules on visually-hidden accessible inputs (`input.sn-file-drop__input`), `<meta>`, `<link>`, `[hidden]` columns (`DecisionViews`), and `eq: 0` DOM-absence checks need `visible: false` so hidden offending nodes cannot slip past `vis()`.
   - **`tokenCss`**: `{ tokenCss: { selector: string; prop: string; token: string; pseudo?: string; any?: boolean } }` — resolves `var(--<token>)` in the active theme on a probe element and compares against `getComputedStyle(el, pseudo).getPropertyValue(prop)`. Eliminates hardcoding theme-specific RGB literals across ~420 token-binding rules (`COL`, `A11Y`, `TYP`, `LAY`, `INP`).
   - **`relation` (2D bounding-box geometry)**: `{ relation: { a: string; b: string; pos: 'left-of' | 'above' | 'aligned-top' | 'aligned-height' | 'inside'; tolerance?: number } }` — deterministically checks responsive stacking (`390px` vs `1440px`), field-row alignment (`1.5px`), and non-clipping across ~160 `LAY`, `INP`, `RSP`, and `visual` rules without brittle pixel snapshots.
   - **`focusOrder` & `escapeCloses`**: `{ focusOrder: string[] }` (presses `Tab` and asserts `document.activeElement.matches(...)` sequence) and `{ escapeCloses: { open?: string; layer: string; returnFocus: string } }` — shared across ~190 keyboard/modal/popover/tooltip rules (`A11Y`, `NAV`, `FBK`, `INP`).
   - **`media?: 'print' | 'screen'` on `Check`**: calls `await p.emulateMedia({ media: 'print' })` in `rule-checks.spec.ts`, enabling ~45 print stylesheet rules (`PRT-*`, `TSK-038`) to run declaratively in `layer: ds`.
2. **`design-system/tests/rule_lint.py` — `absent: true` file-absence support** (3 lines):
   - Currently line 24 fails whenever `not files`. Adding `if c.get('absent'): bad = [f'unexpected file {os.path.relpath(f, root)}' for f in files]` lets `MIG-001`, `MIG-004`, and legacy-cleanup rules assert file absence in 3 lines of YAML.
3. **`design-system/tests/coverage.py` — credit `tests/design-system/*.spec.ts` and linter `[ID]` checks** (4 lines):
   - Include `tests/design-system/*.spec.ts` when `--app` is passed, and recognize `layer: linter` entries (or `[ID]` rule citations verified by a `linter.spec.ts` fixture test that runs every linter rule against a passing and failing snippet).
4. **`design-system/tests/rule-checks.spec.ts` — batch read-only checks per `(preview, theme, width)`**:
   - Rules with `preview: <Card>` and no mutating `do:` steps can share one `beforeAll` / grouped page load per `(preview, theme, width)` while still registering `[ID]` in `test.step` / titles. That drops browser navigations for ~1,600 preview rules from ~4,000 `page.goto` calls to at most `112 previews x 3 themes x 2 widths = 672` loads.

### 4.3 Proving Every Check Can Fail (Mutation Protocol)

To prevent vacuous checks (surviving mutants):

1. **Positive anchor rule**: Every negative expectation (`count: { ..., eq: 0 }`, `attr: { ..., absent: true }`, `notMatch`, `mustNot`) **must** be paired in the same check with a positive anchor (`count: { selector: '<parent>', min: 1 }` or `must: '<anchor>'`). If a component class is renamed later, the positive anchor fails loudly instead of `eq: 0` passing on zero elements.
2. **Builder sandbox mutation verification (`Q013`)**:
   - Every coverage task runs in an isolated `$TEMP` sandbox (never editing the live checkout; on Windows, unlink any `node_modules` directory junction with `os.rmdir` before `shutil.rmtree`).
   - Step A (**Clean pass**): Run the check runner (`rule_lint.py`, `linter_checks.py`, `rule-checks.spec.ts`, or `app-rule-checks.spec.ts`) on the clean snapshot — must exit `0`.
   - Step B (**Mutated fail**): Apply a targeted in-sandbox mutation breaking the rule's invariant (e.g., removing the required CSS declaration, injecting a prohibited child element or primary button, or inserting banned copy) — must exit `1` and name `[RULE-ID]` in the output.
   - Step C: Record the check runner command and pass/fail count in the stage note (`Q020`).

### 4.4 Runtime Budgets and Sharding Strategy

Measured single-worker timings on this host (`Chromium 156.0.8078.4`):

- `coverage.py --app .` (parses 30,962-line `rules.yaml` + globs): **~4.5 s**
- `rule_lint.py` (`src` layer): **~0.8 s** after YAML load (**< 3 s** projected for all 536 `src` rules)
- `linter_checks.py` (`linter` layer across 112 previews + `frontend/src`): **~0.9 s** (**< 2.5 s** projected for all 172 `linter` rules)
- `rule-checks.spec.ts` (`ds` layer): **7.8 s** for 6 theme/width variants (~0.65 s per `openPreview` + Chromium startup)
- `app-rule-checks.spec.ts` (`app` layer, Vite cold start + 4 route/theme/width variants): **15.1 s** (~8.5 s Vite startup + ~1.6 s per route variant)

Projected full-suite wall-clock budgets and sharding:

| Tier | What runs | Projected 1-worker time | Sharding | Budgeted wall-clock | When to run |
| --- | --- | ---: | --- | ---: | --- |
| **Tier 0: Static & coverage** | `coverage.py --app .`, `rule_lint.py` (536 `src`), `linter_checks.py` + `check.py` (172 `linter`), `check_design_system.py --strict`, `tsc --noEmit` | ~12 s | None needed | **<= 15 s** | Every `precheck`, `verify`, and PR commit |
| **Tier 1: `ds` rendered checks** | `rule-checks.spec.ts` (1,998 `ds` rules) | ~47 min unbatched; **~4.5 min** with `(preview, theme, width)` read-only batching | `CHECKS=<FAM>` locally; `--shard=1/4..4/4` (`fullyParallel: true`, `blob` reporter + `merge-reports`) in CI | **<= 90 s** (4 shards, batched) | Per-family (`CHECKS=<FAM>`) during builder `precheck` (~8-25 s); full 4-shard matrix in CI |
| **Tier 2: `app` fixture checks** | `app-rule-checks.spec.ts` (`SN_APP_MODE=fixture`, 69 `app` rules, ~175 route/theme/width variants) | ~4.8 min | `CHECKS=<FAM>` locally; `--shard=1/4..4/4` in CI | **<= 90 s** (4 shards) | Builder runs `CHECKS=<FAM>` when batch contains `layer: app` (~15-30 s); full 4-shard matrix in CI |
| **Tier 3: `app` live stack** | `app-rule-checks.spec.ts` (`SN_APP_MODE=live`, `PLAYWRIGHT_BASE_URL=http://localhost:3006`) | ~5.5 min | 1 worker against Docker stack on `tuf-boi` | **<= 6 min** | Role `e2e` on `tuf-boi` once per wave (`Q015`, `Q023c`, `Q024`) |

### 4.5 How `layer: app` Runs: Cloud Stack-Shaped Fixture vs Running Stack on `tuf-boi`

`tests/design-system/app-rule-checks.spec.ts` implements dual-mode execution controlled by `SN_APP_MODE`:

1. **Cloud / `frontend` worker mode (`SN_APP_MODE=fixture`, default)**:
   - Scheduled cloud runs and `frontend` workers cannot start Docker containers (`Q014`, `Q015`).
   - `playwright.app.config.ts` launches Vite (`npx vite --host 127.0.0.1 --port 3167 --strictPort`) against `frontend/`, and `attachStackFixture(page)` intercepts `/library.json` and `/api/**` (`/api/v1/auth/me`, `/api/v1/library/search`, `/api/v1/library/sets`, `/api/v1/library/review-queue*`, `/api/graph/stats`, `/api/v1/target-tracks`, `/api/v1/jobs`, `/api/v1/api-keys*`) with deterministic payloads derived from `frontend/tests/e2e/data/library.fixture.json`.
   - Any unexpected `console.error` or uncaught `pageerror` fails the test immediately.
2. **Live stack mode on `tuf-boi` (`SN_APP_MODE=live`)**:
   - Role `e2e` runs on `tuf-boi` (`Q015`, `Q024`) set `SN_APP_MODE=live` and `PLAYWRIGHT_BASE_URL=http://localhost:3006` after `scripts/start-dev.sh` (once per wave per `Q023c`).
   - Route interception is skipped completely so the exact same `layer: app` YAML checks validate real FastAPI, Graph Visualization API, NGINX, and PostgreSQL/Redis responses.

---

## 5. Queue Row Sizing and Exact Regrouping Commands (Criterion 5)

### 5.1 Is One Row per Rule the Right Size?

**No — one row per rule (`WQ00268`..`WQ03090`, 2,823 rows) is ~30x too fine-grained, and leaving them ungrouped creates severe lock and verification waste:**

1. **Same-file lock serialization (`Q003`, `Q014`, `Q023d`)**: Every per-rule row in a family owns the *same* resource path (for example, all 403 `INP` rows `WQ01455`..`WQ01857` own `file:tests/design-system/checks/INP.yaml` with `depends = WQ00267` only). Under `Q003`, only one builder at a time can claim `INP.yaml`.
2. **Verification overhead**: Every single 8-line YAML check would trigger two full repository snapshot builds (`precheck` by builder + `verify` by independent integrator, copying `frontend`, `scripts`, `tests`, and `design-system` and running `check_design_system.py --strict` + `tsc --noEmit` + Codex review) — **5,646 full sandbox runs and 5,646 agent sessions**.
3. **Why one row per whole family is also wrong for large families**: At ~8-10 lines of YAML per rule, a batch of **35-40 rules** is **~280-380 lines**, fitting cleanly inside `AGENTS.md` rule 3 and `Q023d`'s **~400-line diff budget**. Families over 40 rules (`INP` 403 ≈ 3,600 lines; `DATA` 321 ≈ 2,900 lines; `A11Y` 242 ≈ 2,200 lines) would breach the 400-line budget by 5x-9x if collapsed into a single row.

### 5.2 Recommended Regrouping: 93 Rows of at Most 40 Rules

Grouping each of the 37 families into `ceil(count / 40)` balanced parts of **<= 38 rules** collapses **2,823 rows into 93 survivor rows** (2,730 duplicate/sibling rows closed into their batch survivor):

- **19 families with <= 40 rules** (`RAC` 34, `DIA` 31, `MIG` 31, `QSV` 29, `RSP` 29, `SKL` 24, `LIV` 23, `CFL` 22, `SUG` 22, `WKQ` 20, `GOV` 19, `KPG` 18, `SVM` 18, `OBX` 17, `BRD` 10, `TSK` 3, `BAN` 1, `INT` 1, `PSZ` 1) -> **1 row per family** (19 rows).
- **18 families with > 40 rules** (`FIG` 2, `IA` 2, `ICO` 2, `MOT` 2, `MUS` 2, `PLT` 2, `TYP` 2, `COG` 3, `PRT` 3, `WRT` 3, `COL` 4, `FBK` 5, `LAY` 5, `NAV` 5, `PAT` 5, `A11Y` 7, `DATA` 9, `INP` 11) -> **74 rows** of 20-38 rules each.
- **Two file-ownership layouts**:
  - **Layout B — Sharded YAML files (`tests/design-system/checks/<FAM>-01.yaml` .. `<FAM>-<NN>.yaml`, Recommended)**: Because `coverage.py`, `rule_lint.py`, `rule-checks.spec.ts`, and `app-rule-checks.spec.ts` all load `checks/*.yaml` and filter `CHECKS=<FAM>` via `f.startsWith(o)`, sharding multi-part families into `<FAM>-01.yaml` gives all **93 rows completely disjoint owned files**, so builders can run concurrently with **zero file-lock contention** and no linear dependency chain!
  - **Layout A — Single `<FAM>.yaml` with `Q023d` dependency chains**: Keeps `file:tests/design-system/checks/<FAM>.yaml` and chains `part k` to `--dependencies <part k-1 survivor>` so same-file edits run strictly sequentially (`37` parallel lanes, max chain depth `11` on `INP`).

### 5.3 Mandatory `Q040` Rule Note (`Split --children` vs `Retired`)

Criterion 5 (written on 6 Dec 2026) mentions `queue.py amend / Retired with a named successor`. On 7 Dec 2026, **`Q040` superseded `Retired` for closing tasks replaced by an open task that owns any of the same paths** (after retiring `WQ00195` added its files to `retired_resources` and blocked `WQ00229` with `Retired resource cannot be claimed`). Because every row in family `<FAM>` currently owns `file:tests/design-system/checks/<FAM>.yaml`, closing merged rows **must** use:

```sh
python -X utf8 plan/agent-queue/tools/queue.py transition \
  --agent <PLANNER_RUN> \
  --tasks <MERGED_ID_1> <MERGED_ID_2> ... \
  --state Split \
  --children <SURVIVOR_ID> \
  --note "<PLANNER_RUN>: merged into <SURVIVOR_ID> (<FAM> part n of m) per WQ00267 and Q040"
```

*(Note: The 4 rules already implemented as worked examples in this package — `FIG-002` on `WQ01298-7d803fb0dc9d4c5882c108a8281bf4b3`, `IA-001` on `WQ01357-8247639e30954b58a28ce10c91d18029`, `TYP-008` on `WQ02905-1857e74508d74c78aa5f29907f4aefb6`, and `WRT-006` on `WQ02993-dbe56e980947418d8760a5f48d7ca3d4` — can either remain in `tests/design-system/checks/worked-examples.yaml` and `linter_checks.py` or be folded into their family files when those batches run.)*

### 5.4 Exact `queue.py` Command Templates and Read-Only Command Emitter

**Do NOT run these commands without Markus's explicit yes in chat.**

This package provides `tests/design-system/emit_regroup_commands.py` (strictly read-only; queries `qdb.py` and prints all **183** exact commands — 93 `queue.py amend` + 90 `queue.py transition --state Split` — covering all 2,823 rows with full UUIDs):

```sh
# Dry-run print all 183 commands for Layout B (sharded <FAM>-<NN>.yaml, 93 parallel tasks):
python -X utf8 tests/design-system/emit_regroup_commands.py --layout sharded --agent planner-YYYYMMDD

# Dry-run print all 183 commands for Layout A (single <FAM>.yaml, Q023d dependency chains):
python -X utf8 tests/design-system/emit_regroup_commands.py --layout chained --agent planner-YYYYMMDD
```

Representative exact command pair (Batch 1 of 93, `A11Y` part 1 of 7, `WQ00268` absorbing `WQ00269`..`WQ00302`):

```sh
python -X utf8 plan/agent-queue/tools/queue.py amend \
  --agent planner-YYYYMMDD \
  --tasks WQ00268-3d5a6faae24e4285a0b1083d4f8e806c \
  --description 'Design-system rule coverage for A11Y (part 1 of 7): add executable checks (A11Y-002..A11Y-046, 35 rules) in tests/design-system/checks/A11Y-01.yaml' \
  --resources file:tests/design-system/checks/A11Y-01.yaml \
  --dependencies WQ00267-63bf150c18334001ac1d1f2f2c5e22e8 \
  --set-criteria \
    'Add executable checks for 35 A11Y rules (A11Y-002..A11Y-046) in tests/design-system/checks/A11Y-01.yaml (or tests/design-system/linter_checks.py for general lint rules)' \
    'Verify every added check passes on the current system and fails on an isolated broken mutation' \
    'Precheck (check_design_system.py --strict and tsc --noEmit) and coverage.py validation pass before stage' \
  --note 'planner-YYYYMMDD: regroup 35 A11Y coverage rules (part 1 of 7) per WQ00267'

python -X utf8 plan/agent-queue/tools/queue.py transition \
  --agent planner-YYYYMMDD \
  --tasks WQ00269-bcad835562594fb29d4004180b25246c WQ00270-ffc245a09393452d952baed6a84b31c7 WQ00271-f8f24957d9004a50bc9710579b3f5437 WQ00272-62b41b75286b4fcb93b808f782574b95 WQ00273-9d83f519ae8b4534951b7b90fc9f74a1 WQ00274-ca272c26c7ac4951ac43ac2863b76064 WQ00275-ff72e2682fe04c7abd18710dc2489172 WQ00276-41c182990d0c495b829de8c14508de27 WQ00277-5741d181f97442a1a0544ac3747665af WQ00278-e6bde7db49db4d55bf1d0e9659161dbb WQ00279-c17fba35b1fc4db1848500adb56b620b WQ00280-7877d55932284e30807aaea1465cc4f4 WQ00281-219a8453c75648daaf0020878925380a WQ00282-dc37f23bfd8c402fb9dfedf33ade3c26 WQ00283-8bf08784d9f9441d81718cfd3257fa20 WQ00284-7b051ae39f5e454d95ab7f1afa73dc4b WQ00285-abc30737e4244534aa09e539529befcc WQ00286-e3deefd09cc043e589d611ec9ca4998f WQ00287-d90b7f59c56e411fbb2fea79a063e26f WQ00288-99d4340722b14b83b805bccecc22b3ea WQ00289-ab70c03065e345f183634b95846e462a WQ00290-932dfa9923b946b387880e988654e3f7 WQ00291-3685e014d4d94a73a6f30da3d981d0c8 WQ00292-1e6461d5a9d340ed9e98579f1cc70dc8 WQ00293-576a6aec6c304dd895f7acbed21a705b WQ00294-e2d770b01092410fbfa777285fbe39ec WQ00295-f678890d0aaf4e64855f97c67295cb4b WQ00296-c1485ae906564d198c7c693198d3fe11 WQ00297-ef14b17464c54e5bbed9deed0203cd4a WQ00298-d8834f857adb4f5f9970b0f52c33f61f WQ00299-ddbc830b913649bc9ae8fb0080ee2e3e WQ00300-4a033e4d6d8e4c70a9ba8e9ae5c0b771 WQ00301-21d82626983f456095693ab658f3213c WQ00302-0523b4b4f02845c8b04b9ca040a861ec \
  --state Split \
  --children WQ00268-3d5a6faae24e4285a0b1083d4f8e806c \
  --note 'planner-YYYYMMDD: merged into WQ00268-3d5a6faae24e4285a0b1083d4f8e806c (A11Y (part 1 of 7): A11Y-002..A11Y-046) per WQ00267 and Q040'
```

### 5.5 Complete 93-Batch Regrouping Schedule (`WQ00268`..`WQ03090`)

| Batch | Family | Part | Rules | Rule range | Survivor task ID | Merged range (`Split`) | Merged count | `prev_dep` (Layout A) | Sharded file (Layout B) |
| ---: | --- | --- | ---: | --- | --- | --- | ---: | --- | --- |
| 1 | `A11Y` | 1/7 | 35 | `A11Y-002`..`A11Y-046` | `WQ00268-3d5a6faae24e4285a0b1083d4f8e806c` | `WQ00269..WQ00302` | 34 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/A11Y-01.yaml` |
| 2 | `A11Y` | 2/7 | 35 | `A11Y-048`..`A11Y-096` | `WQ00303-f131a7702cd64c5aa7374b26c7ee5aa4` | `WQ00304..WQ00337` | 34 | `WQ00268-3d5a6faae24e4285a0b1083d4f8e806c` | `tests/design-system/checks/A11Y-02.yaml` |
| 3 | `A11Y` | 3/7 | 35 | `A11Y-100`..`A11Y-137` | `WQ00338-4638798b42084f53a5bc7b6db22339bf` | `WQ00339..WQ00372` | 34 | `WQ00303-f131a7702cd64c5aa7374b26c7ee5aa4` | `tests/design-system/checks/A11Y-03.yaml` |
| 4 | `A11Y` | 4/7 | 35 | `A11Y-138`..`A11Y-173` | `WQ00373-fd4a3f850bdf4dcebbce413042c6f027` | `WQ00374..WQ00407` | 34 | `WQ00338-4638798b42084f53a5bc7b6db22339bf` | `tests/design-system/checks/A11Y-04.yaml` |
| 5 | `A11Y` | 5/7 | 35 | `A11Y-174`..`A11Y-208` | `WQ00408-8910d585a03443f58221c4df9bda8d22` | `WQ00409..WQ00442` | 34 | `WQ00373-fd4a3f850bdf4dcebbce413042c6f027` | `tests/design-system/checks/A11Y-05.yaml` |
| 6 | `A11Y` | 6/7 | 35 | `A11Y-209`..`A11Y-244` | `WQ00443-e1bdf7b22c694dc8acd5a1e81c444be0` | `WQ00444..WQ00477` | 34 | `WQ00408-8910d585a03443f58221c4df9bda8d22` | `tests/design-system/checks/A11Y-06.yaml` |
| 7 | `A11Y` | 7/7 | 32 | `A11Y-245`..`A11Y-277` | `WQ00478-74c82db462d3468ab839ca26e874b415` | `WQ00479..WQ00509` | 31 | `WQ00443-e1bdf7b22c694dc8acd5a1e81c444be0` | `tests/design-system/checks/A11Y-07.yaml` |
| 8 | `BAN` | 1/1 | 1 | `BAN-130`..`BAN-130` | `WQ00510-e9e3fadfd7f941e48ca158cfd7d11e38` | `none` | 0 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/BAN.yaml` |
| 9 | `BRD` | 1/1 | 10 | `BRD-001`..`BRD-048` | `WQ00511-93dad8482b6c4814ae18e7347ad9561c` | `WQ00512..WQ00520` | 9 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/BRD.yaml` |
| 10 | `CFL` | 1/1 | 22 | `CFL-001`..`CFL-032` | `WQ00521-0aa05dcbb5a14123ac935701eab17ddd` | `WQ00522..WQ00542` | 21 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/CFL.yaml` |
| 11 | `COG` | 1/3 | 28 | `COG-003`..`COG-051` | `WQ00543-4bb05902562f4c9aaa04c62c83724ad9` | `WQ00544..WQ00570` | 27 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/COG-01.yaml` |
| 12 | `COG` | 2/3 | 28 | `COG-052`..`COG-082` | `WQ00571-e23ab40c7f36455ca1ebb430cbce9067` | `WQ00572..WQ00598` | 27 | `WQ00543-4bb05902562f4c9aaa04c62c83724ad9` | `tests/design-system/checks/COG-02.yaml` |
| 13 | `COG` | 3/3 | 27 | `COG-083`..`COG-118` | `WQ00599-3d67eb41daa64dfa93b427d924a00c90` | `WQ00600..WQ00625` | 26 | `WQ00571-e23ab40c7f36455ca1ebb430cbce9067` | `tests/design-system/checks/COG-03.yaml` |
| 14 | `COL` | 1/4 | 33 | `COL-002`..`COL-048` | `WQ00626-106cc169552644b4ae6fbfaf8c07ac05` | `WQ00627..WQ00658` | 32 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/COL-01.yaml` |
| 15 | `COL` | 2/4 | 33 | `COL-050`..`COL-094` | `WQ00659-2128956144d944d5b297cc2cbec1c5b1` | `WQ00660..WQ00691` | 32 | `WQ00626-106cc169552644b4ae6fbfaf8c07ac05` | `tests/design-system/checks/COL-02.yaml` |
| 16 | `COL` | 3/4 | 33 | `COL-098`..`COL-134` | `WQ00692-d176019ce4dd48b8935d056130f4545a` | `WQ00693..WQ00724` | 32 | `WQ00659-2128956144d944d5b297cc2cbec1c5b1` | `tests/design-system/checks/COL-03.yaml` |
| 17 | `COL` | 4/4 | 31 | `COL-135`..`COL-166` | `WQ00725-b02019f52423420da4a17a860377c1e7` | `WQ00726..WQ00755` | 30 | `WQ00692-d176019ce4dd48b8935d056130f4545a` | `tests/design-system/checks/COL-04.yaml` |
| 18 | `DATA` | 1/9 | 36 | `DATA-003`..`DATA-058` | `WQ00756-d5df823ddf784a86952430bfdbd6e2f4` | `WQ00757..WQ00791` | 35 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/DATA-01.yaml` |
| 19 | `DATA` | 2/9 | 36 | `DATA-059`..`DATA-123` | `WQ00792-1348905e97e24750b8fe2ca76b193b4a` | `WQ00793..WQ00827` | 35 | `WQ00756-d5df823ddf784a86952430bfdbd6e2f4` | `tests/design-system/checks/DATA-02.yaml` |
| 20 | `DATA` | 3/9 | 36 | `DATA-125`..`DATA-176` | `WQ00828-3747ac7e83a44038a9fac6d8a38ba380` | `WQ00829..WQ00863` | 35 | `WQ00792-1348905e97e24750b8fe2ca76b193b4a` | `tests/design-system/checks/DATA-03.yaml` |
| 21 | `DATA` | 4/9 | 36 | `DATA-177`..`DATA-222` | `WQ00864-e60d5efb3be342d384d2c8e2e91a6bf6` | `WQ00865..WQ00899` | 35 | `WQ00828-3747ac7e83a44038a9fac6d8a38ba380` | `tests/design-system/checks/DATA-04.yaml` |
| 22 | `DATA` | 5/9 | 36 | `DATA-223`..`DATA-267` | `WQ00900-3617158af8994802999e8c1c298b9d34` | `WQ00901..WQ00935` | 35 | `WQ00864-e60d5efb3be342d384d2c8e2e91a6bf6` | `tests/design-system/checks/DATA-05.yaml` |
| 23 | `DATA` | 6/9 | 36 | `DATA-268`..`DATA-307` | `WQ00936-9fb74950fef34f5e8c71f343f52bebe4` | `WQ00937..WQ00971` | 35 | `WQ00900-3617158af8994802999e8c1c298b9d34` | `tests/design-system/checks/DATA-06.yaml` |
| 24 | `DATA` | 7/9 | 36 | `DATA-309`..`DATA-348` | `WQ00972-c37b313cd98747ddb196d105fff6ad56` | `WQ00973..WQ01007` | 35 | `WQ00936-9fb74950fef34f5e8c71f343f52bebe4` | `tests/design-system/checks/DATA-07.yaml` |
| 25 | `DATA` | 8/9 | 36 | `DATA-350`..`DATA-391` | `WQ01008-9e563493f6044260931bb3a939abab57` | `WQ01009..WQ01043` | 35 | `WQ00972-c37b313cd98747ddb196d105fff6ad56` | `tests/design-system/checks/DATA-08.yaml` |
| 26 | `DATA` | 9/9 | 33 | `DATA-392`..`DATA-427` | `WQ01044-ecf08a6af77e4ea582c12f47194c2d24` | `WQ01045..WQ01076` | 32 | `WQ01008-9e563493f6044260931bb3a939abab57` | `tests/design-system/checks/DATA-09.yaml` |
| 27 | `DIA` | 1/1 | 31 | `DIA-001`..`DIA-037` | `WQ01077-551bc3c31ba04fe4850e364bb6be3de4` | `WQ01078..WQ01107` | 30 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/DIA.yaml` |
| 28 | `FBK` | 1/5 | 38 | `FBK-001`..`FBK-043` | `WQ01108-a3ef3e9c38e44d079d3916c70312ec0d` | `WQ01109..WQ01145` | 37 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/FBK-01.yaml` |
| 29 | `FBK` | 2/5 | 38 | `FBK-044`..`FBK-087` | `WQ01146-874d74d44c4048b2a5f36b8da8649302` | `WQ01147..WQ01183` | 37 | `WQ01108-a3ef3e9c38e44d079d3916c70312ec0d` | `tests/design-system/checks/FBK-02.yaml` |
| 30 | `FBK` | 3/5 | 38 | `FBK-089`..`FBK-133` | `WQ01184-9ed916b56d22415193239d2c4ec363fa` | `WQ01185..WQ01221` | 37 | `WQ01146-874d74d44c4048b2a5f36b8da8649302` | `tests/design-system/checks/FBK-03.yaml` |
| 31 | `FBK` | 4/5 | 38 | `FBK-136`..`FBK-181` | `WQ01222-833536cd789d423d92ec7ec26c8c9f32` | `WQ01223..WQ01259` | 37 | `WQ01184-9ed916b56d22415193239d2c4ec363fa` | `tests/design-system/checks/FBK-04.yaml` |
| 32 | `FBK` | 5/5 | 37 | `FBK-183`..`FBK-229` | `WQ01260-55009c3cf4cc4049ae16a1ee2533053d` | `WQ01261..WQ01296` | 36 | `WQ01222-833536cd789d423d92ec7ec26c8c9f32` | `tests/design-system/checks/FBK-05.yaml` |
| 33 | `FIG` | 1/2 | 21 | `FIG-001`..`FIG-030` | `WQ01297-83289ae8b07e45409b7b1fb10b3b451b` | `WQ01298..WQ01317` | 20 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/FIG-01.yaml` |
| 34 | `FIG` | 2/2 | 20 | `FIG-031`..`FIG-055` | `WQ01318-e91a45b9beec4494bccc5f50fa353d81` | `WQ01319..WQ01337` | 19 | `WQ01297-83289ae8b07e45409b7b1fb10b3b451b` | `tests/design-system/checks/FIG-02.yaml` |
| 35 | `GOV` | 1/1 | 19 | `GOV-001`..`GOV-047` | `WQ01338-eec4dc8be5264f698a14c9f61b4990e9` | `WQ01339..WQ01356` | 18 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/GOV.yaml` |
| 36 | `IA` | 1/2 | 23 | `IA-001`..`IA-034` | `WQ01357-8247639e30954b58a28ce10c91d18029` | `WQ01358..WQ01379` | 22 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/IA-01.yaml` |
| 37 | `IA` | 2/2 | 22 | `IA-035`..`IA-072` | `WQ01380-85ee5686f7f6452ab0057f0deae8315f` | `WQ01381..WQ01401` | 21 | `WQ01357-8247639e30954b58a28ce10c91d18029` | `tests/design-system/checks/IA-02.yaml` |
| 38 | `ICO` | 1/2 | 27 | `ICO-001`..`ICO-032` | `WQ01402-357a67b59f0844418276cfc0d5b06098` | `WQ01403..WQ01428` | 26 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/ICO-01.yaml` |
| 39 | `ICO` | 2/2 | 26 | `ICO-033`..`ICO-063` | `WQ01429-150fb2f80d464b25b868754cff9ce7f5` | `WQ01430..WQ01454` | 25 | `WQ01402-357a67b59f0844418276cfc0d5b06098` | `tests/design-system/checks/ICO-02.yaml` |
| 40 | `INP` | 1/11 | 37 | `INP-003`..`INP-057` | `WQ01455-bcc888c67717474f80b64d55b8ac9429` | `WQ01456..WQ01491` | 36 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/INP-01.yaml` |
| 41 | `INP` | 2/11 | 37 | `INP-058`..`INP-100` | `WQ01492-518f1786e9f34737ad759984bf7cccb3` | `WQ01493..WQ01528` | 36 | `WQ01455-bcc888c67717474f80b64d55b8ac9429` | `tests/design-system/checks/INP-02.yaml` |
| 42 | `INP` | 3/11 | 37 | `INP-101`..`INP-142` | `WQ01529-e48772626588445dab5029f721746b59` | `WQ01530..WQ01565` | 36 | `WQ01492-518f1786e9f34737ad759984bf7cccb3` | `tests/design-system/checks/INP-03.yaml` |
| 43 | `INP` | 4/11 | 37 | `INP-146`..`INP-187` | `WQ01566-390276e36b484ca5a8323c937128c69f` | `WQ01567..WQ01602` | 36 | `WQ01529-e48772626588445dab5029f721746b59` | `tests/design-system/checks/INP-04.yaml` |
| 44 | `INP` | 5/11 | 37 | `INP-188`..`INP-229` | `WQ01603-10a4a92206504860bef254f920d2fe60` | `WQ01604..WQ01639` | 36 | `WQ01566-390276e36b484ca5a8323c937128c69f` | `tests/design-system/checks/INP-05.yaml` |
| 45 | `INP` | 6/11 | 37 | `INP-230`..`INP-269` | `WQ01640-c3bc8f05b72a429794996bbf2fde969e` | `WQ01641..WQ01676` | 36 | `WQ01603-10a4a92206504860bef254f920d2fe60` | `tests/design-system/checks/INP-06.yaml` |
| 46 | `INP` | 7/11 | 37 | `INP-270`..`INP-311` | `WQ01677-73ca86ed4b764a55a2cadf13303e938c` | `WQ01678..WQ01713` | 36 | `WQ01640-c3bc8f05b72a429794996bbf2fde969e` | `tests/design-system/checks/INP-07.yaml` |
| 47 | `INP` | 8/11 | 37 | `INP-312`..`INP-354` | `WQ01714-5cbedcd5922941ffac2f580853235849` | `WQ01715..WQ01750` | 36 | `WQ01677-73ca86ed4b764a55a2cadf13303e938c` | `tests/design-system/checks/INP-08.yaml` |
| 48 | `INP` | 9/11 | 37 | `INP-355`..`INP-401` | `WQ01751-93d8065ca5234804afd34ba3e9f991c8` | `WQ01752..WQ01787` | 36 | `WQ01714-5cbedcd5922941ffac2f580853235849` | `tests/design-system/checks/INP-09.yaml` |
| 49 | `INP` | 10/11 | 37 | `INP-402`..`INP-444` | `WQ01788-364c5607b21940f18638cf28babe6425` | `WQ01789..WQ01824` | 36 | `WQ01751-93d8065ca5234804afd34ba3e9f991c8` | `tests/design-system/checks/INP-10.yaml` |
| 50 | `INP` | 11/11 | 33 | `INP-445`..`INP-480` | `WQ01825-391ce472f0eb41459144c7556ddfb2e1` | `WQ01826..WQ01857` | 32 | `WQ01788-364c5607b21940f18638cf28babe6425` | `tests/design-system/checks/INP-11.yaml` |
| 51 | `INT` | 1/1 | 1 | `INT-001`..`INT-001` | `WQ01858-6acd0af307e84305af6b323a7e8a1ca2` | `none` | 0 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/INT.yaml` |
| 52 | `KPG` | 1/1 | 18 | `KPG-003`..`KPG-040` | `WQ01859-74a28fdbb1d54a6cade21086e78c1844` | `WQ01860..WQ01876` | 17 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/KPG.yaml` |
| 53 | `LAY` | 1/5 | 34 | `LAY-001`..`LAY-051` | `WQ01877-24fc9660e6f349c3b15cc8be99fe7cf0` | `WQ01878..WQ01910` | 33 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/LAY-01.yaml` |
| 54 | `LAY` | 2/5 | 34 | `LAY-052`..`LAY-098` | `WQ01911-461916fb0d374d448ae5376dca05d4a3` | `WQ01912..WQ01944` | 33 | `WQ01877-24fc9660e6f349c3b15cc8be99fe7cf0` | `tests/design-system/checks/LAY-02.yaml` |
| 55 | `LAY` | 3/5 | 34 | `LAY-099`..`LAY-135` | `WQ01945-eb65e09229ec4a35ac9a21617cf2f21f` | `WQ01946..WQ01978` | 33 | `WQ01911-461916fb0d374d448ae5376dca05d4a3` | `tests/design-system/checks/LAY-03.yaml` |
| 56 | `LAY` | 4/5 | 34 | `LAY-136`..`LAY-170` | `WQ01979-61bbf129d4394ca5ab97774e98ad7bfe` | `WQ01980..WQ02012` | 33 | `WQ01945-eb65e09229ec4a35ac9a21617cf2f21f` | `tests/design-system/checks/LAY-04.yaml` |
| 57 | `LAY` | 5/5 | 33 | `LAY-171`..`LAY-203` | `WQ02013-db049187adb744dab4979d853bddf469` | `WQ02014..WQ02045` | 32 | `WQ01979-61bbf129d4394ca5ab97774e98ad7bfe` | `tests/design-system/checks/LAY-05.yaml` |
| 58 | `LIV` | 1/1 | 23 | `LIV-002`..`LIV-028` | `WQ02046-c10fb129a6524dc983d87637a1765b92` | `WQ02047..WQ02068` | 22 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/LIV.yaml` |
| 59 | `MIG` | 1/1 | 31 | `MIG-001`..`MIG-038` | `WQ02069-4e725552a28340a785bb1e614ade0711` | `WQ02070..WQ02099` | 30 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/MIG.yaml` |
| 60 | `MOT` | 1/2 | 29 | `MOT-002`..`MOT-042` | `WQ02100-adb4f38720194bc190c945a3ebc1b31b` | `WQ02101..WQ02128` | 28 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/MOT-01.yaml` |
| 61 | `MOT` | 2/2 | 29 | `MOT-043`..`MOT-083` | `WQ02129-0524c43fe8f34a4689df80bc5148eea4` | `WQ02130..WQ02157` | 28 | `WQ02100-adb4f38720194bc190c945a3ebc1b31b` | `tests/design-system/checks/MOT-02.yaml` |
| 62 | `MUS` | 1/2 | 30 | `MUS-002`..`MUS-061` | `WQ02158-7287b9ef6765476a9d47bca8980fcdfa` | `WQ02159..WQ02187` | 29 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/MUS-01.yaml` |
| 63 | `MUS` | 2/2 | 29 | `MUS-062`..`MUS-096` | `WQ02188-76ea6c5a75764b81ae4ed7c34734fa2d` | `WQ02189..WQ02216` | 28 | `WQ02158-7287b9ef6765476a9d47bca8980fcdfa` | `tests/design-system/checks/MUS-02.yaml` |
| 64 | `NAV` | 1/5 | 38 | `NAV-001`..`NAV-049` | `WQ02217-b2f758e5db024b6fb5139ca377c62f3c` | `WQ02218..WQ02254` | 37 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/NAV-01.yaml` |
| 65 | `NAV` | 2/5 | 38 | `NAV-050`..`NAV-100` | `WQ02255-5d255b0d28274956a81c0f9259c28c61` | `WQ02256..WQ02292` | 37 | `WQ02217-b2f758e5db024b6fb5139ca377c62f3c` | `tests/design-system/checks/NAV-02.yaml` |
| 66 | `NAV` | 3/5 | 38 | `NAV-101`..`NAV-148` | `WQ02293-6cc98fe5bc984cd3829816e7c845427f` | `WQ02294..WQ02330` | 37 | `WQ02255-5d255b0d28274956a81c0f9259c28c61` | `tests/design-system/checks/NAV-03.yaml` |
| 67 | `NAV` | 4/5 | 38 | `NAV-150`..`NAV-196` | `WQ02331-2b7bf58e191649368cd3484e57ab5dd9` | `WQ02332..WQ02368` | 37 | `WQ02293-6cc98fe5bc984cd3829816e7c845427f` | `tests/design-system/checks/NAV-04.yaml` |
| 68 | `NAV` | 5/5 | 34 | `NAV-197`..`NAV-237` | `WQ02369-298d8db2860a4557a703181ebe993831` | `WQ02370..WQ02402` | 33 | `WQ02331-2b7bf58e191649368cd3484e57ab5dd9` | `tests/design-system/checks/NAV-05.yaml` |
| 69 | `OBX` | 1/1 | 17 | `OBX-008`..`OBX-033` | `WQ02403-8f311181ffc14d2da9503ae0af4767dc` | `WQ02404..WQ02419` | 16 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/OBX.yaml` |
| 70 | `PAT` | 1/5 | 35 | `PAT-002`..`PAT-049` | `WQ02420-974f8b3dc1e1402d92624b87387df76d` | `WQ02421..WQ02454` | 34 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/PAT-01.yaml` |
| 71 | `PAT` | 2/5 | 35 | `PAT-050`..`PAT-087` | `WQ02455-abb5f9db739e4a399a88bbf6db88057a` | `WQ02456..WQ02489` | 34 | `WQ02420-974f8b3dc1e1402d92624b87387df76d` | `tests/design-system/checks/PAT-02.yaml` |
| 72 | `PAT` | 3/5 | 35 | `PAT-088`..`PAT-125` | `WQ02490-6466438f66ff44209fdb80bfab742e90` | `WQ02491..WQ02524` | 34 | `WQ02455-abb5f9db739e4a399a88bbf6db88057a` | `tests/design-system/checks/PAT-03.yaml` |
| 73 | `PAT` | 4/5 | 35 | `PAT-126`..`PAT-163` | `WQ02525-6ad63dcf18d247d28a9c2614355e31e8` | `WQ02526..WQ02559` | 34 | `WQ02490-6466438f66ff44209fdb80bfab742e90` | `tests/design-system/checks/PAT-04.yaml` |
| 74 | `PAT` | 5/5 | 32 | `PAT-164`..`PAT-204` | `WQ02560-edcbd7797d004ca19d303949b1446480` | `WQ02561..WQ02591` | 31 | `WQ02525-6ad63dcf18d247d28a9c2614355e31e8` | `tests/design-system/checks/PAT-05.yaml` |
| 75 | `PLT` | 1/2 | 33 | `PLT-001`..`PLT-055` | `WQ02592-b688f01a37e249f7986ea95bfea24669` | `WQ02593..WQ02624` | 32 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/PLT-01.yaml` |
| 76 | `PLT` | 2/2 | 33 | `PLT-056`..`PLT-096` | `WQ02625-0c2d8b000ac84839833c392ac69e43e9` | `WQ02626..WQ02657` | 32 | `WQ02592-b688f01a37e249f7986ea95bfea24669` | `tests/design-system/checks/PLT-02.yaml` |
| 77 | `PRT` | 1/3 | 29 | `PRT-003`..`PRT-031` | `WQ02658-bf84d103eb15453da9b318f88cdadb6d` | `WQ02659..WQ02686` | 28 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/PRT-01.yaml` |
| 78 | `PRT` | 2/3 | 29 | `PRT-032`..`PRT-071` | `WQ02687-5cbb847bd24c426aa914ab5785e20262` | `WQ02688..WQ02715` | 28 | `WQ02658-bf84d103eb15453da9b318f88cdadb6d` | `tests/design-system/checks/PRT-02.yaml` |
| 79 | `PRT` | 3/3 | 27 | `PRT-080`..`PRT-108` | `WQ02716-a1c58b906d8942518ec55e346115578f` | `WQ02717..WQ02742` | 26 | `WQ02687-5cbb847bd24c426aa914ab5785e20262` | `tests/design-system/checks/PRT-03.yaml` |
| 80 | `PSZ` | 1/1 | 1 | `PSZ-001`..`PSZ-001` | `WQ02743-ca548f65df0a487d9052cb3b9dd45353` | `none` | 0 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/PSZ.yaml` |
| 81 | `QSV` | 1/1 | 29 | `QSV-002`..`QSV-040` | `WQ02744-ee76d106bb6d48efbd445ca066cb693c` | `WQ02745..WQ02772` | 28 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/QSV.yaml` |
| 82 | `RAC` | 1/1 | 34 | `RAC-003`..`RAC-073` | `WQ02773-7c4f11ded34043babc1719accf3ecc4f` | `WQ02774..WQ02806` | 33 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/RAC.yaml` |
| 83 | `RSP` | 1/1 | 29 | `RSP-001`..`RSP-061` | `WQ02807-792972f467394fd7a18a524f3788094a` | `WQ02808..WQ02835` | 28 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/RSP.yaml` |
| 84 | `SKL` | 1/1 | 24 | `SKL-003`..`SKL-034` | `WQ02836-7f0e20381c17461fbb2c15923b40ee83` | `WQ02837..WQ02859` | 23 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/SKL.yaml` |
| 85 | `SUG` | 1/1 | 22 | `SUG-002`..`SUG-029` | `WQ02860-42346fd825ba4c07bc5b2776a349835f` | `WQ02861..WQ02881` | 21 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/SUG.yaml` |
| 86 | `SVM` | 1/1 | 18 | `SVM-001`..`SVM-027` | `WQ02882-ab0b095951b14b3aa62285f52d82e3a0` | `WQ02883..WQ02899` | 17 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/SVM.yaml` |
| 87 | `TSK` | 1/1 | 3 | `TSK-016`..`TSK-039` | `WQ02900-22a7677bf6ea44dabca398c087c018a6` | `WQ02901..WQ02902` | 2 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/TSK.yaml` |
| 88 | `TYP` | 1/2 | 35 | `TYP-001`..`TYP-049` | `WQ02903-04f1862daf1d4248aa38c90cd9ff2fbe` | `WQ02904..WQ02937` | 34 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/TYP-01.yaml` |
| 89 | `TYP` | 2/2 | 34 | `TYP-050`..`TYP-096` | `WQ02938-b35fa6a2413e41f784b5d7aca684c10f` | `WQ02939..WQ02971` | 33 | `WQ02903-04f1862daf1d4248aa38c90cd9ff2fbe` | `tests/design-system/checks/TYP-02.yaml` |
| 90 | `WKQ` | 1/1 | 20 | `WKQ-001`..`WKQ-025` | `WQ02972-08c41a032e694f79a357667b1df89979` | `WQ02973..WQ02991` | 19 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/WKQ.yaml` |
| 91 | `WRT` | 1/3 | 33 | `WRT-004`..`WRT-055` | `WQ02992-dbe68254d0504feaaa00ca59d24cc2a5` | `WQ02993..WQ03024` | 32 | `WQ00267-63bf150c18334001ac1d1f2f2c5e22e8` | `tests/design-system/checks/WRT-01.yaml` |
| 92 | `WRT` | 2/3 | 33 | `WRT-056`..`WRT-101` | `WQ03025-851c18a1e712451db172bf73b4cea97a` | `WQ03026..WQ03057` | 32 | `WQ02992-dbe68254d0504feaaa00ca59d24cc2a5` | `tests/design-system/checks/WRT-02.yaml` |
| 93 | `WRT` | 3/3 | 33 | `WRT-107`..`WRT-171` | `WQ03058-882447f379d241299914d6bb3bf48ab5` | `WQ03059..WQ03090` | 32 | `WQ03025-851c18a1e712451db172bf73b4cea97a` | `tests/design-system/checks/WRT-03.yaml` |

---

## 6. Worked Examples Across All Four Check Layers (Criterion 7)

Built under `tests/design-system/` (`checks/worked-examples.yaml`, `app-rule-checks.spec.ts`, `playwright.app.config.ts`, `linter_checks.py`) and executed in an isolated `$TEMP` snapshot against both the clean current system and deliberately mutated copies.

With `tests/design-system/checks/worked-examples.yaml` present, `python -X utf8 design-system/tests/coverage.py --app .` reports:

```text
3333 active rules: 2832 automatable, 12 checked ({'titled': 9, 'ds': 1, 'app': 1, 'src': 1}), 2820 without a check; 501 judgement
```

### 6.1 Layer `ds` — `FIG-002` (Component Preview Check)

- **Rule**: `FIG-002` — *"A link tile shall not contain a link, a button or an InfoTip."*
- **Check (`tests/design-system/checks/worked-examples.yaml`)**: Opens `FigureTile` preview across `dark`, `light`, and `booth` at `960` and `390` px; asserts `a.sn-figure-tile--link` count `>= 1` (positive anchor) and nested `a, button, .sn-infotip` count `== 0`.
- **Command**:
  ```sh
  cd design-system/tests
  CHECKS=worked-examples npx playwright test rule-checks.spec.ts
  ```
- **Clean system result (`exit 0`)**:
  ```text
  Running 6 tests using 1 worker
    ok 1 [chromium] › rule-checks.spec.ts:26:5 › [FIG-002] dark 960: A link tile shall not contain a link, a button or an InfoTip. (778ms)
    ok 2 [chromium] › rule-checks.spec.ts:26:5 › [FIG-002] dark 390: A link tile shall not contain a link, a button or an InfoTip. (602ms)
    ok 3 [chromium] › rule-checks.spec.ts:26:5 › [FIG-002] light 960: A link tile shall not contain a link, a button or an InfoTip. (618ms)
    ok 4 [chromium] › rule-checks.spec.ts:26:5 › [FIG-002] light 390: A link tile shall not contain a link, a button or an InfoTip. (601ms)
    ok 5 [chromium] › rule-checks.spec.ts:26:5 › [FIG-002] booth 960: A link tile shall not contain a link, a button or an InfoTip. (618ms)
    ok 6 [chromium] › rule-checks.spec.ts:26:5 › [FIG-002] booth 390: A link tile shall not contain a link, a button or an InfoTip. (613ms)
    6 passed (7.8s)
  ```
- **Deliberately broken copy (`components/FigureTile/preview.html` mutated to place `<button class="sn-btn sn-btn--sm" type="button">Open</button>` inside `a.sn-figure-tile--link`, `exit 1`)**:
  ```text
    Error: FIG-002: A link tile shall not contain a link, a button or an InfoTip.
    - Array []
    + Array [
    +   "count a.sn-figure-tile--link a, a.sn-figure-tile--link button, a.sn-figure-tile--link .sn-infotip = 1, want {\"eq\":0}",
    + ]
  ```

### 6.2 Layer `app` — `IA-001` (Running Application Route Check)

- **Rule**: `IA-001` — *"HomePage shall be the only page at / in both products: a launcher of LauncherCards with no primary action, whose figures are teasers that link into modules rather than a monitoring dashboard."*
- **Check (`tests/design-system/checks/worked-examples.yaml` + `tests/design-system/app-rule-checks.spec.ts`)**: Boots Vite against `frontend/` with stack-shaped `/api/**` fixtures (`SN_APP_MODE=fixture`), opens `/` in `dark` and `light` at `1440` and `390` px, asserts `main#main.sn-page-home` (`eq: 1`), `main#main .sn-launcher-card` (`min: 1`), `main#main .sn-btn--primary` (`eq: 0`), horizontal overflow `<= 0`, and zero console/page errors.
- **Command**:
  ```sh
  cd frontend
  CHECKS=worked-examples npx playwright test -c ../tests/design-system/playwright.app.config.ts
  ```
- **Clean system result (`exit 0`)**:
  ```text
  Running 4 tests using 1 worker
    ok 1 [chromium] › ..\tests\design-system\app-rule-checks.spec.ts:116:7 › [IA-001] / dark 1440: HomePage shall be the only page at / in both products: a launcher of LauncherCar (1.8s)
    ok 2 [chromium] › ..\tests\design-system\app-rule-checks.spec.ts:116:7 › [IA-001] / dark 390: HomePage shall be the only page at / in both products: a launcher of LauncherCar (1.6s)
    ok 3 [chromium] › ..\tests\design-system\app-rule-checks.spec.ts:116:7 › [IA-001] / light 1440: HomePage shall be the only page at / in both products: a launcher of LauncherCar (1.5s)
    ok 4 [chromium] › ..\tests\design-system\app-rule-checks.spec.ts:116:7 › [IA-001] / light 390: HomePage shall be the only page at / in both products: a launcher of LauncherCar (1.4s)
    4 passed (15.1s)
  ```
- **Deliberately broken copy (`frontend/src/pages/HomePage.tsx` mutated to render `<button className="sn-btn sn-btn--primary" type="button">Quick mix</button>` inside `main#main`, `exit 1`)**:
  ```text
    Error: IA-001 on /: HomePage shall be the only page at / in both products: a launcher of LauncherCards with no primary action, whose figures are teasers that link into modules rather than a monitoring dashboard.
    - Array []
    + Array [
    +   "count main#main .sn-btn--primary = 1, want {\"eq\":0}",
    + ]
  ```

### 6.3 Layer `src` — `TYP-008` (Source Text Check via `rule_lint.py`)

- **Rule**: `TYP-008` — *"Inter shall run with font-feature-settings \"cv11\", \"ss01\" set on body in 00-core.css."*
- **Check (`tests/design-system/checks/worked-examples.yaml`)**: `root: ds`, `files: source/css/00-core.css`, `must: 'body\s*\{[^}]*font-feature-settings:\s*"cv11",\s*"ss01"'`.
- **Command**:
  ```sh
  python -X utf8 design-system/tests/rule_lint.py --ds design-system --app . --only TYP-008
  ```
- **Clean system result (`exit 0`)**:
  ```text
  1 source rules checked, 0 failed
  ```
- **Deliberately broken copy (`design-system/source/css/00-core.css` mutated to drop `"ss01"`, `exit 1`)**:
  ```text
  FAIL TYP-008: Inter shall run with font-feature-settings "cv11", "ss01" set on body in 00-core.css.
      source\css\00-core.css: missing /body\s*\{[^}]*font-feature-settings:\s*"cv11",\s*"ss01"/
  1 source rules checked, 1 failed
  ```

### 6.4 Layer `linter` — `WRT-006` (Static Linter Check Citing `[ID]`)

- **Rule**: `WRT-006` — *"Copy shall not contain apologies."*
- **Check (`tests/design-system/linter_checks.py`)**: Scans `.html` and `.tsx` files (comments stripped) for UI strings matching `\b(?:sorry|oops|apolog\w*)\b` and cites `WRT-006`.
- **Command**:
  ```sh
  python -X utf8 tests/design-system/linter_checks.py design-system/components frontend/src --only WRT-006
  ```
- **Clean system result (`exit 0`)**:
  ```text
  0 findings
  ```
- **Deliberately broken copy (`frontend/src/pages/HomePage.tsx` line 326 mutated to `'Sorry, the library file did not load. It is refreshed by the weekly run.'`, `exit 1`)**:
  ```text
  frontend/src\pages\HomePage.tsx:326  WRT-006  apology in UI copy; state cause and next action directly (WRT-006)
  1 findings
  ```

---

## For Markus

1. **How should the 2,823 per-rule coverage rows (`WQ00268`..`WQ03090`) be regrouped?**
   - **A (Recommended)**: Regroup into **93 tasks of <= 38 rules each** using **sharded files** (`tests/design-system/checks/<FAM>-01.yaml` .. `<FAM>-<NN>.yaml` via `emit_regroup_commands.py --layout sharded`) and close the 2,730 merged rows with `transition --state Split --children <SURVIVOR_ID>` (`Q040`), so all 93 tasks stay under the ~400-line budget and can be claimed in parallel with zero file-lock contention.
   - **B**: Regroup into **93 tasks of <= 38 rules each** keeping **one `<FAM>.yaml` per family** (`emit_regroup_commands.py --layout chained`), chaining multi-part families sequentially with `--dependencies` (`Q023d`) and closing merged rows with `Split`.
   - **C**: Group by **component card / owner page** (~134 tasks: 111 component cards + 23 foundation doc pages), sharded as `tests/design-system/checks/<Owner>.yaml`.
   - **D**: Keep one row per rule (2,823 rows) and add sequential `--dependencies` chains within each family so they do not collide on `<FAM>.yaml`.

2. **Should we schedule one upfront `design-system/` task (under `Q039`) to add the reusable templates and coverage discovery updates before the 93 coverage batches start?**
   - **A (Recommended)**: Yes — add ONE `design-system/` task adding `visible: false`, `tokenCss`, `relation`, `focusOrder`/`escapeCloses`, and `media: 'print'` to `rule-engine.ts`, `absent: true` to `rule_lint.py`, `(preview, theme, width)` read-only batching to `rule-checks.spec.ts`, and `linter_checks.py` / `tests/design-system/*.spec.ts` `[ID]` scanning to `coverage.py`.
   - **B**: Add only the 4-line `coverage.py` update (so `linter` and `tests/design-system/*.spec.ts` checks count toward the coverage gate) and keep `rule-engine.ts` as-is (using `js:` expressions where needed).
   - **C**: Make zero edits to `design-system/`; keep all checks strictly inside `rule-engine.ts`'s existing 8 primitives and `tests/design-system/`.

3. **How should the 10 semantic/domain rules (`A11Y-083`, `DATA-003`, `DATA-004`, `DATA-005`, `INP-004`, `MUS-002`, `MUS-003`, `MUS-004`, `TYP-009`, `WRT-004`) be handled?**
   - **A (Recommended)**: Reclassify those 10 rules to `check_type: judgement` (keeping their existing human `test:` step) in a `design-system/` task and close their 10 queue rows, preventing false-positive keyword bans on valid streaming ("Playlist") or graph ("node") terms.
   - **B**: Keep them automatable using scoped heuristic lint checks with explicit allowlists (for example, allowing "Playlist" adjacent to "Spotify"/"TIDAL").

4. **How should the 38 rules already tested in existing Playwright spec files (`settled-rules.spec.ts`, `contrast.spec.ts`, `tokens.spec.ts`, `helpers.spec.ts`, `save-resp.spec.ts`, `frontend/tests/e2e/{design-rules,shell}.spec.ts`) be credited?**
   - **A (Recommended)**: Prefix `[ID]` onto those 38 existing `test()` titles (1 task for `design-system/tests/*.spec.ts` under `Q039` + 1 `frontend` task for `frontend/tests/e2e/*.spec.ts`) instead of duplicating them in YAML.
   - **B**: Leave existing spec titles untouched and write duplicate declarative YAML checks in `tests/design-system/checks/<FAM>.yaml`.

5. **Which runtime tier should `queue.py precheck` / `verify` enforce as coverage grows?**
   - **A (Recommended)**: Keep `precheck` / `verify` fast (**<= 15 s**: `check_design_system.py --strict`, `tsc --noEmit`, `rule_lint.py`, and `linter_checks.py`), require builders on coverage rows to run `CHECKS=<FAM>` Playwright checks in their sandbox (`~10-30 s`), and run the full 4-shard `ds` + `app` fixture Playwright suites in CI (with live `SN_APP_MODE=live` once per wave on `tuf-boi`).
   - **B**: Add full `ds` Playwright execution directly into `config.json` `verification_commands` for every queue `precheck` and `verify`.
