/* SongNodes 2.3.0 (19 Dec 2026), ported from Bean Alliance LS_TREE 1.0.0: SongNodes.tree draws TreeTable, a DataTable whose rows
   have sub-items (a track and its versions, a release and its tracks), as banded groups, and its card view (DATA-436 to DATA-453).
   No styles of its own (bundle.css, 69-tree-one-box.css), no network. Kept on this device (localStorage "sn-tree:<data-tree>"): the view and
   what is closed.

   <div class="sn-treeview" data-tree="library-versions" data-unit="version|versions">
     .sn-seg[data-tree-view] > button[data-view=table|cards]   the Table / Cards switch, when the page offers Cards
     button[data-tree-act=expand|collapse]                     Expand all, Collapse all
     .sn-tablebox.sn-data-table__box > table.sn-table.sn-table--tree   one tbody a top-level item; its rows carry data-level 0, 1, 2,
                                                               data-id and data-name; the first cell is a th holding the name only
       thead th[data-card="1"]  a key field of the item's card   [data-card="2"]  also of its sub-items   [data-card="act"]  row actions
   The script adds the toggle, the count, the indent, the parent path, the scopes and the cards; the page writes none of them.

   SongNodes.tree.filter(table, fn)   show the rows fn(tr) accepts, with their parents, opened; null shows all; returns { shown, total }
   SongNodes.tree.sort(table, cmp)    cmp(trA, trB), within each level; kept when the page redraws its rows
   SongNodes.tree.all(table, open)    Expand all (true) or Collapse all (false)
   SongNodes.tree.view(table, name)   'table' or 'cards'; without a name, the view shown now
   SongNodes.tree.draw(table)         draw now; rows the page adds, removes or redraws are drawn by themselves */
