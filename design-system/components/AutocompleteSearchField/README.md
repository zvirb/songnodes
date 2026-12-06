# AutocompleteSearchField

AutocompleteSearchField is a SearchField offering recent searches and prefix completions chosen by keyboard.

## When to use

- **INP-251** AutocompleteSearchField shall be used where people search a known vocabulary; the plain SearchField shall be kept where completions add nothing, CommandPalette for app-wide search, ChipInput for several values and SelectField for one value from a short fixed list. *Review: Review each search control against the use rules.*
- **INP-252** The crate filter search (`CrateFilterRail.tsx`) and the Pathfinder start and end track fields (`PathfinderPage.tsx`) shall use `components/ds/AutocompleteSearchField.tsx`.

## Markup

```html
<form class="sn-search-field sn-autocomplete" role="search">
  <label class="sn-sr" for="q">Search tracks</label>
  <div class="sn-search-field__box">
    <span class="sn-search-field__icon"><svg class="sn-icon">search</svg></span>
    <input class="sn-input sn-search-field__input" type="search" id="q" role="combobox"
           aria-autocomplete="list" aria-expanded="true" aria-controls="q-list"
           aria-activedescendant="q-opt-s1" aria-describedby="q-meta" autocomplete="off" spellcheck="false">
    <span class="sn-search-field__end">
      <button class="sn-search-field__clear" type="button" aria-label="Clear search">…</button>
    </span>
    <div class="sn-autocomplete__popup">
      <div class="sn-autocomplete__list" role="listbox" id="q-list" aria-label="Search tracks: suggestions">
        <div class="sn-autocomplete__group" role="group" aria-labelledby="q-g-recent">
          <span class="sn-autocomplete__group-label" id="q-g-recent">Recent searches</span>
          <div class="sn-autocomplete__options">
            <div class="sn-autocomplete__option" role="option" id="q-opt-r1" tabindex="-1" aria-selected="false">
              <span class="sn-autocomplete__icon" aria-hidden="true"><svg class="sn-icon">history</svg></span>
              <span class="sn-autocomplete__text"><mark>bic</mark>ep glue</span>
            </div>
          </div>
        </div>
        <div class="sn-autocomplete__group" role="group" aria-labelledby="q-g-sugg">
          <span class="sn-autocomplete__group-label" id="q-g-sugg">Suggestions</span>
          <div class="sn-autocomplete__options">
            <div class="sn-autocomplete__option" role="option" id="q-opt-s1" tabindex="-1" aria-selected="true">
              <span class="sn-autocomplete__icon" aria-hidden="true"><svg class="sn-icon">search</svg></span>
              <span class="sn-autocomplete__text"><mark>Bic</mark>ep</span>
              <span class="sn-autocomplete__meta">Artist · 41</span>
            </div>
          </div>
        </div>
      </div>
      <div class="sn-autocomplete__foot"><button class="sn-autocomplete__clear" type="button">Clear recent searches</button></div>
    </div>
  </div>
  <div class="sn-search-field__meta" id="q-meta">…count, as SearchField…</div>
</form>
```

- **INP-253** In AutocompleteSearchField, the listbox, group and option roles shall be carried by generic `div` elements, not list elements.
- **INP-254** AutocompleteSearchField shall keep every SearchField feature: icon, clear button, `/` hint, live count and "Did you mean", and `data-empty` on the form shall hide the clear button.
- **INP-255** In AutocompleteSearchField, the popup (`.sn-autocomplete__popup`) shall carry `hidden` when closed.

## States

- **INP-256** The active AutocompleteSearchField option shall have `aria-selected="true"` and be drawn with a `brand-soft` fill and a 2px inset `brand` left edge.
- **INP-257** In AutocompleteSearchField, when nothing matches the popup shall close; an empty popup shall never be shown.

## Behaviour

- **INP-258** In AutocompleteSearchField, the popup shall open on focus when there are recent searches and on typing when anything matches.
- **INP-259** In AutocompleteSearchField, the popup shall show at most 5 recent searches and 8 suggestions, best first, with matching recent searches above the suggestions.
- **INP-260** In AutocompleteSearchField, the typed prefix in each option shall be wrapped in `<mark>`.
- **INP-263** In AutocompleteSearchField, choosing an option shall put its value in the field, close the popup, save it to recent searches and call `onSelect`.
- **INP-267** In AutocompleteSearchField, recent searches shall be stored per place (for example `library-crate`, `pathfinder-waypoints`) by `utils/recentSearches.ts`, newest first, at most 10.
- **INP-268** "Clear recent searches" shall be a real button in the popup foot, outside the listbox, and shall empty that place's list.
- **INP-269** AutocompleteSearchField shall take suggestions from its caller and shall never fetch.
- **INP-279** In AutocompleteSearchField, the option order shall stay stable while the person moves through it and shall change on a keystroke only by the new prefix match. *Review: Type and arrow through options and review that order does not shuffle.*
- **INP-280** AutocompleteSearchField shall not autocomplete inline into the text.

## Content

- **INP-270** In AutocompleteSearchField, group labels shall be "Recent searches" and "Suggestions" or the kind of suggestion ("Tracks", "Artists").
- **INP-271** In AutocompleteSearchField, an option's meta shall name the kind and a count in mono, for example "Artist · 41" or "8A · 124 BPM".
- **INP-272** AutocompleteSearchField options and group labels shall be sentence case with no emoji and shall never read "Unknown".

## Accessibility

- **INP-273** In AutocompleteSearchField, the input shall have `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls` and `aria-activedescendant`.
- **INP-274** In AutocompleteSearchField, options shall have `role="option"` with unique ids, in groups with `role="group"` named by their label.
- **INP-275** In AutocompleteSearchField, focus shall never leave the input while moving through options.
- **INP-276** AutocompleteSearchField options (`.sn-autocomplete__option`) shall be at least 36px tall, and at least `touch-min` (44px) under `pointer: coarse`.

## Responsive

- **INP-277** The AutocompleteSearchField popup shall match the field's width and scroll inside itself at a maximum height of `min(320px, 50vh)`.
- **INP-278** On phones the AutocompleteSearchField `/` hint shall be hidden.

## Keyboard

- **INP-261** In an AutocompleteSearchField, ArrowDown and ArrowUp shall move the active option with wrapping, and Home and End shall move the caret within the text.
- **INP-262** In AutocompleteSearchField, Enter shall choose the active option, or search the typed text when no option is active.
- **INP-264** In AutocompleteSearchField, Escape shall close an open popup and keep the text, and a second Escape shall clear the text.
- **INP-265** In AutocompleteSearchField, Tab shall close the popup and move focus on.
- **INP-266** In AutocompleteSearchField, a pointer click on an option shall choose it without moving focus out of the input.

<!-- Generated by source/build_docs.py from rules/rules.yaml and rules/pages.yaml. Edit those, not this file. -->
