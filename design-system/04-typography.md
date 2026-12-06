# Typography

Typefaces, named text styles, titles, numerals, font hosting and text scaling.

## Typefaces

| Family | Token | Role |
|---|---|---|
| Sora (variable 100–800) | `--font-display` | Page, section and card titles; `FigureTile` figures |
| Inter (variable 100–900, roman and italic) | `--font-body` | All UI text |
| JetBrains Mono (variable 100–800) | `--font-data` | BPM, Camelot keys, durations, times in rows, counts, IDs, paths, code |

- **TYP-002** Sora (--font-display) shall be used only for page and section titles, card titles and headline figures in FigureTile; Inter (--font-body) for all UI text (body, labels, buttons, table text and messages) but not for numbers that align in data columns; and JetBrains Mono (--font-data) with tabular figures for BPM, Camelot keys, durations, times in rows, counts in data cells, IDs, paths and code, never for titles, prose or button labels.
- **TYP-008** Inter shall run with font-feature-settings "cv11", "ss01" set on body in 00-core.css.
- **TYP-009** Italic shall be used only for titles of works in prose, never for emphasis in UI; emphasis shall use body-strong.

## Named text styles

| Style | Family | Size (rem / px) | Line height | Weight | Use |
|---|---|---|---|---|---|
| `display-xl` | Sora | 2.5 / 40 | 1.1 | 700, −0.01em | `HomePage` title |
| `title-l` | Sora | 1.75 / 28 | 1.2 | 700 | Page title in `PageHeader` |
| `title-m` | Sora | 1.375 / 22 | 1.25 | 700 | `SectionHeading`, `Dialog` titles |
| `title-s` | Sora | 1.125 / 18 | 1.3 | 700 | `Card` titles, drawer group titles |
| `title-lead` | Sora | 1em of title | 1.2 | 400, `fg-3` | Lead-in of a thin–bold title |
| `figure` | Sora | 2 / 32 | 1.05 | 700, tabular | `FigureTile` values |
| `body-l` | Inter | 1.0625 / 17 | 1.55 | 400 | Help, `EmptyState`, onboarding |
| `body` | Inter | 0.9375 / 15 | 1.45 | 400 | Default UI and table text |
| `body-strong` | Inter | 0.9375 / 15 | 1.45 | 600 | Track titles in rows, buttons, links |
| `body-s` | Inter | 0.8125 / 13 | 1.4 | 400 | Meta lines, field help, `Toast` |
| `label` | Inter | 0.75 / 12 | 1.3 | 600, 0.08em | Column headers, rail group titles, eyebrows |
| `caption` | Inter | 0.75 / 12 | 1.35 | 400 | `FreshnessStamp`, chart notes |
| `data` | JetBrains Mono | 0.8125 / 13 | 1.4 | 400 | BPM, keys, durations, counts |
| `data-strong` | JetBrains Mono | 0.8125 / 13 | 1.4 | 600 | Transition verdict, current value |
| `data-s` | JetBrains Mono | 0.6875 / 11 | 1.35 | 400 | External IDs, chart ticks |

