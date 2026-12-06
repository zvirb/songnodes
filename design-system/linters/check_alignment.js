
window.__snAlignment = function () {
  var out = [], tol = 1.5;
  function top(e) { return e.getBoundingClientRect().top; }
  function h(e) { return e.getBoundingClientRect().height; }
  function shown(e) { return !!(e.offsetParent || e.getClientRects().length); }
  var FIELD = '.sn-field,.sn-range-slider,.sn-date-field,.sn-field-row__action';
  function isField(f) { return f.matches(FIELD) && shown(f); }
  function label(f) { return f.querySelector(':scope > label, :scope > legend, :scope > .sn-field__label, :scope > .sn-field__head, :scope > .sn-text-field__head, :scope > .sn-range-slider__head'); }
  function labelText(f) { var l = label(f); if (!l) return null; return l.querySelector('label > span, label, .sn-field__label, .sn-range-slider__label') || l; }
  function ctl(f) {
    var c = [].filter.call(f.querySelectorAll('.sn-number-field__box, .sn-input, .sn-select, .sn-textarea, .sn-range-slider__num, input:not([type=checkbox]):not([type=radio]):not([type=hidden]), select, textarea, button.sn-btn, a.sn-btn'), shown);
    return c[0] || null;
  }
  function t(x) { return x == null ? null : Math.round(top(x) * 10) / 10; }
  function spread(v) { return v.length ? Math.max.apply(null, v) - Math.min.apply(null, v) : 0; }
  function rowsOf(fields) {
    var rows = [];
    fields.sort(function (a, b) { return top(a) - top(b); }).forEach(function (f) {
      var r = rows[rows.length - 1], b = f.getBoundingClientRect().bottom;
      if (r && top(f) < r.bottom - 1 && Math.abs(top(f) - r.top) < r.h) { r.f.push(f); r.bottom = Math.min(r.bottom, b); }
      else rows.push({ f: [f], top: top(f), h: h(f), bottom: b });
    });
    return rows;
  }
  [].forEach.call(document.querySelectorAll('.sn-field-row'), function (g, gi) {
    if (!shown(g)) return;
    var name = '.sn-field-row #' + (gi + 1) + (g.id ? ' (#' + g.id + ')' : '');
    var cs = getComputedStyle(g);
    if (['start', 'flex-start'].indexOf(cs.alignItems) < 0) out.push(name + ': align-items is ' + cs.alignItems + ', not start (INP-150)');
    [].forEach.call(g.children, function (c) { if (shown(c) && !c.matches(FIELD)) out.push(name + ': a child that is not a field (' + (c.className || c.tagName.toLowerCase()) + ') sits in the row (INP-151)'); });
    rowsOf([].filter.call(g.children, isField)).forEach(function (r, ri) {
      if (r.f.length < 2) return;
      var where = name + ' row ' + (ri + 1);
      var lt = r.f.map(function (f) { return t(label(f)); }).filter(function (x) { return x != null; });
      if (spread(lt) > tol) out.push(where + ': labels start at different heights ' + lt.join(', ') + ' (INP-152)');
      var cs2 = r.f.map(ctl).filter(Boolean), ct = cs2.map(t);
      if (spread(ct) > tol) out.push(where + ': controls start at different heights ' + ct.join(', ') + ' (INP-153)');
      var ch = cs2.filter(function (c) { return c.tagName !== 'TEXTAREA'; }).map(function (c) { return Math.round(h(c) * 10) / 10; });
      if (spread(ch) > tol) out.push(where + ': controls have different heights ' + ch.join(', ') + ' (INP-153)');
      r.f.forEach(function (f) { var l = labelText(f); if (l && l.getClientRects().length > 1) out.push(where + ': label "' + l.textContent.trim() + '" wraps (INP-156)'); });
    });
  });

  var seen = [];
  [].forEach.call(document.querySelectorAll('.sn-field,.sn-range-slider,.sn-date-field'), function (f) {
    var p = f.parentElement; if (!p || seen.indexOf(p) >= 0 || !shown(f)) return; seen.push(p);
    if (p.matches('.sn-field-row') || p.closest('.sn-slider-group, .sn-date-field, .sn-filter-rail, .sn-preview__row, [class^="pv-"], [class*=" pv-"]')) return;
    var kids = [].filter.call(p.children, function (c) { return c.matches('.sn-field,.sn-range-slider,.sn-date-field') && shown(c); });
    if (rowsOf(kids).some(function (r) { return r.f.length > 1; })) out.push('fields sit side by side outside a .sn-field-row, in ' + (p.className ? '.' + String(p.className).split(/\s+/)[0] : p.tagName.toLowerCase()) + (p.id ? ' (#' + p.id + ')' : '') + ' (INP-151)');
  });
  return out;
};
