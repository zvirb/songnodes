# AppHeader

The single sticky 56px bar at the top of every page.

## When to use

- **NAV-218** AppHeader shall appear once per app shell and a page shall not contain a second header; in-page headers shall be PageHeader.

## Markup

```html
<header class="sn-app-header"><div class="sn-app-header__bar">
  <div class="sn-app-header__start">
    <button class="sn-btn sn-btn--quiet sn-btn--icon" aria-expanded="false" aria-controls="nav" aria-label="Open navigation">…menu…</button>
    <span class="sn-app-header__wordmark">SongNodes</span></div>
  <span class="sn-app-header__divider" aria-hidden="true"></span>
  <p class="sn-app-header__title"><span class="sn-lead">Library:</span> Melbourne crate</p>
  <div class="sn-app-header__mode"><!-- SegmentedControl --sm --></div>
  <div class="sn-app-header__end">
    <span class="sn-app-header__stamp">…clock… <span class="sn-app-header__stamp-text">Updated </span><time datetime="…" title="Updated 24 Oct 2026, 06:00 AEDT">15 h ago</time></span>
    <span class="sn-pill sn-app-header__conn" data-status="ok"><span class="sn-app-header__conn-text">Live</span><span class="sn-sr"> live updates</span></span>
    <button class="sn-btn sn-btn--sm sn-app-header__search" aria-keyshortcuts="Control+K Meta+K /">…search… <span class="sn-app-header__search-label">Search</span><kbd aria-hidden="true">Ctrl K</kbd></button>
    <div class="sn-overflow-menu"><button class="sn-btn sn-btn--icon sn-btn--quiet" aria-haspopup="menu" aria-expanded="false" aria-controls="more" aria-label="More actions">…ellipsis…</button>
      <div class="sn-overflow-menu__menu" role="menu" id="more" hidden>…page actions…
        <button class="sn-overflow-menu__item" role="menuitem">…sliders-horizontal… Display preferences</button>
        <div role="group" aria-labelledby="more-motion"><div class="sn-overflow-menu__heading" id="more-motion" role="presentation">Motion</div>
          <button class="sn-overflow-menu__item" role="menuitemradio" aria-checked="true" data-id="motion-system">…check… Follow this device’s setting</button>
          <button class="sn-overflow-menu__item" role="menuitemradio" aria-checked="false" data-id="motion-reduce">…check… Reduce motion</button>
          <button class="sn-overflow-menu__item" role="menuitemradio" aria-checked="false" data-id="motion-full">…check… Full motion</button></div>
        …Keyboard shortcuts, Sign out…</div></div>
    <!-- Motion items call SongNodes.prefs.setMotion('system' | 'reduce' | 'full') and announce the choice -->
  </div></div></header>
```

## Anatomy and markup

- **NAV-004** AppHeader shall be the only fixed bar.
- **NAV-005** `AppHeader` height shall be the `header-h` token (56px), with a 40px menu button (44px on touch).
- **NAV-006** AppHeader shall use the surface-1 fill.
- **NAV-007** AppHeader shall have a 1px line-colour bottom edge.
- **NAV-008** `AppHeader` shall be sticky at all widths on the `z-header` layer.
- **NAV-024** The hamburger, wordmark, page title and the graph page's Play/Plan switch shall align left, and freshness, connection, search and More shall align right.
- **NAV-025** AppHeader controls shall be separated by a space-2 gap.

## Anatomy

- **NAV-219** AppHeader shall place an aria-hidden divider (`.sn-app-header__divider`) between the wordmark and the page title.

## States

- **A11Y-190** On phones the AppHeader connection word shall fold to its glyph and remain in the accessible name.
- **FBK-181** In the music library the AppHeader freshness stamp shall show the weekly-run time.
- **FBK-226** The AppHeader connection pill shall use data-status ok for Live, warn for Reconnecting… and bad for Offline, each with glyph and word.
- **LIV-028** The SongNodes live WebSocket state shall feed the AppHeader connection pill.

## Content rules

- **NAV-009** AppHeader controls shall appear in the order hamburger, wordmark, page title, the Play/Plan switch on the graph page, freshness, connection, search, more on every signed-in page in both products, and the right-hand order shall stay the same when an item is empty.
- **NAV-015** The AppHeader page title shall use body-strong (fs-body, 0.9375rem) in the fg colour.
- **NAV-017** The AppHeader page title shall truncate with an ellipsis.

## Content

- **NAV-220** The search shortcut hint shall show "⌘K" on Apple devices and "Ctrl K" elsewhere.
- **WRT-137** The AppHeader stamp shall say what the time means, such as "Updated 15 h ago".

## Accessibility

- **A11Y-191** The AppHeader search button shall declare aria-keyshortcuts="Control+K Meta+K /" and its key cap shall be aria-hidden.

## Responsive

- **LAY-007** `AppHeader` shall span the full window width.
- **LAY-008** `AppHeader` contents shall follow the page gutters, except that the AppHeader bar shall pad `space-2` (8px) when its container is under 560px wide.
- **LAY-146** AppHeader shall adapt to its own width through a container query, not the viewport.
- **NAV-222** At a container width of 560px or less the AppHeader search shall be icon-only, the connection shall show its glyph only and the stamp shall hide.
- **NAV-223** At a container width of 420px or less with a mode switch, the AppHeader wordmark shall hide so Play/Plan fits.

## Container breakpoints

| Container width | Change |
|---|---|
| ≤ 760px | title and divider hidden; stamp shows clock icon and time only |
| ≤ 560px | search icon-only; connection shows glyph only; stamp hidden |
| ≤ 420px with mode switch | wordmark hidden |

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
