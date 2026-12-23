
(function () {
  'use strict';
  var SN = window.SongNodes = window.SongNodes || {};
  var LV = (SN.live && SN.live.limits) || {};
  var TRIES = LV.TRIES || 5, TRY_TIMEOUT = LV.TRY_TIMEOUT || 10000, BACKOFF = LV.BACKOFF || 1000, BACKOFF_CAP = LV.BACKOFF_CAP || 16000;

  var BUDGET = { PAINT: 1000, BUSY: 100, TASK: 50, SLICE: 30, WAITING_AFTER: LV.PENDING_AFTER || 1000, SAVED_MS: 1200 };
  var LANES = ['api', 'spotify', 'tidal', 'storage'];
  var TARGET = { api: 'SongNodes', spotify: 'Spotify', tidal: 'TIDAL', storage: 'browser storage' };
  var t0 = 0;
  var stats = { firstPaint: null, steps: [], longest: 0, busy: [], saves: 0, failed: 0, kept: 0 };
  var hooks = { queued: [], sending: [], attempt: [], passed: [], waiting: [], saved: [], kept: [], fail: [], step: [], setting: [] };
  var TOAST = null;

  var REFUSAL = /^(NotAllowedError|SecurityError|NoModificationAllowedError|QuotaExceededError)$/;
  function offline() { try { return navigator.onLine === false; } catch (e) { return false; } }
  function whyOf(err) {
    if (err && err.refused) return 'refused';
    if (err && (err.offline || err.unreachable)) return 'away';
    if (err && REFUSAL.test(err.name || '')) return 'refused';
    if (offline()) return 'away';
    return err && err.unanswered ? 'unanswered' : 'failed';
  }
  function now() { return performance.now() - t0; }
  function diag() { return SN.diag || null; }
  function emit(k, x) { (hooks[k] || []).forEach(function (f) { try { f(x); } catch (e) {  } }); }
  function on(k, f) { if (!hooks[k]) return function () {}; hooks[k].push(f); return function () { var i = hooks[k].indexOf(f); if (i >= 0) hooks[k].splice(i, 1); }; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function yieldNow() {
    if (window.scheduler && typeof window.scheduler.yield === 'function') return window.scheduler.yield();
    return new Promise(function (r) { var c = new MessageChannel(); c.port1.onmessage = function () { r(); }; c.port2.postMessage(0); });
  }

  function afterPaint() {
    return new Promise(function (r) {
      var done = false, go = function () { if (!done) { done = true; setTimeout(r, 0); } };
      requestAnimationFrame(function () { requestAnimationFrame(go); }); setTimeout(go, document.visibilityState === 'hidden' ? 0 : BUDGET.PAINT);
    });
  }
  if (window.PerformanceObserver) {
    try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (e.duration > stats.longest) stats.longest = e.duration; }); })
      .observe({ type: 'longtask', buffered: true }); } catch (e) {  }
  }

  function start(steps) {
    return afterPaint().then(function () {
      if (stats.firstPaint == null) stats.firstPaint = Math.round(now());
      var p = Promise.resolve();
      (steps || []).forEach(function (s) {
        p = p.then(function () {
          var a = now();
          return Promise.resolve().then(function () { return s.run(); }).then(function (v) {
            var r = { name: s.name, ms: Math.round(now() - a) }; stats.steps.push(r); emit('step', r);
            var d = diag(); if (d) d.step('start', s.name, r.ms);
            return yieldNow().then(function () { return v; });
          }, function (err) {
            var r = { name: s.name, ms: Math.round(now() - a), error: err }; stats.steps.push(r); emit('fail', { area: 'start', name: s.name, error: err });
            var d = diag(); if (d) d.report('start', err, { name: s.name });
            if (s.fail) s.fail(err); else throw err;
          });
        });
      });
      return p;
    });
  }

  function chunk(list, fn, o) {
    var i = 0, n = list.length, slice = (o && o.slice) || BUDGET.SLICE;
    function more() {
      var a = performance.now();
      while (i < n) { fn(list[i], i); i += 1; if (performance.now() - a >= slice) break; }
      var d = performance.now() - a; if (d > stats.longest) stats.longest = d;
      if (o && o.progress) try { o.progress(i, n); } catch (e) {  }
      return i < n ? yieldNow().then(more) : Promise.resolve(n);
    }
    return more();
  }

  function region() {
    var r = document.querySelector('[data-save-say]');
    if (!r) { r = el('div', 'sn-sr'); r.setAttribute('data-save-say', ''); r.setAttribute('aria-live', 'polite'); document.body.appendChild(r); }
    return r;
  }
  function announce(text) {
    if (typeof SN.say === 'function') { SN.say(text); return; }
    try { var r = region(); r.textContent = ''; setTimeout(function () { r.textContent = text; }, 30); } catch (e) {  }
  }
  function anchorOf(o) { var a = o.near || o.button; return a && a.isConnected ? a : null; }
  function saidAt(a) { var n = a && a.nextElementSibling; return n && n.classList && n.classList.contains('sn-save-said') ? n : null; }
  function unsay(o) { var a = anchorOf(o), box = saidAt(a); if (box) box.remove(); }

  function say(o, alert, text, action) {
    var a = anchorOf(o);
    if (!a) { announce(text); return null; }
    var box = saidAt(a);
    if (!box) { box = el('p', 'sn-inline-message sn-save-said'); a.insertAdjacentElement('afterend', box); }
    box.setAttribute('data-status', 'warn'); box.setAttribute('role', alert ? 'alert' : 'status'); box.textContent = '';
    var words = el('span', null, text + ' '); box.appendChild(words);
    if (o.source && SN.sourceLink) { var s = el('span'); s.innerHTML = SN.sourceLink(o.source); words.appendChild(s.firstChild); words.appendChild(document.createTextNode(' ')); }
    if (action) {
      var b = el('button', 'sn-btn sn-btn--sm sn-inline-message__action', action.label); b.type = 'button';
      b.addEventListener('click', function () { box.remove(); action.fn(); }); box.appendChild(b);
    }
    var x = el('button', 'sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-inline-message__dismiss'); x.type = 'button'; x.setAttribute('aria-label', 'Dismiss');
    x.innerHTML = SN.icon ? SN.icon('x') : ''; if (!SN.icon) x.textContent = 'Dismiss';
    x.addEventListener('click', function () { box.remove(); if (o.button && o.button.isConnected) o.button.focus(); }); box.appendChild(x);
    return box;
  }

  function busy(b, state) {
    if (!b) return;
    var icon = b.classList.contains('sn-btn--icon');
    if (state) {
      if (b._snTick) unsaved(b);
      if (b._snLabel == null) { b._snLabel = b.innerHTML; b._snN = 0; b.style.minWidth = b.offsetWidth + 'px'; b.style.paddingInline = 'var(--space-1)'; }
      if (state === true) b._snN += 1;
      b.setAttribute('aria-busy', 'true');
      b.innerHTML = '<span class="sn-spinner" aria-hidden="true"></span>' + (icon ? '' : state === 'waiting' ? 'Still saving' : 'Saving');
    } else if (b._snLabel != null) {
      b._snN -= 1;
      if (b._snN <= 0) { b.innerHTML = b._snLabel; b._snLabel = null; b.removeAttribute('aria-busy'); b.style.minWidth = ''; b.style.paddingInline = ''; }
    }
  }

  function unsaved(b) {
    clearTimeout(b._snTick); b._snTick = 0; b.classList.remove('is-saved');
    var c = b.querySelector(':scope > .sn-btn__saved'); if (c) { if (b._snTickWas) c.replaceWith(b._snTickWas); else c.remove(); }
    b._snTickWas = null;
  }
  function savedMark(b) {
    if (!b || !b.isConnected || b._snLabel != null) return;
    if (b._snTick) unsaved(b);
    var lead = b.firstElementChild && b.firstElementChild.matches('svg, .sn-icon') && !b.firstElementChild.classList.contains('sn-spinner') ? b.firstElementChild : null;
    var h = document.createElement('span'); h.innerHTML = SN.icon ? SN.icon('check', { size: 16 }) : '';
    var tick = h.firstElementChild;
    if (tick) {
      tick.classList.add('sn-btn__saved');
      if (lead) { b._snTickWas = lead; lead.replaceWith(tick); } else { b._snTickWas = null; b.insertBefore(tick, b.firstChild); }
    }
    void b.offsetWidth; b.classList.add('is-saved');
    b._snTick = setTimeout(function () { unsaved(b); }, BUDGET.SAVED_MS);
  }

  var lanes = {}, running = {}, seq = 0;

  function uid() {
    try { if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID(); } catch (e) {  }
    var tail = '';
    try { tail = '-' + window.crypto.getRandomValues(new Uint32Array(1))[0].toString(36); } catch (e) {  }
    return 'sn-' + Date.now().toString(36) + '-' + (seq + 1).toString(36) + tail;
  }
  function laneOf(o) { return o && o.lane != null && o.lane !== '' ? String(o.lane) : 'api'; }
  function backoff(n) { var d = Math.min(BACKOFF_CAP, BACKOFF * Math.pow(2, n - 1)); return d / 2 + Math.random() * d / 2; }
  function timed(p, ms) {
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { var e = new Error('No answer'); e.unanswered = true; rej(e); }, ms || TRY_TIMEOUT);
      Promise.resolve(p).then(function (v) { clearTimeout(t); res(v); }, function (x) { clearTimeout(t); rej(x); });
    });
  }

  function info(job, more) {
    var x = { id: job.id, uid: job.uid, lane: job.lane, key: job.o.key, name: job.o.name || 'save', label: job.o.label || 'the change', state: job.state, quiet: !!job.o.quiet }, k;
    for (k in more) if (Object.prototype.hasOwnProperty.call(more, k)) x[k] = more[k];
    return x;
  }

  function save(o) {
    o = o || {};
    var a = performance.now(), lane = laneOf(o), job = { id: ++seq, uid: (o.uid != null && o.uid !== '') ? String(o.uid) : uid(), lane: lane, o: o, state: 'queued' };
    if (!o.quiet) { unsay(o); busy(o.button, true); }
    stats.busy.push(Math.round(performance.now() - a)); stats.saves += 1;
    job.done = new Promise(function (res, rej) { job.res = res; job.rej = rej; });
    job.done.catch(function () {  });
    (lanes[lane] || (lanes[lane] = [])).push(job); emit('queued', info(job));
    if (!running[lane]) setTimeout(function () { pump(lane); }, 0);
    return job;
  }

  function again(job) {
    var o = job.o, c = {}, k;
    if (o.retry) return o.retry(job.uid);
    for (k in o) if (Object.prototype.hasOwnProperty.call(o, k)) c[k] = o[k];
    c.uid = job.uid; return save(c);
  }
  function pump(lane) {
    lane = lane || 'api'; var q = lanes[lane];
    if (running[lane] || !q || !q.length) return;
    running[lane] = true;
    var job = q.shift(), o = job.o, w = o.words || {}, label = o.label || 'the change', who = TARGET[lane] || 'the service', sent = false;
    var deadline = o.timeout > 0 ? +o.timeout : 0, tries = deadline ? 1 : TRIES;
    job.state = 'sending'; emit('sending', info(job));

    function free() { if (job.freed) return; job.freed = true; running[lane] = false; setTimeout(function () { pump(lane); }, 0); }
    var slow = setTimeout(function () {
      if (job.state !== 'sending') return;
      if (!o.quiet) { busy(o.button, 'waiting'); announce('Still saving ' + label); }
      emit('waiting', info(job, { passed: sent }));
    }, BUDGET.WAITING_AFTER);
    var ctx = { passed: function () { if (!sent) { sent = true; emit('passed', info(job)); } }, attempt: 1, id: job.uid, lane: lane, tries: tries, timeout: deadline || TRY_TIMEOUT };
    function attempt(n) {
      ctx.attempt = n; if (n > 1) emit('attempt', info(job, { attempt: n, tries: tries }));
      return timed(Promise.resolve().then(function () { return o.run(ctx); }), deadline || TRY_TIMEOUT).then(null, function (err) {
        if ((err && err.refused) || whyOf(err) === 'away' || n >= tries) throw err;
        return wait(backoff(n)).then(function () { return attempt(n + 1); });
      });
    }
    attempt(1).then(function (v) {
      job.state = 'saved'; clearTimeout(slow);
      if (!o.quiet) {
        busy(o.button, false); unsay(o); savedMark(o.button);
        var text = w.saved || ('Saved ' + label);
        if (TOAST) { try { TOAST(text); } catch (e) { announce(text); } } else announce(text);
      }
      emit('saved', info(job, { attempt: ctx.attempt })); free(); job.res(v);
    }, function (err) {
      var why = whyOf(err), n = ctx.attempt, d = diag(), name = lane + ' ' + (o.name || 'save'); clearTimeout(slow); if (!o.quiet) busy(o.button, false);
      if (why === 'away') {
        job.state = 'kept'; stats.kept += 1;
        if (!o.quiet) say(o, false, w.kept || ('Kept on this device: ' + label + ' will be saved when ' + (offline() ? 'you are back online' : who + ' can be reached again') + '.'));
        if (d) d.report('save-queue', err, { name: name, type: err && err.name && err.name !== 'Error' ? err.name : 'Away', why: why, level: 'warn', what: 'kept, will be sent when the service is back' });
        emit('kept', info(job, { area: 'save-queue', why: why, attempt: n, error: err })); free(); job.rej(err); return;
      }
      job.state = 'failed'; stats.failed += 1;
      var gone = why === 'refused' ? who + ' refused it' : why === 'unanswered' ? (deadline ? 'no answer from ' + who + ' in ' + Math.ceil(deadline / 1000) + ' s' : 'no answer from ' + who + ' after ' + tries + ' tries') : 'it could not be saved';
      if (!o.quiet) say(o, true, w.failed || ('Couldn’t save ' + label + ': ' + gone + '. Nothing was lost on this page.'), { label: 'Try again', fn: function () { again(job); } });
      if (d) d.report('save-queue', err, { name: name, why: why, attempt: n });
      emit('fail', info(job, { area: 'save-queue', why: why, attempt: n, error: err })); free(); job.rej(err);
    }).then(free, free);
  }

  function pending(lane) {
    var n = 0, k;
    if (lane !== undefined) { k = laneOf({ lane: lane }); return (lanes[k] ? lanes[k].length : 0) + (running[k] ? 1 : 0); }
    for (k in lanes) if (Object.prototype.hasOwnProperty.call(lanes, k)) n += lanes[k].length + (running[k] ? 1 : 0);
    return n;
  }

  var mem = {}, told = {};
  function setting(key, value) {
    var v = value == null ? null : String(value);
    try {
      if (v == null) window.localStorage.removeItem(key); else window.localStorage.setItem(key, v);
      delete mem[key]; return true;
    } catch (err) {
      mem[key] = v;
      if (!told[key]) {
        told[key] = 1; var d = diag();
        if (d) d.report('storage', err, { name: key + ' setting', why: 'refused', level: 'warn', what: 'storage refused the view setting: kept for this visit only' });
        emit('setting', { key: key, kept: true, error: err });
      }
      return false;
    }
  }
  function settingValue(key) {
    if (Object.prototype.hasOwnProperty.call(mem, key)) return mem[key];
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }

  save.version = '1.1.0'; save.source = 'LedgerSchedule LS_QUICK';
  save.start = start; save.chunk = chunk; save.yield = yieldNow; save.afterPaint = afterPaint;
  save.again = again; save.pending = pending; save.on = on; save.whyOf = whyOf;
  save.setting = setting; save.settingValue = settingValue;
  save.toast = function (text) {
    var f = TOAST || (typeof SN.toast === 'function' ? function (t) { SN.toast({ text: t }); } : null);
    if (f) { try { f(text); return; } catch (e) {  } } announce(text);
  };
  save.setToast = function (f) { TOAST = typeof f === 'function' ? f : null; };
  save.stats = function () { return JSON.parse(JSON.stringify(stats)); };
  save.budget = BUDGET; save.lanes = LANES.slice();
  save.limits = { TRIES: TRIES, TRY_TIMEOUT: TRY_TIMEOUT, BACKOFF: BACKOFF, BACKOFF_CAP: BACKOFF_CAP };
  save.save = save;
  SN.save = save;
})();
