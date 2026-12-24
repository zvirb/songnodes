// See ADR-093: full option text under a narrow select
(function () {
  'use strict';
  var S = window.SongNodes; if (!S || S.selectFull || typeof document === 'undefined') return;
  var SEL = '.sn-select-field:not(.sn-select-field--inline) > select.sn-select:not([multiple])', LINE = 'sn-select-field__full';
  var pen = null, pending = 0, mo = null;
  function shown(e) { return !!(e.offsetParent || e.getClientRects().length); }
  function line(s) { var n = s.nextElementSibling; return n && n.classList.contains(LINE) ? n : null; }
  function cut(s) {
    var o = s.options[s.selectedIndex]; if (!o || s.size > 1 || !shown(s)) return '';
    var c = getComputedStyle(s), text = (o.text || '').replace(/\s+/g, ' ').trim(); if (!text) return '';
    pen = pen || document.createElement('canvas').getContext('2d'); if (!pen) return '';
    pen.font = c.fontStyle + ' ' + c.fontWeight + ' ' + c.fontSize + ' ' + c.fontFamily;
    var room = s.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight);
    return pen.measureText(text).width > room + 1 ? text : '';
  }
  function measure() {
    pending = 0;
    Array.prototype.map.call(document.querySelectorAll(SEL), function (s) { return [s, cut(s)]; }).forEach(function (x) {
      var s = x[0], t = x[1], n = line(s);
      if (!t) { if (n && shown(s)) n.remove(); return; }
      if (!n) { n = document.createElement('span'); n.className = LINE; n.setAttribute('aria-hidden', 'true'); s.after(n); }
      if (n.textContent !== t) n.textContent = t;
    });
    if (mo) mo.takeRecords();
  }
  function soon() { if (!pending) pending = (window.requestAnimationFrame || setTimeout)(measure); }
  window.addEventListener('resize', soon);
  ['input', 'change', 'reset'].forEach(function (k) { document.addEventListener(k, soon, true); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
  if (typeof MutationObserver !== 'undefined') {
    mo = new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) { var m = ms[i], t = m.target;
        if (m.type === 'attributes' ? (t === document.documentElement || t === document.body || t.closest('.sn-select-field') || (t.querySelector && t.querySelector(SEL))) : (t.closest && t.closest('.sn-select-field'))) { soon(); return; }
        for (var j = 0; j < m.addedNodes.length; j++) { var a = m.addedNodes[j]; if (a.nodeType === 1 && (a.matches(SEL) || (a.querySelector && a.querySelector(SEL)))) { soon(); return; } } }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-text-size', 'data-theme', 'class', 'hidden'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', soon); else soon();
  S.selectFull = { version: '1.0.0', measure: measure };
})();
