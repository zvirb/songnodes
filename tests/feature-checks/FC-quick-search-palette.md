# Feature check: quick search palette (UX8) - WQ00137

Outcome: UX8 fails as a whole: on /graph, Ctrl/Cmd+K (and '/') opens the palette and the shell then leaves for /library within 100 ms. Next for Markus: nothing now; the planner files the two records below (the first may need a design-system question first).

Spec: `frontend/tests/e2e/features/quick-search-palette.spec.ts`. Builder Opus-49-20261205-0900, Sat 5 Dec 2026 Melbourne.

## Results

| Criterion (brief) | Test | Result |
|---|---|---|
| Ctrl/Cmd+K opens the palette on /graph with focus in Quick search | Ctrl+K keeps /graph and opens the palette ... | failed, test.fixme (finding 1) |
| Typing 'set' then Enter opens /sets; palette closes | Ctrl+K opens the palette and typing "set" ... | failed, test.fixme (finding 1) |
| Keyword prefixes 'lib' and 'har' offer Library and Harmony | keyword prefix "lib" / "har" ... | failed, test.fixme (finding 1) |
| Recently opened items (`sn-recent-quick-search`) list first | a route opened from the palette is listed first ... | failed, test.fixme (finding 1) |
| ArrowDown/ArrowUp move the highlight, Enter opens it | ArrowDown and ArrowUp ... | failed, test.fixme (finding 1) |
| Escape closes and focus returns | Escape closes the palette ... | failed, test.fixme (finding 1) |
| Palette is a named modal dialog and exposes the highlighted result | the palette is a named modal dialog ... | failed, test.fixme (finding 2) |

## Findings

1. **Shell shortcut pre-empts the palette.** `frontend/src/shell/AppShell.tsx:185-196` listens on the document for Ctrl/Cmd+K and '/' (outside text fields) and navigates to `/library?focus=search` (the AppHeader contract). `frontend/src/components/QuickSearch.tsx:303-316` listens for the same keys on /graph. Probe in the isolated copy: URL `/library?focus=search` at 100 ms after Ctrl+K, palette gone at 400 ms, focus in the library search field. QuickSearch has no other way in, so every UX8 behaviour is out of reach for a user. Checked two ways: the probe (URL and focus) and the source (both handlers, no stopPropagation or page-level opt-out).
2. **Palette semantics.** `QuickSearch.tsx:383-470` draws the palette with plain divs and buttons: no `role="dialog"`, `aria-modal` or name, and the highlighted result is only a background colour (no listbox, `aria-activedescendant` or `aria-selected`), so a screen reader does not hear which result Enter opens. It also styles with inline style objects instead of `sn-*` classes (current design system: tokens and sn-* classes only).

## Checks

| Check | Result |
|---|---|
| `npx playwright test <spec> --project=chromium` (Playwright 1.65, Chromium headless shell 158) from an isolated copy under `vite` dev on 127.0.0.1:5174, API answered by page.route fixtures (no API stack in the device VM) | 8 tests, all test.fixme on findings 1 and 2 (evidence run-b.txt); the failing behaviour was confirmed by a separate probe script, not kept |
| `npx oxlint tests/e2e/features` | passed: 0 warnings, 0 errors |
| `tsc --noEmit` of the five specs (module esnext, bundler resolution, types node) | passed: exit 0 |
| precheck (`scripts/check_design_system.py --check --strict`, tsc of frontend) | see the stage note |
| Live stack run (real API, real data) | not run: needs the running stack; the e2e rebuild task WQ00172 re-runs this spec |
| Firefox, WebKit | not run: Chromium only in the device VM |

## Follow-up records

```json
[
 {
  "origin": "feature-check:quick-search:shortcut-conflict",
  "type": "deviation",
  "priority": 2,
  "role": "frontend",
  "description": "On /graph, Ctrl/Cmd+K and '/' open the QuickSearch palette and AppShell.tsx:185-196 then navigates to /library?focus=search within 100 ms, so the palette (UX8) cannot be used. Decide by the current design system's AppHeader contract which owns the shortcut; if a design-system change is needed it goes to Markus as a human-lane question first.",
  "resources": ["file:frontend/src/shell/AppShell.tsx", "file:frontend/src/components/QuickSearch.tsx"],
  "dependencies": [],
  "source": "feature-check WQ00137 (Opus :49, Sat 5 Dec 2026), spec frontend/tests/e2e/features/quick-search-palette.spec.ts",
  "criteria": [
   "On /graph one press of the shortcut the current design system names leads to one search surface only; the page does not open the palette and then navigate away",
   "frontend/tests/e2e/features/quick-search-palette.spec.ts passes with the file-level test.fixme removed (chromium), or the spec is amended to the decided shortcut",
   "Render /graph and /library from an isolated copy at 390 px and 1440 px (Q031) and run npm run lint on the changed files",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 },
 {
  "origin": "feature-check:quick-search:dialog-semantics",
  "type": "deviation",
  "priority": 2,
  "role": "frontend",
  "description": "QuickSearch.tsx:383-470: the palette has no role=dialog, aria-modal or name, the highlighted result is only a background colour (no listbox, aria-activedescendant, aria-selected), and it is styled with inline style objects instead of the current design system's Dialog and sn-* classes.",
  "resources": ["file:frontend/src/components/QuickSearch.tsx"],
  "dependencies": ["feature-check:quick-search:shortcut-conflict"],
  "source": "feature-check WQ00137 (Opus :49, Sat 5 Dec 2026)",
  "criteria": [
   "The palette is a named modal dialog built from the current design system's Dialog (or command palette) card, tokens and sn-* classes only",
   "The result list exposes the highlighted result (aria-activedescendant on the input, aria-selected on the option)",
   "quick-search-palette.spec.ts 'the palette is a named modal dialog and exposes the highlighted result' passes (chromium)",
   "Render /graph with the palette open from an isolated copy at 390 px and 1440 px (Q031) and run npm run lint on the changed file",
   "Precheck must pass (design-system strict check and tsc) before stage; record every check actually run, and 'not run' for any that was not",
   "Never write a design-system version number into notes; say 'the current design system'"
  ]
 }
]
```
