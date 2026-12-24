// See ADR-093: when an open InfoTip is held by the window
(function () {
  'use strict';
  var S = window.SongNodes; if (!S || S.tipHold || typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  var TIP = '.sn-infotip > .sn-infotip__tip, .sn-infotip > .sn-infotip__panel', EDGE = 8, GAP = 4;
  var FRAME = '.sn-card, .sn-page__cols > *', MODAL = 'dialog, .sn-dialog, .sn-side-sheet, [role="dialog"]';
  function phone() { return !!(window.matchMedia && window.matchMedia('(max-width: 767.98px)').matches); }
  function ours(t) { return t && t.matches && t.matches(TIP) && !t.matches('.sn-cflag__tip, .sn-infotip__tip--static, .sn-infotip__panel--static'); }
  function free(t) { if (!t.hasAttribute('data-held')) return; t.removeAttribute('data-held'); ['--sn-tip-x', '--sn-tip-y', '--sn-tip-w'].forEach(function (k) { t.style.removeProperty(k); }); if (!t.getAttribute('style')) t.removeAttribute('style'); }
  function boxOf(w) {
    for (var a = w.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
      if (a.matches('dialog, .sn-dialog, .sn-side-sheet, [role="dialog"]')) return null;
      var s = getComputedStyle(a); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') return a;
    }
    return null;
  }
  function frameOf(w) { return w.closest(MODAL) ? null : w.closest(FRAME); }
  function place(t) {
    if (!ours(t)) return false;
    var w = t.parentElement, btn = w.querySelector(':scope > .sn-infotip__btn'), held = t.hasAttribute('data-held');
    if (t.hidden || phone() || !btn) { free(t); return false; }
    var box = boxOf(w), card = frameOf(w), tb = w.closest('table'); if (!box && !card) { free(t); return false; }
    var L = EDGE, R = window.innerWidth - EDGE, T = -1e6, D = 1e6, b, r, k;
    if (card) { k = card.getBoundingClientRect(); L = Math.max(L, k.left + card.clientLeft); R = Math.min(R, k.left + card.clientLeft + card.clientWidth); }
    if (box) { b = box.getBoundingClientRect(); L = Math.max(L, b.left + box.clientLeft); R = Math.min(R, b.left + box.clientLeft + box.clientWidth); T = b.top + box.clientTop; D = T + box.clientHeight; }
    if (!held) {
      r = t.getBoundingClientRect(); k = tb && tb.getBoundingClientRect();
      if (r.left >= L - 0.5 && r.right <= R + 0.5 && r.top >= T - 0.5 && r.bottom <= D + 0.5 && (!k || (r.left >= k.left - 1 && r.right <= k.right + 1))) return false;
    }
    if (!held) { r = t.getBoundingClientRect(); t.style.setProperty('--sn-tip-w', Math.ceil(r.width) + 'px'); }
    t.style.setProperty('--sn-tip-x', '0px'); t.style.setProperty('--sn-tip-y', '0px'); t.setAttribute('data-held', '');
    r = t.getBoundingClientRect();
    var g = btn.getBoundingClientRect(), wd = r.width, x, y;
    if (wd > R - L) { L = EDGE; R = window.innerWidth - EDGE; }
    x = Math.max(L, Math.min(g.left, R - wd));
    y = g.bottom + GAP + r.height > window.innerHeight - EDGE && g.top - GAP - r.height >= EDGE ? g.top - GAP - r.height : g.bottom + GAP;
    t.style.setProperty('--sn-tip-x', (x - r.left) + 'px'); t.style.setProperty('--sn-tip-y', (y - r.top) + 'px');
    return true;
  }
  function all() { Array.prototype.forEach.call(document.querySelectorAll('.sn-infotip > [data-held]'), function (t) { place(t); }); }
  new MutationObserver(function (ms) {
    ms.forEach(function (m) { var t = m.target; if (!ours(t)) return; if (t.hidden) free(t); else place(t); });
  }).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
  window.addEventListener('scroll', function (e) { var n = e.target; if (n && n.nodeType === 1 && n.closest && n.closest('[data-held]')) return; all(); }, true);
  window.addEventListener('resize', function () {
    Array.prototype.forEach.call(document.querySelectorAll('.sn-infotip > [data-held]'), function (t) { free(t); if (!t.hidden) place(t); });
  });
  S.tipHold = { version: '1.1.0', place: place };
})();
