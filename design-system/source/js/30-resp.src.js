
(function () {
  'use strict';
  var S = window.SongNodes = window.SongNodes || {};

  function Q() { return S.save || null; }
  function lim() {
    var a = (Q() && Q().limits) || {}, b = (S.live && S.live.limits) || {};
    return { TRIES: a.TRIES || b.TRIES || 5, TRY_TIMEOUT: a.TRY_TIMEOUT || b.TRY_TIMEOUT || 10000, BACKOFF: a.BACKOFF || b.BACKOFF || 1000, BACKOFF_CAP: a.BACKOFF_CAP || b.BACKOFF_CAP || 16000 };
  }
  var LV = (S.live && S.live.limits) || {};
  var BUDGET = { ACK: 100, EVENT: 200, MARK_AFTER: LV.PENDING_AFTER || 1000, SAVED_MS: LV.MARK_MS || 4000, UNDO_MS: LV.FAILED_MS || 8000, RESEND: 30000, KEPT_GROUP: 400, TYPING: 150, CLS: 0.1, MAX_SK: 12, COUNT_AFTER: 10000 };
  var stats = { edits: 0, written: 0, putBack: 0, kept: 0, refused: 0, lazy: 0, lazySeen: 0, lazyIdle: 0, cls: 0, worstEvent: 0, unkept: 0 };
  var hooks = { change: [], fail: [], written: [] };
  function emit(k, x) { (hooks[k] || []).forEach(function (f) { try { f(x); } catch (e) {  } }); }
  function on(k, f) { if (hooks[k]) hooks[k].push(f); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function icon(name) { var h = el('span'); h.innerHTML = typeof S.icon === 'function' ? S.icon(name, { size: 16 }) : ''; return h.firstChild; }
  function btn(label, ic, fn, cls) { var b = el('button', cls || 'sn-btn sn-btn--sm'); b.type = 'button'; var i = ic ? icon(ic) : null; if (i) b.appendChild(i); b.appendChild(document.createTextNode(label)); b.addEventListener('click', fn); return b; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function say(text) {
    if (typeof S.say === 'function') { S.say(text); return; }
    var p = document.querySelector('.sn-lc-say');
    if (!p) { p = el('p', 'sn-lc-say sn-sr'); p.setAttribute('aria-live', 'polite'); document.body.appendChild(p); }
    p.textContent = ''; setTimeout(function () { p.textContent = text; }, 30);
  }
  function store(key, val) {
    try { if (val === undefined) { var s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return val === undefined ? null : false; }
  }
  if (window.PerformanceObserver) {
    try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (!e.hadRecentInput) stats.cls += e.value; }); }).observe({ type: 'layout-shift', buffered: true }); } catch (e) {  }
    try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (e.duration > stats.worstEvent) stats.worstEvent = e.duration; }); }).observe({ type: 'event', durationThreshold: 16, buffered: true }); } catch (e) {  }
  }
  var PAGE = (location.pathname.split('/').filter(function (x) { return x; }).pop() || 'home').replace(/\.html?$/i, '');
  var opts = { page: PAGE, fmt: null, mount: null, sheet: null, layout: null, notice: null, onClose: null };
  function debounce(fn, ms) { var t = 0; return function () { var a = arguments, me = this; clearTimeout(t); t = setTimeout(function () { fn.apply(me, a); }, ms == null ? BUDGET.TYPING : ms); }; }
  function stale(slot, onOff) {
    if (!slot) return; slot.classList.toggle('sn-stale', !!onOff);
    var m = slot.querySelector(':scope > .sn-stale__mark');
    if (onOff) { slot.setAttribute('aria-busy', 'true'); if (!m) { m = el('span', 'sn-stale__mark', 'Stale'); slot.insertBefore(m, slot.firstChild); } }
    else { slot.removeAttribute('aria-busy'); if (m) m.remove(); }
  }

  function bar(spec) {
    var b = el('span', 'sn-skel sn-skeleton__bar'), m = /w([123])/.exec(spec || '');
    if (m) b.setAttribute('data-w', m[1]); if (/\bend\b/.test(spec || '')) b.setAttribute('data-end', ''); if (/\blg\b/.test(spec || '')) b.setAttribute('data-lg', '');
    return b;
  }
  function cell(spec) {
    if (!/\btwo\b/.test(spec || '')) return bar(spec);
    var w = el('span', 'sn-skeleton__lines'); w.appendChild(bar(spec)); w.appendChild(bar('w1')); return w;
  }
  function skeleton(slot, o) {
    o = o || {};
    var isBody = slot.tagName === 'TBODY', shape = o.shape || (isBody ? 'rows' : 'lines'), mem = store('sn-skel:' + opts.page) || {}, was = (o.remember && mem[o.remember]) || {};
    if (typeof was === 'number') was = { n: was };
    var n = Math.max(1, Math.min(BUDGET.MAX_SK, was.n || o.n || (shape === 'chart' ? 1 : 4)));
    var h = o.height || was.h || 0, made = [], sentence = o.say || 'Loading', slowT = 0;
    function add(e) { made.push(e); slot.appendChild(e); return e; }
    slot.classList.add('sn-skeleton'); slot.setAttribute('aria-busy', 'true');
    if (h) slot.style.setProperty('--sn-skeleton-h', Math.round(h) + 'px');
    var sayP = el('p', 'sn-skeleton__say', sentence); sayP.setAttribute('role', 'status');
    if (o.slow) slot.setAttribute('data-slow', ''); else slowT = setTimeout(function () { slot.setAttribute('data-slow', ''); }, BUDGET.MARK_AFTER);
    if (shape === 'rows' && isBody) {
      var cols = o.cols || ['w3', 'w2', 'w1 end'], r0 = el('tr', 'sn-skeleton__sayrow'), c0 = el('td'); c0.colSpan = cols.length; c0.appendChild(sayP); r0.appendChild(c0); add(r0);
      for (var i = 1; i < n; i++) { var tr = el('tr', 'sn-skeleton__row sn-data-table__skel');    tr.setAttribute('aria-hidden', 'true'); cols.forEach(function (c) { var td = el('td'); if (/\bend\b/.test(c)) td.className = 'num'; td.appendChild(cell(c)); tr.appendChild(td); }); add(tr); }
    } else {
      add(sayP);
      for (var k = 0; k < n; k++) {
        if (shape === 'tiles') {
          var t = el('div', 'sn-figure-tile sn-figure-tile--skeleton'), lab = o.labels && o.labels[k];
          if (slot.getAttribute('role') === 'list') t.setAttribute('role', 'listitem');
          var fig = el('span', 'sn-skel'); fig.setAttribute('aria-hidden', 'true'); t.appendChild(fig);
          if (lab) t.appendChild(el('span', 'sn-figure-tile__label', lab)); else t.appendChild(bar('w2'));
          var dl = bar('w3'); dl.setAttribute('aria-hidden', 'true'); t.appendChild(dl); add(t);
        }
        else if (shape === 'cards') { var c = el('div', 'sn-skeleton__card'); c.setAttribute('aria-hidden', 'true'); c.appendChild(bar('w1')); c.appendChild(bar('lg w2')); c.appendChild(bar('w3')); add(c); }
        else if (shape === 'chart') { var ch = el('div', 'sn-skeleton__chart'); ch.setAttribute('aria-hidden', 'true'); add(ch); }
        else { var ln = bar(['w3', '', 'w2', 'w3'][k % 4]); ln.setAttribute('aria-hidden', 'true'); add(ln); }
      }
      if (shape === 'lines') slot.classList.add('sn-skeleton--lines'); else if (shape === 'tiles' || shape === 'cards') slot.classList.add('sn-skeleton--grid');
    }
    function clear() { clearTimeout(slowT); made.forEach(function (e) { e.remove(); }); made = []; slot.classList.remove('sn-skeleton', 'sn-skeleton--lines', 'sn-skeleton--grid'); slot.removeAttribute('aria-busy'); slot.removeAttribute('data-slow'); slot.style.removeProperty('--sn-skeleton-h'); }
    return {
      el: slot, say: function (t) { sayP.textContent = t; },
      fill: function (content, count) {
        clear();
        if (typeof content === 'function') content(slot); else if (typeof content === 'string') slot.insertAdjacentHTML('beforeend', content); else if (content) slot.appendChild(content);
        if (o.remember) {
          var first = shape === 'chart' || shape === 'lines' ? slot : slot.firstElementChild, keepIt = {};
          if (typeof count === 'number') keepIt.n = count; else if (was.n) keepIt.n = was.n;
          if (first && shape !== 'rows' && shape !== 'lines') keepIt.h = Math.round(first.getBoundingClientRect().height);
          mem = store('sn-skel:' + opts.page) || {}; mem[o.remember] = keepIt; store('sn-skel:' + opts.page, mem);
        }
        if (o.ready) say(o.ready);
        focusKick();
      },
      fail: function (text, retry) {
        var cs = getComputedStyle(slot), hh = slot.getBoundingClientRect().height - (isBody ? 0 : (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0)); clear();
        var f = el('div', 'sn-skeleton__failed'), m = el('p', 'sn-inline-message sn-inline-message--boxed'); f.style.minHeight = Math.round(hh) + 'px';
        m.setAttribute('data-status', 'warn'); m.setAttribute('role', 'alert'); m.appendChild(el('span', null, (text || 'This could not be loaded') + ' '));
        if (retry) m.appendChild(btn('Try again', 'refresh-cw', function () { (f.closest('tr') || f).remove(); retry(); }, 'sn-btn sn-btn--sm sn-inline-message__action'));
        f.appendChild(m);
        if (isBody) { var tr = el('tr', 'sn-skeleton__sayrow'), td = el('td'); td.colSpan = (o.cols || [1, 2, 3]).length; td.appendChild(f); tr.appendChild(td); slot.appendChild(tr); } else slot.appendChild(f);
      }
    };
  }

  var lazies = [], io = null, idleArmed = false;
  function runLazy(L, why) {
    if (L.p) return L.p;
    if (io) io.unobserve(L.slot);
    stats.lazy += 1; if (why === 'seen') stats.lazySeen += 1; else if (why === 'idle') stats.lazyIdle += 1;
    L.p = Promise.resolve().then(function () { return L.build(L.slot); }).then(function (v) { L.sk.fill(typeof v === 'function' || typeof v === 'string' || (v && v.nodeType) ? v : null); L.done = true; },
      function (err) { L.sk.fail((L.o.failed || 'This section could not be drawn.'), function () { L.p = null; L.sk = skeleton(L.slot, L.o); runLazy(L, 'retry'); }); emit('fail', { area: 'lazy', name: L.o.say, error: err }); });
    return L.p;
  }
  function idle() {
    var next = lazies.filter(function (L) { return !L.p; })[0]; if (!next) { idleArmed = false; return; }
    var go = function () { runLazy(next, 'idle').then(function () { setTimeout(idle, 0); }); };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 2000 }); else setTimeout(go, 200);
  }
  function lazy(slot, build, o) {
    o = o || {};
    var L = { slot: slot, build: build, o: o, sk: skeleton(slot, o), p: null, done: false }; lazies.push(L);
    if (!io && window.IntersectionObserver) io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { var m = lazies.filter(function (x) { return x.slot === e.target; })[0]; if (m) runLazy(m, 'seen'); } }); }, { rootMargin: (o.margin || '100%') + ' 0px' });
    if (io) io.observe(slot); else runLazy(L, 'now');
    if (!idleArmed) { idleArmed = true; var arm = function () { setTimeout(idle, 300); }; if (document.readyState === 'complete') arm(); else window.addEventListener('load', arm, { once: true }); }
    return { build: function () { return runLazy(L, 'asked'); } };
  }
  function buildAll() { return Promise.all(lazies.map(function (L) { return runLazy(L, 'all'); })); }
  window.addEventListener('beforeprint', function () { buildAll(); });

  var kinds = {}, rows = [], latest = {}, seq = 0, unkept = false, sheet = null, sheetMade = false, countBtn = null, timer = 0;
  var WORD = { sending: ['Sending', 'info'], waiting: ['Waiting', 'idle'], notsaved: ['Not saved', 'warn'], refused: ['Not applied', 'bad'], superseded: ['Superseded', 'warn'], written: ['Saved', 'ok'] };
  var NEEDS = { notsaved: 1, refused: 1, superseded: 1 };
  var UNKEPT = 'These changes could not be kept on this device. Keep this page open until they are saved.';
  function kind(name, h) { kinds[name] = h; }
  function key() { return 'sn-outbox:' + opts.page; }
  function keep() {
    var ok = store(key(), rows.filter(function (r) { return r.state !== 'written' && r.state !== 'discarded'; }).map(function (r) { var c = {}; for (var k in r) if (k.charAt(0) !== '_') c[k] = r[k]; if (c.state === 'sending') c.state = 'waiting'; return c; }));
    if (ok === false && !unkept) { unkept = true; stats.unkept += 1; say(UNKEPT); window.addEventListener('beforeunload', guard); emit('fail', { area: 'storage', name: 'outbox', why: 'unkept' }); }
    if (ok !== false && unkept) { unkept = false; window.removeEventListener('beforeunload', guard); }
    paint(); emit('change', count());
  }
  function guard(e) { if (rows.some(function (r) { return r.state !== 'written'; })) { e.preventDefault(); e.returnValue = ''; } }
  function count() { var c = { waiting: 0, needs: 0, total: 0 }; rows.forEach(function (r) { if (r.state === 'written' || r.state === 'discarded') return; c.total += 1; if (NEEDS[r.state]) c.needs += 1; else c.waiting += 1; }); return c; }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(t) { if (opts.fmt) return opts.fmt(new Date(t)); if (S.format && S.format.dateTime) return S.format.dateTime(new Date(t)); var d = new Date(t);
    return d.getDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getFullYear() + ', ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  function hhmm(t) { if (S.format && S.format.time) return S.format.time(new Date(t)); var d = new Date(t); return p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  function txt(r, which) { var v = r[which + 'Text']; return v != null ? String(v) : String(r[which]); }
  function show(r, value) { var h = kinds[r.kind]; if (h && h.show) try { h.show(r, value); } catch (e) { emit('fail', { area: 'show', name: r.what, error: e }); } }
  function target(r) { var h = kinds[r.kind]; try { return (h && h.find && h.find(r)) || null; } catch (e) { return null; } }

  function mark(r, state, words, withButtons) {
    var t = target(r); if (!t) return;
    var inCell = t.closest && t.closest('td'), host = inCell || t.parentNode, m = host.querySelector(':scope > .sn-save-mark');
    t.removeAttribute('data-save');
    if (!state) { if (m) m.remove(); t.removeAttribute('title'); return; }
    if (!m) { m = el('span', 'sn-save-mark'); if (inCell) host.appendChild(m); else t.insertAdjacentElement('afterend', m); }
    m.setAttribute('data-state', state); m.setAttribute('role', state === 'back' ? 'alert' : 'status'); m.textContent = '';
    var ic = state === 'saved' ? icon('check') : state === 'back' ? icon('triangle-alert') : state === 'waiting' ? icon('clock') : null; if (ic) m.appendChild(ic);
    m.appendChild(el('span', 'sn-save-mark__words', words)); t.title = words;
    if (state === 'saving' || state === 'waiting') t.setAttribute('data-save', 'pending');
    if (state === 'back') { t.setAttribute('data-save', 'back'); if (withButtons) { var a = el('span', 'sn-save-mark__acts'); a.appendChild(btn('Try again', 'refresh-cw', function () { retry(r.id); })); a.appendChild(btn('Discard', null, function () { discard(r.id); }, 'sn-btn sn-btn--sm sn-btn--quiet')); m.appendChild(a); } }
  }
  function isLatest(r) { return latest[r.kind + '|' + r.key] === r.id; }

  var chain = Promise.resolve();
  function oneTry(r, n) {
    var h = kinds[r.kind], T = lim().TRIES; if (!h || !h.send) return Promise.reject({ refused: true, reason: 'this page cannot send this kind of change' });
    r.tries = n; if (n > 1 && r._marked) mark(r, 'saving', 'Saving · try ' + n + ' of ' + T);
    return Promise.resolve().then(function () { return h.send(r, { attempt: n, id: r.job || r.id }); }).then(null, function (x) { throw x || {}; });
  }
  function attempt(r, n) {
    var L = lim();
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { rej({ unanswered: true }); }, L.TRY_TIMEOUT);
      oneTry(r, n).then(function (v) { clearTimeout(t); res(v); }, function (x) { clearTimeout(t); rej(x); });
    }).then(null, function (err) {
      if (err.refused || err.offline || away() || n >= L.TRIES) throw err;
      var d = Math.min(L.BACKOFF_CAP, L.BACKOFF * Math.pow(2, n - 1)); return wait(d / 2 + Math.random() * d / 2).then(function () { return attempt(r, n + 1); });
    });
  }
  function away() { try { return navigator.onLine === false; } catch (e) { return false; } }
  function waitingWords(r) { return 'Waiting to be sent · since ' + hhmm(r.at); }
  function backWords(r, refused) { return refused ? 'Not applied' + (r.why ? ': ' + r.why : '') + '. Put back to ' + txt(r, 'from') : 'Not saved: put back to ' + txt(r, 'from') + '. You entered ' + txt(r, 'to'); }
  function send(r) {
    r.state = 'sending'; r.why = ''; keep();
    clearTimeout(r._t); r._marked = false;
    r._t = setTimeout(function () { if (r.state === 'sending' && isLatest(r) && !r.quiet) { r._marked = true; mark(r, 'saving', r.tries > 1 ? 'Saving · try ' + r.tries + ' of ' + lim().TRIES : 'Saving'); } }, BUDGET.MARK_AFTER);
    var p, q = Q();
    if (q && typeof q.save === 'function') { var job = q.save({ key: r.kind + '|' + r.key, uid: r.job || r.id, label: r.what, quiet: true, run: function (ctx) { return oneTry(r, (ctx && ctx.attempt) || 1); } }); p = job && job.done ? job.done : Promise.resolve(job); }
    else { var own = function () { return attempt(r, 1); }; p = chain.then(own, own); chain = p.then(null, function () {  }); }
    return p.then(function () {
      clearTimeout(r._t); r.state = 'written'; stats.written += 1;
      if (isLatest(r)) { if ((r._marked || r._was) && !r.quiet) { mark(r, 'saved', 'Saved'); setTimeout(function () { if (isLatest(r) && r.state === 'written') mark(r, null); }, BUDGET.SAVED_MS); } else mark(r, null); }
      keep(); emit('written', r); if (!r.quiet) { say(r.what + ' saved'); if (r._was) keptSaved(r); }
      setTimeout(function () { rows = rows.filter(function (x) { return x !== r; }); paint(); }, sheet ? BUDGET.SAVED_MS : 0);
    }, function (err) {
      clearTimeout(r._t); err = err || {};
      if (err.offline || away() || (r.keep && !err.refused)) {
        r.state = 'waiting'; r._was = true; r.away = away() ? 'offline' : 'unreachable'; stats.kept += 1; if (isLatest(r) && !r.quiet) mark(r, 'waiting', waitingWords(r)); keep(); arm(); return;
      }
      if (!isLatest(r)) rows.forEach(function (x) { if (x !== r && x.kind === r.kind && x.key === r.key && x.at >= r.at && x.from === r.to) { x.from = r.from; x.fromText = r.fromText; } });
      r.state = err.refused ? (err.superseded ? 'superseded' : 'refused') : 'notsaved'; r.why = err.reason || '';
      if (err.refused) stats.refused += 1; stats.putBack += 1;
      if (isLatest(r)) { show(r, r.from); mark(r, 'back', backWords(r, err.refused), true); }
      keep(); emit('fail', { area: 'edit', name: r.what, why: r.state, error: err });
      say(r.what + ' ' + (err.refused ? 'not applied' : 'not saved') + ': put back to ' + txt(r, 'from') + '. Your change is kept under Changes waiting.');
    });
  }

  var keptDone = [], keptT = 0;
  function keptSaved(r) {
    keptDone.push(r); clearTimeout(keptT);
    keptT = setTimeout(function () {
      var done = keptDone, n = done.length; keptDone = []; if (!n) return;
      var why = done.every(function (x) { return x.away === 'offline'; }) ? 'kept while offline' : 'kept while SongNodes could not be reached';
      var text = n === 1 ? done[0].what + ' saved, ' + why : n + ' changes saved that were ' + why, q = Q();
      if (q && typeof q.toast === 'function') q.toast(text); else if (typeof S.toast === 'function') S.toast({ text: text }); else say(text);
    }, BUDGET.KEPT_GROUP);
  }
  function arm() { clearTimeout(timer); if (rows.some(function (r) { return r.state === 'waiting'; })) timer = setTimeout(flush, BUDGET.RESEND); }
  function flush() { clearTimeout(timer); rows.filter(function (r) { return r.state === 'waiting'; }).sort(function (a, b) { return a.at - b.at; }).forEach(function (r) { send(r); }); }
  function edit(o) {
    if (o.from === o.to) return null;
    if (S.live && S.live.noteOwn) S.live.noteOwn(o.key);
    var r = { id: Date.now().toString(36) + '-' + (++seq), kind: o.kind, key: String(o.key), what: o.what || 'The change', from: o.from, to: o.to, fromText: o.fromText, toText: o.toText, at: Date.now(), payload: o.payload, job: null, keep: !!o.keep, quiet: !!o.quiet, state: 'sending', tries: 0, why: '' };
    rows.filter(function (x) { return x.kind === r.kind && x.key === r.key && x.state === 'waiting'; }).forEach(function (x) {
      r.from = x.from; r.fromText = x.fromText; clearTimeout(x._t); rows = rows.filter(function (y) { return y !== x; }); });
    r.job = r.id; latest[r.kind + '|' + r.key] = r.id; rows.push(r); stats.edits += 1;
    show(r, r.to); mark(r, null);
    send(r); return r;
  }
  function find(id) { return rows.filter(function (r) { return r.id === id; })[0]; }
  function retry(id) { var r = find(id); if (!r || r.state === 'sending' || r.state === 'written') return; if (isLatest(r)) { show(r, r.to); mark(r, null); } send(r); }
  function discard(id) {
    var r = find(id); if (!r || r.state === 'sending' || r.state === 'discarded') return;
    if (!sheet) open();
    var was = r.state; r.state = 'discarded'; if (isLatest(r)) { show(r, r.from); mark(r, null); }
    r._undo = function () { clearTimeout(r._d); r.state = was; if (isLatest(r) && was === 'waiting') { show(r, r.to); mark(r, 'waiting', waitingWords(r)); } keep(); };
    r._d = setTimeout(function () { rows = rows.filter(function (x) { return x !== r; }); keep(); }, BUDGET.UNDO_MS);
    paint(); emit('change', count());
  }

  function countWords(c) { var w = function (n, s) { return n + ' change' + (n === 1 ? '' : 's') + ' ' + s; };
    return c.needs && c.waiting ? c.waiting + ' waiting, ' + c.needs + ' not saved' : c.needs ? w(c.needs, 'not saved') : w(c.waiting, 'waiting'); }
  function notice() {
    var host = opts.notice, m = host && host.querySelector('.sn-outbox__unkept');
    if (!host) return;
    if (!unkept) { if (m) m.remove(); return; }
    if (!m) { m = el('p', 'sn-inline-message sn-inline-message--boxed sn-outbox__unkept', UNKEPT); m.setAttribute('data-status', 'warn'); m.setAttribute('role', 'alert'); host.appendChild(m); }
  }
  function paint() {
    var c = count(), host = opts.mount || null;
    if (host) {
      if (!c.total) { if (countBtn) { countBtn.remove(); countBtn = null; } }
      else { if (!countBtn || !countBtn.isConnected) { countBtn = el('button', 'sn-btn sn-btn--sm sn-btn--quiet sn-outbox__count'); countBtn.type = 'button'; countBtn.setAttribute('aria-haspopup', 'dialog'); countBtn.addEventListener('click', open); host.appendChild(countBtn); }
        var attn = c.needs > 0 || unkept, i = icon(attn ? 'triangle-alert' : 'upload');
        countBtn.textContent = ''; if (i) countBtn.appendChild(i); countBtn.appendChild(document.createTextNode(countWords(c) + (unkept ? ', not kept on this device' : '')));
        if (attn) countBtn.setAttribute('data-attn', ''); else countBtn.removeAttribute('data-attn'); }
    }
    notice();
    if (sheet) drawList();
  }
  function drawList() {
    var body = sheet.querySelector('.sn-side-sheet__body'); if (!body) return; body.textContent = '';
    var vis = rows.slice().sort(function (a, b) { return (NEEDS[b.state] ? 1 : 0) - (NEEDS[a.state] ? 1 : 0) || a.at - b.at; });
    if (unkept) { var u = el('p', 'sn-inline-message sn-inline-message--boxed', UNKEPT); u.setAttribute('data-status', 'warn'); u.setAttribute('role', 'alert'); body.appendChild(u); }
    if (!vis.length) { var e = el('p', 'sn-outbox__empty'), ei = icon('check'); if (ei) e.appendChild(ei); e.appendChild(el('span', null, 'Every change from this device is saved.')); body.appendChild(e); return; }
    body.appendChild(el('p', 'sn-outbox__lede', 'Changes made on this device that SongNodes has not saved yet. They stay here until they are saved or you discard them.'));
    var ul = el('ul', 'sn-outbox__list');
    vis.forEach(function (r) {
      var li = el('li', 'sn-outbox__row' + (r.state === 'discarded' ? ' sn-lc-gone' : '')), w = WORD[r.state] || ['Discarded', 'idle'], pill = el('span', 'sn-pill sn-status-pill', w[0]); li.setAttribute('data-state', r.state);
      pill.setAttribute('data-status', w[1]); li.appendChild(pill); li.appendChild(el('span', 'sn-outbox__what', r.what));
      li.appendChild(el('span', 'sn-outbox__val', txt(r, 'from') + ' to ' + txt(r, 'to')));
      if (r.why) li.appendChild(el('span', 'sn-outbox__why', r.why));
      li.appendChild(el('span', 'sn-outbox__when', fmt(r.at)));
      var a = el('div', 'sn-outbox__acts');
      if (r.state === 'discarded') a.appendChild(btn('Undo', 'undo-2', function () { if (r._undo) r._undo(); }));
      else if (NEEDS[r.state]) { a.appendChild(btn(r.state === 'superseded' ? 'Reapply' : 'Try again', 'refresh-cw', function () { retry(r.id); })); a.appendChild(btn('Discard', null, function () { discard(r.id); }, 'sn-btn sn-btn--sm sn-btn--quiet')); }
      else if (r.state === 'waiting') { a.appendChild(btn('Send now', 'upload', flush)); a.appendChild(btn('Discard', null, function () { discard(r.id); }, 'sn-btn sn-btn--sm sn-btn--quiet')); }
      if (a.children.length) li.appendChild(a); ul.appendChild(li);
    });
    body.appendChild(ul);
  }
  var PHONE = window.matchMedia ? window.matchMedia('(max-width: 767.98px)') : { matches: false };
  function scrim() { var l = sheet && sheet.parentNode; return l && l.querySelector ? l.querySelector(':scope > .sn-side-sheet__scrim') : null; }
  function onKey(e) {
    if (!sheet) return;
    if (e.key === 'Escape' && (PHONE.matches || sheet.contains(document.activeElement))) { e.stopPropagation(); close(); return; }
    if (e.key === 'Tab' && PHONE.matches) {
      var f = sheet.querySelectorAll('button, [href], [tabindex="-1"]'), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
  function onScrim() { close(); }
  function open() {
    if (sheet) return;
    sheetMade = !opts.sheet;
    if (sheetMade) { sheet = el('aside', 'sn-side-sheet sn-side-sheet--overlay'); (opts.layout || document.querySelector('.sn-side-sheet__layout') || document.body).appendChild(sheet); }
    else { sheet = opts.sheet; sheet.textContent = ''; sheet.hidden = false; }
    sheet.classList.add('sn-outbox'); sheet.setAttribute('aria-labelledby', 'sn-outbox-title');
    var hd = el('span', 'sn-side-sheet__handle'); hd.setAttribute('aria-hidden', 'true'); sheet.appendChild(hd);
    var h = el('div', 'sn-side-sheet__head'), t = el('h2', 'sn-title title-s sn-side-sheet__title', 'Changes waiting'); t.id = 'sn-outbox-title'; t.tabIndex = -1; h.appendChild(t);
    var x = btn('', 'x', close, 'sn-btn sn-btn--icon sn-btn--quiet'); x.setAttribute('aria-label', 'Close changes waiting'); h.appendChild(x);
    sheet.appendChild(h); sheet.appendChild(el('div', 'sn-side-sheet__body'));
    if (PHONE.matches) { sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); var sc = scrim(); if (sc) { sc.hidden = false; sc.addEventListener('click', onScrim); } }
    document.addEventListener('keydown', onKey, true);
    drawList(); t.focus();
  }
  function close() {
    if (!sheet) return;
    var sc = scrim(); if (sc) { sc.hidden = true; sc.removeEventListener('click', onScrim); }
    sheet.classList.remove('sn-outbox'); sheet.removeAttribute('role'); sheet.removeAttribute('aria-modal');
    if (sheetMade) sheet.remove(); else { sheet.textContent = ''; sheet.hidden = true; }
    sheet = null; document.removeEventListener('keydown', onKey, true);
    rows = rows.filter(function (r) { return r.state !== 'written' && r.state !== 'discarded'; }); keep();
    if (typeof opts.onClose === 'function') try { opts.onClose(); } catch (e) { emit('fail', { area: 'outbox', name: 'onClose', error: e }); }
    if (countBtn) countBtn.focus();
  }
  function init(o) {
    o = o || {}; for (var k in o) opts[k] = o[k];
    var kept = store(key()) || []; rows = kept.filter(function (r) { return r && r.id && r.kind; }).concat(rows.filter(function (r) { return !kept.some(function (k2) { return k2.id === r.id; }); }));
    rows.forEach(function (r) { latest[r.kind + '|' + r.key] = r.id; });
    paint(); return count();
  }
  function resume() {
    var c = count(); if (!c.total) return c;
    rows.forEach(function (r) { if (!isLatest(r)) return; if (r.state === 'waiting') { show(r, r.to); if (!r.quiet) mark(r, 'waiting', waitingWords(r)); r._was = true; } else if (NEEDS[r.state]) mark(r, 'back', backWords(r, r.state !== 'notsaved'), true); });
    var words = 'Kept from earlier: ' + countWords(c), q = Q();
    if (!c.needs && q && typeof q.toast === 'function') q.toast(words); else say(words);
    flush(); return c;
  }

  var fstat = { restores: 0, moved: 0, worst: 0, fallback: 0, recorded: 0 }, focusKick = function () {};
  var FCI_SKIP = 'dialog, [role="dialog"], [aria-modal="true"], .sn-side-sheet, .sn-nav-drawer, [role="menu"], [popover]';
  var FCI_KEYS = { PageUp: 1, PageDown: 1, Home: 1, End: 1, ArrowUp: 1, ArrowDown: 1, ' ': 1, Spacebar: 1, Tab: 1 };
  var INTENT_MS = 1200, SETTLE_MS = 160, KEEP_VIEWS = 20;
  function motionOff() {
    if (S.live && typeof S.live.reduced === 'function') return S.live.reduced();
    var m = document.documentElement.getAttribute('data-motion'); if (m === 'full') return false;
    return m === 'reduce' || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function focusItem(o) {
    o = o || {};
    var de = document.documentElement, itemsSel = o.items || '[data-focus-item]', stuckSel = o.stuck || '[data-focus-stuck], .sn-app-header';
    var watch = o.root || document.body, view = String(o.view == null ? '' : o.view), KEY = 'sn-focus:' + (o.page || opts.page);
    function readMem() {
      var q = Q(), v;
      if (q && typeof q.settingValue === 'function') { try { v = JSON.parse(q.settingValue(KEY) || 'null'); } catch (e) { v = null; } } else v = store(KEY);
      return v && typeof v === 'object' ? v : {};
    }
    function writeMem(m) { var q = Q(); if (q && typeof q.setting === 'function') q.setting(KEY, JSON.stringify(m)); else store(KEY, m); }
    var mem = readMem();
    var target = null, intentAt = -1e9, settleT = 0, ready = false, ours = null, stuckH = 0, gap = 0, alive = true, ro = null, mo = null, prevRestore = null;
    function timed(fn) { return function () { if (!alive) return; var t0 = performance.now(); try { return fn.apply(this, arguments); } finally { var d = performance.now() - t0; if (d > fstat.worst) fstat.worst = d; } }; }
    function usable(e) { return !e.closest(FCI_SKIP) && e.getClientRects().length > 0; }
    function list() { return Array.prototype.filter.call(document.querySelectorAll(itemsSel), usable); }
    function idOf(e) { return e.getAttribute('data-focus-item') || ''; }
    function byId(id) { var all = document.querySelectorAll(itemsSel); for (var i = 0; i < all.length; i++) if (idOf(all[i]) === id && usable(all[i])) return all[i]; return null; }
    function stuckEls() { return typeof stuckSel === 'string' ? document.querySelectorAll(stuckSel) : (stuckSel && stuckSel.length != null ? stuckSel : stuckSel ? [stuckSel] : []); }
    function measure() {
      var h = 0;
      Array.prototype.forEach.call(stuckEls(), function (e) {
        var cs = getComputedStyle(e);
        if (cs.position === 'sticky') h = Math.max(h, (parseFloat(cs.top) || 0) + e.offsetHeight);
        else if (cs.position === 'fixed') { var r = e.getBoundingClientRect(); if (r.top <= 1) h = Math.max(h, r.bottom); }
      });
      stuckH = Math.round(h); de.style.setProperty('--sn-fci-stuck', stuckH + 'px');
      gap = parseFloat(getComputedStyle(de).getPropertyValue('--space-2')) || 0;
      var wide = PHONE.matches && list().some(function (e) { return e.getBoundingClientRect().width > window.innerWidth + 1; });
      de.classList.toggle('sn-fci-wide', wide);
      snapNow();
    }

    function snapNow() {
      if (o.snap === false) return;
      var all = list(), on = false;
      if (all.length && !motionOff()) { var pos = all[0].getBoundingClientRect().top + window.scrollY - (stuckH + gap), max = de.scrollHeight - window.innerHeight; on = max > 0 && max >= pos; }
      if (de.classList.contains('sn-fci-snap') !== on) de.classList.toggle('sn-fci-snap', on);
    }
    function line() { return stuckH + gap; }
    function here() {
      if (window.scrollY <= 0) return null;
      var L = line(), all = list(), i, r;
      for (i = 0; i < all.length; i++) { r = all[i].getBoundingClientRect(); if (r.bottom > L + 1) break; }
      if (!all.length) return null; if (i >= all.length) i = all.length - 1;
      r = all[i].getBoundingClientRect(); if (i === 0 && r.top > L + 1) return null;
      return { id: idOf(all[i]), off: Math.round((L - r.top) * 10) / 10, next: all.slice(i + 1, i + 6).map(idOf) };
    }
    function remember(rec) {
      mem = readMem();
      if (rec) { mem[view] = { id: rec.id, off: rec.off, next: rec.next, at: Date.now() }; fstat.recorded += 1; } else delete mem[view];
      Object.keys(mem).sort(function (a, b) { return (mem[b].at || 0) - (mem[a].at || 0); }).slice(KEEP_VIEWS).forEach(function (k) { delete mem[k]; });
      writeMem(mem);
    }
    function fallback() {
      var n = (target.next || []).filter(function (id) { return byId(id); })[0];
      fstat.fallback += 1; target = n ? { id: n, off: 0, next: [] } : null;
    }
    function place() {
      if (!target) return;
      var it = byId(target.id); if (!it) { if (ready) { fallback(); if (target) place(); else if (window.scrollY > 0) { ours = 0; window.scrollTo({ top: 0, left: window.scrollX, behavior: 'instant' }); } } return; }
      var want = line() - target.off, d = it.getBoundingClientRect().top - want; if (Math.abs(d) <= 0.5) return;
      var max = Math.max(0, de.scrollHeight - window.innerHeight), y = Math.max(0, Math.min(max, Math.round(window.scrollY + d)));
      ours = y; window.scrollTo({ top: y, left: window.scrollX, behavior: 'instant' }); fstat.restores += 1;
      if (y < max && y > 0) { var err = Math.abs(it.getBoundingClientRect().top - want); if (err > fstat.moved) fstat.moved = err; }
    }
    var kick = timed(function () { snapNow(); if (Date.now() - intentAt > INTENT_MS) place(); });
    var settle = timed(function () { clearTimeout(settleT); settleT = 0; var rec = here(); target = rec; remember(rec); });
    var onScroll = timed(function () {
      if (ours != null && Math.abs(window.scrollY - ours) <= 1) { ours = null; return; }
      ours = null;
      if (Date.now() - intentAt <= INTENT_MS) { target = null; clearTimeout(settleT); settleT = setTimeout(settle, SETTLE_MS); }
      else place();
    });
    function intent() { intentAt = Date.now(); }
    function onKey(e) { var t = e.target; if (FCI_KEYS[e.key] && !(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) && e.key !== 'Tab')) intent(); }
    function onPointer(e) { if (e.target === de || e.target === document.body) intent(); }
    var onResize = timed(function () { measure(); place(); });
    var onScrollEnd = function () { if (alive && settleT && Date.now() - intentAt <= INTENT_MS) settle(); };
    window.addEventListener('scroll', onScroll, { passive: true });
    if ('onscrollend' in window) window.addEventListener('scrollend', onScrollEnd);
    ['wheel', 'touchstart', 'touchmove'].forEach(function (k) { window.addEventListener(k, intent, { passive: true }); });
    window.addEventListener('keydown', onKey, true); window.addEventListener('pointerdown', onPointer, true); window.addEventListener('hashchange', intent);
    window.addEventListener('resize', onResize);
    if (window.ResizeObserver) { ro = new ResizeObserver(timed(function () { measure(); kick(); })); ro.observe(watch); Array.prototype.forEach.call(stuckEls(), function (e) { ro.observe(e); }); }
    if (window.MutationObserver) { mo = new MutationObserver(kick); mo.observe(watch, { childList: true, subtree: true }); }
    try { if ('scrollRestoration' in history) { prevRestore = history.scrollRestoration; history.scrollRestoration = 'manual'; } } catch (e) {  }
    measure();
    target = mem[view] ? { id: mem[view].id, off: +mem[view].off || 0, next: mem[view].next || [] } : null;
    focusKick = kick; place();
    return {
      view: timed(function (k) {
        var now = here(); if (now) remember(now); view = String(k == null ? '' : k); setTimeout(snapNow, 0);
        mem = readMem(); var m = mem[view]; target = m ? { id: m.id, off: +m.off || 0, next: m.next || [] } : now; place();
      }),
      ready: timed(function () { ready = true; measure(); place(); }),
      current: function () { return target ? { id: target.id, off: target.off } : null; },
      restore: timed(function () { measure(); place(); }),
      stop: function () {
        alive = false; window.removeEventListener('scroll', onScroll); window.removeEventListener('keydown', onKey, true); window.removeEventListener('pointerdown', onPointer, true);
        window.removeEventListener('hashchange', intent); window.removeEventListener('resize', onResize); window.removeEventListener('scrollend', onScrollEnd); clearTimeout(settleT); settleT = 0;
        ['wheel', 'touchstart', 'touchmove'].forEach(function (k) { window.removeEventListener(k, intent); });
        if (ro) ro.disconnect(); if (mo) mo.disconnect(); de.classList.remove('sn-fci-snap', 'sn-fci-wide'); de.style.removeProperty('--sn-fci-stuck'); focusKick = function () {};
        try { if (prevRestore) history.scrollRestoration = prevRestore; } catch (e) {  }
      }
    };
  }
  window.addEventListener('online', function () { if (rows.some(function (r) { return r.state === 'waiting'; })) flush(); });
  window.addEventListener('storage', function (e) { if (e.key === key() && !rows.some(function (r) { return r.state === 'sending'; })) init({}); });

  S.resp = { version: '1.1.0', source: 'LedgerSchedule LS_RESP', budget: BUDGET, skeleton: skeleton, lazy: lazy, buildAll: buildAll, stale: stale, debounce: debounce,
    kind: kind, edit: edit, on: on, focusItem: focusItem, focus: focusItem,
    stats: function () { var s = JSON.parse(JSON.stringify(stats)); s.cls = +s.cls.toFixed(3); s.worstEvent = Math.round(s.worstEvent);
      s.focus = { restores: fstat.restores, moved: +fstat.moved.toFixed(1), worst: Math.round(fstat.worst), fallback: fstat.fallback, recorded: fstat.recorded }; return s; },
    outbox: { init: init, resume: resume, flush: flush, list: function () { return rows.map(function (r) { var c = {}; for (var k in r) if (k.charAt(0) !== '_') c[k] = r[k]; return c; }); }, count: count, retry: retry, discard: discard, open: open, close: close } };
})();
