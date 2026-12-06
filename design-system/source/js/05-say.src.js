
(function () {
  'use strict';
  var S = window.SongNodes = window.SongNodes || {};
  if (S.say && S.sayRegion) return;
  function shown(e) { return e.getClientRects().length > 0 && !e.closest('[inert], [hidden]'); }
  function modal(e) {
    if (e.tagName === 'DIALOG') { try { return e.open && e.matches(':modal'); } catch (x) { return e.open && e.getAttribute('aria-modal') === 'true'; } }
    return e.getAttribute('aria-modal') === 'true';
  }

  function layer() {
    var all = Array.prototype.filter.call(document.querySelectorAll('dialog[open], [aria-modal="true"]'), function (e) { return modal(e) && shown(e); });
    return all.length ? all[all.length - 1] : null;
  }
  function make(host, cls) {
    var r = document.createElement('p'); r.className = cls; r.setAttribute('aria-live', 'polite'); r.setAttribute('data-sn-say', ''); host.appendChild(r); return r;
  }
  function sayRegion() {
    var top = layer();
    if (top) return top.querySelector(':scope [data-sn-say][data-sn-layer]') || (function () { var r = make(top, 'sn-sr sn-say'); r.setAttribute('data-sn-layer', ''); return r; })();
    var page = Array.prototype.filter.call(document.querySelectorAll('.sn-lc-say'), function (e) { return !e.hasAttribute('data-sn-layer') && !e.closest('dialog, [aria-modal="true"]'); })[0];
    return page || make(document.body, 'sn-lc-say sn-sr');
  }
  function say(text) {
    if (!text) return;
    try { var r = sayRegion(); r.textContent = ''; setTimeout(function () { r.textContent = String(text); }, 30); } catch (e) {  }
  }
  S.say = say; S.sayRegion = sayRegion;
})();
