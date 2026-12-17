
window.SN_LIVE = (function () {
  'use strict';
  var DEF_TOAST = null, ICON = function () { return ''; };

  function lvDG(area, e, name, what) { try { var D = window.SongNodes && window.SongNodes.diag; if (D && D.report) { D.report(area, e, { name: name, what: what, level: 'warn' }); return true; } } catch (x) {  } return false; }
  var LIMIT = 12,
    MARK_MS = 4000,
    FAILED_MS = 8000,
    PENDING_AFTER = 1000,
    DONE_MS = 4000,
    TRIES = 5,
    TRY_TIMEOUT = 10000,
    BACKOFF = 1000, BACKOFF_CAP = 16000,
    GONE_HOLD = 4000,
    GONE_MIN = 1000,
    STALL_MS = 60000,
    WAVE_PERIOD = 1600,
    FADE_IN = 160, FADE_OUT = 120, MARK_OUT = 400,
    EASE = 'cubic-bezier(.2,0,.38,.9)';

  function reduced() { var m = document.documentElement.getAttribute('data-motion'); if (m === 'full') return false; return m === 'reduce' || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }

  function bump(e) { e._lcGen = (e._lcGen || 0) + 1; if (e._lcTimer) { clearTimeout(e._lcTimer); e._lcTimer = 0; } if (e._lcObs) { e._lcObs.disconnect(); e._lcObs = null; } return e._lcGen; }
  function live(e, g) { return e._lcGen === g && document.contains(e); }

  var inputWaiters = [];
  ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) {
    document.addEventListener(t, function () { var w = inputWaiters; inputWaiters = []; w.forEach(function (f) { f(); }); }, { capture: true, passive: true });
  });
  function inView(r) { return r.bottom > 0 && r.top < (window.innerHeight || 0) && r.right > 0 && r.left < (window.innerWidth || 0) && r.height > 0; }
  function onScreen(e) { return inView(e.getBoundingClientRect()); }

  function whenSeen(e, g, cb) {
    var seen = false, input = false, fire = function () { if (seen && input && live(e, g)) { seen = input = false; cb(); } };
    inputWaiters.push(function () { if (!live(e, g)) return; input = true; fire(); });
    if ('IntersectionObserver' in window) {
      var o = new IntersectionObserver(function (en) {
        if (!document.contains(e)) { o.disconnect(); return; }
        if (en[0].isIntersecting) { o.disconnect(); if (e._lcObs === o) e._lcObs = null; seen = true; fire(); }
      }, { threshold: 0 });
      e._lcObs = o; o.observe(e);
    } else { seen = true; fire(); }
  }

  function glideMs(d) { return d < 48 ? 150 : d < 400 ? 240 : 400; }

  function els(root) {
    return Array.prototype.filter.call(root.querySelectorAll('[data-key]'), function (e) {
      for (var p = e.parentElement; p && p !== root; p = p.parentElement) if (p.hasAttribute('data-key')) return false;
      return true;
    });
  }
  function byKey(root, key) { var all = els(root); for (var i = 0; i < all.length; i++) if (all[i].dataset.key === String(key)) return all[i]; return null; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function finish(root) {

    els(root).forEach(function (e) { if (e.getAnimations) e.getAnimations().forEach(function (a) { if (String(a.id).indexOf('sn-lc-') === 0) a.finish(); }); });
  }
  function snap(root) { var m = {}; els(root).forEach(function (e) { m[e.dataset.key] = { el: e, r: e.getBoundingClientRect() }; }); return m; }
  function anim(e, frames, ms, easing, id) {
    if (!e.animate) return null;
    var a = e.animate(frames, { duration: ms, easing: easing, fill: 'none' }); a.id = id; return a;
  }
  function done(a) { return new Promise(function (res) { if (!a) return res(); a.onfinish = a.oncancel = function () { res(); }; }); }
  function wait(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }

  function flip(root, mutate, opts) {
    opts = opts || {};
    finish(root);
    var before = snap(root);
    mutate();
    var after = snap(root);
    var moves = [], adds = [];
    Object.keys(after).forEach(function (k) {
      var a = after[k], b = before[k];
      if (!b) { if (inView(a.r)) adds.push(a.el); return; }
      var dx = b.r.left - a.r.left, dy = b.r.top - a.r.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      if (!inView(b.r) && !inView(a.r)) return;
      moves.push({ el: a.el, dx: dx, dy: dy });
    });
    var go = !opts.instant && !reduced() && moves.length + adds.length <= LIMIT;
    var list = [];
    if (go) {
      moves.forEach(function (m) {
        list.push(anim(m.el, [{ transform: 'translate(' + m.dx + 'px,' + m.dy + 'px)' }, { transform: 'none' }], glideMs(Math.sqrt(m.dx * m.dx + m.dy * m.dy)), EASE, 'sn-lc-move'));
      });
      adds.forEach(function (e) { list.push(anim(e, [{ opacity: 0 }, { opacity: 1 }], FADE_IN, 'ease-out', 'sn-lc-in')); });
    }
    return { moved: moves.map(function (m) { return m.el; }), added: adds, animated: go, finished: Promise.all(list.map(done)) };
  }

  function host(e) { return e.tagName === 'TR' ? (e.cells[0] || e) : e; }
  function dropTag(e) { var h = host(e), t = h.querySelector(':scope > .sn-lc-tag'); if (t) t.remove(); h.classList.remove('sn-lc-host'); }
  function clearMark(e) {
    if (!e) return;
    bump(e);
    e.classList.remove('sn-lc-remote', 'sn-lc-failed', 'sn-lc-pending', 'sn-lc-done', 'sn-lc-out');
    dropTag(e);
  }

  function mark(e, kind, words, ms, seen) {
    if (!e) return;
    clearMark(e);
    var g = e._lcGen;
    e.classList.add('sn-lc-' + kind);
    if (words) {
      var h = host(e); h.classList.add('sn-lc-host');
      var t = el('span', 'sn-lc-tag ' + kind, words); t.setAttribute('aria-hidden', 'true'); h.appendChild(t);
      e.title = words;
    }
    if (!ms) return;
    var fade = function () {
      if (!live(e, g)) return;
      if (reduced()) { clearMark(e); return; }
      e.classList.add('sn-lc-out'); e._lcTimer = setTimeout(function () { if (live(e, g)) clearMark(e); }, MARK_OUT);
    };
    var start = function () { e._lcTimer = setTimeout(fade, ms); };
    if (seen) whenSeen(e, g, start); else start();
  }

  var queue = [], qTimer = 0;
  function region() {
    var S = window.SongNodes; if (S && typeof S.sayRegion === 'function') return S.sayRegion();
    var r = document.querySelector('.sn-lc-say');
    if (!r) { r = el('p', 'sn-lc-say sn-sr'); r.setAttribute('aria-live', 'polite'); document.body.appendChild(r); }
    return r;
  }
  function say(text) {
    if (!text) return;
    queue.push(String(text).replace(/\.$/, '')); clearTimeout(qTimer);
    qTimer = setTimeout(function () {
      var r = region(), msg = queue.join('. ') + '.'; queue = [];
      r.textContent = '';
      requestAnimationFrame(function () { r.textContent = msg; });
    }, 400);
  }

  function toast(opts, msg, action) {
    var tf = opts.toast || DEF_TOAST; if (tf) { try { tf(msg, 'warn', action); return; } catch (e) { lvDG('render', e, 'toast', 'the page message failed, the stack toast is shown'); } }
    var stack = document.querySelector('.sn-lc-toasts');
    if (!stack) { stack = el('div', 'sn-lc-toasts'); stack.setAttribute('aria-live', 'polite'); document.body.appendChild(stack); }
    while (stack.children.length >= 3) stack.firstElementChild.remove();
    var t = el('div', 'sn-lc-toast'); t.setAttribute('role', 'alert');
    t.innerHTML = ICON('warning');
    t.appendChild(el('span', null, msg));
    if (action) {
      var b = el('button', 'sn-btn sn-btn--sm'); b.type = 'button';
      b.innerHTML = ICON('arrow-clockwise'); b.appendChild(document.createTextNode(action.label));
      b.addEventListener('click', function () { t.remove(); action.fn(); }); t.appendChild(b);
    }
    var x = el('button', 'sn-btn sn-btn--sm sn-lc-dismiss'); x.type = 'button'; x.setAttribute('aria-label', 'Dismiss'); x.title = 'Dismiss';
    x.innerHTML = ICON('x'); x.addEventListener('click', function () { t.remove(); }); t.appendChild(x);
    t.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') t.remove(); });
    stack.appendChild(t);
    var timer, held = false, arm = function () { clearTimeout(timer); timer = setTimeout(function () { if (!held) t.remove(); }, FAILED_MS); };
    t.addEventListener('mouseenter', function () { held = true; }); t.addEventListener('mouseleave', function () { held = false; arm(); });
    t.addEventListener('focusin', function () { held = true; }); t.addEventListener('focusout', function () { held = false; arm(); });
    arm();
  }

  function who(verb, by, at, on) { return verb + (on ? ' on ' + on : by ? ' by ' + by : '') + (at ? ' · ' + at : ''); }
  function summary(changes) {
    var by = {}, order = [];
    changes.forEach(function (c) { var k = (c.on ? c.on : (c.by || 'Another device')) + '\u0000' + (c.verb || 'Moved').toLowerCase(); if (!by[k]) { by[k] = 0; order.push(k); } by[k]++; });
    return order.map(function (k) { var p = k.split('\u0000'), n = by[k]; return p[1].charAt(0).toUpperCase() + p[1].slice(1) + ' ' + n + ' ' + (n === 1 ? 'item' : 'items') + ' (' + p[0] + ')'; }).join('. ');
  }

  var ownUntil = {};
  function noteOwn(key) { if (key == null || key === '') return; ownUntil[String(key)] = Date.now() + 60000; }
  function isOwn(key) { var t = ownUntil[String(key)]; return t != null && Date.now() < t; }
  function remote(root, mutate, changes, opts) {
    opts = opts || {}; changes = changes || [];
    var heard = changes.filter(function (c) { return !isOwn(c.key); });
    var res = flip(root, mutate, opts);
    heard.forEach(function (c) { mark(byKey(root, c.key), 'remote', who(c.verb || 'Moved', c.by, c.at, c.on), MARK_MS, true); });
    if (opts.say !== false && heard.length) say(opts.say || summary(heard));
    return res;
  }

  function backoff(n) { var d = Math.min(BACKOFF_CAP, BACKOFF * Math.pow(2, n - 1)); return d / 2 + Math.random() * d / 2; }
  function timed(p) { return new Promise(function (res, rej) { var t = setTimeout(function () { rej(new Error('No answer from the SongNodes server')); }, TRY_TIMEOUT); Promise.resolve(p).then(function (v) { clearTimeout(t); res(v); }, function (x) { clearTimeout(t); rej(x); }); }); }
  function send(root, key, save, back, opts) {
    opts = opts || {};
    var tokens = root._lcSend || (root._lcSend = {}), token = {}; tokens[key] = token;
    var current = function () { return tokens[key] === token; };
    var showing = false;
    var t = setTimeout(function () { if (current() && !showing) { showing = true; mark(byKey(root, key), 'pending', 'Saving', 0); } }, PENDING_AFTER);
    function attempt(n) {
      if (!current()) return Promise.reject({ superseded: true });
      if (n > 1) { clearTimeout(t); showing = true; mark(byKey(root, key), 'pending', 'Saving · try ' + n + ' of ' + TRIES, 0); }
      if (opts.onTry) try { opts.onTry(n); } catch (e) { lvDG('live', e, 'onTry', 'the page try callback failed, the write goes on'); }
      return timed(Promise.resolve().then(save)).then(null, function (err) {
        if (!current()) throw { superseded: true };
        if (n >= TRIES) throw err;
        return wait(backoff(n)).then(function () { return attempt(n + 1); });
      });
    }
    return attempt(1).then(function (v) {
      clearTimeout(t);
      if (current()) {
        delete tokens[key];
        var e = byKey(root, key);
        if (showing && e) {
          mark(e, 'done', 'Saved', DONE_MS, false);
          var d = host(e).querySelector(':scope > .sn-lc-tag.done');
          if (d) d.insertAdjacentHTML('afterbegin', ICON('check'));
        } else clearMark(e);
      }
      return v;
    }, function (err) {
      clearTimeout(t);
      if (!current() || (err && err.superseded)) throw err;
      delete tokens[key];
      clearMark(byKey(root, key));
      flip(root, back, opts);
      mark(byKey(root, key), 'failed', opts.tag || 'Not saved: put back', FAILED_MS, false);
      toast(opts, opts.words || 'Couldn’t save the move after ' + TRIES + ' tries: it is back where it was.', opts.retry ? { label: 'Try again', fn: opts.retry } : null);
      throw err;
    });
  }

  function cancel(root) { root._lcSend = {}; }

  function generating(root, insert, opts) {
    opts = opts || {};
    var res = flip(root, insert, opts), e = byKey(root, opts.key);
    if (!e) return res;
    e.classList.add('sn-lc-gen'); e.setAttribute('aria-busy', 'true'); e.setAttribute('aria-disabled', 'true');
    var s = el('span', 'sn-sr sn-lc-gen-say', 'Generating: ' + (opts.label || 'new item')); host(e).appendChild(s);

    e.style.setProperty('--lc-phase', -(performance.now() % WAVE_PERIOD) + 'ms');
    e.classList.add('sn-lc-wave');
    clearTimeout(e._lcStall);
    e._lcStall = setTimeout(function () { if (document.contains(e) && e.classList.contains('sn-lc-gen')) failed(e, opts.fail || {}); }, STALL_MS);
    say('New ' + (opts.label || 'item') + ' arrived, generating');
    return res;
  }

  function filled(e, fill, opts) {
    opts = opts || {}; if (!e) return;
    clearTimeout(e._lcStall);
    e.classList.remove('sn-lc-wave');
    var h = e.getBoundingClientRect().height;
    fill();
    e.classList.remove('sn-lc-gen', 'sn-lc-genfail'); e.removeAttribute('aria-busy'); e.removeAttribute('aria-disabled');
    var s = e.querySelector('.sn-lc-gen-say'); if (s) s.remove();
    if (!reduced()) anim(e, [{ opacity: 0.35 }, { opacity: 1 }], FADE_IN, 'ease-out', 'sn-lc-fill');
    if (Math.abs(e.getBoundingClientRect().height - h) > 1 && !lvDG('render', null, opts.label || 'item', 'the filled item changed height (LVC-022)') && window.console) console.warn('SN_LIVE: the filled item changed height (LVC-022)', e);
    say(opts.say || ((opts.label || 'Item') + ' ready'));
  }

  function failed(e, opts) {
    opts = opts || {}; if (!e) return;
    clearTimeout(e._lcStall);
    e.classList.remove('sn-lc-wave', 'sn-lc-gen'); e.classList.add('sn-lc-genfail'); e.removeAttribute('aria-busy'); e.removeAttribute('aria-disabled');
    var line = el('div', 'sn-lc-failline'); line.setAttribute('role', 'alert');
    line.innerHTML = ICON('x-circle');
    line.appendChild(el('span', null, opts.words || 'Couldn’t generate this item.'));
    if (opts.retry) { var b = el('button', 'sn-btn sn-btn--sm'); b.type = 'button'; b.innerHTML = ICON('arrow-clockwise'); b.appendChild(document.createTextNode('Try again')); b.onclick = opts.retry; line.appendChild(b); }
    if (opts.remove) { var r = el('button', 'sn-btn sn-btn--sm'); r.type = 'button'; r.innerHTML = ICON('trash'); r.appendChild(document.createTextNode('Remove')); r.onclick = opts.remove; line.appendChild(r); }
    if (e.tagName === 'TR') { var n = e.cells.length || opts.cols || 1; e.innerHTML = ''; var td = el('td'); td.colSpan = n; td.appendChild(line); e.appendChild(td); }
    else { e.innerHTML = ''; e.appendChild(line); }
  }

  function remove(root, key, opts) {
    opts = opts || {};
    var e = typeof key === 'string' || typeof key === 'number' ? byKey(root, key) : key;
    if (!e) return Promise.resolve();
    clearMark(e);
    var g = e._lcGen;
    e.classList.add('sn-lc-gone'); e.inert = true; e.setAttribute('aria-disabled', 'true');
    if (opts.by || opts.on) {
      var words = who('Removed', opts.by, opts.at, opts.on), h = host(e); h.classList.add('sn-lc-host');
      var t = el('span', 'sn-lc-tag gone', words); t.setAttribute('aria-hidden', 'true'); h.appendChild(t);
      e.title = words;
      say(summary([{ by: opts.by, on: opts.on, verb: 'Removed' }]));
    }

    var until;
    if (opts.hold != null) until = Promise.all([typeof opts.hold === 'number' ? wait(opts.hold) : Promise.resolve(opts.hold), wait(GONE_MIN)]);
    else if (opts.by) until = new Promise(function (res) {
      inputWaiters.push(function () { if (!live(e, g)) return res(); if (onScreen(e)) setTimeout(res, GONE_HOLD); else res(); });
    });
    else until = wait(GONE_MIN);
    return until.then(function () {
      if (!document.contains(e) || e._lcGen !== g) return;
      var go = !reduced() && onScreen(e);
      return (go ? done(anim(e, [{ opacity: 1 }, { opacity: 0 }], FADE_OUT, 'ease-in', 'sn-lc-out')) : Promise.resolve()).then(function () {
        e.style.opacity = '0';
        return flip(root, function () { e.remove(); }).finished;
      });
    }, function () { restore(e); return 'undone'; });
  }

  function restore(e, opts) {
    if (!e) return;
    bump(e);
    e.classList.remove('sn-lc-gone'); e.inert = false; e.removeAttribute('aria-disabled'); e.style.opacity = '';
    var t = host(e).querySelector(':scope > .sn-lc-tag.gone'); if (t) { t.remove(); host(e).classList.remove('sn-lc-host'); e.removeAttribute('title'); }
    if (opts && opts.words) toast(opts, opts.words, opts.retry ? { label: 'Try again', fn: opts.retry } : null);
  }

  function motionToggle(b) {
    if (!b) return;
    var root = document.documentElement;
    function set(on) {
      if (on) root.setAttribute('data-motion', 'reduce'); else root.removeAttribute('data-motion');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      try { if (on) localStorage.setItem('motion', 'reduce'); else localStorage.removeItem('motion'); } catch (x) { lvDG('storage', x, 'motion', 'motion choice kept for this visit only'); }
    }
    set(root.getAttribute('data-motion') === 'reduce');
    b.addEventListener('click', function () { set(b.getAttribute('aria-pressed') !== 'true'); });
  }

  function insert(root, mutate, opts) { return flip(root, mutate, opts); }

  return { version: '1.1.0', source: 'LedgerSchedule LS_LIVE', setToast: function (f) { DEF_TOAST = f; }, setIcon: function (f) { ICON = f; }, flip: flip, remote: remote, noteOwn: noteOwn, isOwn: isOwn, send: send, cancel: cancel, generating: generating, filled: filled, failed: failed,
    remove: remove, restore: restore, insert: insert, motionToggle: motionToggle, mark: mark, clearMark: clearMark, say: say,
    reduced: reduced, limits: { LIMIT: LIMIT, MARK_MS: MARK_MS, FAILED_MS: FAILED_MS, PENDING_AFTER: PENDING_AFTER, DONE_MS: DONE_MS, TRIES: TRIES, TRY_TIMEOUT: TRY_TIMEOUT,
      BACKOFF: BACKOFF, BACKOFF_CAP: BACKOFF_CAP, GONE_HOLD: GONE_HOLD, GONE_MIN: GONE_MIN, STALL_MS: STALL_MS, WAVE_PERIOD: WAVE_PERIOD } };
})();

