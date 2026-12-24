// See ADR-093: one hover shows one box
(function () {
  'use strict';
  var S = window.SongNodes; if (!S || S.oneBox || typeof document === 'undefined') return;
  var PAIRS = [
    ['.sn-infotip', ':scope > .sn-infotip__btn', ':scope > .sn-infotip__tip, :scope > .sn-infotip__panel'],
    ['.sn-sugact__item', ':scope > .sn-sugact__btn', ':scope > .sn-sugact__tip']
  ];
  var WRAPS = PAIRS.map(function (p) { return p[0]; }).join(', ');
  function trim(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function parts(w) {
    for (var i = 0; i < PAIRS.length; i++) if (w.matches(PAIRS[i][0])) return [w.querySelector(PAIRS[i][1]), w.querySelector(PAIRS[i][2])];
    return [null, null];
  }
  function quiet(w) {
    if (!w || !w.matches || !w.matches(WRAPS)) w = w && w.closest ? w.closest(WRAPS) : null;
    if (!w) return false;
    var p = parts(w), b = p[0], t = p[1]; if (!b || !t) return false;
    if (b.hasAttribute('title')) {
      var h = trim(b.getAttribute('title')), a = trim(b.getAttribute('aria-label')), bare = h.replace(/[.\u2026]+$/, '');
      if (h && !a && !trim(b.textContent)) b.setAttribute('aria-label', h);
      if (bare && h !== a && trim(t.textContent).toLowerCase().indexOf(bare.toLowerCase()) < 0) t.insertBefore(document.createTextNode(bare + '. '), t.firstChild);
      b.removeAttribute('title');
    }
    if (w.getAttribute('title') !== '') w.setAttribute('title', '');
    return true;
  }
  ['mouseover', 'focusin'].forEach(function (n) {
    window.addEventListener(n, function (e) { var w = e.target && e.target.closest ? e.target.closest(WRAPS) : null; if (w) quiet(w); }, true);
  });
  S.oneBox = { version: '1.0.0', quiet: quiet };
})();
