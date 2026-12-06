# Diagnostics

The `SongNodes.diag` console helper: one line format, names and timings only, and Copy diagnostics.

## Copy diagnostics

- **DIA-027** "Copy diagnostics" shall be offered in two places only: as a CommandPalette action (Actions group, `copy` icon) on every page, and as a small labelled CopyButton at the end of the run log heading on LogPage and of the errors heading on MonitoringPage.
- **DIA-028** A copy shall be confirmed once: the button shows the check and "Copied" for 2 s and announces "Diagnostics copied"; choosing the CommandPalette action shall copy, close the palette and show the Toast "Diagnostics copied". A page shall not show both.
- **DIA-029** When the browser refuses the copy, the page shall show the CopyButton fallback box with the dump selected, the text "Copy isn’t allowed in this browser. The diagnostics are selected below: press Ctrl + C (⌘ + C on Mac) to copy them." and "Try copy again"; it shall not raise a failure toast.
- **DIA-030** The lines shall never be drawn on a page except in that fallback box: there shall be no log panel, banner or badge for them. *Review: No page element renders `SongNodes.diag.entries()`.*
- **DIA-033** `SongNodes.diag.copy()` shall resolve `true` when the dump reached the clipboard and `false` otherwise.
- **DIA-034** The "Copy diagnostics" CommandPalette action shall be found by the queries "diagnostics", "console", "copy" and "bug".
- **DIA-036** At phone width the Copy diagnostics button shall wrap under the section title, and the fallback text area shall take the full width.

## Line format

```
[SN <page> <build>] <level> <area>: <message> {name, count, ms, type, code, why, attempt}
```

## Levels

| Level | Console | Means |
|---|---|---|
| `debug` | `console.debug` | milestone: start, first paint, loaded, heavy step, ready |
| `warn` | `console.warn` | problem the page recovers from |
| `error` | `console.error` | failure that needs a person |

## Areas

| Area | Holds | Level |
|---|---|---|
| `start` | milestones, start-up steps; a failed step | debug; error |
| `api` | SongNodes API read or write refused, unanswered, not found, not valid | error; warn when the page falls back |
| `service` | Spotify or TIDAL call: sign-in expired, rate limited, unanswered | error; warn when retried by itself |
| `storage` | browser storage write refused or unparsable value | warn |
| `save-queue` | save refused or lost; save kept while away | error; warn for a kept save |
| `calc` | set build, path, compatibility: time; throw or no result | debug; error |
| `render` | graph, table or chart draw: count and time; a throw | debug; error |
| `audio` | preview that does not play | error; warn when falling back to the other service |
| `print` | print sheet that does not open or build | error |
| `resource` | script, style sheet, image or font not loaded; policy violation | error; warn when the element has `data-fallback` |
| `script` | uncaught script error, leaf file name and line | error |
| `promise` | unhandled rejection | error |
| `longtask` | main-thread task over 200 ms | warn |

## `SongNodes.diag` API

| Call | Use |
|---|---|
| `config({ page, build, ds })` | name page and build; call on every route change |
| `debug(area, message, ctx)` / `warn(…)` / `error(…)` | a line at that level |
| `report(area, error, { name, count, ms, why, what, level })` | the one call for a catch site |
| `mark(name, { ms, count, area })` | a milestone ("ready") |
| `time(area, name)` → `done(count)`; `step(area, name, ms, count)` | a heavy step |
| `dump()` | kept lines as text |
| `copy()` | dump to clipboard; resolves `true` / `false` |
| `entries()` / `limits` | kept lines as objects; the limits |

## Limits

| Limit | Value |
|---|---|
| Long task logged | > 200 ms |
| Lines kept | 300 |
| Repeats of one line | 5 a minute, then counted |
| Message / value length | 160 / 80 characters |

## Copy diagnostics button

```html
<button class="sn-btn sn-btn--sm sn-copy-button" type="button" data-what="Diagnostics">
  <span class="sn-copy-button__idle">…copy…</span><span class="sn-copy-button__done">…check…</span>
  <span class="sn-copy-button__text">Copy diagnostics</span>
</button>
```

## Usage

```js
SongNodes.diag.config({ page: "set-builder", build: "<build>" });
api.saveNotes(id, text).catch(function (err) { SongNodes.diag.report("api", err, { name: "set notes", what: "notes not saved" }); showFailed("notes"); });
SongNodes.diag.report("service", err, { name: "Spotify preview", why: "rate limited", level: "warn" });
SongNodes.diag.report("calc", null, { name: "path between two tracks" });
var done = SongNodes.diag.time("render", "graph layout"); layout().then(function (nodes) { done(nodes.length); });
SongNodes.diag.mark("ready", { count: tracks.length });
copyBtn.addEventListener("click", function () { SongNodes.diag.copy().then(function (ok) { if (ok) copied(copyBtn); else fallback(SongNodes.diag.dump()); }); });
```

## Line format and levels

