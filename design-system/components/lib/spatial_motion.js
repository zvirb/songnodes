/* Origin-traceable motion for a desktop music library.
   Side sheets, dialogs and detail views expand and collapse from the control that opened them.
   Popovers and menus take their transform-origin from that anchor.
   Scroll memory covers Back, Forward and each tab. Reduced motion keeps a short opacity fade
   and still restores scroll, locks the page and returns focus.
   Graph canvas motion is not handled here. */
(function () {
  'use strict';
  var SN = window.SongNodes = window.SongNodes || {};
  var HIST = 'sn-spatial-hist';
  var TABS = 'sn-spatial-tabs';
  var EASE = 'cubic-bezier(0.2, 0, 0, 1)';

  function motionOff() {
    var m = document.documentElement.getAttribute('data-motion');
    if (m === 'full') return false;
    if (m === 'reduce') return true;
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (e) { return false; }
  }
  function ms(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name);
    var n = parseFloat(v);
    return isFinite(n) ? n : fallback;
  }
  function scale() {
    var n = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scale-popover'));
    return isFinite(n) && n > 0 ? n : 0.96;
  }
  function behavior() {
    var v = (getComputedStyle(document.documentElement).getPropertyValue('--scroll-restore-behavior') || '').trim();
    return v || 'auto';
  }
  function labelOf(el) {
    if (!el) return '';
    var named = el.id || el.getAttribute('aria-label') || '';
    if (named) return named;
    return (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  }
  function graphSurface(el) {
    if (!el || !el.closest) return false;
    if (el.closest('.sn-side-sheet, .sn-dialog, .sn-detail, [data-spatial-layer]')) return false;
    return !!el.closest('.sn-graph, .sn-page-graph, canvas');
  }
  function read(key) {
    try { return JSON.parse(sessionStorage.getItem(key) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function write(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage may be blocked */ }
  }
  function histKey() {
    var s = history.state;
    if (s && (s.key || s.snKey)) return String(s.key || s.snKey);
    return location.pathname + location.search + location.hash;
  }
  function play(layer, frames, dur) {
    if (!layer.animate || dur <= 0) {
      layer.style.opacity = '';
      layer.style.transform = '';
      return Promise.resolve();
    }
    var anim = layer.animate(frames, { duration: dur, easing: EASE, fill: 'both' });
    var done = anim.finished ? anim.finished.catch(function () {}) : Promise.resolve();
    return done.then(function () {
      try { anim.cancel(); } catch (e) { /* already finished */ }
      layer.style.opacity = '';
      layer.style.transform = '';
    });
  }
  function place(layer, anchor) {
    if (!layer || !anchor || graphSurface(layer)) return layer;
    var lr = layer.getBoundingClientRect();
    var ar = anchor.getBoundingClientRect();
    var x = ar.left + ar.width / 2 - lr.left;
    var y = ar.top + ar.height / 2 - lr.top;
    layer.style.transformOrigin = Math.round(x) + 'px ' + Math.round(y) + 'px';
    layer.style.setProperty('--sn-spatial-ox', Math.round(x) + 'px');
    layer.style.setProperty('--sn-spatial-oy', Math.round(y) + 'px');
    layer.setAttribute('data-spatial-origin', labelOf(anchor));
    return layer;
  }
  function delta(layer, origin) {
    if (!origin) return { x: 0, y: 0 };
    var o = origin.getBoundingClientRect();
    var l = layer.getBoundingClientRect();
    return {
      x: (o.left + o.width / 2) - (l.left + l.width / 2),
      y: (o.top + o.height / 2) - (l.top + l.height / 2)
    };
  }
  function expand(layer, origin) {
    if (!layer || graphSurface(layer) || graphSurface(origin)) return Promise.resolve(false);
    layer.removeAttribute('hidden');
    layer.setAttribute('data-spatial', 'expand');
    if (origin) place(layer, origin);
    if (motionOff()) return play(layer, [{ opacity: 0 }, { opacity: 1 }], ms('--duration-fast', 120));
    var d = delta(layer, origin);
    var s = scale();
    return play(layer, [
      { opacity: 0, transform: 'translate(' + d.x + 'px, ' + d.y + 'px) scale(' + s + ')' },
      { opacity: 1, transform: 'none' }
    ], ms('--mo-expand', 240)).then(function () {
      layer.setAttribute('data-spatial', 'settle');
      return play(layer, [{ opacity: 1 }, { opacity: 1 }], ms('--mo-settle', 180));
    });
  }
  function collapse(layer, origin) {
    if (!layer || graphSurface(layer)) return Promise.resolve(false);
    layer.setAttribute('data-spatial', 'collapse');
    if (origin) place(layer, origin);
    var done = function () {
      layer.setAttribute('hidden', '');
      layer.removeAttribute('data-spatial');
    };
    if (motionOff()) return play(layer, [{ opacity: 1 }, { opacity: 0 }], ms('--duration-fast', 120)).then(done);
    var d = delta(layer, origin);
    var s = scale();
    return play(layer, [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'translate(' + d.x + 'px, ' + d.y + 'px) scale(' + s + ')' }
    ], ms('--mo-collapse', 200)).then(done);
  }
  function focusBack(el) {
    if (!el || !el.focus || !document.contains(el)) return false;
    try { el.focus({ preventScroll: true }); }
    catch (e) { try { el.focus(); } catch (e2) { return false; } }
    return true;
  }
  function lock(layer) {
    var prev = document.activeElement;
    var x = window.scrollX, y = window.scrollY;
    var held = [];
    Array.prototype.forEach.call(document.body.children, function (n) {
      if (n === layer || (layer && n.contains(layer))) return;
      if (n.hasAttribute('inert')) return;
      n.setAttribute('inert', '');
      n.setAttribute('data-spatial-inert', '');
      held.push(n);
    });
    document.documentElement.setAttribute('data-spatial-lock', '');
    window.scrollTo(x, y);
    return function unlock() {
      held.forEach(function (n) {
        n.removeAttribute('inert');
        n.removeAttribute('data-spatial-inert');
      });
      if (!document.querySelector('[data-spatial-inert]')) document.documentElement.removeAttribute('data-spatial-lock');
      window.scrollTo(x, y);
      focusBack(prev);
    };
  }
  function open(layer, origin) {
    var release = lock(layer);
    layer._spatialRelease = release;
    return expand(layer, origin);
  }
  function close(layer, origin) {
    return collapse(layer, origin).then(function () {
      if (typeof layer._spatialRelease === 'function') {
        var release = layer._spatialRelease;
        layer._spatialRelease = null;
        release();
      }
    });
  }

  var scroll = {
    install: function () {
      try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) { /* older host */ }
      if (scroll._on) return;
      scroll._on = true;
      window.addEventListener('scroll', scroll.note, { passive: true });
      window.addEventListener('popstate', scroll.restore);
      scroll.restore();
    },
    note: function () {
      var all = read(HIST);
      all[histKey()] = { x: window.scrollX, y: window.scrollY };
      write(HIST, all);
    },
    restore: function () {
      var rec = read(HIST)[histKey()];
      if (!rec) return false;
      window.scrollTo({ left: rec.x, top: rec.y, behavior: behavior() });
      return true;
    },
    rememberTab: function (id) {
      var all = read(TABS);
      all[String(id)] = { x: window.scrollX, y: window.scrollY };
      write(TABS, all);
    },
    restoreTab: function (id) {
      var rec = read(TABS)[String(id)];
      if (!rec) return false;
      window.scrollTo({ left: rec.x, top: rec.y, behavior: behavior() });
      return true;
    }
  };

  SN.spatial = {
    expand: expand,
    collapse: collapse,
    open: open,
    close: close,
    place: place,
    lock: lock,
    focusBack: focusBack,
    scroll: scroll,
    reduced: motionOff
  };
})();
