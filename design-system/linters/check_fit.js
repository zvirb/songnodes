// See ADR-093: what the layout-fit check reads and returns
window.__snFit = function () {
  var out = [], de = document.documentElement, W = innerWidth, H = innerHeight;
  function vis(e) { if (e.checkVisibility && !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; var r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; }
  function nm(e) { return (e.id ? '#' + e.id : e.tagName.toLowerCase()) + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''); }
  function txt(e) { return (e.innerText || e.textContent || e.value || '').replace(/\s+/g, ' ').trim().slice(0, 40); }
  function say(e, what, id) { out.push(nm(e) + (txt(e) ? ' "' + txt(e) + '"' : '') + ': ' + what + ' (' + id + ')'); }
  var POP = '.sn-popover, .sn-overflow-menu__menu, .sn-context-menu, .sn-data-table__chooser-pop';
  var BODY = '.sn-dialog__body, .sn-side-sheet__body';
  var PLANNED = '.sn-data-table__track, .sn-track-cell, .sn-track-cell *, .sn-sr';
  if (de.scrollWidth > de.clientWidth + 1) out.push('page scrolls sideways by ' + (de.scrollWidth - de.clientWidth) + ' px (LAY-206)');
  document.querySelectorAll('input[type=date], input[type=time], input[type=datetime-local]').forEach(function (e) {
    if (!vis(e)) return; var need = { date: 9.5, time: 6.5, 'datetime-local': 15 }[e.type] * parseFloat(getComputedStyle(e).fontSize);
    if (e.getBoundingClientRect().width < need - 2) say(e, e.type + ' field is ' + Math.round(e.getBoundingClientRect().width) + ' px, needs ' + Math.round(need), 'INP-481');
  });
  document.querySelectorAll('.sn-select-field:not(.sn-select-field--inline) > select.sn-select:not([multiple])').forEach(function (e) {
    var o = e.options[e.selectedIndex]; if (!o || e.size > 1 || !vis(e)) return;
    var c = getComputedStyle(e), t = o.text.replace(/\s+/g, ' ').trim(), cv = document.createElement('canvas').getContext('2d'); if (!t || !cv) return;
    cv.font = c.fontStyle + ' ' + c.fontWeight + ' ' + c.fontSize + ' ' + c.fontFamily;
    var over = cv.measureText(t).width - (e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight)), n = e.nextElementSibling;
    if (over > 2 && !(n && n.matches('.sn-select-field__full') && vis(n) && n.textContent === t)) say(e, 'select is ' + Math.round(over) + ' px narrower than its chosen option "' + t.slice(0, 40) + '" and no sn-select-field__full line shows it', 'INP-519');
  });
  document.querySelectorAll('body *').forEach(function (e) {
    if (e.children.length > 6 || /^(SCRIPT|STYLE|SVG|CANVAS|INPUT|SELECT|TEXTAREA|IMG|OPTION|IFRAME|PATH)$/i.test(e.tagName) || e.closest(PLANNED)) return;
    var s = getComputedStyle(e); if (s.overflowX === 'visible' && s.textOverflow !== 'ellipsis') return; if (s.overflowX === 'auto' || s.overflowX === 'scroll') return;
    if (!(e.innerText || '').trim() || !vis(e)) return;
    if (e.scrollWidth > e.clientWidth + 1) say(e, 'text cut by ' + (e.scrollWidth - e.clientWidth) + ' px', 'LAY-206');
  });
  document.querySelectorAll('table.sn-table--fit').forEach(function (t) {
    if (!vis(t) || t.classList.contains('sn-table--all')) return;
    var box = t.parentElement, s = getComputedStyle(box), room = box.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), over = Math.round(t.getBoundingClientRect().width - room);
    if (over > 1) { var cut = [].find.call(t.querySelectorAll('thead th'), function (h) { return vis(h) && h.getBoundingClientRect().right > box.getBoundingClientRect().left + box.clientLeft + box.clientWidth + 1; }); say(t, 'fitted table is ' + over + ' px wider than ' + nm(box) + (cut ? ', from "' + txt(cut) + '"' : ''), 'DATA-428'); }
  });
  document.querySelectorAll(BODY).forEach(function (b) {
    if (!vis(b)) return; var br = b.getBoundingClientRect(), right = br.left + b.clientLeft + b.clientWidth;
    b.querySelectorAll('input, select, textarea, .sn-btn, .sn-field, .sn-field-row, table').forEach(function (e) {
      if (!vis(e) || e.closest(POP + ', .sn-tablebox, .sn-data-table__box')) return;
      var r = e.getBoundingClientRect(), ov = Math.max(r.right - right, br.left - r.left); if (ov > 2) say(e, 'runs ' + Math.round(ov) + ' px past the body', 'LAY-205');
    });
  });
  document.querySelectorAll(POP).forEach(function (p) {
    if (!vis(p)) return; var r = p.getBoundingClientRect(), ov = Math.max(r.right - W, -r.left, getComputedStyle(p).position === 'fixed' ? r.bottom - H : 0);
    if (ov > 2) say(p, 'popover runs ' + Math.round(ov) + ' px off the screen', 'LAY-204');
    var m = p.closest(BODY); if (m) { var mr = m.getBoundingClientRect(); ov = Math.max(r.right - (mr.left + m.clientLeft + m.clientWidth), mr.left - r.left); if (ov > 2) say(p, 'popover runs ' + Math.round(ov) + ' px past its body', 'LAY-204'); }
  });
  document.querySelectorAll('.sn-card, .sn-page__cols > *').forEach(function (c) {
    if (!vis(c)) return; var cs = getComputedStyle(c); if (/auto|scroll/.test(cs.overflowX + cs.overflowY)) return;
    var b = c.getBoundingClientRect();
    (function walk(p) {
      Array.prototype.forEach.call(p.children, function (e) {
        var s = getComputedStyle(e); if (/^(absolute|fixed|sticky)$/.test(s.position) || s.display === 'none' || /^(SCRIPT|STYLE|OPTION|TEMPLATE)$/.test(e.tagName)) return;
        if (s.display === 'contents') { walk(e); return; }
        var r = e.getBoundingClientRect(), ov = Math.max(r.right - b.right, b.left - r.left, r.bottom - b.bottom, b.top - r.top);
        if (ov > 1 && vis(e)) { say(e, 'runs ' + Math.round(ov) + ' px past ' + nm(c), 'LAY-207'); return; }
        if (s.overflowX === 'visible' && !e.matches('svg, .sn-card')) walk(e);
      });
    })(c);
  });
  if (W >= 768) document.querySelectorAll('.sn-infotip > .sn-infotip__tip:not([hidden]):not(.sn-infotip__tip--static), .sn-infotip > .sn-infotip__panel:not([hidden]):not(.sn-infotip__panel--static)').forEach(function (t) {
    if (!vis(t) || t.closest('dialog, .sn-dialog, .sn-side-sheet, [role="dialog"]')) return; var c = t.closest('.sn-card, .sn-page__cols > *'); if (!c) return;
    var r = t.getBoundingClientRect(), b = c.getBoundingClientRect(), L = b.left + c.clientLeft, R = L + c.clientWidth, ov = Math.max(r.right - R, L - r.left);
    if (ov > 1 && r.width < c.clientWidth - 2) say(t, 'tip runs ' + Math.round(ov) + ' px past ' + nm(c) + ': SongNodes.tipHold should hold it', 'FBK-233');
    var tb = t.closest('table'), box = tb && tb.parentElement; if (tb && box && box.scrollWidth > box.clientWidth + 1 && r.right > tb.getBoundingClientRect().right + 1) say(t, 'tip makes its table ' + Math.round(r.right - tb.getBoundingClientRect().right) + ' px wider', 'FBK-233');
  });
  document.querySelectorAll('table.sn-table--tree').forEach(function (t) {
    if (!vis(t)) return; var x = [];
    if (W < 768) { say(t, 'tree table shown under 768px in place of its cards', 'DATA-446'); return; }
    t.querySelectorAll('tbody > tr[data-level]').forEach(function (r) {
      if (!vis(r)) return; var lv = +r.getAttribute('data-level'), n = r.querySelector('.sn-tree__line > .sn-tree__name');
      if (!n) { say(r, 'tree row not drawn by SongNodes.tree', 'DATA-436'); return; }
      x[lv] = n.getBoundingClientRect().left; if (lv && x[lv - 1] != null && x[lv] - x[lv - 1] < 16) say(r, 'sub-item is indented ' + Math.round(x[lv] - x[lv - 1]) + ' px under its parent', 'DATA-440');
    });
  });
  return out.filter(function (x, i) { return out.indexOf(x) === i; }).slice(0, 200);
};