- **DIA-001** Every console line a page writes shall be in the house format: `[SN <page> <build>] <level> <area>: <message> {name, count, ms, type, code, why, attempt}`.
- **DIA-002** The area shall be one of `start`, `api`, `service`, `storage`, `save-queue`, `calc`, `render`, `audio`, `print`, `resource`, `script`, `promise`, `longtask`.
- **DIA-003** A milestone shall be written at `console.debug`, a problem the page recovers from at `console.warn`, and a failure at `console.error`, so a console error always means a real fault. *Review: A healthy session writes no `error` line.*

## Using the helper

- **DIA-004** A page shall not call `console.log`, `console.info`, `console.warn` or `console.error` itself and shall not carry a logger of its own: every line shall go through `SongNodes.diag`.
- **DIA-005** The app shall name the page and the build with `SongNodes.diag.config({ page, build })` on every route change (page names in lower case, words joined by hyphens: `set-builder`) and carry `<meta name="sn-page">` and `<meta name="sn-build">` in its shell; the page name shall never be taken from the document title.
- **DIA-006** The helper shall load with the bundle before any page script, and a page shall not edit it, wrap `console`, or add an area, a level or a format of its own.
- **DIA-007** The helper shall log `start` when it runs, and `first paint` and `loaded` by itself, each with its milliseconds from opening the page.
- **DIA-008** A page shall log each heavy step (a read, a fold, a calculation, a layout, a render) with its area, name, milliseconds and count: steps run through `SongNodes.save.start` are logged by the helper, any other through `SongNodes.diag.time(area, name)` or `step`. *Review: Each heavy step of a page has one debug line.*
- **DIA-009** A page shall log `ready` (`SongNodes.diag.mark("ready")`) when its data is drawn and it can be used.
- **DIA-032** The app shell shall call `SongNodes.diag.config` with page names `graph`, `library`, `set-builder`, `track-detail`, `settings`, `log`, `monitoring` and `home` for their routes.

## What is logged

- **DIA-010** Without the page's help the helper shall log a script error (`script`), an unhandled rejection (`promise`), a script, style sheet, image or font that did not load (`resource`) and a security policy violation (`resource`) as failures, each with its cause; an asset whose element carries `data-fallback` (a cover that shows its placeholder) shall be logged at warn.
- **DIA-011** A main-thread task longer than 200 ms shall be logged as a warning (`longtask`) with its milliseconds.
- **DIA-012** Every catch block and error handler of a page shall report the error with SongNodes.diag.report(area, error, context), with level: "warn" where the page recovers, and none shall swallow a cause; the one exception is an empty catch around an optional convenience with a comment saying which.
- **DIA-013** A failure of the SongNodes API (`api`), of Spotify or TIDAL (`service`) or of browser storage (`storage`) shall be reported with the error's name and code only and a name for the kind of thing; the error's message shall not be logged.
- **DIA-014** A save that is refused or lost in the QuickSave queue shall be reported in `save-queue` with its `why` and `attempt` (`SongNodes.save` does this; a page that saves another way shall report it itself).
- **DIA-015** A conflict the page recovers from (the item changed on another device or in the weekly run) shall be reported in `api` with `why: "conflict"` at warn. *Review: Conflict paths call `report` with `level: "warn"`.*
- **DIA-016** A calculation that returns no result shall be reported in `calc` (`report("calc", null, { name })` logs "no result"), and a print sheet that does not open in `print`. *Review: A path search with no route leaves one `error calc: no result` line.*
- **DIA-017** A state the page recovers from by itself (a save kept while away, waiting, sent again by itself, a refused view setting) shall be logged at warn at most; `error` shall be kept for a terminal failure that needs a person.
- **DIA-031** Each `SongNodes.diag` area shall log at the level the area table gives, including warn for a `resource` failure on an element carrying `data-fallback`.

## Content and privacy

- **DIA-018** A line shall carry names, counts, an error's type and message, a code, timings, the page, the build and the design system version only. *Review: Review of `SongNodes.diag.dump()` after a working session.*
- **DIA-019** A line shall never carry contents: no track, artist, set, crate or playlist title, no search query, note or account name. A `name` shall be a kind of thing, never the thing; the helper shall replace text in double or curly quotes in a message with `[text]`.
- **DIA-020** A line shall never carry a token, an API key or a password: the helper shall hide a bearer token, the value of a `token=`, `key=`, `secret=` or `password=` pair and any run of 20 or more mixed letters and digits as `[hidden]`.
- **DIA-021** A line shall never carry a path or an address: the helper shall cut each one in a message to its leaf file name.
- **DIA-022** The context shall hold only `name`, `count`, `ms`, `type`, `code`, `why` and `attempt`; any other key a page passes shall be dropped, a message cut at 160 characters and a value at 80.
- **DIA-035** Diagnostics messages shall be sentence case with no full stop and state the failure first ("notes not saved").

## Limits and safety

- **DIA-023** The lines shall be kept in memory only, the last 300; the same line shall be written at most 5 times a minute and the number not shown logged once the minute has passed.
- **DIA-024** The helper shall make no network request, write no storage, set no styles and change nothing that is drawn, printed or saved.
- **DIA-025** The helper shall never throw and never change what the page does: every entry point is guarded, and a page shall work the same with or without it.
- **DIA-026** `SongNodes.diag.dump()` shall return the kept lines as text: one header line (page, build, design system version, count, Melbourne date and time) and one line per entry with its milliseconds since the helper started.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