- **TYP-001** Text shall use the named text-style classes or their matching values and shall not set an ad-hoc font size.
- **TYP-011** Classes shall exist with the same names as the named text styles (.title-l, .data-s), and titles shall use .sn-title plus a size class.
- **TYP-012** display-xl shall be Sora 2.5rem/40px, line height 1.1, weight 700, letter-spacing −0.01em and shall be used only for the wordmark on the Cover and the now-playing title at wall and kiosk widths.
- **TYP-013** title-l shall be Sora 1.75rem/28px, line height 1.2, weight 700 and shall be used only for the title of a page shown without PageHeader (ErrorPage, RetiredPageNotice, PrintSheet).
- **TYP-014** title-m shall be Sora 1.375rem/22px, line height 1.25, weight 700 and shall be used for SectionHeading and the PageHeader title.
- **TYP-015** title-s shall be Sora 1.125rem/18px, line height 1.3, weight 700 and shall be used for Card titles, Dialog titles and the track title in TrackDetailPage.
- **TYP-016** title-lead shall be Sora at 1em of its title, line height 1.2, weight 400, colour fg-3 (--m-muted inside a tonal card), and shall be used for the lead-in half of a thin–bold title.
- **TYP-017** The figure style (Sora 2rem/32px, line height 1.05, weight 700, tabular-nums) shall be used for FigureTile values, with the unit in body-s.
- **TYP-018** body-l shall be Inter 1.0625rem/17px, line height 1.55, weight 400 and shall be used for help, EmptyState text and onboarding.
- **TYP-019** body shall be Inter 0.9375rem/15px, line height 1.45, weight 400 and shall be the default UI and table text.
- **TYP-020** body-strong shall be Inter 0.9375rem/15px, line height 1.45, weight 600 and shall be used for track titles in rows, button labels and link text.
- **TYP-021** body-s shall be Inter 0.8125rem/13px, line height 1.4, weight 400 and shall be used for meta lines, field help and Toast text.
- **TYP-022** label shall be Inter 0.75rem/12px, line height 1.3, weight 600, letter-spacing 0.08em and shall be used for column headers, rail group titles and eyebrows.
- **TYP-023** caption shall be Inter 0.75rem/12px, line height 1.35, weight 400 and shall be used for FreshnessStamp, chart notes and method text.
- **TYP-024** data shall be JetBrains Mono 0.8125rem/13px, line height 1.4, weight 400 and shall be used for BPM, keys, durations and counts in rows.
- **TYP-025** data-strong shall be JetBrains Mono 0.8125rem/13px, line height 1.4, weight 600 and shall be used for the transition verdict and the current value.
- **TYP-026** data-s shall be JetBrains Mono 0.6875rem/11px, line height 1.35, weight 400 and shall be used for external IDs and chart tick labels.
- **TYP-028** Text shall not be smaller than 11px (data-s).
- **TYP-029** Text that must be read in the booth shall not be smaller than body-s.
- **TYP-030** Font weights in use shall be 400, 500, 600 and 700, and weights 300 and 800 shall not be used in UI, except Sora 800 for the wordmark.
- **TYP-031** Weight 500 shall be used for chips and tags only.
- **TYP-086** A font size, line height or font weight in CSS shall be a type-scale token (`--fs-*`, `--lh-*`, `--fw-*`) or come from a named type class, and shall not be written as a number.
- **TYP-087** A size that is not on the type scale shall snap to the nearest named style, the smaller when it sits halfway between two, and shall never be given a token or a name of its own. *Review: Every font size on the page equals one of the named styles at the current text-size setting.*

## Thin–bold titles

- **TYP-032** Thin–bold page titles shall have a regular lead-in followed by a bold title in the form 'Lead: Title', produced with SongNodes.html.title(lead, title).
- **TYP-033** The title lead-in shall end with a colon; in a PageHeader it shall be the module label exactly as written in the NavDrawer, and elsewhere it may name the object type.
- **TYP-035** The bold half of a thin–bold title shall be the specific thing (a set name, track, or date). *Review: Bold part is an instance name, not a type.*
- **TYP-036** Thin–bold titles shall be used for PageHeader titles and for title-s card titles where a type prefix helps. *Review: Typed-object pages use the lead-in pattern.*
- **TYP-037** Section headings (title-m or title-s) shall be bold, with an `sn-lead` lead-in only when it names the module or object the section belongs to.
- **TYP-038** Each page shall have exactly one h1: the PageHeader title, including its lead-in.
- **TYP-039** The title lead-in shall be part of the heading text so screen readers hear the full title.

## Uppercase and letter-spacing

- **TYP-040** Uppercase text shall be produced only through the label style via CSS text-transform (column headers, eyebrows, group rows, stacked-card value labels, menu, palette and drawer group headings, legend and control-group headings, calendar weekday heads and preview labels); source text shall be typed in sentence case.
- **TYP-041** Uppercase shall be used only on label-style text (the .label class and label-style elements), which shall set its size, weight 600, letter-spacing 0.08em and text-transform: uppercase.
- **TYP-042** Uppercase labels shall be 3 words or fewer; longer labels shall stay sentence case.
- **TYP-044** Letter-spacing shall not be set other than 0.08em on label and −0.01em on display-xl and on the wordmark.

## Numerals

