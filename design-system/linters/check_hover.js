// See ADR-093: how the one-hover check works out the browser box
window.__snHover = function () {
  var out = [];
  function vis(e) { if (e.checkVisibility && !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; var r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; }
  function nm(e) { var c = typeof e.className === 'string' ? e.className : (e.className && e.className.baseVal) || ''; return (e.id ? '#' + e.id : e.tagName.toLowerCase()) + (c.trim() ? '.' + c.trim().split(/\s+/).slice(0, 2).join('.') : ''); }
  function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function name(e) { return clean(e.getAttribute('aria-label') || e.innerText || e.textContent).slice(0, 40); }
  function say(e, what) { out.push(nm(e) + (name(e) ? ' "' + name(e) + '"' : '') + ': ' + what + ' (FBK-230)'); }
  function native(e) {
    for (var p = e; p && p.nodeType === 1; p = p.parentElement) {
      if (p.tagName.toLowerCase() === 'svg' || p.ownerSVGElement) { var t = Array.prototype.find.call(p.children, function (c) { return c.tagName.toLowerCase() === 'title'; }); if (t && clean(t.textContent)) return { on: p, text: clean(t.textContent), kind: 'SVG <title>' }; }
      if (p.hasAttribute('title')) { var h = clean(p.getAttribute('title')); return h ? { on: p, text: h, kind: 'title' } : null; }
    }
    return null;
  }
  var TIP = '.sn-infotip > .sn-infotip__btn, .sn-sugact__item > .sn-sugact__btn, [aria-describedby]';
  var TIPS = '.sn-tooltip, [role="tooltip"], .sn-infotip__tip, .sn-infotip__panel, .sn-sugact__tip, .sn-cflag__tip, .sn-chart-frame__tip, .sn-sparkline__tip, .sn-key-picker__tip, .sn-popover';
  var seen = new Set();
  document.querySelectorAll(TIP).forEach(function (e) {
    if (seen.has(e) || !vis(e)) return; seen.add(e);
    if (e.matches('[aria-describedby]') && !e.matches('.sn-infotip__btn, .sn-sugact__btn')) {
      var ids = clean(e.getAttribute('aria-describedby')).split(' '), tip = ids.map(function (i) { return document.getElementById(i); }).filter(Boolean)[0];
      if (!tip || !tip.matches(TIPS)) return;
    }
    var n = native(e);
    if (n) say(e, n.kind + ' "' + n.text.slice(0, 60) + '"' + (n.on === e ? '' : ' on ' + nm(n.on)) + ' shows a second box over its tip');
    var svgt = e.querySelector('svg title');
    if (svgt && clean(svgt.textContent) && (!n || n.kind !== 'SVG <title>')) say(e, 'SVG <title> "' + clean(svgt.textContent).slice(0, 60) + '" inside it shows a second box');
    var up = e.parentElement && e.parentElement.closest('.sn-tooltip, [role="tooltip"]');
    if (up) say(e, 'sits inside another tip, ' + nm(up));
  });
  return out.filter(function (x, i) { return out.indexOf(x) === i; }).slice(0, 200);
};
