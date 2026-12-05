# Interface review with real data, Sat 5 Dec 2026 (chat with Markus, built-in browser on tuf-boi)

Nothing for Markus. Five new tasks added (origins chat:2026-12-05-interface-review:IR13 to IR17); WQ00238 retired because this review did its job.

Stack: started by Antigravity (brief plan/agents/IR1_interface_review_tests.md) from the current checkout; the app reported design system version from frontend VERSION. Data: 413 library tracks, 77,989 graph tracks, 23,521 edges, 200 jobs.
Seen at 1440 x 900 dark: /, /graph, /pipeline, /pipeline/runs, /sources/targets, /library, /library/buy, /track/f0100bc7-a9f6-4b53-94f1-f3d35ed73905. At 390 x 844 dark: /pipeline, /harmony, /sources/targets, /graph (measured), /library (measured before the crate loaded, not counted). Light at 1440: /pipeline, /graph. Not run: booth theme, open dialogs and menus, Set builder with a built set.

1. Confirmed with real data (already filed): header "Live" pill shown when healthy on every route (WQ00230); "Back to library" and "Back to health", Run history has no band (WQ00232); every one of 413 Buy list rows shows $2.49 (WQ00239); "Library data from –", "Built –" (WQ00235); empty box under "Nothing playing yet" on /graph, dark and light (WQ00237); /harmony is 56,218 px tall at 390 wide, 66.6 screens (WQ00240).
2. New, Pipeline health (IR13): before the first answer the page shows "✕ Offline" and "Live telemetry unavailable. The REST API did not answer /api/v1/jobs or /api/v1/outbox/status" although the API answers in about 90 ms; the Last run pill shows the raw value "found_nothing"; the loading Last run pill reads "– –"; the page has its own "Live" status under the PageHeader as well as the header pill.
3. New, Run history (IR14): for more than 11 s after a full load it showed "0 records", "All runs (0)" and "Loading records…" while /api/v1/jobs?limit=200 answered 200 in 91 ms; it then showed 50 records.
4. New, Track detail (IR15): Source and "Heard on" read "library-fixture" while the library API returns src ["Balance_Selections"] for the same track; a breadcrumb row ("← Library / 3.14 (AR) / My Type of House") sits above the module band.
5. New, Target tracks (IR16): "Suggested for discovery" shows the same card twice or three times ("# Glass Eater · Lyeform" x2, "+10 Agility · Hyden" x3); the count reads "0 target tracks" while loading (414 after); the page is 10,729 px tall at 390 wide, 12.7 screens.
6. New, Graph (IR17): the default Neighbourhood view opens at 223% zoom with the View and Colour legend and the zoom controls drawn over track labels ("Dario Mass…", "Kernel Exis…", "Lady Starlig…" are cut), dark and light.
7. Library first row with real data: 661 to 825 px from the top at 1440 x 900 (inside the 900 px limit once the enrichment notice is dismissed or absent).

## Full pass, 16:25 to 16:45 AEDT (asked for by Markus: "Full pass")

Seen as screenshots at 1440 x 900 dark, scrolled where long: /, /library, /library/review, /sets, /paths, /harmony, /settings, /sources/import, /pipeline, /sources/targets, /login. At 390 x 844 dark: /, /library (top and scrolled), /library/buy, /sets. Measured on every route (page height, overflow, text contrast against its background, clipped text, raw values) in dark, light and booth at 1440, and dark at 390. One booth screenshot (/library). The pane shows 1440 pages at 800 px, so spacing finer than about 2 px was not judged by eye. Not run: light and booth at 390, open menus and dialogs, a built set, the 3D graph.

Contrast: no text below 4.5:1 in dark or light and none below 7:1 in booth, except the "–" separator in track cells (3.7:1 dark, 3.2 to 3.7 light, 5.8 booth; decorative, set by the design system stylesheet).

New findings (tasks FP1 to FP9):
1. Home: every tile shows "–" for 5 to 10 s while its numbers load; "Pipeline: 1 active jobs".
2. Library at 1440: track titles are cut to 10 to 15 characters ("Take Me To …", "Fuck Techno Im…") and the last columns run off the right edge; in booth 150 cells are off the right edge and Buy list 415; e2e design-rules "/library keeps text at least 8px inside its box at 1440px" fails (4 to 7 px).
3. Review queue says "Review queue is clear. All tracks have verified metadata" (0 in every chip) while Library and Home say 38 tracks need an energy check.
4. Set builder: "artifact_sets.json" and "musicLibrary/inbox/" are shown to the person; Saved sets sits in the narrow left column with about 70% of the width empty; at 390 wide the header shows only More actions and no primary.
5. Key & mood: "No energy to plot. None of these tracks has an energy value yet" while the table beside it shows energy 4 to 8; "Keys found 0" with 283 keyed tracks; "Data source: backend"; 48 pieces of text at 10 px.
6. Settings: cards of unequal height leave large gaps; 4,606 px at 1440 and 11,162 px (13.2 screens) at 390; the MusicBrainz user-agent values a person has to copy are cut off.
7. Pipeline: raw values (graph_projection_consume, audio_analysis, enrichment_backfill, scrape_targets, "(graph_projection)"), worker name "–" on four of six rows, durations as "220 s", source names in two spellings (mixesdb, MixesDB); seven sections on one page (6,308 px) including a second copy of the target queue.
8. Target tracks: each row shows a raw id ("ID: 02dca74e-19ae-…"); 414 rows on one page (7,898 px at 1440).
9. Sign in: the placeholders ("dj@songnodes.local", eight dots) look like filled-in values.

From Antigravity's run (ANTIGRAVITY-REPORT.md; tasks E2E1, E2E2, UNIT1, UNIT2): 114 passed, 71 failed of 185. 69 fail on one line, all-pages.spec.ts:37 expects the design system version "1.10.0" (the checks after that line never ran for those 69); 1 timeout (accessibility /library dark, 30 s); 1 is finding 2 above. Unit: 713 passed, 1 failed, 5 skipped; 2 files failed (ds/index.test.tsx "document is not defined"; lexiconTrie bulk insert 313 ms against a 50 ms limit). check_design_system exit 0; sync --check in sync; type-check exit 0; lint 0 errors, 1,396 warnings; queue audit exit 0 with one dead dependency (WQ00195 waits on retired WQ00223; WQ00229 already re-files it).
