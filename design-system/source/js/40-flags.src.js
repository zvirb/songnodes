
(function () {
  var S = window.SongNodes; if (!S) return;
  var esc = S.esc, icon = S.icon;

  var GROUPS = ["set", "transition", "track", "service"];
  var FLAGS = {
    "duplicate": { group: "set", icon: "copy", tone: "warn", label: "Twice in this set", words: "Also in slot {other}.", src: { text: "Go to slot {other}", samePage: true } },
    "locked-off-target": { group: "set", icon: "lock", tone: "warn", label: "Locked off target", words: "Locked at energy {energy}; the shape asks for {target} here. A rebuild fills around it.", src: { text: "Unlock slot {slot}", samePage: true } },
    "key-clash": { group: "transition", icon: "piano", tone: "bad", label: "Key clash", words: "{from} to {to} after slot {prev}: these keys clash.", src: { text: "Change slot {slot} in the set builder", module: "sets" } },
    "bpm-jump": { group: "transition", icon: "timer", tone: "bad", label: "BPM jump", words: "{from} to {to} BPM after slot {prev}: a gap of {gap}, more than 8.", src: { text: "Change slot {slot} in the set builder", module: "sets" } },
    "energy-jump": { group: "transition", icon: "gauge", tone: "bad", label: "Energy jump", words: "{step} after slot {prev}.", src: { text: "Change slot {slot} in the set builder", module: "sets" } },
    "no-key": { group: "track", icon: "piano", tone: "warn", label: "No key", words: "No key yet, so transitions into and out of this track show “key ?”.", src: { text: "Add the key in Key & mood", module: "harmony" } },
    "no-bpm": { group: "track", icon: "timer", tone: "warn", label: "No BPM", words: "No BPM yet, so transitions into and out of this track show “BPM ?”.", src: { text: "Add the BPM in track detail", module: "library" } },
    "check-energy": { group: "track", icon: "flag", tone: "warn", label: "Check energy", words: "Energy {energy} is an estimate from BPM and source.", src: { text: "Set the energy in Key & mood", module: "harmony" } },
    "check-match": { group: "track", icon: "clipboard-check", tone: "info", label: "Check {service} match", words: "Matched to {service} by name only.", src: { text: "Review the match in Sources", module: "sources" } },
    "analysis-pending": { group: "track", icon: "audio-waveform", tone: "info", label: "Analysis pending", words: "Waiting for the weekly run on {date} to work out key, BPM and energy." },
    "not-on-service": { group: "service", icon: "plug", tone: "warn", label: "Not on {service}", words: "Not available on {service}, so the weekly run leaves it out of the playlist.", src: { text: "Match it by hand in track detail", module: "library" } }
  };
  function fill(t, d) { return String(t).replace(/\{(\w+)\}/g, function (m, k) { return d && d[k] != null ? String(d[k]) : m; }); }
  function warn(msg) { if (window.console) console.warn("SongNodes.cardFlag: " + msg); }

  function cardFlag(o) {
    var f = FLAGS[o.flag]; if (!f) { warn("no flag \"" + o.flag + "\" in the flag table."); return ""; }
    var d = o.data || {}, label = fill(f.label, d), id = esc(o.id);
    var lines = o.lines && o.lines.length ? o.lines : [fill(f.words, d)];
    var n = o.count != null ? o.count : (lines.length > 1 ? lines.length : 0);
    var keep = f.tone === "bad" || !!o.words;
    var body = lines.length > 1 ? "<ol>" + lines.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ol>" : '<span class="sn-cflag__line">' + esc(lines[0]) + "</span>";
    var src = "";
    if (f.src && o.href) src = '<span class="sn-cflag__src">' + S.sourceLink({ text: fill(f.src.text, d), href: o.href, module: f.src.module, samePage: !!f.src.samePage }) + "</span>";
    else if (f.tone !== "info") warn("\"" + o.flag + "\" is a warning and needs href for its source link.");
    return '<span class="sn-infotip sn-cflag' + (keep ? " sn-cflag--words" : "") + (o.ask ? " sn-cflag--ask" : "") + '" data-tone="' + f.tone + '" data-flag="' + esc(o.flag) + '">' +
      '<button type="button" class="sn-infotip__btn sn-cflag__btn' + (n ? " sn-cflag__btn--n" : "") + '" aria-label="' + esc(label + (n ? ", " + n : "")) + '" aria-expanded="false" aria-controls="' + id + '" aria-describedby="' + id + '">' +
      icon(f.icon) + (keep ? '<span class="sn-cflag__w">' + esc(label) + "</span>" : "") + (n ? '<span class="sn-cflag__n">' + esc(n) + "</span>" : "") + "</button>" +
      '<span class="sn-tooltip sn-infotip__tip sn-cflag__tip" id="' + id + '" role="tooltip" hidden><b class="sn-cflag__head">' + esc(label) + "</b>" + body + src + "</span></span>";
  }

  function cardFlags(list, opts) {
    var keys = Object.keys(FLAGS);
    var sorted = (list || []).slice().sort(function (a, b) {
      var fa = FLAGS[a.flag], fb = FLAGS[b.flag]; if (!fa || !fb) return 0;
      return (GROUPS.indexOf(fa.group) - GROUPS.indexOf(fb.group)) || (keys.indexOf(a.flag) - keys.indexOf(b.flag));
    });
    return '<span class="sn-cflags"' + (sorted.length && opts && opts.label ? ' role="group" aria-label="' + esc(opts.label) + '"' : "") + ">" + sorted.map(cardFlag).join("") + "</span>";
  }

  function phone() { return !!(window.matchMedia && window.matchMedia("(max-width: 767.98px)").matches); }
  function placeFixed(tip, btn, end) {
    tip.removeAttribute("data-fixed"); if (phone() || !btn) return;
    tip.style.setProperty("--sn-tip-x", "0px"); tip.style.setProperty("--sn-tip-y", "0px"); tip.setAttribute("data-fixed", "");
    var r = tip.getBoundingClientRect(), b = btn.getBoundingClientRect(), GAP = 4, EDGE = 8;
    var x = end ? b.right - r.width : b.left, y = b.bottom + GAP;
    if (x + r.width > window.innerWidth - EDGE) x = window.innerWidth - EDGE - r.width;
    if (x < EDGE) x = EDGE;
    if (y + r.height > window.innerHeight - EDGE && b.top - GAP - r.height >= EDGE) y = b.top - GAP - r.height;
    tip.style.setProperty("--sn-tip-x", (x - r.left) + "px"); tip.style.setProperty("--sn-tip-y", (y - r.top) + "px");
  }
  function placeFlag(tip) { placeFixed(tip, tip.parentNode.querySelector(":scope > .sn-cflag__btn"), false); }
  function placeAction(tip) { placeFixed(tip, tip.parentNode.querySelector(":scope > .sn-sugact__btn"), true); }
  function replaceOpen() {
    var t = document.querySelectorAll(".sn-cflag__tip:not([hidden]):not(.sn-infotip__tip--static), .sn-sugact__tip:not([hidden]):not(.sn-sugact__tip--static)");
    for (var i = 0; i < t.length; i++) { if (t[i].classList.contains("sn-cflag__tip")) placeFlag(t[i]); else placeAction(t[i]); }
  }
  if (typeof document !== "undefined" && typeof MutationObserver !== "undefined") {

    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) { var t = ms[i].target; if (t.classList && t.classList.contains("sn-cflag__tip") && !t.hidden && !t.classList.contains("sn-infotip__tip--static")) placeFlag(t); }
    }).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["hidden"] });
    window.addEventListener("scroll", replaceOpen, true); window.addEventListener("resize", replaceOpen);

    window.addEventListener("keydown", function (e) {
      var a = document.activeElement, t = e.key === "Escape" && a && a.closest ? a.closest(".sn-cflag__tip") : null;
      if (t) { var b = t.parentNode.querySelector(":scope > .sn-cflag__btn"); if (b) b.focus(); }
    }, true);
  }

  function rowAsk(control, o) {
    var host = control.closest(".sn-ract-zone") || control, row = control.closest(o.row || "tr, li, .sn-card");
    var ask = document.createElement("span"); ask.className = "sn-rask"; ask.setAttribute("role", "group"); ask.setAttribute("aria-label", o.question);
    ask.innerHTML = '<span class="sn-rask__q">' + esc(o.question) + '</span><button type="button" class="sn-btn sn-btn--sm" data-rask="no">Cancel</button><button type="button" class="sn-btn sn-btn--sm sn-btn--danger" data-rask="yes">' + esc(o.confirm) + "</button>";
    function first(el) { return el ? el.querySelector(".sn-ract-zone button:not([disabled]), .sn-ract-zone a[href], button:not([disabled]), a[href]") : null; }
    function close(refocus) { if (ask.parentNode) ask.parentNode.removeChild(ask); host.hidden = false; if (refocus) control.focus(); }
    ask.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); close(true); if (o.onCancel) o.onCancel(); } });
    ask.addEventListener("click", function (e) {
      var b = e.target.closest("[data-rask]"); if (!b) return;
      if (b.getAttribute("data-rask") === "no") { close(true); if (o.onCancel) o.onCancel(); return; }
      var next = row ? (row.nextElementSibling || row.previousElementSibling) : null;
      close(false); if (o.onConfirm) o.onConfirm();
      if (row && document.contains(row)) { control.focus(); return; }
      var t = first(next && document.contains(next) ? next : null) || o.heading || null; if (t) t.focus();
    });
    host.hidden = true; host.parentNode.insertBefore(ask, host.nextSibling);
    ask.querySelector('[data-rask="no"]').focus();
    return ask;
  }

  function suggestionActions(list, opts) {
    var a = (list || []).slice(0, 4);
    if (list && list.length > 4) { if (window.console) console.warn("SongNodes.suggestionActions: at most four icon actions on a row; use RowActions for more."); }
    return '<div class="sn-sugact"' + (opts && opts.label ? ' role="group" aria-label="' + esc(opts.label) + '"' : "") + ">" + a.map(function (x) {
      var id = esc(x.id), st = x.state || "", glyph = x.go ? S.goIcon(x.go) : icon(st === "done" ? "circle-check" : x.icon);
      var attrs = ' class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-sugact__btn" aria-label="' + esc(x.label) + '" aria-describedby="' + id + '"' +
        (x.act ? ' data-act="' + esc(x.act) + '"' : "") + (st ? ' data-state="' + esc(st) + '"' : "") + (st === "unavailable" ? ' aria-disabled="true"' : "") +
        (typeof x.pressed === "boolean" ? ' aria-pressed="' + x.pressed + '"' : "");
      var ctl = x.go && x.href && st !== "unavailable" ? "<a" + attrs + ' href="' + esc(x.href) + '" target="_blank" rel="noopener">' + glyph + "</a>" : '<button type="button"' + attrs + ">" + glyph + "</button>";
      return '<span class="sn-sugact__item">' + ctl + '<span class="sn-tooltip sn-sugact__tip" id="' + id + '" role="tooltip" hidden>' + esc(x.tip) + "</span></span>";
    }).join("") + "</div>";
  }

  var tipsOn = false;
  function suggestionTips() {
    if (tipsOn || typeof document === "undefined") return; tipsOn = true;
    var open = null, timer = null, pressTimer = null, longPressed = false, touch = false, DELAY = 500;
    function tipOf(item) { return item.querySelector(":scope > .sn-sugact__tip"); }
    function hide() { clearTimeout(timer); if (open) { var t = tipOf(open); if (t) t.hidden = true; open = null; } }
    function show(item) {
      clearTimeout(timer); if (open === item) return; hide();
      var t = tipOf(item); if (!t) return; t.hidden = false; open = item; placeAction(t);
    }
    function itemOf(e) { return e.target && e.target.closest ? e.target.closest(".sn-sugact__item") : null; }
    document.addEventListener("mouseover", function (e) {
      if (touch) return; var it = itemOf(e); if (!it || open === it) return;
      clearTimeout(timer); timer = setTimeout(function () { show(it); }, DELAY);
    });
    document.addEventListener("mouseout", function (e) {
      if (touch) return; var it = itemOf(e); if (!it || it.contains(e.relatedTarget)) return;
      clearTimeout(timer); if (open === it) hide();
    });
    document.addEventListener("focusin", function (e) {
      var it = itemOf(e); if (!it) { if (open) hide(); return; }
      var kb = true; try { kb = e.target.matches(":focus-visible"); } catch (x) {}
      if (kb) show(it);
    });
    document.addEventListener("focusout", function (e) { var it = itemOf(e); if (it && open === it && !it.contains(e.relatedTarget)) hide(); });
    document.addEventListener("pointerdown", function (e) {
      touch = e.pointerType !== "mouse"; longPressed = false; var it = itemOf(e);
      if (open && open !== it) hide();
      if (touch && it) { clearTimeout(pressTimer); pressTimer = setTimeout(function () { longPressed = true; show(it); }, DELAY); }
    }, true);
    function endPress() { clearTimeout(pressTimer); }
    document.addEventListener("pointerup", endPress, true); document.addEventListener("pointercancel", endPress, true);
    document.addEventListener("contextmenu", function (e) { if (touch && itemOf(e)) e.preventDefault(); });
    document.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".sn-sugact__btn") : null; if (!b) return;
      var st = b.getAttribute("data-state");
      if (longPressed) { longPressed = false; e.preventDefault(); e.stopPropagation(); return; }
      if (b.getAttribute("aria-disabled") === "true" || st === "done") { e.preventDefault(); e.stopPropagation(); show(b.parentNode); return; }
      hide();
    }, true);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && open) { e.stopPropagation(); hide(); } }, true);
  }

  S.CARD_FLAGS = FLAGS; S.CARD_FLAG_GROUPS = GROUPS;
  S.cardFlag = cardFlag; S.cardFlags = cardFlags; S.rowAsk = rowAsk;
  S.suggestionActions = suggestionActions; S.suggestionTips = suggestionTips;
})();
