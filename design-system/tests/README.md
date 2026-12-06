# SongNodes design-system tests (1.14.0)

A self-contained Playwright Test (TypeScript) suite for the design system. It needs no app and no server: every test loads
`tokens.css`, `components/bundle.css` and `components/bundle.js` from disk and serves them to the page through `page.route`
on a fake origin (`https://ds.test`), so `localStorage`, reloads and relative URLs behave as on a real site.

House habits: one worker, no retries ("a flaky test is a failing test"), every test fails on any console error or uncaught
page error, locale `en-AU`, timezone `Australia/Melbourne`, Chromium only, `list` and `json` reporters
(`test-results/results.json`).

## What each file covers

| File | Covers |
|---|---|
| `fixtures.ts` | The `test` fixture (fails on a console error or page error; `errors.allow(/re/)` for an error a test provokes on purpose), `openBlank(page, theme)`, `openPreview(page, name, theme, width)`, `freezeTime(page)` (page.clock, Math.random pinned), `DS_ROOT`. |
| `previews.spec.ts` | Every `components/*/preview.html`: renders in dark, light and booth at 960 and 390 px, no console errors, no horizontal page scroll; first line is a valid `<!-- @dsCard … -->`; every `sn-` class used in the preview is defined in `bundle.css` (new ones fail; old ones are in `known-undefined-classes.txt`, which may only shrink). Themes are switched with `data-theme` on the loaded document. |
| `tokens.spec.ts` | Every `var(--x)` in `bundle.css` is declared; `tokens.json` version equals `SongNodes.version`; every dark colour token resolves in all three themes (a token a theme leaves out inherits dark); the 1.14.0 tokens exist; no hex literal in `source/css`; the generated `02-theme-media.css` mirrors the light tokens. |
| `contrast.spec.ts` | Computed contrast (browser-resolved colours) of body text pairs and status pairs at 4.5:1 in all themes; `fg` under `.sn-stale` (opacity-stale blended). |
| `a11y.spec.ts` | axe (WCAG 2 A and AA) on the previews of the components added or changed in 1.14.0, dark and light; serious or critical fail. |
| `helpers.spec.ts` | Behaviour of the `window.SongNodes` helpers: surface, `icon`, `save`, `diag`, `infoTip`, `prefs`, `dismissal`, `toast`, `cardFlags`, `rowAsk`, `suggestionActions`. |
| `save-resp.spec.ts` | The joined path `SongNodes.resp.edit` -> `SongNodes.save.save`: optimistic edit, queue, Saving/Saved marks, refused and failed put-back, offline keep, outbox count and storage, reload, resume/flush, order of two edits, and `resp` with `SongNodes.save` removed. Time is frozen with `page.clock`. |

`test.fixme` marks a real defect in the design system (never a test bent to pass). Each has a one-line comment; remove the
`fixme` when the defect is fixed.

## Running

Install once, in `tests/`:

```sh
npm install
npx playwright install chromium
```

**From the design-system folder** (tests live at `<design-system>/tests`; `DS_ROOT` defaults to the parent of `tests/`):

```sh
cd tests && npm test                 # everything
npm run test:previews                # previews, tokens, contrast, a11y
npm run test:helpers                 # helpers and the save/resp join
npx playwright test save-resp.spec.ts -g "offline"
```

**From the app repo**, where the design system is mirrored at `design-system/`: the tests travel with the mirror, so

```sh
cd design-system/tests && npm install && npm test
```

or, to test another copy (for example the synced copy in the app, or a candidate release), point `DS_ROOT` at it:

```sh
DS_ROOT=/path/to/other/design-system npm test          # POSIX
$env:DS_ROOT = "D:\app\design-system"; npm test        # PowerShell
```

`DS_ROOT` must contain `tokens.css`, `tokens.json`, `components/` and `source/css/`. Nothing in the files is an absolute path.

### If the Chromium download is blocked

Playwright Test may also want a browser revision that is not installed. Point it at any Chromium or Chrome with `PW_CHROMIUM`
(read in `playwright.config.ts` as `launchOptions.executablePath`). For example the one the Python `playwright` package installed:

```sh
export PW_CHROMIUM=$(ls -d ~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome | tail -1)
# or, when PLAYWRIGHT_BROWSERS_PATH is set (for example /opt/pw-browsers):
export PW_CHROMIUM=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome
npm test
```

## Notes

- Previews with a timed demo (SaveMark, Outbox, QuickSave, Diagnostics, Skeleton, LiveChange, Toast) get 0.8 to 1.5 s to finish before the checks
  (`SETTLE_MS` in `fixtures.ts`). SaveMark's preview refuses one edit on load and `SongNodes.diag` writes that with `console.error`;
  it is declared in `EXPECTED_DEMO_ERRORS`.
- `previews.spec.ts` has two documented scroll cases: Cover is a fixed 960 px image (not asserted at 390), and WorkQueue overflows
  by 6 px at 390 (a `fixme`).
- Typecheck: `npm run typecheck`.