(function () {
  "use strict";
  var SN_LIVE = window.SN_LIVE; if (!SN_LIVE) return;

  var ICONS = { warning: 'triangle-alert', 'arrow-clockwise': 'refresh-cw', 'x-circle': 'circle-x', trash: 'trash-2' };
  SN_LIVE.setIcon(function (n) { var S = window.SongNodes; return S && typeof S.icon === 'function' ? S.icon(ICONS[n] || n, { size: 16 }) : ''; });
  var queues = new WeakMap();
  function busy(root) { return !!(root.matches(":hover") || root.querySelector(":focus") || root.querySelector("[aria-grabbed=true], .sn-dnd--dragging, [data-dragging]")); }
  function flush(root) { var q = queues.get(root); if (!q || !q.items.length) return; var items = q.items; q.items = []; items.forEach(function (a) { SN_LIVE.remote(root, a.mutate, a.changes, a.opts); }); }
  function remote(root, mutate, changes, opts) {
    opts = opts || {};
    if (!busy(root)) return SN_LIVE.remote(root, mutate, changes, opts);
    var q = queues.get(root);
    if (!q) { q = { items: [] }; queues.set(root, q); root.addEventListener("pointerleave", function () { if (!busy(root)) flush(root); }); root.addEventListener("focusout", function () { setTimeout(function () { if (!busy(root)) flush(root); }, 0); }); }
    q.items.push({ mutate: mutate, changes: changes, opts: opts });
    if (opts.onQueued) opts.onQueued(q.items.length, function () { flush(root); });
    return { queued: true };
  }
  var api = {}; for (var k in SN_LIVE) api[k] = SN_LIVE[k];

  function inline(root) {
    return function (msg, kind, action) {
      var after = root.closest('table') || root;
      var box = after.nextElementSibling && after.nextElementSibling.classList.contains('sn-lc-said') ? after.nextElementSibling : null;
      if (!box) { box = document.createElement('p'); box.className = 'sn-inline-message sn-lc-said'; after.insertAdjacentElement('afterend', box); }
      box.setAttribute('data-status', 'warn'); box.setAttribute('role', 'alert'); box.textContent = '';
      var words = document.createElement('span'); words.textContent = msg + ' '; box.appendChild(words);
      if (action) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'sn-btn sn-btn--sm sn-inline-message__action'; b.textContent = action.label;
        b.addEventListener('click', function () { box.remove(); action.fn(); }); box.appendChild(b);
      }
    };
  }
  function send(root, key, save, back, opts) { opts = opts || {}; if (!opts.toast) opts.toast = inline(root); return SN_LIVE.send(root, key, save, back, opts); }
  function remove(root, key, opts) { opts = opts || {}; if (!opts.toast) opts.toast = inline(root); return SN_LIVE.remove(root, key, opts); }
  api.send = send; api.remove = remove;
  api.remote = remote; api.queued = function (root) { var q = queues.get(root); return q ? q.items.length : 0; }; api.flush = flush;
  window.SongNodes = window.SongNodes || {}; window.SongNodes.live = api;
})();
