# Governance

How the design system is versioned, changed, distributed, checked and excepted.

## Versioning

- **GOV-001** The design system shall have a single semantic version number (MAJOR.MINOR.PATCH) stored in tokens.json and exposed as SongNodes.version in bundle.js.
- **GOV-002** The build shall fail when the version in tokens.json differs from SongNodes.version.
- **GOV-003** A change that renames or removes a token, class, component, prop or helper, changes a token meaning, or moves a raw enum to a different status shall bump the MAJOR version. *Review: Compare releases; any such change has a MAJOR bump.*
- **GOV-004** A change that adds a token, class, component, prop, icon, theme, helper or status mapping shall bump the MINOR version. *Review: Compare releases; any additive change without a MAJOR change has a MINOR bump.*
- **GOV-005** A change to a value that does not change meaning (contrast fix, spacing tweak, copy fix, bug fix) shall bump the PATCH version. *Review: Compare releases; value-only changes have a PATCH bump.*
- **GOV-006** A token, class, component, prop or helper shall be kept as an alias under its old name for at least one minor release before it is removed. *Review: For each removal, check the old name was aliased in a prior minor release (token alias in tokens.json, CSS selector list for classes).*
- **GOV-007** A deprecated item shall be marked in its usage note with the release that deprecated it and the release that removes it. *Review: Each alias has a usage note giving deprecation and removal releases.*
- **GOV-008** A deprecation shall be listed in the change log. *Review: Each deprecated item appears in a Deprecated entry.*
- **GOV-009** Consumers shall pin an exact design system version. *Review: Consumer configuration references one exact version.*
- **GOV-010** SongNodes shall record the synced design system version in frontend/src/styles/design-system/VERSION.

## Decision records

- **GOV-041** A decision record shall have a title with its status (accepted, proposed, superseded by DR-MMM or open), date and decider, and the fields Context, Options, Decision and Consequences.

## How rules are derived

- **GOV-015** Rules shall be derived in this order of precedence: the owner decisions and past corrections, then what existing artifacts already do, then correct SongNodes code, then platform standards, then taste. *Review: For a new rule, confirm no higher-precedence source contradicts it.*
- **GOV-016** A rule derived from existing artifacts shall fit the rule that reproduces them and shall not invent a new value. *Review: The rule reproduces the existing artifact behaviour it was fitted to.*
- **GOV-017** A rule that rests on taste shall be recorded, when it matters, as an open question in the open-questions table with its options and the default used until it is answered. *Review: Taste-based rules appear in the open questions register.*

## Exceptions

- **GOV-033** An exception request shall be made in the open questions register and shall state the rule, the reason, the scope and an expiry date or release. *Review: Each request row has all four fields.*
- **GOV-034** The owner shall approve or decline each exception request. *Review: Each request has a recorded decision by the owner.*
- **GOV-035** An approved exception shall have an EX-NNN row in the register and a code comment "/* design-system exception EX-NNN */" at the site.
- **GOV-036** An exception shall expire, and at expiry the code shall conform or a new decision record shall change the rule. *Review: No expired exception remains in code.*
- **GOV-037** Only the third-party widgets listed in the Platform section (Spotify embed, TIDAL embed, Swagger UI, GraphiQL, Grafana) shall be exempt from the token rules, and they shall not require an exception request. *Review: Third-party widgets are not listed in the exceptions register.*

## The sn- namespace

- **GOV-039** Feature-local classes shall use the feature's own prefix (such as `ttm__`, `mte__`, `pf-`) and shall not use the `sn-` prefix.
- **LAY-098** Spacing utility classes (`sn-mb-*`, `sn-mt-*`, `sn-p-*`, `sn-gap-*`, `sn-u-*`) shall not be defined or used.

## Distribution and staying in sync

