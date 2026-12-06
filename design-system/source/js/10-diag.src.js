
(function () {
  'use strict';
  var SN = window.SongNodes = window.SongNodes || {};
  if (SN.diag) return;
  SN.diag = (function () {
  var LIM = { BUFFER: 300, REPEAT: 5, REPEAT_MS: 60000, LONGTASK: 200, MSG: 160, VAL: 80 };
  var KEYS = ['name', 'count', 'ms', 'type', 'code', 'why', 'attempt'];
  var PATH = /(^|[\s"'(,;=])(?:[a-z][\w+.-]*:\/\/|[A-Za-z]:[\\/]|\\\\|\/(?=[^\s"'<>()\\/]+[\\/]))(?:[^\s"'<>()\\/]*[\\/])*([^\s"'<>()\\/?#]*)(?:[?#][^\s"'<>()]*)?/g;

  var QUOTED = /"[^"]*"|\u201c[^\u201d]*\u201d/g, SECRET = /\b(access_token|refresh_token|token|api[_-]?key|key|secret|password|authorization)\s*[=:]\s*[^\s,;&}]+/gi,
    BEARER = /\bBearer\s+\S+/gi, TOKEN = /\b(?=[\w-]*\d)(?=[\w-]*[A-Za-z])[\w-]{20,}\b(?!\.[a-z0-9]{2,5}(?![\w.-]))/g;
  var buf = [], rep = {}, reps = 0, cfg = {}, t0 = Date.now(), doc = document;
  function meta(n) { var m = doc.querySelector('meta[name="sn-' + n + '"]'); return (m && m.content) || ''; }
  function conf(n, d) { return String(cfg[n] || meta(n) || d).replace(/\s+/g, '-'); }
  function leaf(u) { return String(u || '').split(/[?#]/)[0].split(/[\\/]/).pop(); }
  function scrub(s, n) { s = String(s == null ? '' : s).replace(QUOTED, '[text]').replace(BEARER, 'Bearer [hidden]').replace(SECRET, '$1=[hidden]').replace(PATH, '$1$2').replace(TOKEN, '[hidden]').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function ms() { return Math.round(performance.now()); }
  function put(level, text, ctx, now) {
    var a = [], i, v;
    for (i = 0; ctx && i < KEYS.length; i++) { v = ctx[KEYS[i]]; if (v != null && v !== '') a.push(KEYS[i] + ': ' + (typeof v === 'number' ? v : scrub(v, LIM.VAL))); }
    var line = '[SN ' + conf('page', 'page') + ' ' + conf('build', 'nobuild') + '] ' + level + ' ' + text + (a.length ? ' {' + a.join(', ') + '}' : '');
    buf.push({ t: now - t0, level: level, line: line }); if (buf.length > LIM.BUFFER) buf.shift();
    if (window.console && console[level]) console[level](line);
  }
  function log(level, area, msg, ctx) {
    try {
      var now = Date.now(), text = area + ': ' + scrub(msg, LIM.MSG), k = level + ' ' + text, r = rep[k];
      if (!r || now - r.t > LIM.REPEAT_MS) {
        if (r && r.n > LIM.REPEAT) put('debug', text, { count: r.n - LIM.REPEAT, why: 'repeats not shown' }, now);
        if (!r && ++reps > 500) { rep = {}; reps = 1; }
        r = rep[k] = { t: now, n: 0 };
      }
      if (++r.n <= LIM.REPEAT) put(level, text, ctx, now);
    } catch (e) {  }
  }

  function report(area, err, ctx) {
    try {
      ctx = ctx || {}; var c = {}, i, fs = area === 'api' || area === 'service' || area === 'storage', o = err && typeof err === 'object';
      for (i in ctx) c[i] = ctx[i];
      if (o && c.type == null) c.type = err.name || (err.offline ? 'Away' : err.refused ? 'Refused' : err.unanswered ? 'Unanswered' : 'Error');
      if (o && c.code == null && err.code != null) c.code = err.code;
      log(ctx.level === 'warn' ? 'warn' : 'error', area,
        ctx.what || (!fs && (typeof err === 'string' ? err : o && err.message)) || (err ? c.type || 'failed' : 'no result'), c);
    } catch (e) {  }
  }
  function step(area, name, t, count) { log('debug', area, name, { ms: t, count: count }); }
  function mark(name, ctx) { log('debug', (ctx && ctx.area) || 'start', name, { ms: ctx && ctx.ms != null ? ctx.ms : ms(), count: ctx && ctx.count }); }
  function time(area, name) { var a = performance.now(); return function (count) { step(area, name, Math.round(performance.now() - a), count); }; }
  function entries() { return buf.slice(); }
  function dump() {
    var when = '';
    try { when = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Melbourne', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).replace(/,/g, ''); } catch (e) {  }
    return ['SongNodes diagnostics · ' + conf('page', 'page') + ' · build ' + conf('build', 'nobuild') + ' · design system ' + conf('ds', SN.version || 'not stated') + ' · ' + buf.length + ' lines · ' + when + ' Melbourne']
      .concat(buf.map(function (e) { return '+' + e.t + ' ms ' + e.line; })).join('\n');
  }

  function copy() {
    var text = dump();
    function old() {
      try { var t = doc.createElement('textarea'); t.value = text; t.setAttribute('aria-hidden', 'true'); t.className = 'sn-sr'; doc.body.appendChild(t); t.select(); var ok = doc.execCommand('copy'); t.remove(); return !!ok; } catch (e) { return false; }
    }
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, old); } catch (e) {  }
    return Promise.resolve(old());
  }
  try {
    window.addEventListener('error', function (e) {
      var t = e.target;
      if (t && t !== window && t.tagName) log(t.hasAttribute('data-fallback') ? 'warn' : 'error', 'resource', 'did not load', { name: leaf(t.src || t.href), type: t.tagName.toLowerCase() });
      else log('error', 'script', (e.error && e.error.message) || e.message || 'script error', { name: leaf(e.filename) + (e.lineno ? ':' + e.lineno : ''), type: e.error && e.error.name });
    }, true);
    window.addEventListener('unhandledrejection', function (e) { report('promise', e.reason || 'rejected with no reason'); });
    doc.addEventListener('securitypolicyviolation', function (e) { log('error', 'resource', 'blocked by the page security policy', { name: leaf(e.blockedURI), type: e.violatedDirective }); });
    if (doc.fonts && doc.fonts.addEventListener) doc.fonts.addEventListener('loadingerror', function (e) { (e.fontfaces || []).forEach(function (f) { log('error', 'resource', 'font did not load', { name: f.family, type: 'font' }); }); });
    if (window.PerformanceObserver) {
      try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (x) { if (x.duration > LIM.LONGTASK) log('warn', 'longtask', 'main thread busy', { ms: Math.round(x.duration) }); }); }).observe({ type: 'longtask', buffered: true }); } catch (e) {  }
      try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (x) { if (x.name === 'first-contentful-paint') mark('first paint', { ms: Math.round(x.startTime) }); }); }).observe({ type: 'paint', buffered: true }); } catch (e) {  }
    }
    window.addEventListener('load', function () {
      mark('loaded');
    });
    mark('start');
  } catch (e) {  }
  return { version: '1.0.0', source: 'LedgerSchedule BA_DIAG', config: function (o) { for (var k in o) cfg[k] = o[k]; }, mark: mark, step: step, time: time,
    debug: function (area, msg, ctx) { log('debug', area, msg, ctx); }, warn: function (area, msg, ctx) { log('warn', area, msg, ctx); },
      error: function (area, msg, ctx) { log('error', area, msg, ctx); }, report: report, entries: entries, dump: dump, copy: copy, limits: LIM };
  })();
})();