- **TYP-045** Tabular figures shall be used wherever numbers align (td.num, FigureTile, ProgressBar labels, timers, set lengths) via .sn-num or .sn-mono.
- **TYP-049** The unit shall be aligned in the column header (e.g. 'BPM') and not repeated in each cell.
- **TYP-050** Numbers within prose shall stay in the body face.

## Font hosting

- **TYP-051** Every font shall be self-hosted from the fonts/ directory as latin-subset variable woff2 files (sora-latin-wght-normal.woff2, inter-latin-wght-normal.woff2, inter-latin-wght-italic.woff2, jetbrains-mono-latin-wght-normal.woff2), declared in tokens.css with font-display: swap.
- **TYP-054** SongNodes shall install @fontsource-variable/sora, @fontsource-variable/inter and @fontsource-variable/jetbrains-mono and import them once in main.tsx.
- **TYP-055** The system font stack and Monaco shall be removed from styles/tokens.css.
- **TYP-056** Font fallbacks shall be part of the token: display "Sora", "Inter", system-ui; body "Inter", system-ui, -apple-system, "Segoe UI"; data "JetBrains Mono", ui-monospace, Consolas.
- **TYP-057** Layout shall not break if the fallback font renders.
- **TYP-058** Only Inter roman shall be preloaded using <link rel="preload" as="font" type="font/woff2" crossorigin>.
- **TYP-059** Characters outside the latin subset shall fall back to the system font and shall not be replaced with '?'.

## User-adjustable text size

- **TYP-060** Text size shall be set in PreferencesPanel as Small, Medium (default), Large or Extra large, stored as s, m, l or xl in sn-text-size and set as data-text-size on html through SongNodes.prefs.setTextSize (absent means m), scaling the html font-size to 93.75%, 100%, 112.5% and 125%.
- **TYP-062** Every font size shall be in rem.
- **TYP-063** Spacing tokens shall stay in px.
- **TYP-064** Containers holding text shall grow with text size, with no fixed heights on text boxes and min-height used instead.
- **TYP-065** Layouts shall survive Extra large text plus browser zoom 200% without loss of content.
- **TYP-067** Text shall not be clipped when line height is 1.5, paragraph spacing 2×, letter spacing 0.12em and word spacing 0.16em.
- **TYP-088** `html` shall set `text-size-adjust: 100%` (with the `-webkit-` form), so a phone in landscape does not enlarge the text.

## Large-format and distance reading

- **TYP-068** The booth theme shall scale the root to 118.75%, and to 131.25% when combined with Large.
- **TYP-070** At wall and kiosk widths (≥ bp-wall, 1920px), minimum body text shall be 18px (1.125rem).
- **TYP-071** At wall and kiosk widths FigureTile values shall keep their desktop size, with the extra width given to space.
- **TYP-072** At wall and kiosk widths, the now-playing title shall use display-xl.
- **TYP-074** In Play mode, the now-playing track and the next recommendation shall be the two largest text items on screen, and nothing else shall exceed title-s.
- **TYP-075** At distance, emphasis shall prefer weight over size changes. *Review: Emphasis at wall/booth uses font-weight rather than larger font-size.*
- **TYP-076** Text that must be read in the booth shall not rely on fg-3.

## Thin–bold title markup

```html
<h1 class="sn-title title-l"><span class="sn-lead">Set builder:</span> Peak time Friday</h1>
```

## Text size steps

| Setting | `data-text-size` | `html` font-size |
|---|---|---|
| Small | `s` | 93.75% |
| Medium (default) | `m` | 100% |
| Large | `l` | 112.5% |
| Extra large | `xl` | 125% |

## Graph labels

- **TYP-077** Graph labels shall be the 12px body font (Inter, multiplied by device pixel ratio in PIXI) in fg, with the artist at weight 600 and the title at weight 400 in fg-2, placed 10px right of the node.
- **TYP-078** The graph shall wait for document.fonts.load('600 12px Inter') before creating PIXI.Text or BitmapText styles.
- **TYP-079** The graph shall rebuild label textures after document.fonts.ready resolves.
- **TYP-081** Graph label colour shall be read at runtime from --fg via getComputedStyle.
- **TYP-082** Graph labels shall have a 3px halo in the graph canvas colour (`sunk`) drawn with paint-order: stroke behind the text, never a PIXI dropShadow.
- **TYP-085** BPM and key in node tooltips shall use JetBrains Mono.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
