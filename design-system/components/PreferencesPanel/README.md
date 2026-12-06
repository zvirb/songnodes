# PreferencesPanel

Per-device display preferences applied live: theme, text size, row density, motion and single-key shortcuts.

## When to use

- **PLT-095** Display preferences (theme, text size, density, motion) shall be set only in PreferencesPanel, reached from the drawer footer "Preferences", the AppHeader More menu "Display preferences" and the Settings display page.

## Markup

```html
<section class="sn-preferences-panel" aria-labelledby="pp-title">
  <div class="sn-preferences-panel__head"><h2 class="sn-title title-m" id="pp-title">Preferences</h2>…x…</div>
  <div class="sn-preferences-panel__body">
    <div class="sn-preferences-panel__set"><span class="sn-field__label" id="lbl-theme">Theme</span>
      <div class="sn-preferences-panel__themes" role="radiogroup" aria-labelledby="lbl-theme">
        <button class="sn-preferences-panel__theme" role="radio" aria-checked="true" data-value="system">…monitor… <span>System</span><span class="sn-preferences-panel__check" aria-hidden="true">✓</span></button>
        …Dark (moon), Light (sun), Booth (headphones)…</div></div>
    <!-- Text size: SegmentedControl --block S/M/L/XL; Row density: --block Comfortable/Compact -->
    <fieldset class="sn-preferences-panel__set"><legend>Motion</legend>
      <label class="sn-check"><input type="radio" name="motion" value="system" checked> <span>Follow this device’s setting</span></label>
      <label class="sn-check"><input type="radio" name="motion" value="reduce"> <span>Reduce motion</span></label>
      <label class="sn-check"><input type="radio" name="motion" value="full"> <span>Full motion</span></label></fieldset>
    <div class="sn-preferences-panel__set"><ul class="sn-switch-list"><li class="sn-switch">…label "Single-key shortcuts", help…
      <button type="button" role="switch" class="sn-switch__control" aria-checked="true" aria-labelledby="lbl-singlekey">…On…</button></li></ul></div>
  </div>
  <div class="sn-preferences-panel__foot"><span>Saved on this device only</span><button class="sn-btn sn-btn--quiet sn-btn--sm">Reset to defaults</button></div>
</section>
```

## Anatomy

- **PLT-086** PreferencesPanel shall use radius-sheet and shadow-2, with a head, sets for theme, text size, density, motion and single-key shortcuts, and a footer holding "Saved on this device only" and "Reset to defaults".
- **PLT-087** Theme options shall be tiles System (monitor), Dark (moon), Light (sun) and Booth (headphones) in a radiogroup.
- **PLT-088** Text size shall be a block SegmentedControl S/M/L/XL and Row density a block SegmentedControl Comfortable/Compact.
- **PLT-089** The Motion preference shall be three native sn-check radios in a fieldset with legend 'Motion': Follow this device's setting (the default), Reduce motion and Full motion.

## Behaviour

- **PLT-090** Reduce motion shall set html[data-motion='reduce'], Full motion shall set html[data-motion='full'], both stored as sn-motion, and 'Follow this device's setting' shall remove the attribute and the stored value.
- **PLT-091** While a setting is held only for the visit, the footer shall read 'Kept for this visit only' instead of 'Saved on this device only'.
- **PLT-092** prefs shall read the in-memory value before storage until the page is closed, and a later accepted write shall clear the memory copy.
- **PLT-094** A setting shall not be wrapped in a page's own try/catch, and storage shall not be re-read after a change.

## States

- **PLT-093** The selected theme tile shall have brand-soft fill, brand border and a ✓.
- **PLT-096** Reset to defaults shall return to System theme, M text size, Comfortable density and follow-device motion.

## Content

- **WRT-157** Preference help lines shall explain the effect in numbers (e.g. '32px rows instead of 40px'). *Review: Reviewer checks help lines state numeric effects.*
- **WRT-158** The Booth option's help shall say who it is for. *Review: Reviewer checks Booth help names its audience.*

## Accessibility

- **A11Y-250** Theme, text size and density shall be radio groups with arrow-key selection.
- **A11Y-251** Text size options shall have full names as accessible names (e.g. 'Extra large').

## Responsive

- **LAY-182** PreferencesPanel width shall be min(440px, 100%) and on phones it shall fill the screen as a sheet.
- **LAY-183** Theme tiles shall stay 4-up down to 320px width.

## Settings API

| Setting | Call | Values |
|---|---|---|
| Theme | `SongNodes.prefs.setTheme` | `system`, `dark`, `light`, `booth` |
| Text size | `prefs.setTextSize` | `s`, `m`, `l`, `xl` |
| Density | `prefs.setDensity` | `comfortable` (40px rows), `compact` (32px rows) |
| Motion | `prefs.setMotion` | `system` (no attribute), `reduce`, `full` (`html[data-motion]`, key `sn-motion`) |
| Single-key shortcuts | `prefs.setSingleKey(on)`, `prefs.singleKeyOn()`, `prefs.singleKeyBlocked(event)` | on (default), off (`html[data-single-key="off"]`, key `sn-single-key`) |
| Held for visit | `prefs.keptForVisit()` | settings held in memory |

## Storage refused

- **PLT-077** A refused view setting shall not be shown as a banner or a toast and shall not be retried; the next visit shall open on the defaults. *Review: With storage blocked no message appears on the first screen; the Preferences footer reads "Kept for this visit only".*
- **PLT-079** `SongNodes.prefs.init` shall only read: opening a page shall not write a setting back to storage.

## Motion

- **NAV-237** The More menu shall offer the same three Motion choices as PreferencesPanel: Follow this device's setting, Reduce motion and Full motion.

## Usage

- **PLT-085** PreferencesPanel shall not hold account or service settings (Spotify, TIDAL, API keys).

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