(function () {
  'use strict';
  var S = window.SongNodes; if (!S || S.tree || typeof document === 'undefined') return;
  var T_SEL = 'table.sn-table.sn-table--tree', DEEPEST = 2, KEY = 'sn-tree:';
  var state = new WeakMap(), due = new Set(), raf = 0, mo = null, uid = 0;
  var small = window.matchMedia ? window.matchMedia('(max-width: 767.98px)') : { matches: false };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var words = function (e) { return (e.textContent || '').replace(/\s+/g, ' ').trim(); };
  function icon(name) { try { return S.icon ? S.icon(name, { size: 16 }) : ''; } catch (e) { return ''; } }
  function set(e, k, v) { if (e.getAttribute(k) !== String(v)) e.setAttribute(k, v); }
  function text(e, s) { if (e.textContent !== s) e.textContent = s; }
  function hide(e, on) { if (e.hidden !== on) e.hidden = on; }
  function make(tag, cls, s) { var e = document.createElement(tag); if (cls) e.className = cls; if (s) e.textContent = s; return e; }
  function wrapOf(t) { return t.closest('.sn-treeview'); }
  function ours(tr) { return tr.classList.contains('sn-data-table__detail'); }   /* SongNodes.tableFit's detail row */

  function st(t) {
    var s = state.get(t), w, k, got = null;
    if (s) return s;
    w = wrapOf(t); k = (w && w.getAttribute('data-tree')) || t.getAttribute('data-tree') || '';
    try { got = k && JSON.parse(localStorage.getItem(KEY + k)); } catch (e) { got = null; }
    got = got || {};
    s = { key: k, view: got.view === 'cards' ? 'cards' : 'table', closed: new Set(got.closed || []), open: new Set(got.open || []), fn: null, flip: new Set(), cmp: null };
    state.set(t, s); return s;
  }
  function save(s) { if (s.key) try { localStorage.setItem(KEY + s.key, JSON.stringify({ view: s.view, closed: Array.from(s.closed), open: Array.from(s.open) })); } catch (e) { /* not kept on this device: the page still works */ } }

  /* every row as an item with its parent and sub-items; a row is never more than one level below the row above it */
  function items(t) {
    var list = [];
    each(t.tBodies, function (b) {
      var up = [];
      each(b.rows, function (tr) {
        if (ours(tr) || (tr.cells.length === 1 && tr.cells[0].colSpan > 1)) return;
        var lv = Math.min(DEEPEST, up.length, Math.max(0, parseInt(tr.getAttribute('data-level'), 10) || 0));
        var it = { tr: tr, body: b, lv: lv, up: lv ? up[lv - 1] : null, kids: [], below: 0, seen: 0 }, p;
        up.length = lv; up.push(it); list.push(it);
        it.name = tr.getAttribute('data-name') || words(tr.cells[0]); if (!tr.getAttribute('data-name')) tr.setAttribute('data-name', it.name);
        it.id = tr.getAttribute('data-id') || it.name;
        if (it.up) it.up.kids.push(it);
        for (p = it.up; p; p = p.up) p.below++;
      });
    });
    return list;
  }
  function unit(t, n) { var w = wrapOf(t), u = ((w && w.getAttribute('data-unit')) || t.getAttribute('data-unit') || 'sub-item|sub-items').split('|'); return n === 1 ? u[0] : u[1] || u[0]; }
  function countOf(t, it) { return (st(t).fn && it.seen !== it.below ? it.seen + ' of ' : '') + it.below + ' ' + unit(t, it.below); }
  function isOpen(s, it) { return s.fn ? !s.flip.has(it.id) : small.matches ? s.open.has(it.id) : !s.closed.has(it.id); }
  function turn(t, it) {
    var s = st(t), x = s.fn ? s.flip : small.matches ? s.open : s.closed;
    if (x.has(it.id)) x.delete(it.id); else x.add(it.id);
    if (!s.fn) save(s);
  }

  function nameCell(t, it) {
    var c = it.tr.cells[0], line = c.firstElementChild, n, slot, b, e;
    if (!line || !line.classList.contains('sn-tree__line')) {
      n = make('span', 'sn-tree__name'); e = make('span', 'sn-tree__label'); while (c.firstChild) e.appendChild(c.firstChild); n.appendChild(e);
      each(e.querySelectorAll(':scope > .sn-data-table__more'), function (m) { n.appendChild(m); });   /* SongNodes.tableFit's More stays after the name */
      line = make('span', 'sn-tree__line'); line.appendChild(make('span', 'sn-tree__slot')); line.appendChild(n); c.appendChild(line);
    }
    slot = line.firstElementChild; n = slot.nextElementSibling; b = slot.firstElementChild;
    if (it.kids.length && !b) {
      b = make('button', 'sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-tree__toggle'); b.type = 'button'; b.innerHTML = icon('chevron-right');
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var now = items(t).filter(function (x) { return x.tr === it.tr; })[0];
        if (now) { turn(t, now); draw(t); }
      });
      slot.appendChild(b);
    } else if (!it.kids.length && b) b.remove();
    e = n.querySelector(':scope > .sn-tree__path');
    if (it.up) { if (!e) { e = make('span', 'sn-tree__path'); e.setAttribute('aria-hidden', 'true'); n.insertBefore(e, n.firstChild); } text(e, it.up.id + ' ›'); } else if (e) e.remove();
    e = n.querySelector(':scope > .sn-tree__count');
    if (it.kids.length) { if (!e) { e = make('span', 'sn-tree__count'); n.insertBefore(e, n.querySelector(':scope > .sn-data-table__more')); } text(e, countOf(t, it)); } else if (e) e.remove();
    e = n.querySelector(':scope > .sn-tree__of');
    if (it.up) { if (!e) { e = make('span', 'sn-sr sn-tree__of'); n.appendChild(e); } text(e, ', ' + unit(t, 1) + ' of ' + it.up.name); } else if (e) e.remove();
    if (c.tagName === 'TH') set(c, 'scope', it.kids.length && !it.lv ? 'rowgroup' : 'row');
    set(it.tr, 'data-level', it.lv);
  }

  function match(t, list) {
    var s = st(t), hits = 0;
    list.forEach(function (it) { it.on = it.hit = !s.fn || !!s.fn(it.tr); if (it.hit) hits++; });
    list.forEach(function (it) { if (it.hit) for (var p = it.up; p; p = p.up) p.on = true; });
    list.forEach(function (it) { if (it.on) for (var p = it.up; p; p = p.up) p.seen++; });
    return { shown: hits, total: list.length };
  }
  function order(t) {
    var s = st(t), list, tops, was, now = [];
    if (!s.cmp) return;
    function sorted(a) { return a.slice().sort(function (x, y) { return s.cmp(x.tr, y.tr); }); }
    function walk(a, out) { sorted(a).forEach(function (i) { out.push(i.tr); walk(i.kids, out); }); return out; }
    list = items(t); was = list.map(function (i) { return i.tr; });
    tops = sorted(list.filter(function (i) { return !i.up; }));
    walk(tops, now);
    if (now.every(function (tr, i) { return tr === was[i]; })) return;
    tops.forEach(function (top) {
      walk([top], []).forEach(function (tr) { var d = tr.nextElementSibling; top.body.appendChild(tr); if (d && ours(d)) top.body.appendChild(d); });
      t.insertBefore(top.body, t.tFoot || null);
    });
  }

  function draw(t) {
    var s = st(t), w = wrapOf(t), list, res;
    if (mo) seen(mo.takeRecords());
    due.delete(t);
    order(t); list = items(t); res = match(t, list);
    list.forEach(function (it) {
      nameCell(t, it);
      var b = it.tr.querySelector('.sn-tree__toggle'), off = !it.on, d = it.tr.nextElementSibling, p;
      for (p = it.up; p && !off; p = p.up) off = !isOpen(s, p);
      hide(it.tr, off);
      if (d && ours(d)) hide(d, off);
      if (b) {
        set(b, 'aria-expanded', isOpen(s, it)); set(b, 'aria-label', countOf(t, it) + ' of ' + it.name);
        set(b, 'aria-controls', it.kids.map(function (k) { return k.tr.id || (k.tr.id = 'sn-tree-row-' + (++uid)); }).join(' '));
        hide(b, !it.seen);
      }
      if (!it.lv) { hide(it.body, !it.on); if (it.body.classList.contains('sn-tree__group') !== !!it.kids.length) it.body.classList.toggle('sn-tree__group', !!it.kids.length); }
    });
    if (w) {
      set(w, 'data-view', s.view);
      each(w.querySelectorAll('.sn-seg[data-tree-view] > button[data-view]'), function (b) { set(b, 'aria-pressed', b.getAttribute('data-view') === s.view); });
      cards(t, w, list);
    }
    if (mo) mo.takeRecords();   /* our own writes never ask for another drawing */
    return res;
  }

  /* ---- the card view: built from the table's rows, so both views always hold the same data */
  function copy(from, into) {
    var c = from.cloneNode(true), was = from.querySelectorAll('button');
    each(c.querySelectorAll('button'), function (b, i) { b.addEventListener('click', function (ev) { ev.stopPropagation(); if (was[i]) was[i].click(); }); });   /* the row's own button does the work */
    each(c.querySelectorAll('.sn-tree__path, .sn-tree__count, .sn-tree__of, .sn-data-table__more, .sn-infotip, .sn-sugact__tip, .sn-ract-menu'), function (x) { x.remove(); });
    each(c.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
    each(c.querySelectorAll('[aria-describedby]'), function (x) { x.removeAttribute('aria-describedby'); });
    while (c.firstChild) into.appendChild(c.firstChild);
    return into;
  }
  function label(th) { if (th.getAttribute('data-label')) return th.getAttribute('data-label'); var c = th.cloneNode(true); each(c.querySelectorAll('button, .sn-sr, .sn-tooltip, .sn-infotip, svg'), function (x) { if (x.tagName === 'BUTTON') x.replaceWith(document.createTextNode(words(x))); else x.remove(); }); return words(c); }
  function fill(box, t, it) {
    var ths = t.tHead.rows[t.tHead.rows.length - 1].cells, dl = make('dl', 'sn-tree-card__fields'), acts = make('div', 'sn-tree-card__acts');
    each(ths, function (th, i) {
      var k = th.getAttribute('data-card'), c = it.tr.cells[i], g, v;
      if (!i || !k || !c) return;
      if (k === 'act') { copy(c, acts); return; }
      if (it.lv && k !== '2') return;
      v = copy(c, make('dd')); if (!words(v) && !v.children.length) { if (it.lv) return; v.textContent = '–'; }
      g = make('div'); g.appendChild(make('dt', '', label(th))); g.appendChild(v); dl.appendChild(g);
    });
    if (dl.children.length) box.appendChild(dl);
    if (acts.children.length) box.appendChild(acts);
  }
  function sublist(t, it) {
    var ul = make('ul', 'sn-tree-card__list');
    it.kids.forEach(function (k) {
      if (!k.on) return;
      var li = make('li'); li.appendChild(copy(k.tr.cells[0].querySelector('.sn-tree__name'), make('div', 'sn-tree-card__name')));
      fill(li, t, k); if (k.seen) li.appendChild(sublist(t, k)); ul.appendChild(li);
    });
    return ul;
  }
  function cards(t, w, list) {
    var s = st(t), box = w.querySelector(':scope > .sn-tree-cards'), at = -1, sel = 'button, a[href]', phone = small.matches;
    if (!phone && s.view !== 'cards') { if (box) box.remove(); return; }
    if (!box) { box = make('div', 'sn-tree-cards'); w.appendChild(box); }
    if (box.contains(document.activeElement)) at = Array.prototype.indexOf.call(box.querySelectorAll(sel), document.activeElement);
    box.textContent = '';
    list.forEach(function (it) {
      if (it.lv || !it.on) return;
      var a = make('article', 'sn-card sn-tree-card' + (it.kids.length ? ' sn-tree-card--group' : '')), hd = make('div', 'sn-tree-card__head'), h = make('h3', 'sn-tree-card__title'), b, ul;
      copy(it.tr.cells[0].querySelector('.sn-tree__name'), h); hd.appendChild(h); a.appendChild(hd);
      if (it.kids.length && !(phone && it.seen)) hd.appendChild(make('span', 'sn-tree__count', countOf(t, it)));
      fill(a, t, it);
      if (it.seen) {
        ul = sublist(t, it); ul.id = 'sn-tree-list-' + (++uid); ul.hidden = !isOpen(s, it);
        b = make('button', phone ? 'sn-tree-card__more' : 'sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-tree__toggle'); b.type = 'button';
        if (phone) b.appendChild(make('span', '', countOf(t, it)));
        b.insertAdjacentHTML('beforeend', icon('chevron-right'));
        b.setAttribute('aria-label', countOf(t, it) + ' of ' + it.name); b.setAttribute('aria-expanded', !ul.hidden); b.setAttribute('aria-controls', ul.id);
        b.addEventListener('click', function () { turn(t, it); draw(t); });
        if (phone) a.appendChild(b); else hd.insertBefore(b, h);
        a.appendChild(ul);
      }
      box.appendChild(a);
    });
    at = at >= 0 && box.querySelectorAll(sel)[at]; if (at) at.focus({ preventScroll: true });
  }

  function filter(t, fn) { var s = st(t); s.fn = fn || null; s.flip.clear(); return draw(t); }
  function sort(t, cmp) { st(t).cmp = cmp || null; draw(t); }
  function all(t, open) {
    var s = st(t), ids = items(t).filter(function (i) { return i.kids.length; }).map(function (i) { return i.id; });
    if (s.fn) s.flip = new Set(open ? [] : ids);
    else { if (small.matches) s.open = new Set(open ? ids : []); else s.closed = new Set(open ? [] : ids); save(s); }
    draw(t);
  }
  function view(t, name) {
    var s = st(t);
    if (name && name !== s.view) {
      s.view = name === 'cards' ? 'cards' : 'table'; save(s); draw(t);
      if (s.view === 'table' && S.tableFit && t.classList.contains('sn-table--fit')) S.tableFit.fit(t);
    }
    return small.matches ? 'cards' : s.view;
  }

  function fitted(n) { return n.nodeType === 1 && n.matches('.sn-data-table__more, .sn-data-table__detail'); }   /* SongNodes.tableFit's own rows and buttons */
  function seen(recs) {
    recs.forEach(function (r) {
      var e = r.target.nodeType === 1 ? r.target : r.target.parentElement, t = e && e.closest(T_SEL);
      if (t) { if (!e.closest('.sn-data-table__detail') && !(r.type === 'childList' && Array.from(r.addedNodes).concat(Array.from(r.removedNodes)).every(fitted))) due.add(t); return; }
      each(r.addedNodes, function (x) { if (x.nodeType !== 1) return; if (x.matches(T_SEL)) due.add(x); each(x.querySelectorAll(T_SEL), function (y) { due.add(y); }); });
    });
    if (due.size && !raf) raf = requestAnimationFrame(run);
  }
  function run() { raf = 0; Array.from(due).forEach(function (t) { due.delete(t); if (t.isConnected) draw(t); }); }
  function every() { each(document.querySelectorAll(T_SEL), draw); }
  function start() {
    mo = new MutationObserver(seen);
    mo.observe(document.body, { childList: true, characterData: true, subtree: true });
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-tree-act], .sn-seg[data-tree-view] > button[data-view]'), w = b && b.closest('.sn-treeview'), t = w && w.querySelector(T_SEL);
      if (!t) return;
      if (b.getAttribute('data-tree-act')) all(t, b.getAttribute('data-tree-act') === 'expand'); else view(t, b.getAttribute('data-view'));
    });
    if (small.addEventListener) small.addEventListener('change', every);
    every();
  }

  S.tree = { version: '1.0.0', draw: draw, filter: filter, sort: sort, all: all, view: view };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
