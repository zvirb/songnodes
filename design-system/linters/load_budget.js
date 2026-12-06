
window.__snLoadBudget = function (limits) {

  var LIMITS = { controls: 40, words: 285, longSentenceWords: 65, boxes: 12, boxDepth: 2, typeSizes: 9, tagsOnOneItem: 3, tagsInOneMatrixCell: 1, columns: 8, screens: 3, tabs: 7 };
  var RULE = { controls: 'COG-090', words: 'COG-091', longSentenceWords: 'COG-092', boxes: 'COG-093', boxDepth: 'COG-094', typeSizes: 'COG-095', tagsOnOneItem: 'COG-096', tagsInOneMatrixCell: 'COG-096', columns: 'COG-097', screens: 'COG-098', tabs: 'NAV-069' };
  if (limits) Object.keys(limits).forEach(function (k) { LIMITS[k] = limits[k]; });
  var VH = innerHeight, VW = innerWidth;
  function vis(e) { var r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return null; var cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return null; if (!e.offsetParent && cs.position !== 'fixed') return null; return r; }
  function fold(r) { return r.top < VH && r.bottom > 0 && r.left < VW && r.right > 0; }
  function words(t) { return (t || '').trim().split(/\s+/).filter(Boolean).length; }
  var controls = 0;
  document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=menuitem],[role=slider],[role=switch],[role=checkbox],[role=radio],summary').forEach(function (e) {
    if (e.closest('[inert]')) return; var r = vis(e); if (r && fold(r)) controls++; });
  var w = 0, prose = 0, sizes = {}, tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
  while ((n = tw.nextNode())) { var t = n.nodeValue; if (!t || !t.trim()) continue; var p = n.parentElement;
    if (!p || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION)$/.test(p.tagName) || p.closest('svg')) continue; var r = vis(p); if (!r) continue; var c = words(t);
    var fs = Math.round(parseFloat(getComputedStyle(p).fontSize)); sizes[fs] = (sizes[fs] || 0) + c;
    if (fold(r)) { w += c; if (c >= 12) prose += c; } }
  function isBox(e) { var cs = getComputedStyle(e), b = 0; ['Top', 'Right', 'Bottom', 'Left'].forEach(function (s) {
      if (parseFloat(cs['border' + s + 'Width']) > 0 && cs['border' + s + 'Style'] !== 'none' && !/rgba\(0, 0, 0, 0\)|transparent/.test(cs['border' + s + 'Color'])) b++; });
    return b >= 3 || (cs.boxShadow && cs.boxShadow !== 'none'); }
  var boxes = 0, set = new Set(), nest = 0;
  document.body.querySelectorAll('*').forEach(function (e) { if (/^(INPUT|SELECT|TEXTAREA|BUTTON|A|TD|TH|svg|path|canvas)$/i.test(e.tagName) || e.closest('svg')) return;
    if (e.matches('[role=radio],[role=button],[role=tab],[role=switch],[role=slider],.sn-btn,.sn-dialog__stage') || e.closest('.sn-toast__region')) return;
    var r = vis(e); if (!r || r.width < 60 || r.height < 28) return;
    if (r.height <= 64 && e.querySelector('input,select,textarea')) return;    if (isBox(e)) { set.add(e); if (fold(r)) boxes++; } });
  set.forEach(function (e) { var d = 1, p = e.parentElement; while (p) { if (set.has(p)) d++; p = p.parentElement; } if (d > nest) nest = d; });
  var TAGS = '.sn-tag,.sn-pill,.sn-status-pill,.sn-category-tag,.sn-source-badge,.sn-compatibility-badge,.sn-chip,.sn-lc-tag';
  var VALUES = '.sn-key,.sn-key-badge,.sn-bpm,.sn-bpm-readout,.sn-energy,.sn-energy-bar,.sn-filter-chip,.sn-filter-chip-group,.sn-chip-input,.sn-key-picker';
  var MATRIX = 'table.sn-page-matrix__grid,table.sn-page-weekly__grid,.sn-heatmap table,table[data-matrix]';
  var tags = 0, cellTags = 0;
  function tagCount(it) { var inM = !!it.closest(MATRIX);
    return [].filter.call(it.querySelectorAll(TAGS), function (e) { var q = vis(e); return q && q.width <= 260 && q.height <= 40 && !e.matches('button,[role=button],a[href]') && !e.closest(VALUES) && (inM || !e.closest(MATRIX)); }).length; }
  document.querySelectorAll(MATRIX).forEach(function (m) { [].forEach.call(m.querySelectorAll('tr'), function (tr) { if (!vis(tr)) return;
    [].forEach.call(tr.children, function (cell) { var c = tagCount(cell); if (c > cellTags) cellTags = c; }); }); });
  document.querySelectorAll('tr,[class*=card],li,[class*=row],.sn-set-slot').forEach(function (it) { var r = vis(it); if (!r || r.height > 400) return;
    if (it.tagName === 'TR' && it.closest(MATRIX)) return;
    if (it.matches('.sn-card-grid,.sn-preview__row') || it.querySelector('tr,li,.sn-set-slot,.sn-card')) return;
    var c = tagCount(it); if (c > tags) tags = c; });
  var cols = 0; document.querySelectorAll('table').forEach(function (t) { if (!vis(t) || t.matches(MATRIX)) return; var h = t.querySelector('tr'); if (!h) return;
    var c = [].filter.call(h.children, function (x) { return vis(x) && !x.hasAttribute('data-focus-hidden'); }).length; if (c > cols) cols = c; });
  var tabs = 0; document.querySelectorAll('[role=tablist]').forEach(function (l) { var c = [].filter.call(l.querySelectorAll('[role=tab]'), vis).length; if (c > tabs) tabs = c; });
  var m = { controls: controls, words: w, longSentenceWords: prose, boxes: boxes, boxDepth: nest,
    typeSizes: Object.keys(sizes).filter(function (k) { return sizes[k] >= 3; }).length, tagsOnOneItem: tags, tagsInOneMatrixCell: cellTags, columns: cols,
    screens: +(document.documentElement.scrollHeight / VH).toFixed(1), tabs: tabs };
  return { viewport: VW + 'x' + VH, measures: m, limits: LIMITS,
    over: Object.keys(LIMITS).filter(function (k) { return m[k] > LIMITS[k]; }).map(function (k) { return { rule: RULE[k], measure: k, value: m[k], limit: LIMITS[k] }; }) };
};
