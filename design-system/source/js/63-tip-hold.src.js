/* SongNodes 2.4.0 (19 Dec 2026), ported from Bean Alliance InfoTip v1.6 (ITP-092): SongNodes.tipHold keeps an open InfoTip whole when its
   button sits in a box that cuts or scrolls what it holds, such as a DataTable's scrolling box (FBK-232). There an InfoTip's tooltip or
   panel would be cut off, or would give the box a scroll bar of its own. At 768px and wider the tip is then held by the window instead
   (data-held, placed by --sn-tip-x and --sn-tip-y): under its button, between the box's left and right edges, over the box's lower edge
   when it must be, above the button when the window has no room below, and it moves with its button as the page or the box scrolls.
   CardFlag and icon-action tips are held by the window already (SUG-026); a tip in a Dialog or SideSheet stays in that box (FBK-089);
   under 768px every tip sits at the foot of the screen (FBK-162). No network, no storage. SongNodes.tipHold.place(tip) places one now.
   2.6.0 (20 Dec 2026), ported from Bean Alliance InfoTip v1.7 (ITP-093): SongNodes.tipHold 1.1.0 also keeps a short tip between the left and
   right edges of its Card or page column (.sn-page__cols) when that box cuts nothing, and never lets a tip make its table wider (FBK-233):
   a tip that would run past them is held by the window the same way. A tip wider than its box stays inside the screen. */
(function () {
  'use strict';
  var S = window.SongNodes; if (!S || S.tipHold || typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  var TIP = '.sn-infotip > .sn-infotip__tip, .sn-infotip > .sn-infotip__panel', EDGE = 8, GAP = 4;
  var FRAME = '.sn-card, .sn-page__cols > *', MODAL = 'dialog, .sn-dialog, .sn-side-sheet, [role="dialog"]';   /* 1.1.0 (FBK-233) */
  function phone() { return !!(window.matchMedia && window.matchMedia('(max-width: 767.98px)').matches); }
  function ours(t) { return t && t.matches && t.matches(TIP) && !t.matches('.sn-cflag__tip, .sn-infotip__tip--static, .sn-infotip__panel--static'); }
  function free(t) { if (!t.hasAttribute('data-held')) return; t.removeAttribute('data-held'); ['--sn-tip-x', '--sn-tip-y', '--sn-tip-w'].forEach(function (k) { t.style.removeProperty(k); }); if (!t.getAttribute('style')) t.removeAttribute('style'); }
  /* the nearest box above the InfoTip that cuts or scrolls its content; none when a Dialog or SideSheet comes first */
  function boxOf(w) {
    for (var a = w.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
      if (a.matches('dialog, .sn-dialog, .sn-side-sheet, [role="dialog"]')) return null;
      var s = getComputedStyle(a); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') return a;
    }
    return null;
  }
  /* 1.1.0 (FBK-233): the Card or page column around the InfoTip; none inside a Dialog or SideSheet, which keeps its own tips (FBK-089) */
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
    /* relative to where it is drawn at 0,0, so a transformed parent's own corner is allowed for */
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