- **GOV-018** The design system artifact shall be the source, and downstream copies shall not be edited. *Review: Downstream files are identical to the artifact files after sync.*
- **GOV-019** The design system shall be changed only by editing source/build_tokens.py, source/css/*.css or source/bundle.src.js, and generated files shall then be regenerated with the build scripts (build_tokens.py then build_bundle.py), including after any colour change.
- **GOV-020** SongNodes shall consume tokens.css, components/bundle.css, components/bundle.js, fonts/ and source/types/*.d.ts as copies placed in frontend/src/styles/design-system/ by scripts/sync-design-system.sh; these copies shall be its one token source and shall never be edited.
- **GOV-021** The sync script shall fail when the version has gone backwards.
- **GOV-022** SongNodes main.tsx shall import tokens.css first, then bundle.css, then app CSS modules. *Review: Inspect import order in main.tsx.*
- **GOV-023** SongNodes React components shall mirror the markup and classes of the design system and shall import helpers from a typed wrapper around bundle.js. *Review: Components use design system classes; helper imports go through the wrapper.*
- **GOV-024** Other artifacts shall load the three shared files and fonts from the artifact own files and shall not load them from a CDN.
- **GOV-025** A sync shall be a normal pull request with the version bump in the title and a change log excerpt in the body. *Review: Inspect the sync pull request title and body.*

## Conformance checking

- **COG-108** The design-system check shall fail when more than one visible `.sn-btn--primary` is rendered at once in a view, outside the `DateRange` popover or sheet.
- **GOV-027** Source files under src/ shall not contain emoji outside comments.
- **GOV-029** Every route in every theme shall have no serious or critical accessibility violation.
- **GOV-030** Every listed colour pair shall meet 4.5:1 contrast, or 3:1 for large text and UI edges.
- **GOV-031** Visual snapshots of every preview.html in dark, light and booth, and of key routes, shall not differ above threshold without an approved update.
- **GOV-032** The pre-release checklist in the accessibility and quality section shall be run manually before each minor or major release. *Review: Completed checklist exists for the release.*
- **GOV-038** A page shall not carry its own copy or override of a design-system rule: no page stylesheet or style block shall select a class the bundle defines, and a need a page finds shall become a design-system change so that every page gets it.
- **GOV-040** Existing undefined-class debt shall be listed in `frontend/design-system-layout-baseline.txt`, and that list shall only shrink.
- **PSZ-001** Every page shall be 2,000,000 B or smaller as saved or served, before compression.
- **GOV-049** Every path listed in the design-system manifest shall be a file that exists in the design system.

## Version bumps

| Change | Bump |
|---|---|
| Rename or remove a token, class, component, prop or helper; change a token's meaning; change a status mapping | Major |
| Add a token, class, component, prop, icon, theme, helper or status mapping | Minor |
| Change a value without changing meaning (contrast, spacing, copy, bug fix) | Patch |

## Decision record format

```
### DR-NNN Title (status: accepted | proposed | superseded by DR-MMM | open)
Date · Decided by
Context: the problem and the forces, two or three sentences.
Options: the options considered.
Decision: the chosen option, as a rule.
Consequences: what this makes easy and hard; what to check.
```

## Regenerate and sync

```sh
python3 source/build_tokens.py   # tokens.json, tokens.css, contrast report
python3 source/build_bundle.py   # components/bundle.css, components/bundle.js
scripts/sync-design-system.sh    # copies into frontend/src/styles/design-system/, writes VERSION
```
Import order in `main.tsx`: `tokens.css`, `bundle.css`, app CSS modules.

## Automated checks

| Check | Tool | Fails when |
|---|---|---|
| No raw colours | stylelint `color-no-hex`, `declaration-property-value-disallowed-list`; ESLint hex ban in `.tsx` | Any hex, `rgb()` or named colour in app code |
| No emoji | `grep -P` over `src/` (U+1F300–1FAFF, U+2600–27BF) | Any match outside comments |
| No `alert`/`confirm` | ESLint `no-alert` | Any call |
| Accessibility | axe-core in Playwright, every route and theme | Serious or critical violation |
| Contrast | `build_tokens.py` report | Pair below 4.5:1 (3:1 large text, UI edges) |
| Visual | Playwright snapshots of every `preview.html` (dark, light, booth) and key routes | Diff above threshold without approved update |
| Version sync | build script | `tokens.json` and `SongNodes.version` differ |
| Page container | `scripts/check_design_system.py` | `<main>` without `sn-page__main`, `sn-page-error` or `sn-page-auth` |
| Undefined classes | `scripts/check_design_system.py` | `sn-*` class no stylesheet defines |
| Page gutter | Playwright `design-rules.spec.ts` | No side gutter, or text inside the gutter |
| Text inset | Playwright `design-rules.spec.ts`, 390 and 1440px | Text 7px or less from a drawn edge |
| One primary action | `scripts/check_design_system.py` | More than one `.sn-btn--primary` rendered |

## Exception comment

```css
/* design-system exception EX-NNN */
```

## Change log and decision records

- **GOV-012** Each change log entry shall give the version, the date in Melbourne time, one line per change prefixed Added, Changed, Deprecated, Removed or Fixed, and the decision record if any, with newest entries first. *Review: Inspect the change log for entry fields, prefixes and ordering.*
- **GOV-013** Every choice that a reasonable person could make differently shall have a decision record. *Review: Each such choice has a DR in the decision records.*
- **GOV-014** Decision records shall be append-only; a change shall be made by a new record that supersedes the old one, and the old record status shall be updated. *Review: No record is edited except its status; superseding records exist for changes.*

## Decision outcomes

- **DATA-171** The graph shall be laid out on rings around the anchor track: now playing, else the selected track, else the most-linked track.
- **DATA-172** Graph seats shall sit a regular distance apart; the strongest link shall take the nearest free seat and weaker ones shall move outward when there is no room.
- **DATA-173** Graph distance shall only order tracks by link strength and shall not measure it. *Review: Reviewer confirms no layout code maps link weight to a continuous distance.*
- **DATA-174** A weak graph link shall be drawn only when it is one of either track's two strongest, touches now playing, or touches the hovered or selected track.
- **DATA-176** When natural-breaks cut points differ from the quartile cut points by more than 0.10, the mismatch shall be flagged on MonitoringPage.
- **DATA-177** With fewer than 200 links, graph link band cut points shall be 0.25, 0.50 and 0.75.
- **DATA-178** The graph View shall default to Neighbourhood: the anchor and the tracks within `graph-hood-steps` (3) links, at most `graph-hood-max` (200), strongest link first.
- **DATA-182** On the 3D page, link strength shall keep the four width bands measured in screen pixels. *Review: Reviewer checks link widths stay at the band pixel widths at every camera distance.*
- **DATA-183** On the 3D page, level of detail shall follow camera distance and shall not follow frame rate. *Review: Reviewer checks the level-of-detail code reads camera distance only.*
- **DATA-184** The 3D page shall not show or enforce a node cap that no measured benchmark has set. *Review: Reviewer checks no node cap is shown or enforced without a benchmark result.*
- **FBK-095** When no page exists to change a warning's cause, the gap shall be recorded on the open-questions list and the warning shall not carry a dead link. *Review: Reviewer checks every warning source link resolves, and missing targets are listed as open questions.*
- **FBK-096** Every Banner and every boxed warn or bad InlineMessage shall have an x dismiss button.
- **INP-166** DateRange shall show the range in words from SongNodes.format.range ("Mon 9 – Fri 13 Nov 2026", both years when it crosses a year) followed by "· N days", counting calendar days inclusive on every page, gig spans included.
- **INP-167** The DateRange popover or sheet shall hold exactly one sn-btn--primary, its outcome button; Clear shall be quiet and the close button an icon button.
- **INP-169** Week presets (Last week, This week, Next week) shall run Monday to Sunday on Melbourne dates via SongNodes.calendar.preset and appear only inside the DateRange popover, never in DateField's chip row.
- **LAY-099** Below 480px (`bp-phone`) `DateRange` shall be a bottom sheet, not a full-screen Dialog sheet.
- **MUS-082** The energy delta shall be rounded half away from zero before it is judged.
- **MUS-083** A −1 energy move shall be `step_down`, worded "step down".
- **MUS-084** The energy move `lift` shall be shown as "push".
- **NAV-139** Visited links shall not be styled differently from unvisited links.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
