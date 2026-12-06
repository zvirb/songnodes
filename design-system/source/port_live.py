#!/usr/bin/env python3
"""Port LedgerSchedule components/lib/livechange.js (LS_LIVE) to SongNodes LiveChange (SN_LIVE, window.SongNodes.live).
Usage: port_live.py SRC OUT     (SRC = the LedgerSchedule livechange.js, OUT = source/livechange.src.js)
Logic and timings are unchanged (they match the live-* tokens). Generic mapping: lc-* classes become sn-lc-*; icons and the
fallback toast are injected (setIcon, setToast; SongNodes.live sets the icon from SongNodes.icon); buttons are .sn-btn.
SongNodes fit, each one replacement in REPL below (every one must match once, or the port stops):
  data-motion="full" overrides the system reduced-motion setting; changes come from a device ("Moved on Phone") or the weekly
  run ("Re-ordered by weekly run"), never a named person, and a removal says "Removed"; the generating placeholder stands
  still (nothing loops but the spinner and the skeleton); the live region is the one SongNodes.sayRegion() gives (inside the
  topmost open modal layer, A11Y-278), else a body .sn-lc-say.sn-sr; the diagnostics hook is SongNodes.diag.report, guarded,
  so a page without SongNodes.diag works the same (the height check then warns on the console).
The SongNodes.live wrapper after the SN_LIVE module is hand-written: the port keeps it from OUT as it is."""
import re, sys
src, out = sys.argv[1:3]
s = open(src, encoding='utf-8').read()
s = s[s.index('window.LS_LIVE'):]
s = s[:s.index('})();') + len('})();')]
HEADER = """/* SongNodes LiveChange (SN_LIVE). Port of LedgerSchedule components/lib/livechange.js (LS_LIVE) by source/port_live.py:
   logic and timings unchanged (they match the live-* tokens); classes are .sn-lc-*. Generated: edit source/port_live.py, not
   the SN_LIVE module below (the SongNodes.live wrapper after it is hand-written and kept by the port).
   SongNodes fit (08-motion, LiveChange card): data-motion="full" overrides the system reduced-motion setting; 'another
   computer' is another device or the weekly run; a move put back is said by an InlineMessage, never a warning toast (toasts
   are confirmations only); a move whose wait was shown says "Saved" with a check for live-mark-hold once confirmed (LIV-029);
   a change during a glide finishes the running glide first, nothing queues (LIV-030); the generating placeholder and the
   waiting border stand still (nothing loops but the spinner and the skeleton); it speaks in the live region inside the
   topmost open modal layer (A11Y-278); caught failures go to SongNodes.diag.report when the page has it.
   SongNodes.live wraps it and defers a remote change while the person is pointing at, focused in or dragging the list. */
"""
s = s.replace('window.LS_LIVE', 'window.SN_LIVE')
s = re.sub(r"(?<![\w-])lc-", "sn-lc-", s)
s = re.sub(r"'<i class=\"ph ph-([a-z-]+)\" aria-hidden=\"true\"></i>'", r"ICON('\1')", s)
s = s.replace("'btn sm icon dismiss'", "'sn-btn sn-btn--sm sn-lc-dismiss'").replace("'btn sm'", "'sn-btn sn-btn--sm'")
s = s.replace("'sr sn-lc-gen-say'", "'sn-sr sn-lc-gen-say'")
s = s.replace("No answer from the snapshot writer", "No answer from the SongNodes server")
s = s.replace("document.querySelector('.toasts')", "document.querySelector('.sn-lc-toasts')").replace("el('div', 'toasts')", "el('div', 'sn-lc-toasts')").replace("el('div', 'toast warn')", "el('div', 'sn-lc-toast')")
REPL = [
    ("'use strict';", "'use strict';\n  var DEF_TOAST = null, ICON = function () { return ''; };"),
    ("  /* Q-2152 (DIA-012): a caught failure or a check is said through the page's BA_DIAG when it has one: names and causes only; never throws (DIA-023) */\n"
     "  function lvDG(area, e, name, what) { try { var B = window.BA_DIAG; if (B && B.report) B.report(area, e, { name: name, what: what, level: 'warn' }); } catch (x) { /* DIA-023: diagnostics never break the library */ } }",
     "  /* DIA-012: a caught failure or a check is said through SongNodes.diag when the page has it: names and causes only, at warn;\n"
     "     returns false when there is none, so the caller can fall back. Never throws (DIA-023). */\n"
     "  function lvDG(area, e, name, what) { try { var D = window.SongNodes && window.SongNodes.diag; if (D && D.report) { D.report(area, e, { name: name, what: what, level: 'warn' }); return true; } } catch (x) { /* DIA-023: diagnostics never break the library */ } return false; }"),
    ("function reduced() { return document.documentElement.getAttribute('data-motion') === 'reduce' || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }",
     "function reduced() { var m = document.documentElement.getAttribute('data-motion'); if (m === 'full') return false; return m === 'reduce' || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }  /* SongNodes: data-motion=full overrides the system setting */"),
    ("/* kind: 'remote' | 'failed' | 'pending' | 'done'; words: the tag (\"Moved by Sonni Ford · 10:42\");",
     "/* kind: 'remote' | 'failed' | 'pending' | 'done'; words: the tag (\"Moved on Phone · 22:14\");"),
    ("var d = host(e).querySelector(':scope > .sn-lc-tag.done');\n          if (d) { var i = el('i', 'ph ph-check'); i.setAttribute('aria-hidden', 'true'); d.insertBefore(i, d.firstChild); }",
     "var d = host(e).querySelector(':scope > .sn-lc-tag.done');\n          if (d) d.insertAdjacentHTML('afterbegin', ICON('check'));"),
    ("""    var r = document.querySelector('.sn-lc-say');
    if (!r) { r = el('p', 'sn-lc-say sr'); r.setAttribute('aria-live', 'polite'); document.body.appendChild(r); }
    return r;""",
     """    var S = window.SongNodes; if (S && typeof S.sayRegion === 'function') return S.sayRegion();   /* A11Y-278: inside the topmost open modal layer */
    var r = document.querySelector('.sn-lc-say');
    if (!r) { r = el('p', 'sn-lc-say sn-sr'); r.setAttribute('aria-live', 'polite'); document.body.appendChild(r); }
    return r;"""),
    ("catch (e) { lvDG('render', e, 'toast', 'the page toast failed, the stack toast is shown'); }",
     "catch (e) { lvDG('render', e, 'toast', 'the page message failed, the stack toast is shown'); }"),
    ("  function who(verb, by, at) { return verb + (by ? ' by ' + by : '') + (at ? ' · ' + at : ''); }",
     "  /* SongNodes: changes come from a device (c.on: \"Moved on Phone\") or the weekly run (c.by: \"Re-ordered by weekly run\"), never a named person */\n"
     "  function who(verb, by, at, on) { return verb + (on ? ' on ' + on : by ? ' by ' + by : '') + (at ? ' · ' + at : ''); }"),
    ("changes.forEach(function (c) { var k = (c.by || 'Someone') + '\\u0000' + (c.verb || 'Moved').toLowerCase(); if (!by[k]) { by[k] = 0; order.push(k); } by[k]++; });\n"
     "    return order.map(function (k) { var p = k.split('\\u0000'), n = by[k]; return p[0] + ' ' + p[1] + ' ' + n + ' ' + (n === 1 ? 'item' : 'items'); }).join('. ');",
     "changes.forEach(function (c) { var k = (c.on ? c.on : (c.by || 'Another device')) + '\\u0000' + (c.verb || 'Moved').toLowerCase(); if (!by[k]) { by[k] = 0; order.push(k); } by[k]++; });\n"
     "    return order.map(function (k) { var p = k.split('\\u0000'), n = by[k]; return p[1].charAt(0).toUpperCase() + p[1].slice(1) + ' ' + n + ' ' + (n === 1 ? 'item' : 'items') + ' (' + p[0] + ')'; }).join('. ');"),
    ("who(c.verb || 'Moved', c.by, c.at), MARK_MS, true)", "who(c.verb || 'Moved', c.by, c.at, c.on), MARK_MS, true)"),
    ("catch (e) { lvDG('write', e, 'onTry', 'the page try callback failed, the write goes on'); }",
     "catch (e) { lvDG('live', e, 'onTry', 'the page try callback failed, the write goes on'); }"),
    ("    /* LVC-019: every placeholder sweeps in step until it is filled; LVC-037: Reduce motion stops it (bundle.css) */",
     "    /* SongNodes (LIV-017): the bars stand still; sn-lc-wave is kept only as a hook, 56-live-change.css gives it no animation */"),
    ("if (Math.abs(e.getBoundingClientRect().height - h) > 1) lvDG('render', null, opts.label || 'item', 'the filled item changed height (LVC-022)');",
     "if (Math.abs(e.getBoundingClientRect().height - h) > 1 && !lvDG('render', null, opts.label || 'item', 'the filled item changed height (LVC-022)') && window.console) console.warn('SN_LIVE: the filled item changed height (LVC-022)', e);"),
    ("    if (opts.by) {\n      var words = who('Deleted', opts.by, opts.at), h = host(e); h.classList.add('sn-lc-host');",
     "    if (opts.by || opts.on) {\n      var words = who('Removed', opts.by, opts.at, opts.on), h = host(e); h.classList.add('sn-lc-host');"),
    ("say(summary([{ by: opts.by, verb: 'Deleted' }]));   /* LVC-039: \"Warwick Duncan deleted 1 item\" */",
     "say(summary([{ by: opts.by, on: opts.on, verb: 'Removed' }]));   /* LVC-039: \"Removed 1 item (Laptop)\" */"),
    ("catch (x) { lvDG('write', x, 'motion', 'motion choice kept for this visit only'); }",
     "catch (x) { lvDG('storage', x, 'motion', 'motion choice kept for this visit only'); }"),
    ("return { version: '1.1.1', flip:",
     "return { version: '1.1.0', source: 'LedgerSchedule LS_LIVE', setToast: function (f) { DEF_TOAST = f; }, setIcon: function (f) { ICON = f; }, flip:"),
]
for a, b in REPL:
    assert s.count(a) == 1, ('not found once', a[:90])
    s = s.replace(a, b)
s = s.replace("if (opts.toast) { try { opts.toast(msg, 'warn', action); return; }", "var tf = opts.toast || DEF_TOAST; if (tf) { try { tf(msg, 'warn', action); return; }")
s = re.sub(r"Q-\d+ ?", "", s)
bad = [w for w in ('LS_LIVE ', 'BA_DIAG', "'.lc-", 'ph ph-', 'Sonni', 'Warwick', "'sr ", 'Deleted') if w in s.replace("'LedgerSchedule LS_LIVE'", '')]
assert not bad, bad
assert 'opts.toast || DEF_TOAST' in s
try:
    old = open(out, encoding='utf-8').read(); tail = old[old.index('/* SongNodes.live:'):]
except (OSError, ValueError):
    raise SystemExit('OUT has no SongNodes.live wrapper to keep (a comment starting "/* SongNodes.live:")')
open(out, 'w', encoding='utf-8').write(HEADER + s.rstrip() + "\n\n" + tail)
print("ported", len(s), "->", out)
