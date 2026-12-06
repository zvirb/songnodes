
(function () {
  "use strict";
  var ICONS = __ICONS__;
  var TZ = "Australia/Melbourne";
  var LOCALE = "en-AU";

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  var MODULES = [
    { key: "graph", label: "Graph", icon: "share-2", summary: "Explore how tracks connect" },
    { key: "library", label: "Library", icon: "library-big", summary: "Every track, filtered and sorted" },
    { key: "sets", label: "Set builder", icon: "list-music", summary: "Running order, energy wave, saved sets" },
    { key: "paths", label: "Pathfinder", icon: "route", summary: "Routes from one track to another" },
    { key: "harmony", label: "Key & mood", icon: "piano", summary: "Camelot keys, mood and energy" },
    { key: "sources", label: "Sources", icon: "radio-tower", summary: "Tracklists, radio, targets and imports" },
    { key: "pipeline", label: "Pipeline", icon: "activity", summary: "Scrapers, jobs, health and data quality" },
    { key: "services", label: "Services", icon: "plug", summary: "Spotify, TIDAL, API keys and settings" }
  ];

  var WARNED = {};
  function icon(name, opts) {
    opts = opts || {};
    var inner = ICONS[name];
    if (!inner) { if (window.console && !WARNED[name]) { WARNED[name] = 1; console.warn("SongNodes.icon: \"" + name + "\" is not in the icon set; drawing circle-help. Add the icon to assets/Icons or use one of SongNodes.iconNames."); } inner = ICONS["circle-help"]; }
    var size = opts.size || 18;
    var a11y = opts.label ? ' role="img" aria-label="' + esc(opts.label) + '"' : ' aria-hidden="true" focusable="false"';
    return '<svg class="sn-icon' + (opts.cls ? " " + esc(opts.cls) : "") + '" viewBox="0 0 24 24" width="' + size + '" height="' + size + '"' + a11y + '>' + inner + "</svg>";
  }

  var KEY_NAMES = { "1A": "A♭ minor", "1B": "B major", "2A": "E♭ minor", "2B": "F♯ major", "3A": "B♭ minor", "3B": "D♭ major", "4A": "F minor", "4B": "A♭ major", "5A": "C minor", "5B": "E♭ major", "6A": "G minor", "6B": "B♭ major", "7A": "D minor", "7B": "F major", "8A": "A minor", "8B": "C major", "9A": "E minor", "9B": "G major", "10A": "B minor", "10B": "D major", "11A": "F♯ minor", "11B": "A major", "12A": "D♭ minor", "12B": "E major" };
  var NOTE = { "C": 0, "C#": 1, "DB": 1, "D": 2, "D#": 3, "EB": 3, "E": 4, "F": 5, "F#": 6, "GB": 6, "G": 7, "G#": 8, "AB": 8, "A": 9, "A#": 10, "BB": 10, "B": 11 };
  var MINOR_BY_PC = { 8: "1A", 3: "2A", 10: "3A", 5: "4A", 0: "5A", 7: "6A", 2: "7A", 9: "8A", 4: "9A", 11: "10A", 6: "11A", 1: "12A" };
  var MAJOR_BY_PC = { 11: "1B", 6: "2B", 1: "3B", 8: "4B", 3: "5B", 10: "6B", 5: "7B", 0: "8B", 7: "9B", 2: "10B", 9: "11B", 4: "12B" };

  function camelot(input) {
    if (input == null) return null;
    var s = String(input).trim().replace("♯", "#").replace("♭", "b");
    var m = /^(1[0-2]|[1-9])\s*([AaBb])$/.exec(s);
    if (m) return m[1] + m[2].toUpperCase();
    m = /^([A-Ga-g])([#b]?)\s*(m|min|minor|maj|major)?$/.exec(s);
    if (!m) return null;
    var pc = NOTE[(m[1] + m[2]).toUpperCase()];
    if (pc == null) return null;
    var minor = m[3] && /^m(in(or)?)?$/i.test(m[3]) && !/^maj/i.test(m[3]);
    return minor ? MINOR_BY_PC[pc] : MAJOR_BY_PC[pc];
  }
  function keyName(code) { code = camelot(code); return code ? KEY_NAMES[code] : null; }

  function compat(a, b) {
    a = camelot(a); b = camelot(b);
    if (!a || !b) return { level: "unknown", label: "key ?" };
    var na = parseInt(a, 10), nb = parseInt(b, 10), la = a.slice(-1), lb = b.slice(-1);
    var d = ((nb - na) % 12 + 12) % 12;
    if (la === lb) {
      if (d === 0) return { level: "perfect", label: "same key" };
      if (d === 1) return { level: "compatible", label: "+1 key" };
      if (d === 11) return { level: "compatible", label: "−1 key" };
      if (d === 2) return { level: "possible", label: "+2 energy boost" };
      if (d === 10) return { level: "possible", label: "−2 energy drop" };
      if (d === 7) return { level: "possible", label: "+7 lift" };
      return { level: "clash", label: "key clash" };
    }
    if (d === 0) return { level: "perfect", label: "relative " + la + "↔" + lb };
    return { level: "clash", label: "key clash" };
  }

  function tier(e) { e = Number(e); if (!e) return null; return e <= 4 ? "low" : e <= 7 ? "building" : "high"; }
  var TIER_LABEL = { low: "Low 1–4", building: "Building 5–7", high: "High 8–10" };

  function roundHalfUp(x) { var a = Math.floor(Math.round(Math.abs(x) * 1e6) / 1e6 + 0.5); return x < 0 && a ? -a : a; }
  function knownEnergy(e) { e = e == null || e === "" ? NaN : Number(e); return e >= 1 && e <= 10 ? e : null; }
  function knownBpm(b) { b = b == null || b === "" ? NaN : Number(b); return b > 0 && isFinite(b) ? b : null; }

  var ENERGY_MOVES = {
    hold: { level: "perfect", label: "hold" }, step_up: { level: "perfect", label: "step up" },
    lift: { level: "clash", label: "push" }, jarring: { level: "clash", label: "jarring" },
    reset_drop: { level: "perfect", label: "trough reset" }, step_down: { level: "compatible", label: "step down" },
    unknown: { level: "unknown", label: "energy ?" }
  };
  function energyMove(move) { var m = ENERGY_MOVES[move] || ENERGY_MOVES.unknown; return { level: m.level, label: m.label, move: ENERGY_MOVES[move] ? move : "unknown" }; }

  function energyStep(prev, next, before) {
    prev = knownEnergy(prev); next = knownEnergy(next);
    if (prev == null || next == null) return { level: "unknown", label: "energy ?", move: "unknown" };
    var n = roundHalfUp(next - prev), b = knownEnergy(before);
    if (n === 0) return { level: "perfect", label: "energy hold", move: "hold" };
    if (n === 1) return { level: "perfect", label: "energy +1", move: "step_up" };
    if (n >= 4) return { level: "clash", label: "energy +" + n + ": jarring, step up one at a time", move: "jarring" };
    if (n >= 2) return { level: "clash", label: "energy +" + n + ": too steep, step up one at a time", move: "lift" };
    if (n === -1) return b != null && roundHalfUp(prev - b) === -1 ? { level: "possible", label: "second −1 in a row: drop 2–3 at once instead", move: "step_down" } : { level: "compatible", label: "energy −1", move: "step_down" };
    if (n >= -4) return { level: "perfect", label: "drop −" + -n + ": trough reset", move: "reset_drop" };
    return { level: "clash", label: "drop −" + -n + ": jarring, drop 2–4 at once", move: "jarring" };
  }
  function bpmLevel(g) { return g <= 2 ? "perfect" : g <= 4 ? "compatible" : g <= 8 ? "possible" : "clash"; }

  function bpmStep(a, b) {
    a = knownBpm(a); b = knownBpm(b);
    if (a == null || b == null) return { level: "unknown", label: "BPM ?", relation: null, gap: null };
    var d = roundHalfUp(b - a), ad = Math.abs(d);
    var dbl = Math.abs(roundHalfUp(b / 2 - a)), hlf = Math.abs(roundHalfUp(b * 2 - a));
    var rel = dbl <= hlf ? "double_time" : "half_time", g = Math.min(dbl, hlf);
    if (g < ad && g <= 8) { var lv = bpmLevel(g); return { level: lv === "perfect" ? "compatible" : lv, label: rel === "double_time" ? "double time" : "half time", relation: rel, gap: g }; }
    return { level: bpmLevel(ad), label: d === 0 ? "same BPM" : (d > 0 ? "+" : "−") + ad + " BPM", relation: "direct", gap: ad };
  }

  var EDGE_CUTS_DEFAULT = [0.25, 0.5, 0.75];
  var EDGE_BAND_LABEL = { 1: "Weak", 2: "Fair", 3: "Strong", 4: "Very strong" };

  function edgeBand(w, cuts) { cuts = cuts || EDGE_CUTS_DEFAULT; w = Number(w) || 0; return w < cuts[0] ? 1 : w < cuts[1] ? 2 : w < cuts[2] ? 3 : 4; }

  function fitEdgeCuts(weights) {
    var w = (weights || []).map(Number).filter(function (x) { return x >= 0 && x <= 1; }).sort(function (a, b) { return a - b; });
    if (w.length < 200) return { cuts: EDGE_CUTS_DEFAULT.slice(), quartiles: null, breaks: null, agree: null, links: w.length, method: "default" };
    function q(p) { var i = (w.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return +(w[lo] + (w[hi] - w[lo]) * (i - lo)).toFixed(2); }
    var quart = [q(0.25), q(0.5), q(0.75)];
    var bins = [], cnt = {}; w.forEach(function (x) { var k = Math.round(x * 100); cnt[k] = (cnt[k] || 0) + 1; });
    Object.keys(cnt).map(Number).sort(function (a, b) { return a - b; }).forEach(function (k) { bins.push([k / 100, cnt[k]]); });
    var n = bins.length, K = Math.min(4, n), INF = 1e18;
    var cw = [0], cs = [0], cq = [0];
    bins.forEach(function (b, i) { cw[i + 1] = cw[i] + b[1]; cs[i + 1] = cs[i] + b[0] * b[1]; cq[i + 1] = cq[i] + b[0] * b[0] * b[1]; });
    function ssd(i, j) { var c = cw[j] - cw[i], s = cs[j] - cs[i]; return c ? (cq[j] - cq[i]) - s * s / c : 0; }
    var D = [], P = [];
    for (var k = 0; k <= K; k++) { D[k] = []; P[k] = []; for (var j = 0; j <= n; j++) D[k][j] = INF; }
    D[0][0] = 0;
    for (k = 1; k <= K; k++) for (j = k; j <= n; j++) for (var i = k - 1; i < j; i++) { var v = D[k - 1][i] + ssd(i, j); if (v < D[k][j]) { D[k][j] = v; P[k][j] = i; } }
    var starts = [], jj = n; for (k = K; k >= 1; k--) { var ii = P[k][jj]; starts.unshift(ii); jj = ii; }
    var brk = starts.slice(1).map(function (s) { return bins[s][0]; });
    while (brk.length < 3) brk.push(1);
    var agree = brk.every(function (b, x) { return Math.abs(b - quart[x]) <= 0.1; });
    return { cuts: quart, quartiles: quart, breaks: brk, agree: agree, links: w.length, method: "quartiles" };
  }

  function edgeVisibility(links, opts) {
    opts = opts || {};
    var cuts = opts.cuts || EDGE_CUTS_DEFAULT, focus = {}, top = {}, per = {};
    (opts.focus || []).forEach(function (id) { if (id != null) focus[id] = 1; });
    links.forEach(function (l, i) { [l.source, l.target].forEach(function (id) { (per[id] = per[id] || []).push(i); }); });
    Object.keys(per).forEach(function (id) { per[id].sort(function (a, b) { return links[b].weight - links[a].weight || a - b; }).slice(0, 2).forEach(function (i) { top[i] = 1; }); });
    return links.map(function (l, i) {
      var band = edgeBand(l.weight, cuts), f = !!(focus[l.source] || focus[l.target]);
      var show = band > 1 || f || top[i] === 1 || l.source === opts.anchor || l.target === opts.anchor;
      return { link: l, band: band, show: show, focus: f, i: i };
    }).sort(function (a, b) { return a.link.weight - b.link.weight || a.i - b.i; });
  }

  function seatBox(r, labelWidth, now) { var h = Math.max(r + 5, 8); return [-h, now ? -(r + 24) : -h, Math.max(h, r + (labelWidth ? (10 + labelWidth) / (now ? 1 : 1.5) + 2 : 0)), h]; }

  function ringLayout(nodes, links, opts) {
    opts = opts || {};
    var FIRST = opts.first || 58, STEP = opts.step || 40, ASP = opts.aspect || 1.7, GAP = opts.seatGap || 30, GOLD = 2.399963, SECTOR = opts.sector || Math.PI / 6;
    var byId = {}, adj = {}, order = [];
    nodes.forEach(function (n) { byId[n.id] = n; adj[n.id] = []; order.push(n.id); });
    links.forEach(function (l) { if (byId[l.source] && byId[l.target] && l.source !== l.target) { adj[l.source].push([l.target, +l.weight || 0]); adj[l.target].push([l.source, +l.weight || 0]); } });
    if (!order.length) return { pos: {}, anchor: null, rings: 0 };
    var anchor = opts.anchor != null && byId[opts.anchor] ? opts.anchor : order.slice().sort(function (a, b) { return adj[b].length - adj[a].length || String(a).localeCompare(String(b)); })[0];
    var pos = {}, grid = {}, CELL = 64, best = {}, bestPar = {}, placedN = 0, maxRing = 0, seq = 0, outer = 0;

    var rank = {}; order.forEach(function (id, i) { rank[id] = i; });
    function heap(before) {
      var h = [];
      return {
        size: function () { return h.length; },
        push: function (e) { h.push(e); var i = h.length - 1; while (i > 0) { var p = (i - 1) >> 1; if (!before(h[i], h[p])) break; var t = h[i]; h[i] = h[p]; h[p] = t; i = p; } },
        pop: function () { var top = h[0], last = h.pop(); if (h.length) { h[0] = last; var i = 0; for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < h.length && before(h[l], h[m])) m = l; if (r < h.length && before(h[r], h[m])) m = r; if (m === i) break; var t = h[i]; h[i] = h[m]; h[m] = t; i = m; } } return top; }
      };
    }

    var next = heap(function (a, b) { return a[0] !== b[0] ? a[0] > b[0] : a[1] !== b[1] ? a[1] > b[1] : a[2] < b[2]; });

    var byLinks = order.slice().sort(function (a, b) { return adj[b].length - adj[a].length || rank[a] - rank[b]; }), lp = 0;
    function boxOf(id, x, y) { var b = byId[id].box || [-12, -12, 12, 12]; return [x + b[0], y + b[1], x + b[2], y + b[3]]; }
    function cells(bx, f) { for (var cx = Math.floor(bx[0] / CELL); cx <= Math.floor(bx[2] / CELL); cx++) for (var cy = Math.floor(bx[1] / CELL); cy <= Math.floor(bx[3] / CELL); cy++) f(cx + "," + cy); }
    function free(bx) { var ok = true; cells(bx, function (k) { if (!ok || !grid[k]) return; for (var i = 0; i < grid[k].length; i++) { var o = grid[k][i]; if (bx[0] < o[2] && o[0] < bx[2] && bx[1] < o[3] && o[1] < bx[3]) { ok = false; return; } } }); return ok; }
    function put(id, x, y, ring) {
      pos[id] = { x: x, y: y, ring: ring }; placedN++; maxRing = Math.max(maxRing, ring);
      var bx = boxOf(id, x, y); cells(bx, function (k) { (grid[k] = grid[k] || []).push(bx); });
      adj[id].forEach(function (e) { var j = e[0]; if (!pos[j] && (best[j] == null || e[1] > best[j])) { best[j] = e[1]; bestPar[j] = id; next.push([e[1], adj[j].length, rank[j], j]); } });
    }
    function angDiff(a, b) { var d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; }

    function seatCount(rg) { return Math.max(8, Math.floor(2 * Math.PI * (FIRST + (rg - 1) * STEP) / GAP)); }
    function seatAngle(count, k) { return 2 * Math.PI * k / count - Math.PI / 2; }
    put(anchor, 0, 0, 0);
    var prev = opts.prev || {};
    if (prev[anchor] && prev[anchor].ring === 0) order.forEach(function (id) { var p = prev[id]; if (!pos[id] && p && p.ring > 0 && free(boxOf(id, p.x, p.y))) put(id, p.x, p.y, p.ring); });
    while (placedN < order.length) {
      var id = null;
      while (next.size()) { var e = next.pop(); if (!pos[e[3]] && e[0] === best[e[3]]) { id = e[3]; break; } }
      var par = id == null ? null : bestPar[id];
      if (id == null) { while (pos[byLinks[lp]]) lp++; id = byLinks[lp]; }
      if (par == null && !outer) outer = maxRing + 1;
      var minRing = par == null ? outer : par === anchor ? 1 : pos[par].ring, bound = par != null && par !== anchor;
      var target = (par == null || par === anchor) ? -Math.PI / 2 + (seq++) * GOLD : Math.atan2(pos[par].y, pos[par].x / ASP);
      var done = false;
      for (var rg = Math.max(1, minRing); rg < minRing + 400 && !done; rg++) {

        var R = FIRST + (rg - 1) * STEP, count = seatCount(rg), k0 = 0, d0 = Infinity;
        var guess = Math.round((target + Math.PI / 2) * count / (2 * Math.PI));
        for (var g = guess - 1; g <= guess + 1; g++) { var gi = ((g % count) + count) % count, gd = angDiff(seatAngle(count, gi), target); if (gd < d0 || (gd === d0 && gi < k0)) { d0 = gd; k0 = gi; } }
        var lo = k0, hi = (k0 + 1) % count, dl = d0, dh = angDiff(seatAngle(count, hi), target);
        for (var taken = 0; taken < count && !done; taken++) {
          var useLo = taken + 1 === count ? true : dl !== dh ? dl < dh : lo < hi, a = seatAngle(count, useLo ? lo : hi);
          if (bound && (useLo ? dl : dh) > SECTOR + 1e-9) break;
          var x = +(R * ASP * Math.cos(a)).toFixed(1), y = +(R * Math.sin(a)).toFixed(1);
          if (free(boxOf(id, x, y))) { put(id, x, y, rg); done = true; break; }
          if (useLo) { lo = (lo - 1 + count) % count; dl = angDiff(seatAngle(count, lo), target); } else { hi = (hi + 1) % count; dh = angDiff(seatAngle(count, hi), target); }
        }
      }
      if (!done) put(id, 0, FIRST + (maxRing + 1) * STEP, maxRing + 1);
      if (par == null) outer = Math.max(outer, pos[id].ring);
    }
    return { pos: pos, anchor: anchor, rings: maxRing };
  }

  function neighbourhood(nodes, links, opts) {
    opts = opts || {};
    var STEPS = opts.steps == null ? 3 : opts.steps, MAX = opts.max == null ? 200 : opts.max;
    var adj = {}, order = [];
    nodes.forEach(function (n) { adj[n.id] = []; order.push(n.id); });
    links.forEach(function (l) { if (adj[l.source] && adj[l.target] && l.source !== l.target) { adj[l.source].push([l.target, +l.weight || 0]); adj[l.target].push([l.source, +l.weight || 0]); } });
    if (!order.length) return { ids: [], hops: {}, anchor: null, total: 0, capped: false };
    var anchor = opts.anchor != null && adj[opts.anchor] ? opts.anchor : order.reduce(function (a, b) { return adj[b].length > adj[a].length || (adj[b].length === adj[a].length && String(b).localeCompare(String(a)) < 0) ? b : a; });
    var heap = [], seq = 0;
    function before(a, b) { return a.w !== b.w ? a.w > b.w : a.deg !== b.deg ? a.deg > b.deg : a.seq < b.seq; }
    function push(e) { heap.push(e); var i = heap.length - 1; while (i > 0) { var p = (i - 1) >> 1; if (!before(heap[i], heap[p])) break; var t = heap[i]; heap[i] = heap[p]; heap[p] = t; i = p; } }
    function pop() { var top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; var i = 0; for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && before(heap[l], heap[m])) m = l; if (r < heap.length && before(heap[r], heap[m])) m = r; if (m === i) break; var t = heap[i]; heap[i] = heap[m]; heap[m] = t; i = m; } } return top; }
    var hops = {}, ids = [];
    function take(id, h) { hops[id] = h; ids.push(id); if (h < STEPS) adj[id].forEach(function (e) { if (hops[e[0]] == null) push({ id: e[0], w: e[1], deg: adj[e[0]].length, h: h + 1, seq: seq++ }); }); }
    take(anchor, 0);
    var capped = false;
    while (heap.length) {
      var e = pop(); if (hops[e.id] != null) continue;
      if (ids.length >= MAX) { capped = true; break; }
      take(e.id, e.h);
    }
    return { ids: ids, hops: hops, anchor: anchor, total: order.length, capped: capped };
  }

  function toDate(d) { return d instanceof Date ? d : new Date(d); }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var WDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var WDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function parts(d) {
    try {
      var p = {}; new Intl.DateTimeFormat("en-AU", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(toDate(d)).forEach(function (x) { p[x.type] = x.value; });
      var wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[String(p.weekday).slice(0, 3)];
      return { y: +p.year, m: +p.month, d: +p.day, wd: wd, hh: p.hour === "24" ? "00" : p.hour, mm: p.minute };
    } catch (e) { return null; }
  }

  function dateOnly(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s)); return m ? { y: +m[1], m: +m[2], d: +m[3], wd: new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay() } : null; }
  function fmt(d, o) { try { return new Intl.DateTimeFormat(LOCALE, Object.assign({ timeZone: TZ }, o)).format(toDate(d)); } catch (e) { return ""; } }
  var format = {
    date: function (d) { var p = dateOnly(d) || parts(d); return p ? p.d + " " + MONTHS[p.m - 1] + " " + p.y : ""; },
    day: function (d) { var p = dateOnly(d) || parts(d); return p ? WDAYS[p.wd] + " " + p.d + " " + MONTHS[p.m - 1] : ""; },
    month: function (d) { var p = dateOnly(d) || parts(d); return p ? MONTHS[p.m - 1] + " " + p.y : ""; },
    time: function (d) { var p = parts(d); return p ? p.hh + ":" + p.mm : ""; },
    dateTime: function (d) { return format.date(d) + ", " + format.time(d); },
    zone: function (d) { var p = ""; try { p = new Intl.DateTimeFormat(LOCALE, { timeZone: TZ, timeZoneName: "short" }).formatToParts(toDate(d)).filter(function (x) { return x.type === "timeZoneName"; })[0].value; } catch (e) {} return p; },
    stamp: function (d) { return format.dateTime(d) + " " + format.zone(d); },
    relative: function (d, now) {
      var s = Math.round(((now ? toDate(now) : new Date()) - toDate(d)) / 1000);
      if (s < 45) return "just now";
      if (s < 3600) return Math.round(s / 60) + " min ago";
      if (s < 86400) return Math.round(s / 3600) + " h ago";
      if (s < 7 * 86400) return Math.round(s / 86400) + " d ago";
      return format.date(d);
    },

    duration: function (sec) {
      if (sec == null || isNaN(sec)) return "–";
      sec = Math.round(sec); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
      return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0");
    },

    span: function (sec) { var m = Math.round(sec / 60), h = Math.floor(m / 60); return h ? h + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min"; },
    count: function (n) { return n == null ? "–" : Number(n).toLocaleString(LOCALE); },
    bpm: function (b) { return b == null ? "–" : (Math.round(b * 10) / 10).toLocaleString(LOCALE, { maximumFractionDigits: 1 }); },
    percent: function (x, digits) { return x == null ? "–" : (x * 100).toFixed(digits || 0) + "%"; },
    dateOnly: function (s) { var p = dateOnly(s); return p ? p.d + " " + MONTHS[p.m - 1] + " " + p.y : ""; },

    dayLong: function (d) { var p = dateOnly(d) || parts(d); return p ? WDAYS_LONG[p.wd] + " " + p.d + " " + MONTHS_LONG[p.m - 1] + " " + p.y : ""; },

    range: function (a, b) {
      var p = dateOnly(a), q = dateOnly(b);
      if (!p && !q) return "";
      if (!p || !q) { p = p || q; return WDAYS[p.wd] + " " + p.d + " " + MONTHS[p.m - 1] + " " + p.y; }
      if (a > b) { var t = p; p = q; q = t; }
      var end = WDAYS[q.wd] + " " + q.d + " " + MONTHS[q.m - 1] + " " + q.y;
      if (p.y === q.y && p.m === q.m && p.d === q.d) return end;
      if (p.y === q.y && p.m === q.m) return WDAYS[p.wd] + " " + p.d + " – " + end;
      if (p.y === q.y) return WDAYS[p.wd] + " " + p.d + " " + MONTHS[p.m - 1] + " – " + end;
      return WDAYS[p.wd] + " " + p.d + " " + MONTHS[p.m - 1] + " " + p.y + " – " + end;
    }
  };

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function isoOf(y, m, d) { var t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() + "-" + pad2(t.getUTCMonth() + 1) + "-" + pad2(t.getUTCDate()); }
  function utc(iso) { var p = dateOnly(iso); return p ? Date.UTC(p.y, p.m - 1, p.d) : NaN; }
  var calendar = {

    today: function (now) { var p = parts(now || new Date()); return p ? isoOf(p.y, p.m, p.d) : null; },
    iso: isoOf,

    month: function (y, m) {
      var first = new Date(Date.UTC(y, m - 1, 1)), n = new Date(Date.UTC(y, m, 0)).getUTCDate();
      var lead = (first.getUTCDay() + 6) % 7, weeks = [], week = [], i;
      for (i = 0; i < lead; i++) week.push(null);
      for (i = 1; i <= n; i++) {
        week.push({ iso: isoOf(y, m, i), y: y, m: m, d: i, wd: (first.getUTCDay() + i - 1) % 7 });
        if (week.length === 7) { weeks.push(week); week = []; }
      }
      if (week.length) { while (week.length < 7) week.push(null); weeks.push(week); }
      return weeks;
    },
    addDays: function (iso, n) { var t = utc(iso); if (isNaN(t)) return null; t = new Date(t + n * 86400000); return isoOf(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); },

    addMonths: function (iso, n) {
      var p = dateOnly(iso); if (!p) return null;
      var k = p.y * 12 + (p.m - 1) + n, y = Math.floor(k / 12), m = k - y * 12 + 1, last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return isoOf(y, m, Math.min(p.d, last));
    },

    compare: function (a, b) { return a === b ? 0 : (a < b ? -1 : 1); },

    days: function (a, b) { var x = utc(a), y = utc(b); return isNaN(x) || isNaN(y) ? 0 : Math.abs(Math.round((y - x) / 86400000)) + 1; },

    weekStart: function (iso) { var p = dateOnly(iso); return p ? calendar.addDays(iso, -((p.wd + 6) % 7)) : null; },

    preset: function (id, today) {
      var t = today || calendar.today(), mon = calendar.weekStart(t);
      switch (id) {
        case "last-7-days": return [calendar.addDays(t, -6), t];
        case "last-30-days": return [calendar.addDays(t, -29), t];
        case "this-year": return [t.slice(0, 4) + "-01-01", t];
        case "last-week": return [calendar.addDays(mon, -7), calendar.addDays(mon, -1)];
        case "this-week": return [mon, calendar.addDays(mon, 6)];
        case "next-week": return [calendar.addDays(mon, 7), calendar.addDays(mon, 13)];
      }
      return null;
    },
    PRESET_LABELS: { "last-7-days": "Last 7 days", "last-30-days": "Last 30 days", "this-year": "This year", "last-week": "Last week", "this-week": "This week", "next-week": "Next week" },
    MONTHS_LONG: MONTHS_LONG, WDAYS_LONG: WDAYS_LONG
  };

  var STATUS_MAP = {

    pending: ["idle", "Queued"], queued: ["idle", "Queued"], running: ["running", "Running"], processing: ["running", "Processing"], in_progress: ["running", "In progress"], validating: ["running", "Validating"],
    completed: ["ok", "Done"], success: ["ok", "Done"], skipped: ["idle", "Skipped"], partial: ["warn", "Partly done"], cancelled: ["idle", "Cancelled"], timeout: ["bad", "Timed out"], failed: ["bad", "Failed"], error: ["bad", "Error"],
    idle: ["idle", "Idle"], disabled: ["idle", "Off"], circuit_open: ["bad", "Paused after errors"], cooldown: ["warn", "Cooling down"],

    healthy: ["ok", "Healthy"], ok: ["ok", "OK"], degraded: ["warn", "Degraded"], unhealthy: ["bad", "Down"], critical: ["bad", "Critical"], untested: ["idle", "Not tested"], not_configured: ["idle", "Not set up"], not_initialized: ["idle", "Starting"],

    closed: ["ok", "Normal"], half_open: ["warn", "Testing"], open: ["bad", "Paused after errors"],

    warning: ["warn", "Warning"], info: ["info", "Note"],

    saving: ["running", "Saving…"], saved: ["ok", "Saved"]
  };
  var GLYPH = { ok: "●", fair: "◐", warn: "▲", bad: "✕", info: "i", running: "↻", idle: "–", perfect: "●", compatible: "◐", possible: "○", clash: "✕", unknown: "?" };

  var DOMAIN_MAP = {
    confidence: { high: ["ok", "High confidence"], medium: ["fair", "Medium confidence"], low: ["warn", "Low confidence"] },
    priority: { critical: ["bad", "Critical"], high: ["info", "High priority"], medium: ["idle", "Medium priority"], low: ["idle", "Low priority"] }
  };

  function status(raw, domain) { var k = String(raw || "").toLowerCase(); var v = (domain && DOMAIN_MAP[domain] && DOMAIN_MAP[domain][k]) || STATUS_MAP[k]; return v ? { status: v[0], label: v[1], glyph: GLYPH[v[0]] } : { status: "info", label: String(raw == null ? "–" : raw), glyph: GLYPH.info }; }

  var html = {
    energy: function (e) {
      if (!e) return '<span class="sn-none">–</span>';
      var segs = ""; for (var i = 1; i <= 10; i++) segs += '<i class="' + (i <= e ? "on" : "") + '"></i>';
      return '<span class="sn-energy" title="Energy ' + e + " · " + TIER_LABEL[tier(e)] + '"><span class="sn-energy__bar" aria-hidden="true">' + segs + '</span><span class="sn-energy__n">' + e + '</span><span class="sn-sr"> of 10, ' + tier(e) + " tier</span></span>";
    },
    key: function (k, withName) {
      var c = camelot(k);
      if (!c) return '<span class="sn-key" data-unknown><span aria-hidden="true">–</span><span class="sn-sr">Key not set</span></span>';
      return '<span class="sn-key" data-key="' + c + '" title="' + esc(KEY_NAMES[c]) + '">' + c + (withName ? ' <span class="sn-key__name">' + esc(KEY_NAMES[c]) + "</span>" : "") + "</span>";
    },
    pill: function (raw, label) { var s = status(raw); return '<span class="sn-pill" data-status="' + s.status + '">' + esc(label || s.label) + "</span>"; },
    compat: function (level, label) { return '<span class="sn-pill" data-compat="' + esc(level) + '">' + esc(label || level) + "</span>"; },
    link: function (mod, href, text) { return '<a class="sn-link sn-m-' + esc(mod) + '" href="' + esc(href) + '">' + esc(text) + "</a>"; },
    title: function (lead, title, size) { return '<h1 class="sn-title ' + (size || "title-m") + '"><span class="sn-lead">' + esc(lead) + ":</span> " + esc(title) + "</h1>"; }
  };

  function dateRange(el, opts) {
    opts = opts || {};
    var C = calendar, today = opts.today || C.today(), uid = "sn-dr-" + (++dateRange.n);
    var from = opts.from || null, to = opts.to || null, pressed = opts.preset || null;
    var marks = {}, key = [], seen = {};
    (opts.marks || []).forEach(function (mk) {
      (marks[mk.date] = marks[mk.date] || []).push(mk);
      var k = (mk.code || "·") + "|" + mk.kind;
      if (!seen[k]) { seen[k] = 1; key.push(mk); }
    });
    var presets = (opts.presets || ["last-7-days", "last-30-days", "this-year"]).map(function (p) {
      return typeof p === "string" ? { id: p, label: C.PRESET_LABELS[p], range: function () { return C.preset(p, today); } } : { id: p.id, label: p.label, range: typeof p.range === "function" ? p.range : function () { return p.range; } };
    });
    var focusIso = from || today, view = (from || today).slice(0, 8) + "01";

    el.classList.add("sn-date-range");
    el.innerHTML =
      '<div class="sn-popover__head"><h3 class="sn-popover__title" id="' + uid + '-t" tabindex="-1">' + esc(opts.title || "Pick the dates") + "</h3>" +
      '<button class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet" type="button" aria-label="Close" title="Close" data-dr="close">' + icon("x") + "</button></div>" +
      '<div class="sn-date-range__body"><div class="sn-date-range__months"></div>' +
      (presets.length ? '<div class="sn-date-range__presets" role="group" aria-label="Preset dates">' + presets.map(function (p) { return '<button type="button" class="sn-chip" aria-pressed="false" data-preset="' + esc(p.id) + '">' + esc(p.label) + "</button>"; }).join("") + "</div>" : "") +
      "</div>" +
      (key.length ? '<ul class="sn-date-range__key" aria-label="Key">' + key.map(function (mk) { return "<li>" + (mk.code ? '<span class="sn-date-range__code">' + esc(mk.code) + "</span>" : '<span class="sn-date-range__dot" aria-hidden="true"></span>') + " " + esc(mk.kind) + "</li>"; }).join("") + '<li><span class="sn-date-range__now-bar" aria-hidden="true"></span> Today</li></ul>' : "") +
      '<div class="sn-date-range__foot"><p class="sn-date-range__sum"></p>' +
      '<button type="button" class="sn-btn sn-btn--quiet" data-dr="clear">Clear</button>' +
      '<button type="button" class="sn-btn sn-btn--primary" data-dr="apply">' + esc(opts.outcome || "Use these dates") + "</button></div>" +
      '<p class="sn-sr" role="status" aria-live="polite" id="' + uid + '-live"></p>';
    el.setAttribute("role", el.getAttribute("role") || "dialog");
    el.setAttribute("aria-labelledby", uid + "-t");
    var monthsEl = el.querySelector(".sn-date-range__months"), live = el.querySelector("#" + uid + "-live"), sumEl = el.querySelector(".sn-date-range__sum");

    function rangeOf(iso) {
      if (!from) return null;
      var b = to || from;
      if (iso === from && iso === b) return "single";
      if (iso === from) return "start";
      if (iso === b) return "end";
      return iso > from && iso < b ? "in" : null;
    }
    function nameOf(iso, r) {
      var s = format.dayLong(iso);
      (marks[iso] || []).forEach(function (mk) { s += ", " + mk.name + (mk.kind && mk.kind.toLowerCase() !== mk.name.toLowerCase() ? ", " + mk.kind.toLowerCase() : ""); });
      if (iso === today) s += ", today";
      if (r === "start") s += ", start of range"; else if (r === "end") s += ", end of range"; else if (r === "in") s += ", in range"; else if (r === "single") s += ", start and end of range";
      return s;
    }
    function monthHtml(first, idx) {
      var y = +first.slice(0, 4), m = +first.slice(5, 7), id = uid + "-m" + idx;
      var head = '<div class="sn-date-range__head">' +
        (idx === 0 ? '<button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet" data-dr="prev" aria-label="Previous month" title="Previous month">' + icon("chevron-left") + "</button>" : '<span class="sn-date-range__spacer"></span>') +
        '<h4 class="sn-date-range__title" id="' + id + '">' + MONTHS_LONG[m - 1] + " " + y + "</h4>" +
        '<button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet' + (idx === 0 ? " sn-date-range__next" : "") + '" data-dr="next" aria-label="Next month" title="Next month">' + icon("chevron-right") + "</button></div>";
      var rows = C.month(y, m).map(function (w) {
        return "<tr>" + w.map(function (c) {
          if (!c) return '<td role="gridcell" class="sn-date-range__blank"></td>';

          var r = rangeOf(c.iso), mk = marks[c.iso] || [], codes = mk.filter(function (x) { return x.code; }).slice(0, 2), dot = mk.filter(function (x) { return !x.code; })[0];
          var tip = mk.map(function (x) { return x.name; }).concat(c.iso === today ? ["Today"] : []).join(" · ");
          return '<td role="gridcell"' + (r ? ' aria-selected="true"' : "") + ">" +
            '<button type="button" class="sn-date-range__day" data-iso="' + c.iso + '" tabindex="' + (c.iso === focusIso ? 0 : -1) + '"' +
            (r ? ' data-range="' + r + '"' : "") + (c.iso === today ? ' data-today aria-current="date"' : "") + (codes.length ? ' data-mark' : "") + (codes.length > 1 ? ' data-marks="2"' : "") +
            (tip ? ' title="' + esc(tip) + '"' : "") + ' aria-label="' + esc(nameOf(c.iso, r)) + '">' +
            '<span class="sn-date-range__n">' + c.d + "</span>" +
            codes.map(function (x) { return '<span class="sn-date-range__mark" aria-hidden="true">' + esc(x.code) + "</span>"; }).join("") +
            (dot ? '<span class="sn-date-range__dot" aria-hidden="true"></span>' : "") + "</button></td>";
        }).join("") + "</tr>";
      }).join("");
      var dow = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map(function (d) { return '<th scope="col" abbr="' + d + '" class="sn-date-range__dow"><span aria-hidden="true">' + d.slice(0, 2) + '</span><span class="sn-sr">' + d + "</span></th>"; }).join("");
      return '<div class="sn-date-range__month">' + head + '<table class="sn-date-range__grid" role="grid" aria-labelledby="' + id + '"><thead><tr>' + dow + "</tr></thead><tbody>" + rows + "</tbody></table></div>";
    }
    function render(keepFocus) {
      var had = keepFocus && el.contains(document.activeElement) && document.activeElement.classList.contains("sn-date-range__day");
      monthsEl.innerHTML = monthHtml(view, 0) + monthHtml(C.addMonths(view, 1), 1);

      if (!monthsEl.querySelector('[tabindex="0"]')) { var b = monthsEl.querySelector(".sn-date-range__day"); if (b) { b.tabIndex = 0; focusIso = b.getAttribute("data-iso"); } }
      el.querySelectorAll("[data-preset]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-preset") === pressed)); });
      sumEl.innerHTML = from ? "<b>" + esc(format.range(from, to || from)) + "</b>" + (to ? " · " + C.days(from, to) + (C.days(from, to) === 1 ? " day" : " days") : " · pick the end date") : "No dates picked";
      el.querySelector('[data-dr="apply"]').setAttribute("aria-disabled", String(!from));
      if (had) focusDay(focusIso);
    }
    function visible(iso) { var b = monthsEl.querySelector('[data-iso="' + iso + '"]'); return b && b.offsetParent !== null ? b : null; }
    function moveTo(iso) {
      focusIso = iso;
      if (!visible(iso)) {
        var first = iso.slice(0, 8) + "01", one = !monthsEl.children[1] || monthsEl.children[1].offsetParent === null;
        view = !one && first > view ? C.addMonths(first, -1) : first;
        render(false);
      }
      monthsEl.querySelectorAll('.sn-date-range__day[tabindex="0"]').forEach(function (b) { b.tabIndex = -1; });
      focusDay(iso);
    }
    function focusDay(iso) { var b = visible(iso); if (b) { b.tabIndex = 0; b.focus(); } }
    function say(s) { live.textContent = ""; setTimeout(function () { live.textContent = s; }, 30); }
    function changed(announce) {
      render(true);
      if (announce) say(from && to ? format.range(from, to) + ", " + C.days(from, to) + (C.days(from, to) === 1 ? " day" : " days") + " picked." : from ? "From " + format.dayLong(from) + ". Now pick the end date." : "Dates cleared.");
      if (opts.onChange) opts.onChange(from, to, pressed);
    }
    function pick(iso) {
      pressed = null; focusIso = iso;
      if (!from || to) { from = iso; to = null; }
      else if (iso < from) { to = from; from = iso; }
      else { to = iso; }
      changed(true);
    }
    function showRange() {
      if (!from) return;
      var a = from.slice(0, 8) + "01", b = (to || from).slice(0, 8) + "01", one = monthsEl.children[1] && monthsEl.children[1].offsetParent === null;
      view = one || a === b || C.addMonths(a, 1) === b ? a : C.addMonths(b, -1);
      focusIso = a === view ? from : (to || from);
    }

    el.addEventListener("click", function (e) {
      var t = e.target.closest("button"); if (!t || !el.contains(t)) return;
      var a = t.getAttribute("data-dr");
      if (t.classList.contains("sn-date-range__day")) { pick(t.getAttribute("data-iso")); return; }
      if (t.hasAttribute("data-preset")) {
        var p = presets.filter(function (x) { return x.id === t.getAttribute("data-preset"); })[0], r = p.range();
        from = r[0]; to = r[1]; pressed = p.id; showRange(); render(false);
        say(p.label + ": " + format.range(from, to) + ", " + C.days(from, to) + " days.");
        if (opts.onChange) opts.onChange(from, to, pressed);
        return;
      }
      if (a === "prev" || a === "next") { view = C.addMonths(view, a === "prev" ? -1 : 1); focusIso = view; render(false); say(el.querySelector(".sn-date-range__title").textContent); return; }
      if (a === "clear") { from = to = null; pressed = null; changed(true); if (opts.onClear) opts.onClear(); return; }
      if (a === "apply") { if (!from) return; if (!to) to = from; if (opts.onApply) opts.onApply(from, to); return; }
      if (a === "close" && opts.onClose) opts.onClose();
    });
    el.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (opts.onClose) opts.onClose(); return; }
      var t = e.target; if (!t.classList || !t.classList.contains("sn-date-range__day")) return;
      var iso = t.getAttribute("data-iso"), wd = (dateOnly(iso).wd + 6) % 7, n = null;
      switch (e.key) {
        case "ArrowLeft": n = C.addDays(iso, -1); break;
        case "ArrowRight": n = C.addDays(iso, 1); break;
        case "ArrowUp": n = C.addDays(iso, -7); break;
        case "ArrowDown": n = C.addDays(iso, 7); break;
        case "Home": n = C.addDays(iso, -wd); break;
        case "End": n = C.addDays(iso, 6 - wd); break;
        case "PageUp": n = C.addMonths(iso, e.shiftKey ? -12 : -1); break;
        case "PageDown": n = C.addMonths(iso, e.shiftKey ? 12 : 1); break;
        case "Enter": case " ": e.preventDefault(); pick(iso); return;
        default: return;
      }
      e.preventDefault(); moveTo(n);
    });

    render(false); showRange(); render(false);
    var api = {
      el: el,
      get: function () { return { from: from, to: to, preset: pressed }; },

      set: function (a, b, presetId) { from = a || null; to = b || null; if (from && to && to < from) { var x = from; from = to; to = x; } pressed = presetId || null; showRange(); render(false); },

      focus: function () { var iso = from || today; if (!visible(iso)) { view = iso.slice(0, 8) + "01"; render(false); } focusIso = iso; monthsEl.querySelectorAll('.sn-date-range__day[tabindex="0"]').forEach(function (b) { b.tabIndex = -1; }); focusDay(iso); },
      show: function (iso) { view = iso.slice(0, 8) + "01"; render(false); }
    };
    return api;
  }
  dateRange.n = 0;

  var CSV_GUARD = /^[=+\-@\t\r]/;
  var CSV_NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)$/;
  var csv = {
    BOM: "﻿", EOL: "\r\n",

    guarded: function (s) { return CSV_GUARD.test(String(s)); },

    cell: function (value, opts) {
      if (value == null || (typeof value === "number" && !isFinite(value))) return "";
      var s = String(value), numeric = typeof value === "number" || !!(opts && opts.numeric && CSV_NUMBER.test(s));
      if (!numeric && CSV_GUARD.test(s)) s = "'" + s;
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    },

    row: function (values) {
      return values.map(function (v) { return v !== null && typeof v === "object" && "value" in v ? csv.cell(v.value, v) : csv.cell(v); }).join(",");
    },

    file: function (header, rows) {
      return csv.BOM + [csv.row(header)].concat((rows || []).map(csv.row)).join(csv.EOL) + csv.EOL;
    }
  };

  function tracklistText(name, tracks) {
    tracks = tracks || []; var t = 0, total = 0, lines = [];
    tracks.forEach(function (x) { total += Number(x.dur) > 0 ? Number(x.dur) : 0; });
    lines.push((name ? String(name) + " · " : "") + format.span(total) + " · " + tracks.length + (tracks.length === 1 ? " track" : " tracks"));
    tracks.forEach(function (x, i) {
      var key = camelot(x.key) || "–", bpm = knownBpm(x.bpm), clean = function (v) { return String(v == null ? "" : v).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "").replace(/\s+/g, " ").trim(); };
      var tt = Math.round(t), m = Math.floor(tt / 60), sec = tt % 60;
      lines.push(pad2(i + 1) + "  " + m + ":" + pad2(sec) + "  " + clean(x.artist) + " – " + clean(x.title) + "  [" + key + " · " + (bpm ? Math.round(bpm) : "–") + "]");
      t += Number(x.dur) > 0 ? Number(x.dur) : 0;
    });
    return lines.join("\n") + "\n";
  }

  var PREF_KEYS = { theme: "sn-theme", textSize: "sn-text-size", density: "sn-density", motion: "sn-motion", singleKey: "sn-single-key" };
  var KEPT = {}, REFUSED = {};
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function refused(k, err) {
    var kind = k.replace(/:.*$/, ""); if (REFUSED[kind]) return; REFUSED[kind] = 1;
    var name = kind.replace(/^sn-/, "").replace(/-/g, " ") + (kind === "sn-dismiss" ? "ed warning" : " setting");
    var what = "browser storage refused the " + name + ": kept for this visit only", type = err && err.name ? err.name : "Error";
    try {
      var d = window.SongNodes && window.SongNodes.diag;
      if (d && typeof d.warn === "function") d.warn("storage", what, { name: name, type: type });
      else if (window.console && console.warn) console.warn("SongNodes: " + what + " (" + type + ").");
    } catch (e2) {}
  }
  function store(k, v) {
    try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); delete KEPT[k]; return true; }
    catch (e) { KEPT[k] = v == null ? null : String(v); refused(k, e); return false; }
  }
  function read(k) { if (hasOwn(KEPT, k)) return KEPT[k]; try { return localStorage.getItem(k); } catch (e) { return null; } }
  var prefs = {

    setTheme: function (t) { var root = document.documentElement; if (!t || t === "system") { store(PREF_KEYS.theme, null); prefs.applySystem(); } else { store(PREF_KEYS.theme, t); root.setAttribute("data-theme", t); } },
    applySystem: function () { var light = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches; document.documentElement.setAttribute("data-theme", light ? "light" : "dark"); },
    setTextSize: function (s) { store(PREF_KEYS.textSize, s); if (s && s !== "m") document.documentElement.setAttribute("data-text-size", s); else document.documentElement.removeAttribute("data-text-size"); },

    setMotion: function (m) { store(PREF_KEYS.motion, m === "system" ? null : m); if (m && m !== "system") document.documentElement.setAttribute("data-motion", m); else document.documentElement.removeAttribute("data-motion"); },

    setSingleKey: function (on) { on = on !== false && on !== "off"; store(PREF_KEYS.singleKey, on ? null : "off"); if (on) document.documentElement.removeAttribute("data-single-key"); else document.documentElement.setAttribute("data-single-key", "off"); },
    singleKeyOn: function () { return read(PREF_KEYS.singleKey) !== "off"; },

    singleKeyBlocked: function (e) { if (e.ctrlKey || e.metaKey || e.altKey) return false; var t = e.target || {}; if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || "") || t.isContentEditable) return true; return !prefs.singleKeyOn(); },
    setDensity: function (d) { store(PREF_KEYS.density, d); document.documentElement.setAttribute("data-density", d === "compact" ? "compact" : "comfortable"); },

    init: function () { var t = read(PREF_KEYS.theme); if (t) document.documentElement.setAttribute("data-theme", t); else prefs.applySystem(); var s = read(PREF_KEYS.textSize); if (s && s !== "m") document.documentElement.setAttribute("data-text-size", s); document.documentElement.setAttribute("data-density", read(PREF_KEYS.density) === "compact" ? "compact" : "comfortable"); var mo = read(PREF_KEYS.motion); if (mo) document.documentElement.setAttribute("data-motion", mo); if (read(PREF_KEYS.singleKey) === "off") document.documentElement.setAttribute("data-single-key", "off"); },
    get: function () { return { theme: read(PREF_KEYS.theme) || "system", textSize: read(PREF_KEYS.textSize) || "m", density: read(PREF_KEYS.density) || "comfortable", motion: read(PREF_KEYS.motion) || "system", singleKey: read(PREF_KEYS.singleKey) === "off" ? "off" : "on" }; },

    keptForVisit: function () { return Object.keys(KEPT); }
  };

  var ROW_ICONS_MAX = 4;
  function rowActions(list, o) {
    o = o || {}; var row = o.row || "", pre = (o.id || "ra") + "-", S = window.SongNodes;
    var visible = [], kebab = [];
    (list || []).forEach(function (x) { if (!x.menu && !x.danger && visible.length < ROW_ICONS_MAX) visible.push(x); else kebab.push(x); });
    var icons = visible.map(function (x, i) {
      var tip = x.tip ? (String(x.tip).indexOf(x.name) === 0 ? x.tip : x.name + ". " + x.tip) : x.name;
      return { id: pre + "t" + i, label: x.label || (row ? x.name + ": " + row : x.name), tip: tip, icon: x.icon, act: x.act || x.id, state: x.state, pressed: x.pressed, go: x.go, href: x.href };
    });
    var h = '<div class="sn-ract-zone sn-ract-zone--icons">' + (S && S.suggestionActions ? S.suggestionActions(icons, { label: row ? "Actions for " + row : "Actions" }) : "");
    if (kebab.length) {
      var dangerAt = -1; kebab.forEach(function (x, i) { if (x.danger) dangerAt = i; });
      if (dangerAt >= 0 && dangerAt !== kebab.length - 1) kebab.push(kebab.splice(dangerAt, 1)[0]);
      h += '<div class="sn-overflow-menu sn-ract-menu"><button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-ract-kebab" id="' + pre + 'kb" aria-haspopup="menu" aria-expanded="false" aria-controls="' + pre + 'menu" aria-label="' + esc(row ? "More actions for " + row : "More actions") + '">' + icon("ellipsis-vertical") + "</button>" +
        '<div class="sn-overflow-menu__menu sn-ract-panel" role="menu" id="' + pre + 'menu" aria-labelledby="' + pre + 'kb" hidden>' + kebab.map(function (x, i) {
          var rid = x.reason ? pre + "r" + i : "";
          return (x.danger ? '<div class="sn-overflow-menu__sep" role="separator"></div>' : "") +
            '<button type="button" tabindex="-1" role="menuitem" class="sn-overflow-menu__item' + (x.danger ? " sn-overflow-menu__item--danger" : "") + '" data-act="' + esc(x.act || x.id) + '"' + (rid ? ' aria-disabled="true" aria-describedby="' + rid + '"' : "") + ">" +
            icon(x.danger ? "trash-2" : x.icon || "circle-dot", { size: 16 }) + '<span class="sn-overflow-menu__label"><span class="sn-overflow-menu__text">' + esc(x.name) + "</span>" + (rid ? '<span class="sn-overflow-menu__reason" id="' + rid + '">' + esc(x.reason) + "</span>" : "") + "</span></button>";
        }).join("") + "</div></div>";
    }
    return h + "</div>";
  }

  var rowMenusOn = false, rowMenuAct = null;
  function rowMenus(onAct) {
    if (onAct) rowMenuAct = onAct; if (rowMenusOn || typeof document === "undefined") return; rowMenusOn = true;
    function panelOf(kb) { return document.getElementById(kb.getAttribute("aria-controls")); }
    function items(p) { return Array.prototype.slice.call(p.querySelectorAll('[role="menuitem"]')); }
    function close(kb, back) { var p = panelOf(kb); if (p) p.hidden = true; kb.setAttribute("aria-expanded", "false"); if (back) kb.focus(); }
    function openKb() { return document.querySelector('.sn-ract-kebab[aria-expanded="true"]'); }
    document.addEventListener("click", function (e) {
      var kb = e.target.closest ? e.target.closest(".sn-ract-kebab") : null;
      if (kb) { var was = kb.getAttribute("aria-expanded") === "true", o = openKb(); if (o && o !== kb) close(o, false); if (was) { close(kb, true); return; }
        var p = panelOf(kb); if (!p) return; p.hidden = false; kb.setAttribute("aria-expanded", "true"); var f = items(p)[0]; if (f) f.focus(); return; }
      var it = e.target.closest ? e.target.closest('.sn-ract-panel [role="menuitem"]') : null;
      if (it) { var k = document.querySelector('.sn-ract-kebab[aria-controls="' + it.closest(".sn-ract-panel").id + '"]'); if (it.getAttribute("aria-disabled") === "true") return;
        close(k, true); if (rowMenuAct) rowMenuAct(it.getAttribute("data-act"), it, k); return; }
      var ok = openKb(); if (ok && !panelOf(ok).contains(e.target)) close(ok, false);
    });
    document.addEventListener("keydown", function (e) {
      var kb = openKb(); if (!kb) return; var p = panelOf(kb), it = items(p), i = it.indexOf(document.activeElement);
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(kb, true); }
      else if (i < 0) return;
      else if (e.key === "ArrowDown") { e.preventDefault(); it[(i + 1) % it.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); it[(i - 1 + it.length) % it.length].focus(); }
      else if (e.key === "Home") { e.preventDefault(); it[0].focus(); }
      else if (e.key === "End") { e.preventDefault(); it[it.length - 1].focus(); }
      else if (e.key === "Tab") close(kb, false);
    }, true);
  }

  function decisionViews(host, o) {
    o = o || {}; var scope = o.scope || document, page = o.page || "page", key = "sn-view:" + page, uid = "dv-" + page.replace(/[^\w-]/g, "");
    var views = (o.views || []).filter(function (v) { return v.id !== "everything"; }).concat([{ id: "everything", label: "Everything", hide: [] }]);
    var parts = o.parts || [], word = o.choose || "Choose columns";
    function findView(id) { for (var i = 0; i < views.length; i++) if (views[i].id === id) return views[i]; return null; }
    var saved = null; try { saved = JSON.parse(read(key) || "null"); } catch (e) { saved = null; }
    var state = saved && (saved.view === "custom" ? Array.isArray(saved.hidden) : findView(saved.view)) ? saved : { view: (o.start && findView(o.start) ? o.start : views[0].id) };
    function hiddenOf(st) { var v = st.view === "custom" ? null : findView(st.view); return (v ? v.hide || [] : st.hidden || []).filter(function (id) { for (var i = 0; i < parts.length; i++) if (parts[i].id === id && parts[i].fixed) return false; return true; }); }
    function sel(id) { return '[data-part~="' + String(id).replace(/"/g, "") + '"]'; }
    function apply(announce) {
      var hid = hiddenOf(state);
      parts.forEach(function (p) { var off = hid.indexOf(p.id) >= 0; Array.prototype.forEach.call(scope.querySelectorAll(sel(p.id)), function (el) { if (off) el.setAttribute("hidden", ""); else el.removeAttribute("hidden"); }); });
      Array.prototype.forEach.call(bar.querySelectorAll('[role="radio"]'), function (b, i) { var on = b.getAttribute("data-view") === state.view; b.setAttribute("aria-checked", on ? "true" : "false"); b.tabIndex = on || (state.view === "custom" && i === 0) ? 0 : -1; });
      Array.prototype.forEach.call(pop.querySelectorAll("input[data-part-toggle]"), function (c) { c.checked = hid.indexOf(c.getAttribute("data-part-toggle")) < 0; });
      count.textContent = (parts.length - hid.length) + "/" + parts.length;
      store(key, JSON.stringify(state.view === "custom" ? { view: "custom", hidden: hid } : { view: state.view }));
      if (announce) { live.textContent = ""; live.textContent = announce; }
      if (o.onChange) o.onChange({ view: state.view, hidden: hid.slice() });
    }
    var wrap = document.createElement("div"); wrap.className = "sn-decision-views"; wrap.setAttribute("data-page", page);
    wrap.innerHTML = '<span class="sn-decision-views__label" id="' + uid + '-l">' + esc(o.label || "View") + "</span>" +
      '<div class="sn-decision-views__bar" role="radiogroup" aria-labelledby="' + uid + '-l">' + views.map(function (v) {
        return '<button type="button" role="radio" class="sn-chip sn-decision-views__chip" data-view="' + esc(v.id) + '" aria-checked="false"' + (v.id === "everything" ? " data-everything" : "") + ">" + esc(v.label) + "</button>"; }).join("") + "</div>" +
      '<div class="sn-decision-views__choose"><button type="button" class="sn-btn sn-btn--sm sn-btn--quiet sn-decision-views__choose-btn" aria-expanded="false" aria-controls="' + uid + '-pop">' + icon(/column/i.test(word) ? "table-2" : "layout-grid", { size: 16 }) + "<span>" + esc(word) + '</span> <span class="sn-decision-views__count"></span></button>' +
      '<div class="sn-decision-views__pop" id="' + uid + '-pop" role="group" aria-label="' + esc(word) + '" hidden>' +
      [["Shown in most views", false], ["Optional", true]].map(function (g) {
        var list = parts.filter(function (p) { return !!p.optional === g[1]; }); if (!list.length) return "";
        return "<fieldset><legend>" + g[0] + "</legend>" + list.map(function (p) { return '<label class="sn-check"><input type="checkbox" data-part-toggle="' + esc(p.id) + '"' + (p.fixed ? " disabled" : "") + "> <span>" + esc(p.label) + (p.fixed ? ' <span class="sn-dim">(always shown)</span>' : "") + "</span></label>"; }).join("") + "</fieldset>";
      }).join("") + "</div></div>" +
      '<p class="sn-sr" role="status"></p>';
    host.appendChild(wrap);
    var bar = wrap.querySelector(".sn-decision-views__bar"), btn = wrap.querySelector(".sn-decision-views__choose-btn"), pop = wrap.querySelector(".sn-decision-views__pop"),
        count = wrap.querySelector(".sn-decision-views__count"), live = wrap.querySelector('[role="status"]');
    function pick(b) { if (!b) return; state = { view: b.getAttribute("data-view") }; apply("View: " + b.textContent); b.focus(); }
    bar.addEventListener("click", function (e) { pick(e.target.closest('[role="radio"]')); });
    bar.addEventListener("keydown", function (e) {
      var rs = Array.prototype.slice.call(bar.querySelectorAll('[role="radio"]')), i = rs.indexOf(document.activeElement); if (i < 0) return;
      var d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (d) { e.preventDefault(); pick(rs[(i + d + rs.length) % rs.length]); }
      else if (e.key === "Home") { e.preventDefault(); pick(rs[0]); } else if (e.key === "End") { e.preventDefault(); pick(rs[rs.length - 1]); }
    });
    function close(back) { if (pop.hidden) return; pop.hidden = true; btn.setAttribute("aria-expanded", "false"); if (back) btn.focus(); }
    btn.addEventListener("click", function () { if (!pop.hidden) { close(true); return; } pop.hidden = false; btn.setAttribute("aria-expanded", "true"); var f = pop.querySelector("input:not([disabled])"); if (f) f.focus(); });
    pop.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); close(true); } });
    pop.addEventListener("change", function (e) {
      var c = e.target.closest("input[data-part-toggle]"); if (!c) return;
      var hid = hiddenOf(state).filter(function (id) { return id !== c.getAttribute("data-part-toggle"); }); if (!c.checked) hid.push(c.getAttribute("data-part-toggle"));
      var match = null; views.forEach(function (v) { var h = (v.hide || []).slice().sort().join("|"); if (!match && h === hid.slice().sort().join("|")) match = v.id; });
      state = match ? { view: match } : { view: "custom", hidden: hid }; apply((c.checked ? "Showing " : "Hiding ") + c.parentNode.textContent.trim());
    });
    document.addEventListener("pointerdown", function (e) { if (!pop.hidden && !wrap.querySelector(".sn-decision-views__choose").contains(e.target)) close(false); });
    apply();
    return { el: wrap, get: function () { return { view: state.view, hidden: hiddenOf(state) }; },
      set: function (id) { if (findView(id)) { state = { view: id }; apply(); } },

      refresh: function () { apply(); },
      show: function (id, on) { var hid = hiddenOf(state).filter(function (x) { return x !== id; }); if (!on) hid.push(id); state = { view: "custom", hidden: hid }; apply(); } };
  }

  function findModule(k) { for (var i = 0; i < MODULES.length; i++) if (MODULES[i].key === k) return MODULES[i]; return null; }

  function goIcon(key, opts) {
    var m = findModule(key); if (!m) { if (window.console) console.warn("SongNodes.goIcon: no module \"" + key + "\"."); return ""; }
    var size = (opts && opts.size) || 18;
    return '<span class="sn-go sn-m-' + m.key + '" style="width:' + size + 'px;height:' + size + 'px" aria-hidden="true">' + icon(m.icon, { cls: "sn-go__glyph" }) + icon("external-link", { cls: "sn-go__badge" }) + "</span>";
  }

  function sourceLink(o) {
    var m = o.module ? findModule(o.module) : null, other = !!(m && !o.samePage);
    return '<a class="sn-link sn-link--src' + (m ? " sn-m-" + m.key : "") + '" href="' + esc(o.href) + '"' + (other ? ' target="_blank" rel="noopener"' : "") + ">" +
      (other ? goIcon(m.key) : "") + esc(o.text) + (other ? '<span class="sn-sr"> (opens in a new tab)</span>' : "") + "</a>";
  }

  function infoTip(o) {
    var id = esc(o.id), about = esc(o.about);
    var btn = '<button type="button" class="sn-infotip__btn" aria-label="' + about + '" aria-expanded="false" aria-controls="' + id + '"' + (o.panel ? ' aria-haspopup="dialog"' : ' aria-describedby="' + id + '"') + ">" + icon("info") + "</button>";
    if (o.panel) return '<span class="sn-infotip">' + btn + '<span class="sn-popover sn-infotip__panel" id="' + id + '" role="dialog" aria-label="' + esc(o.panel.title) + '" hidden><span class="sn-popover__head"><b class="sn-popover__title">' + esc(o.panel.title) + '</b><button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-infotip__close" aria-label="Close">' + icon("x") + "</button></span>" + o.panel.html + "</span></span>";
    return '<span class="sn-infotip">' + btn + '<span class="sn-tooltip sn-infotip__tip" id="' + id + '" role="tooltip" hidden>' + esc(o.text) + "</span></span>";
  }

  var infoTipsOn = false;
  function infoTips() {
    if (infoTipsOn || typeof document === "undefined") return; infoTipsOn = true;
    var open = null, timer = null, pending = null, showTimer = null, touch = false, shut = null, HOVER_DELAY = 500;
    function parts(w) { return [w.querySelector(":scope > .sn-infotip__btn"), w.querySelector(":scope > .sn-infotip__tip, :scope > .sn-infotip__panel")]; }
    function isPanel(w) { var t = parts(w)[1]; return !!t && t.classList.contains("sn-infotip__panel"); }
    function place(w) {
      var t = parts(w)[1], up = isPanel(w) ? "sn-popover--up" : "sn-infotip__tip--up", end = isPanel(w) ? "sn-popover--end" : "sn-infotip__tip--end";
      t.classList.remove(up, end);
      if (window.matchMedia && window.matchMedia("(max-width: 767.98px)").matches) return;

      var box = w.closest("dialog, .sn-dialog, .sn-side-sheet"), lim = box ? box.getBoundingClientRect() : null;
      var bottom = Math.min(window.innerHeight, lim ? lim.bottom : Infinity), right = Math.min(window.innerWidth, lim ? lim.right : Infinity), top = Math.max(0, lim ? lim.top : 0);
      var r = t.getBoundingClientRect(), b = w.getBoundingClientRect();
      if (r.bottom > bottom - 8 && b.top - r.height - 4 >= top + 8) t.classList.add(up);
      if (r.right > right - 8) t.classList.add(end);
    }
    function show(w, pin) {
      clearTimeout(showTimer); pending = null; shut = null;
      if (open && open !== w) hide(open, false);
      var p = parts(w); if (!p[1]) return;
      p[1].hidden = false; p[0].setAttribute("aria-expanded", "true"); w.dataset.pin = pin ? "1" : ""; open = w; place(w);
      if (isPanel(w)) { var c = p[1].querySelector(".sn-infotip__close"); if (c) c.focus(); }
    }
    function hide(w, refocus) {
      var p = parts(w); if (!p[1]) return;
      p[1].hidden = true; p[0].setAttribute("aria-expanded", "false"); w.dataset.pin = ""; if (open === w) open = null; if (refocus) p[0].focus();
    }
    document.addEventListener("pointerdown", function (e) { touch = e.pointerType !== "mouse"; if (open && !open.contains(e.target)) hide(open, false); }, true);
    document.addEventListener("click", function (e) {
      var x = e.target.closest(".sn-infotip .sn-infotip__close"); if (x) { hide(x.closest(".sn-infotip"), true); return; }
      var b = e.target.closest(".sn-infotip > .sn-infotip__btn"); if (!b) return;
      var w = b.parentNode; (open === w && (w.dataset.pin || isPanel(w))) ? hide(w, false) : show(w, true);
    });
    document.addEventListener("mouseover", function (e) {
      if (touch) return; var w = e.target.closest(".sn-infotip");
      if (!w || isPanel(w) || shut === w) return;
      if (open === w) { clearTimeout(timer); return; }
      if (pending !== w) { clearTimeout(showTimer); pending = w; showTimer = setTimeout(function () { show(w, false); }, HOVER_DELAY); }
    });
    document.addEventListener("mouseout", function (e) {
      if (touch) return; var w = e.target.closest(".sn-infotip");
      if (!w || w.contains(e.relatedTarget)) return;
      if (shut === w) shut = null;
      if (isPanel(w)) return;
      if (pending === w) { clearTimeout(showTimer); pending = null; }
      if (open === w && !w.dataset.pin) timer = setTimeout(function () { hide(w, false); }, 300);
    });
    document.addEventListener("focusin", function (e) {
      var w = e.target.closest(".sn-infotip");
      if (open && open !== w) hide(open, false);
      if (w && e.target === parts(w)[0] && !isPanel(w) && open !== w) show(w, false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (pending) { clearTimeout(showTimer); pending = null; }
      if (!open) return;
      e.preventDefault(); e.stopPropagation();
      var w = open, hovered = false; try { hovered = w.matches(":hover"); } catch (err) {}
      hide(w, w.contains(document.activeElement)); if (hovered) shut = w;
    }, true);
  }

  var dismissal = {
    key: function (page, fact) { return "sn-dismiss:" + page + ":" + fact; },
    isDismissed: function (page, fact) { var d = read(dismissal.key(page, fact)); return !!d && d === calendar.today(); },
    dismiss: function (page, fact) { store(dismissal.key(page, fact), calendar.today()); },
    restore: function (page, fact) { store(dismissal.key(page, fact), null); }
  };

  var toastState = { region: null, queue: [], current: null, timer: null, remaining: 0, started: 0, from: null, bound: false };
  function toastRegion() {
    var T = toastState;
    if (T.region && document.body.contains(T.region)) return T.region;
    var r = document.querySelector(".sn-toast__region[data-sn-toasts]") || document.querySelector(".sn-toast__region:empty");
    if (!r) { r = document.createElement("div"); r.className = "sn-toast__region"; document.body.appendChild(r); }
    r.setAttribute("data-sn-toasts", ""); r.setAttribute("role", "status"); r.setAttribute("aria-live", "polite"); r.setAttribute("aria-atomic", "false");
    if (!r.getAttribute("aria-label")) r.setAttribute("aria-label", "Notifications");
    T.region = r;
    if (!T.bound) {
      T.bound = true;
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && T.current && T.region && T.region.contains(document.activeElement)) { e.stopPropagation(); toastHide("dismiss"); } }, true);
    }
    return r;
  }
  function toastHtml(t, waiting) {
    return '<div class="sn-toast">' +
      '<span class="sn-toast__icon">' + icon("circle-check") + "</span>" +
      '<span class="sn-toast__text">' + (t.html != null ? t.html : esc(t.text)) + "</span>" +
      '<span class="sn-toast__queue"' + (waiting ? "" : " hidden") + ">+" + waiting + " more</span>" +
      (t.action && typeof t.onAction === "function" ? '<button class="sn-btn sn-btn--sm sn-toast__action" type="button" data-toast-action>' + esc(t.action) + "</button>" : "") +
      '<button class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-toast__close" type="button" aria-label="Dismiss notification" data-toast-close>' + icon("x") + "</button></div>";
  }
  function toastPause() { var T = toastState; if (T.timer) { clearTimeout(T.timer); T.timer = null; T.remaining -= Date.now() - T.started; } }
  function toastResume() { var T = toastState; if (!T.current || T.timer) return; T.started = Date.now(); T.timer = setTimeout(function () { toastHide("timeout"); }, Math.max(T.remaining, 1000)); }
  function toastShow() {
    var T = toastState; if (T.current || !T.queue.length) return;
    var region = toastRegion(), t = T.current = T.queue.shift();
    T.remaining = t.ms || (t.action && typeof t.onAction === "function" ? toast.DEFAULT_MS.action : toast.DEFAULT_MS.plain); T.from = null;
    region.innerHTML = toastHtml(t, T.queue.length);
    var el = region.firstChild;
    el.addEventListener("mouseenter", toastPause); el.addEventListener("mouseleave", function () { if (!el.contains(document.activeElement)) toastResume(); });
    el.addEventListener("focusin", function (e) { if (!T.from && e.relatedTarget && !el.contains(e.relatedTarget)) T.from = e.relatedTarget; toastPause(); });
    el.addEventListener("focusout", function (e) { if (!el.contains(e.relatedTarget)) toastResume(); });
    el.addEventListener("click", function (e) {
      if (e.target.closest("[data-toast-close]")) { toastHide("dismiss"); return; }
      if (e.target.closest("[data-toast-action]")) { var keep = false; try { keep = t.onAction() === false; } catch (err) { if (window.console) console.warn("SongNodes.toast: the action failed.", err); } if (!keep) toastHide("action"); }
    });
    toastResume();
  }
  function toastHide(why) {
    var T = toastState; clearTimeout(T.timer); T.timer = null;
    var t = T.current, region = T.region, el = region && region.firstChild;
    if (!t) return;
    if (!el) { T.current = null; if (t.done) t.done(why); toastShow(); return; }
    var hadFocus = el.contains(document.activeElement), from = T.from;
    el.setAttribute("data-leaving", "");
    setTimeout(function () {
      if (T.current !== t) return;
      region.innerHTML = ""; T.current = null;
      if (hadFocus && from && document.body.contains(from) && typeof from.focus === "function") from.focus();
      if (t.done) t.done(why);
      toastShow();
    }, 130);
  }

  function toast(o) {
    if (typeof document === "undefined") return null;
    var t = typeof o === "string" ? { text: o } : { text: o.text, html: o.html, action: o.action, onAction: o.onAction, ms: o.ms };
    if (o && (o.role === "alert" || o.kind === "warn" || o.kind === "bad" || o.kind === "error") && window.console) console.warn("SongNodes.toast: a toast is a confirmation only; say a failure or warning with an InlineMessage or a Banner.");
    var T = toastState, handle = { dismiss: function () { if (T.current === t) toastHide("dismiss"); else { var i = T.queue.indexOf(t); if (i >= 0) { T.queue.splice(i, 1); toastCount(); if (t.done) t.done("dismiss"); } } }, closed: null };
    if (typeof Promise === "function") handle.closed = new Promise(function (res) { t.done = res; });
    toastRegion();
    if (T.queue.length >= 3) { var old = T.queue.shift(); if (old.done) old.done("dropped"); }
    T.queue.push(t); toastCount(); toastShow();
    return handle;
  }
  function toastCount() { var T = toastState, q = T.current && T.region && T.region.querySelector(".sn-toast__queue"); if (q) { q.textContent = "+" + T.queue.length + " more"; q.hidden = !T.queue.length; } }
  toast.mount = function () { return toastRegion(); };

  toast.DEFAULT_MS = { plain: 4000, action: 8000 };

  window.SongNodes = {
    version: "2.0.0", DOMAIN_MAP: DOMAIN_MAP,
    locale: LOCALE, timeZone: TZ,
    modules: MODULES, module: function (k) { for (var i = 0; i < MODULES.length; i++) if (MODULES[i].key === k) return MODULES[i]; return null; },
    icons: ICONS, icon: icon, iconNames: Object.keys(ICONS),
    camelot: camelot, keyName: keyName, compat: compat, KEY_NAMES: KEY_NAMES,
    tier: tier, TIER_LABEL: TIER_LABEL, energyStep: energyStep, energyMove: energyMove, bpmStep: bpmStep,
    edgeBand: edgeBand, EDGE_BAND_LABEL: EDGE_BAND_LABEL, EDGE_CUTS_DEFAULT: EDGE_CUTS_DEFAULT, fitEdgeCuts: fitEdgeCuts, edgeVisibility: edgeVisibility, seatBox: seatBox, ringLayout: ringLayout, neighbourhood: neighbourhood,
    format: format, calendar: calendar, dateRange: dateRange, csv: csv, status: status, GLYPH: GLYPH,
    html: html, prefs: prefs, esc: esc, tracklistText: tracklistText, decisionViews: decisionViews, rowActions: rowActions, rowMenus: rowMenus,
    goIcon: goIcon, sourceLink: sourceLink, infoTip: infoTip, infoTips: infoTips, dismissal: dismissal, toast: toast
  };
})();
