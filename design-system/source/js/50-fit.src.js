/* SongNodes 2.2.0 (19 Dec 2026), ported from Bean Alliance LS_TABLE 1.0.1, LS_FIT 1.0.0 and LS_ARRIVE 1.0.0;
   2.3.0 (19 Dec 2026, from Bean Alliance LS_TABLE 1.1.0): SongNodes.tableFit 1.1.0, whose row opener reads More in a TreeTable.
   SongNodes.tableFit (DataTable --fit), SongNodes.fit (popovers kept in their frame), SongNodes.arrive (ArrivalHighlight)
   and the in-step start of the CardFlag --ask fade. No styles of their own (bundle.css, 68-fit-arrive.css), no network, no storage. */
(function () {
  'use strict';
  var S = window.SongNodes; if (!S || S.tableFit || typeof document === 'undefined') return;
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var words = function (e) { return (e.textContent || '').replace(/\s+/g, ' ').trim(); };
  var esc = S.esc || function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function icon(name) { try { return S.icon ? S.icon(name) : ''; } catch (e) { return ''; } }
  function reduced() {
    var m = document.documentElement.getAttribute('data-motion');
    if (m === 'reduce') return true; if (m === 'full') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function say(t) { if (S.say) S.say(t); }

  /* ---- SongNodes.tableFit: DataTable --fit (DATA-428 to DATA-435) ------------------------------------------------------
     table.sn-table.sn-table--fit is found by itself, also when the page draws it later.
       thead th[data-p]     1 (or none) never steps out; a higher number steps out sooner; on a tie the rightmost goes first
       a select, track, flags or actions cell, a column holding a control, and a column the person hid never step out
       table[data-detail="page"]  the page shows the stepped-out columns itself (a SideSheet); no row opener is added
     A --stack DataTable under 600px is drawn as cards by bundle.css and shows every field: nothing steps out there.
     A table with a cell across part of the columns, or down several rows, is never changed (skipped: true). */
  var T_SEL = 'table.sn-table.sn-table--fit', PHONE = '(max-width: 599px)', SLACK = 1;
  var KEEP_CELL = '.sn-data-table__sel, .sn-data-table__track, .sn-data-table__actions, .sn-cflags-cell';
  var KEEP_CTL = 'input:not([type=hidden]), select, textarea, button, [role="button"]';
  var tstate = new WeakMap(), due = new Set(), sized = new Set(), typed = new Set(), raf = 0, mo = null, ro = null;
  function width(e) { return e.getBoundingClientRect().width; }
  function head(t) { return t.tHead && t.tHead.rows.length ? t.tHead.rows[t.tHead.rows.length - 1] : null; }
  function ours(tr) { return tr.classList.contains('sn-data-table__detail'); }
  function bodyRows(t) { var a = []; each(t.tBodies, function (b) { each(b.rows, function (r) { if (!ours(r)) a.push(r); }); }); return a; }
  function room(t) { var p = t.parentElement, s = getComputedStyle(p); return p.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); }
  function st(t) { var s = tstate.get(t); if (!s) { s = { out: [], all: false, box: null }; tstate.set(t, s); } return s; }
  function label(th, td) {
    if (td && td.getAttribute('data-label')) return td.getAttribute('data-label');
    if (th.getAttribute('data-label')) return th.getAttribute('data-label');
    var c = th.cloneNode(true); each(c.querySelectorAll('.sn-sr, .sn-tooltip, .sn-infotip, svg'), function (x) { x.remove(); }); return words(c);
  }
  function stackedNow(t) { return !!(t.closest('.sn-data-table--stack') && window.matchMedia && window.matchMedia(PHONE).matches); }
  function plain(t, n) {
    return t.tHead.rows.length === 1 && Array.prototype.every.call(t.rows, function (r) {
      if (Array.prototype.some.call(r.cells, function (c) { return c.rowSpan > 1; })) return false;
      if (ours(r) || r.cells.length === n) return true;
      return r.cells.length === 1 && (r.cells[0].colSpan >= n || r.cells[0].hasAttribute('data-span'));
    });
  }
  function priorities(t, ths) {
    var keep = {};
    bodyRows(t).forEach(function (r) {
      if (r.cells.length < 2) return;
      each(r.cells, function (c, i) {
        if (keep[i]) return;
        if (c.matches(KEEP_CELL)) { keep[i] = 1; return; }
        var ctl = Array.prototype.some.call(c.querySelectorAll(KEEP_CTL), function (x) { return !x.closest('.sn-data-table__more, .sn-infotip, .sn-tooltip'); });
        if (ctl) keep[i] = 1;
      });
    });
    return Array.prototype.map.call(ths, function (th, i) {
      if (i === 0 || keep[i] || th.matches(KEEP_CELL) || !width(th)) return 1;   /* width 0: the person hid it with Choose columns */
      return Math.max(1, parseInt(th.getAttribute('data-p'), 10) || 1);
    });
  }
  function dropDetail(tr) {
    var d = tr.nextElementSibling, b = tr.querySelector('.sn-data-table__more');
    if (d && ours(d)) d.remove();
    if (b) b.setAttribute('aria-expanded', 'false');
  }
  function drawDetail(t, tr) {
    var ths = head(t).cells, s = st(t), d = tr.nextElementSibling, td, dl, b = tr.querySelector('.sn-data-table__more');
    if (!d || !ours(d)) { d = document.createElement('tr'); d.className = 'sn-data-table__detail'; tr.after(d); }
    d.textContent = ''; td = d.insertCell(); td.colSpan = Math.max(1, ths.length - s.out.length);
    if (b) { if (!d.id) d.id = 'sn-fit-' + Math.random().toString(36).slice(2, 9); b.setAttribute('aria-controls', d.id); }
    dl = document.createElement('dl'); dl.className = 'sn-data-table__detail-list'; td.appendChild(dl);
    s.out.forEach(function (i) {
      var g = document.createElement('div'), k = document.createElement('dt'), v = document.createElement('dd'), c = tr.cells[i].cloneNode(true);
      k.textContent = label(ths[i], tr.cells[i]);
      each(c.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
      each(c.querySelectorAll('button, .sn-tooltip'), function (x) { x.remove(); });
      while (c.firstChild) v.appendChild(c.firstChild);
      if (!words(v) && !v.children.length) v.textContent = '–';
      g.appendChild(k); g.appendChild(v); dl.appendChild(g);
    });
  }
  function rowName(tr) {
    if (tr.closest('.sn-table--tree') && tr.getAttribute('data-name')) return tr.getAttribute('data-name');   /* 2.3.0: a TreeTable row (DATA-454) */
    var c = tr.querySelector('.sn-data-table__track') || tr.cells[1] || tr.cells[0];
    var x = c.cloneNode(true); each(x.querySelectorAll('.sn-sr, .sn-tooltip, .sn-cflags, button'), function (e) { e.remove(); });
    return words(x) || 'this row';
  }
  function openers(t, want) {
    var page = t.getAttribute('data-detail') === 'page';
    bodyRows(t).forEach(function (tr) {
      var b = tr.querySelector('.sn-data-table__more'), open = b && b.getAttribute('aria-expanded') === 'true';
      var host = tr.querySelector('td.sn-data-table__actions') || tr.cells[0];
      if (!want || page || !host || tr.cells.length === 1) { if (b) { dropDetail(tr); b.remove(); } return; }
      if (b) { if (open) drawDetail(t, tr); return; }
      var tree = t.classList.contains('sn-table--tree'), nm = tree && tr.cells[0].querySelector('.sn-tree__name');
      /* 2.3.0 (DATA-454): in a TreeTable the opener reads More and sits after the row's name, so a row never shows two chevrons */
      if (tree) host = tr.cells[0];
      b = document.createElement('button'); b.type = 'button'; b.className = tree ? 'sn-btn sn-btn--sm sn-btn--quiet sn-data-table__more' : 'sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-data-table__more';
      b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-label', 'More about ' + rowName(tr));
      if (tree) b.textContent = 'More'; else b.innerHTML = icon('chevron-down');
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (b.getAttribute('aria-expanded') === 'true') dropDetail(tr); else { b.setAttribute('aria-expanded', 'true'); drawDetail(t, tr); }
        quiet();
      });
      if (nm) nm.appendChild(b); else host.insertBefore(b, host.firstChild);
    });
    each(t.querySelectorAll('tr.sn-data-table__detail'), function (d) {
      var p = d.previousElementSibling, b = p && p.querySelector('.sn-data-table__more');
      if (!b || b.getAttribute('aria-expanded') !== 'true') d.remove();
    });
  }
  function setOut(t, n, list) {
    var gone = {}; list.forEach(function (i) { gone[i] = 1; });
    each(t.rows, function (r) {
      if (ours(r)) { r.cells[0].colSpan = Math.max(1, n - list.length); return; }
      if (r.cells.length === 1 && n > 1) { var c = r.cells[0]; if (!c.hasAttribute('data-span')) c.setAttribute('data-span', c.colSpan); c.colSpan = Math.max(1, n - list.length); return; }
      each(r.cells, function (c, i) { if (c.classList.contains('sn-table__out') !== !!gone[i]) c.classList.toggle('sn-table__out', !!gone[i]); });
    });
    st(t).out = list.slice().sort(function (a, b) { return a - b; });
  }
  function choose(s, box) {
    var list = [], need = s.need, i;
    if (s.least <= box + SLACK) return list;
    for (i = 0; i < s.order.length && need > box + SLACK; i++) { list.push(s.order[i]); need -= s.w[s.order[i]]; }
    return list;
  }
  function leastOf(t) { t.style.width = '0'; return width(t); }
  function result(t, skipped) { var s = st(t); return { out: s.out.slice(), stacked: stackedNow(t), fits: width(t) <= room(t) + SLACK, skipped: !!skipped }; }
  function recheck(t) {
    var s = st(t);
    if (!head(t) || !s.w) return fit(t);
    if (t.querySelector('tr.sn-data-table__detail')) { openers(t, s.out.length > 0); quiet(); }
    if (stackedNow(t) || width(t) <= room(t) + SLACK) return result(t);
    return fit(t);
  }
  function fit(t, resized) {
    var y = window.scrollY, r = fitNow(t, resized);   /* measuring changes the page height for a moment: keep the reader's place */
    if (window.scrollY !== y) window.scrollTo({ top: y, behavior: 'instant' });
    return r;
  }
  function fitNow(t, resized) {
    var h = head(t), s = st(t), n, ths, p, list = [], box, i;
    if (!h || !t.isConnected || !t.parentElement) return { out: [], stacked: false, fits: true, skipped: true };
    ths = h.cells; n = ths.length;
    if (ro && s.box !== t.parentElement) { if (s.box) ro.unobserve(s.box); s.box = t.parentElement; ro.observe(s.box); }
    if (!plain(t, n)) { quiet(); return result(t, true); }
    box = room(t); if (box <= 0) return { out: s.out.slice(), stacked: false, fits: true, skipped: true };   /* not shown yet: fitted when it is */
    if (resized === true && s.w && !s.all && !stackedNow(t) && choose(s, box).sort(function (a, b) { return a - b; }).join() === s.out.join() && width(t) <= box + SLACK) return result(t);
    s.w = null; setOut(t, n, []); t.classList.toggle('sn-table--all', s.all);
    if (!s.all && !stackedNow(t)) {
      p = priorities(t, ths);
      s.order = p.map(function (x, k) { return k; }).filter(function (k) { return p[k] > 1; }).sort(function (a, b) { return p[b] - p[a] || b - a; });
      s.least = leastOf(t);
      if (s.least > box + SLACK && s.order.length) openers(t, true);
      s.need = leastOf(t); s.w = Array.prototype.map.call(ths, width); t.style.width = '';
      list = choose(s, box); i = list.length;
      if (i) setOut(t, n, list);
      while (i < s.order.length && width(t) > box + SLACK) { list.push(s.order[i++]); setOut(t, n, list); }
    }
    t.style.width = '';
    openers(t, s.out.length > 0);
    var r = result(t); quiet(); return r;
  }
  function showAll(t, on) { st(t).all = !!on; return fit(t); }
  function outOf(t) { var h = head(t); return h ? st(t).out.map(function (i) { return label(h.cells[i]); }) : []; }
  function quiet() { if (mo) seen(mo.takeRecords(), true); }
  function seen(recs, own) {
    recs.forEach(function (r) {
      var t = r.target.nodeType === 1 && r.target.closest(T_SEL);
      if (t) { if (!own) (r.target.closest('td, th') ? typed : due).add(t); return; }
      each(r.addedNodes, function (x) { if (x.nodeType !== 1) return; if (x.matches(T_SEL)) due.add(x); each(x.querySelectorAll(T_SEL), function (y) { due.add(y); }); });
    });
    if ((due.size || typed.size) && !raf) raf = requestAnimationFrame(run);
  }
  function run() {
    raf = 0;
    var a = Array.from(due), b = Array.from(sized).filter(function (t) { return !due.has(t); }), c = Array.from(typed).filter(function (t) { return !due.has(t) && !sized.has(t); });
    due.clear(); sized.clear(); typed.clear();
    a.forEach(function (t) { if (t.isConnected) fit(t); }); b.forEach(function (t) { if (t.isConnected) fit(t, true); }); c.forEach(function (t) { if (t.isConnected) recheck(t); });
  }
  function again() { each(document.querySelectorAll(T_SEL), function (t) { due.add(t); }); if (due.size && !raf) raf = requestAnimationFrame(run); }
  function look() { var d = document.documentElement; return (d.getAttribute('data-text-size') || '') + '|' + (d.getAttribute('data-density') || ''); }
  function startTables() {
    var last = new WeakMap();
    mo = new MutationObserver(function (r) { seen(r, false); });
    mo.observe(document.body, { childList: true, subtree: true });
    if (window.ResizeObserver) ro = new ResizeObserver(function (es) {
      es.forEach(function (e) { var w = Math.round(e.contentRect.width); if (last.get(e.target) === w) return; last.set(e.target, w);
        each(e.target.children, function (c) { if (c.matches(T_SEL)) sized.add(c); }); });
      if (sized.size && !raf) raf = requestAnimationFrame(run);
    });
    each(document.querySelectorAll(T_SEL), function (t) { fit(t); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
    if (window.matchMedia) { var mq = window.matchMedia(PHONE); if (mq.addEventListener) mq.addEventListener('change', again); }
    var size = look();   /* Text size and Density change every column's width */
    new MutationObserver(function () { var x = look(); if (x !== size) { size = x; again(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-text-size', 'data-density'] });
  }

  /* ---- SongNodes.fit: an open popover stays inside the screen and inside the dialog or side sheet that holds it (LAY-204) */
  var F_SEL = ['.sn-popover', '.sn-overflow-menu__menu', '.sn-context-menu', '.sn-data-table__chooser-pop'];
  var fpend = 0, fmo = null;
  function gutter() { var v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--space-4')); return isFinite(v) ? v : 16; }
  function shown(el) {
    if (!el || !el.isConnected || el.hidden) return false;
    if (el.checkVisibility && !el.checkVisibility()) return false;
    var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0;
  }
  function frame(el) {
    var pad = gutter(), f = { left: pad, top: 0, right: window.innerWidth - pad, bottom: window.innerHeight };
    var box = el.closest && el.closest('.sn-dialog__body, .sn-side-sheet__body');
    if (box) { var b = box.getBoundingClientRect(); f.left = Math.max(f.left, b.left); f.right = Math.min(f.right, b.left + box.clientLeft + box.clientWidth); }
    return f;
  }
  function place(el) {
    if (!shown(el)) return 0;
    var pos = getComputedStyle(el).position;
    if (pos === 'fixed' && el.closest('.sn-date-range')) return 0;   /* a bottom sheet on a phone: placed by its own rules */
    el.style.translate = ''; el.style.maxHeight = '';
    var f = frame(el), r = el.getBoundingClientRect(), dx = 0;
    if (r.right > f.right) dx = f.right - r.right;
    if (r.left + dx < f.left) dx = f.left - r.left;
    if (dx) el.style.translate = Math.round(dx) + 'px 0';
    if ((pos === 'absolute' || pos === 'fixed') && r.bottom > f.bottom && r.top < f.bottom) {
      el.style.maxHeight = Math.floor(Math.max(f.bottom - r.top - gutter(), 120)) + 'px'; el.style.overflowY = 'auto';
    }
    return dx;
  }
  function placeAll() { fpend = 0; each(document.querySelectorAll(F_SEL.join(',')), function (el) { if (shown(el)) place(el); }); if (fmo) fmo.takeRecords(); }
  function soon() { if (!fpend) fpend = requestAnimationFrame(placeAll); }
  function watch(sel) { if (sel && F_SEL.indexOf(sel) < 0) F_SEL.push(sel); soon(); }
  function startFit() {
    fmo = new MutationObserver(function (list) {
      var sel = F_SEL.join(',');
      for (var i = 0; i < list.length; i++) { var t = list[i].target; if (t.nodeType === 1 && (t.matches(sel) || t.querySelector(sel) || t.closest(sel))) { soon(); return; } }
    });
    fmo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'open', 'aria-expanded'] });
    window.addEventListener('resize', soon); soon();
  }

  /* ---- SongNodes.arrive: ArrivalHighlight (NAV-238 to NAV-247) ---------------------------------------------------------- */
  var PARAM = 'item', HOLD = 1000, FADE = 3000, PAD = 60;
  var STUCK = '[data-focus-stuck], .sn-app-header, .sn-table thead';
  var stats = { arrivals: 0, found: 0, missing: 0, interrupted: 0, activeId: null }, active = { el: null, holdT: 0, fadeT: 0, addedTab: false }, seq = 0;
  function ms(name, dflt) { var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); var n = parseFloat(v); return isFinite(n) ? (/ms$/.test(v) ? n : /s$/.test(v) ? n * 1000 : n) : dflt; }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function readId(o) {
    o = o || {}; var params = (o.params && o.params.length ? o.params.slice() : [PARAM]); if (params.indexOf(PARAM) < 0) params.unshift(PARAM);
    function q(search) { try { var sp = new URLSearchParams(search); for (var i = 0; i < params.length; i++) { var v = sp.get(params[i]); if (v != null && norm(v)) return norm(v); } } catch (e) {} return ''; }
    var v = q(location.search); if (v) return v;
    var h = String(location.hash || '').replace(/^#/, ''); return h.indexOf('=') >= 0 ? q('?' + h) : '';
  }
  function url(href, id, extra) {
    try {
      var u = new URL(href || location.href, location.href), c = norm(id);
      if (c) u.searchParams.set(PARAM, c); else u.searchParams.delete(PARAM);
      if (extra) Object.keys(extra).forEach(function (k) { if (extra[k] == null || extra[k] === '') u.searchParams.delete(k); else u.searchParams.set(k, String(extra[k])); });
      return href && !/^[a-z]+:/i.test(href) && href.charAt(0) !== '/' ? u.pathname.split('/').pop() + u.search + u.hash : u.toString();
    } catch (e) { return String(href || ''); }
  }
  function clearHi(interrupt) {
    clearTimeout(active.holdT); clearTimeout(active.fadeT); active.holdT = active.fadeT = 0;
    if (active.el) {
      if (interrupt) stats.interrupted += 1;
      active.el.classList.remove('sn-arrived', 'sn-arrived--fade');
      if (active.addedTab && active.el.getAttribute('tabindex') === '-1') active.el.removeAttribute('tabindex');
      active.el = null; active.addedTab = false;
    }
    stats.activeId = null;
  }
  function dropMissing() { each(document.querySelectorAll('[data-arrive-missing]'), function (e) { e.remove(); }); }
  function findItem(x, o) {
    if (!x) return null; if (x.nodeType === 1) return x;
    var id = norm(x); if (!id) return null;
    if (o && o.find) { var c = o.find(id); if (c) return c; }
    var scope = (o && o.root) || document, attrs = ['data-arrive-id', 'data-focus-item', 'data-track-id', 'data-id'];
    for (var i = 0; i < attrs.length; i++) { var l = scope.querySelectorAll('[' + attrs[i] + ']'); for (var j = 0; j < l.length; j++) if (l[j].getAttribute(attrs[i]) === id) return l[j]; }
    var byId = document.getElementById(id); return byId && (scope === document || scope.contains(byId)) ? byId : null;
  }
  function reveal(target) {
    var chain = []; for (var n = target; n && n !== document.documentElement; n = n.parentElement) chain.push(n);
    for (var i = chain.length - 1; i >= 0; i--) {
      var c = chain[i];
      if (c.tagName === 'DETAILS' && !c.open) c.open = true;
      if (c.hidden && (c.getAttribute('role') === 'tabpanel' || c.hasAttribute('data-arrive-reveal'))) {
        var tab = c.id ? document.querySelector('[aria-controls="' + c.id.replace(/"/g, '\\"') + '"]') : null;
        if (tab && tab.getAttribute('aria-selected') !== 'true' && tab.getAttribute('aria-pressed') !== 'true') { try { tab.click(); } catch (e) {} }
        if (c.hidden) c.hidden = false;
      }
    }
  }
  function visible(node) {
    if (!node || !document.contains(node)) return false;
    for (var c = node; c && c.nodeType === 1; c = c.parentElement) {
      var cs = getComputedStyle(c); if (cs.display === 'none' || cs.visibility === 'hidden' || c.hidden || c.hasAttribute('inert')) return false;
      if (c.tagName === 'DETAILS' && !c.open) { var sm = c.querySelector(':scope > summary'); if (!sm || (node !== sm && !sm.contains(node))) return false; }
    }
    return node.getClientRects().length > 0;
  }
  function stuckTop() {
    var vh = window.innerHeight, h = 0;
    each(document.querySelectorAll(STUCK), function (n) {
      if (!visible(n)) return; var p = getComputedStyle(n).position;
      var r = n.getBoundingClientRect(); if ((p === 'sticky' || p === 'fixed' || n.tagName === 'THEAD') && r.top <= 1 && r.bottom > 0 && r.bottom < vh * 0.5) h = Math.max(h, Math.round(r.bottom));
    });
    return h;
  }
  function bottomFloat() {
    var vh = window.innerHeight, h = 0;
    each(document.querySelectorAll('[data-float], .sn-toast__region'), function (n) {
      if (!visible(n) || getComputedStyle(n).position !== 'fixed') return; var r = n.getBoundingClientRect();
      if (r.bottom >= vh - 2 && r.top > vh * 0.5) h = Math.max(h, Math.round(vh - r.top));
    });
    return Math.min(120, h);
  }
  function intoView(target) {
    var gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--space-2')) || 8;
    var box = target.closest('.sn-dialog__body, .sn-side-sheet__body, .sn-data-table__box, .sn-tablebox');
    if (box && box.scrollHeight > box.clientHeight + 1) {
      var br = box.getBoundingClientRect(), er = target.getBoundingClientRect(), head = 0;
      var th = box.querySelector(':scope > table > thead'); if (th) head = th.getBoundingClientRect().height;
      if (er.top < br.top + head + gap || er.bottom > br.bottom - gap) box.scrollTo({ top: Math.max(0, Math.round(box.scrollTop + (er.top - br.top) - head - gap)), behavior: 'instant' });
      if (box.closest('.sn-dialog, .sn-side-sheet')) return;
      target = box;
    }
    var vh = window.innerHeight, topClear = stuckTop() + gap, bottomClear = vh - bottomFloat() - gap, r = target.getBoundingClientRect();
    if (r.top < topClear || r.bottom > bottomClear) {
      var roomV = Math.max(0, bottomClear - topClear), off = r.height < roomV ? Math.min(Math.round((roomV - r.height) * 0.2), 64) : 0;
      var maxY = Math.max(0, document.documentElement.scrollHeight - vh);
      window.scrollTo({ top: Math.max(0, Math.min(maxY, Math.round(window.scrollY + r.top - topClear - off))), left: window.scrollX, behavior: 'instant' });
    }
  }
  function focusables(n) { return !!n && !n.disabled && (n.hasAttribute('tabindex') || n.matches('a[href], button, input, select, textarea, summary, [contenteditable]')); }
  function nameOf(target, o) {
    if (o && o.getName) { var c = norm(o.getName(target)); if (c) return c; }
    var a = norm(target.getAttribute('data-arrive-label') || target.getAttribute('aria-label')); if (a) return a;
    var h = target.querySelector('.sn-track-cell__title, h1, h2, h3, h4, b, strong, td, th');
    return (norm(h ? h.textContent : target.textContent) || norm(target.textContent)).slice(0, 120);
  }
  function highlight(target, id) {
    clearHi(true); dropMissing();
    active.el = target; stats.activeId = id || target.getAttribute('data-arrive-id') || target.id || ''; stats.found += 1;
    target.classList.remove('sn-arrived', 'sn-arrived--fade'); void target.offsetWidth; target.classList.add('sn-arrived');
    var hold = ms('--live-arrive-hold', HOLD), fade = ms('--live-arrive-fade', FADE);
    if (reduced()) { active.fadeT = setTimeout(function () { if (active.el === target) clearHi(false); }, hold + fade); return; }
    active.holdT = setTimeout(function () { if (active.el === target && !reduced()) target.classList.add('sn-arrived--fade'); }, hold);
    active.fadeT = setTimeout(function () { if (active.el === target) clearHi(false); }, hold + fade + PAD);
  }
  function focusOn(target) {
    if (!focusables(target)) { target.setAttribute('tabindex', '-1'); active.addedTab = true; }
    try { target.focus({ preventScroll: true }); } catch (e) {}
  }
  function missing(id, o) {
    clearHi(true); dropMissing(); stats.missing += 1;
    var lab = norm(id) || 'That item', msg = o && o.missingMessage ? norm(o.missingMessage(lab)) : lab + ' is not on this page.';
    var host = (o && o.noticeHost) || document.querySelector('main') || document.body;
    var b = document.createElement('div'); b.className = 'sn-banner'; b.setAttribute('data-status', 'warn'); b.setAttribute('role', 'status'); b.setAttribute('tabindex', '-1'); b.setAttribute('data-arrive-missing', lab);
    b.innerHTML = '<span class="sn-banner__icon">' + icon('triangle-alert') + '</span><div class="sn-banner__body"><p class="sn-banner__content"><span class="sn-banner__title">Not on this page.</span> ' + esc(msg) + '</p></div>' +
      '<button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-banner__dismiss" aria-label="Dismiss: ' + esc(lab) + ' not on this page">' + icon('x') + '</button>';
    b.querySelector('.sn-banner__dismiss').addEventListener('click', function () { b.remove(); });
    host.insertBefore(b, host.firstChild); intoView(b);
    try { b.focus({ preventScroll: true }); } catch (e) {}
    say(msg);
    return { ok: false, el: null, id: lab, reason: 'missing', notice: b };
  }
  function go(x, o) {
    o = o || {}; var my = ++seq;
    var id = x && x.nodeType === 1 ? (x.getAttribute('data-arrive-id') || x.getAttribute('data-focus-item') || x.id || '') : norm(x);
    if (!id && !(x && x.nodeType === 1)) return Promise.resolve({ ok: false, el: null, id: '', reason: 'empty' });
    stats.arrivals += 1;
    var el = findItem(x, o); if (el) reveal(el);
    var p = (!el || !visible(el)) && o.reveal ? Promise.resolve().then(function () { return o.reveal(id, { find: function (q) { return findItem(q || id, o); }, open: reveal }); }).then(function (r) { return r && r.nodeType === 1 ? r : findItem(x, o); }) : Promise.resolve(el);
    return p.then(function (t) {
      if (my !== seq) return { ok: false, el: null, id: id, reason: 'superseded' };
      if (t) reveal(t);
      if (!t || !visible(t)) return missing(id, o);
      intoView(t); highlight(t, id); focusOn(t);
      var name = nameOf(t, o) || id; say(name);
      return { ok: true, el: t, id: id, name: name, reason: 'highlighted' };
    });
  }
  function mount(o) {
    o = o || {}; var alive = true, ready = !o.wait, cur = o.id != null ? norm(o.id) : readId(o), done = !cur;
    function consume() { if (!alive || !ready || done) return Promise.resolve(null); done = true; return go(cur, o); }
    function to(x, c) {
      if (!alive) return Promise.resolve({ ok: false, el: null, id: '', reason: 'destroyed' });
      var next = x && x.nodeType === 1 ? x : norm(x); if (!next) return Promise.resolve({ ok: false, el: null, id: '', reason: 'empty' });
      cur = next; done = false;
      if (!ready && !(c && c.now)) return Promise.resolve({ ok: true, el: null, id: String(next), reason: 'waiting' });
      done = true; return go(next, c ? Object.assign({}, o, c) : o);
    }
    function onUrl() { var n = readId(o); if (n && n !== cur) to(n, { now: ready }); }
    function onClick(e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-arrive-to]') : null; if (!t) return;
      if (t.tagName === 'A' && t.getAttribute('target') === '_blank') return;
      var d = norm(t.getAttribute('data-arrive-to')); if (!d) return; e.preventDefault(); to(d, { now: true });
    }
    if (o.listen !== false) { window.addEventListener('hashchange', onUrl); window.addEventListener('popstate', onUrl); }
    if (o.links !== false) document.addEventListener('click', onClick);
    if (ready && cur) Promise.resolve().then(consume);
    return {
      ready: function () { ready = true; return consume(); },
      go: to,
      clear: function () { clearHi(false); dropMissing(); },
      pending: function () { return !done; },
      current: function () { return stats.activeId; },
      destroy: function () {
        alive = false; clearHi(false); dropMissing();
        window.removeEventListener('hashchange', onUrl); window.removeEventListener('popstate', onUrl); document.removeEventListener('click', onClick);
      }
    };
  }

  /* ---- CardFlag --ask: every decision flag fades in step, whenever it was drawn or shown again (CFL-035) ---------------- */
  function startAsk() {
    document.addEventListener('animationstart', function (e) {
      if (e.animationName !== 'sn-ask' || !e.target.getAnimations) return;
      e.target.getAnimations().forEach(function (a) { if (a.animationName === 'sn-ask') a.startTime = 0; });
    }, true);
  }

  S.tableFit = { version: '1.1.0', fit: function (t) { return fit(t); }, showAll: showAll, out: outOf, refit: again };
  S.fit = { version: '1.0.0', place: place, frame: frame, watch: watch };
  S.arrive = { version: '1.0.0', PARAM: PARAM, readId: readId, url: url, go: go, mount: mount,
    clear: function () { clearHi(false); dropMissing(); }, stats: function () { return Object.assign({}, stats); } };
  function start() { startTables(); startFit(); startAsk(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
