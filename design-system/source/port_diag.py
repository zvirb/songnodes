#!/usr/bin/env python3
"""Port LedgerSchedule components/lib/diag.js (BA_DIAG) to SongNodes.diag.
Usage: port_diag.py SRC OUT     (SRC = the LedgerSchedule diag.js, OUT = source/js/10-diag.src.js)
Logic, limits and the line format are unchanged. SongNodes fit, each one replacement below (every one must match, or the
port stops): the prefix is [SN <page> <build>]; it attaches to window.SongNodes.diag; the page is named by config() or
<meta name="sn-page"> and never by the document title (a title can hold a set or track name); the areas that log an
error's name and code only are api, service and storage; text in double or curly quotes, bearer tokens, key=value secrets
and long mixed strings are hidden as well as paths; an asset that carries data-fallback (a cover with a
placeholder) is logged at warn; debug() and error() join warn(); QuickSave logs its own events through
this module, so the LS_QUICK hook is dropped; the copy fallback uses .sn-sr instead of inline styles."""
import sys
src, out = sys.argv[1:3]
s = open(src, encoding='utf-8').read()
s = s[s.index('window.BA_DIAG'):]
HEADER = """/* SongNodes Diagnostics (SongNodes.diag). Port of LedgerSchedule components/lib/diag.js
   (BA_DIAG) by source/port_diag.py: logic, limits and the line format unchanged.
   Line: [SN <page> <build>] <level> <area>: <message> {name, count, ms, type, code, why, attempt}
   Milestones at console.debug, problems the page recovers from at console.warn, failures at console.error. Captures script
   errors, unhandled rejections, assets that did not load, policy violations and long tasks by itself; a page's catch sites
   call SongNodes.diag.report(area, error, context). Names, counts, types and timings only: never a track, artist or set
   title, a token, an API key or a path. Memory only (the last 300 lines); no network, no storage, no styles; it never
   throws and never changes the page. Generated file: edit source/port_diag.py, not this file. */
"""
REPL = [
    ("window.BA_DIAG = window.BA_DIAG || (function () {\n  'use strict';",
     "(function () {\n  'use strict';\n  var SN = window.SongNodes = window.SongNodes || {};\n  if (SN.diag) return;\n  SN.diag = (function () {"),
    ("})();\nif (!window.DIAG) window.DIAG = window.BA_DIAG;", "  })();\n})();"),
    ("var buf = [],",
     "/* SongNodes: what a line never holds besides a path. QUOTED: text in double or curly quotes (titles are written in them);\n"
     "     SECRET: key=value secrets; BEARER: a bearer token; TOKEN: 20 or more letters and digits mixed (an id, a key, a token; a file name keeps its leaf) */\n"
     "  var QUOTED = /\"[^\"]*\"|\\u201c[^\\u201d]*\\u201d/g, SECRET = /\\b(access_token|refresh_token|token|api[_-]?key|key|secret|password|authorization)\\s*[=:]\\s*[^\\s,;&}]+/gi,\n"
     "    BEARER = /\\bBearer\\s+\\S+/gi, TOKEN = /\\b(?=[\\w-]*\\d)(?=[\\w-]*[A-Za-z])[\\w-]{20,}\\b(?!\\.[a-z0-9]{2,5}(?![\\w.-]))/g;\n"
     "  var buf = [],"),
    ("meta[name=\"ba-'", "meta[name=\"sn-'"),
    (".replace(PATH, '$1$2')", ".replace(QUOTED, '[text]').replace(BEARER, 'Bearer [hidden]').replace(SECRET, '$1=[hidden]').replace(PATH, '$1$2').replace(TOKEN, '[hidden]')"),
    ("'[BA ' + conf('page', scrub(doc.title, 40) || 'page')", "'[SN ' + conf('page', 'page')"),
    ("fs = area === 'read' || area === 'write'", "fs = area === 'api' || area === 'service' || area === 'storage'"),
    ("/* report(area, error, { name, count, ms, why, what, level }): the one call for a catch site. A folder read or write\n     logs the error's name and code only;",
     "/* report(area, error, { name, count, ms, why, what, level }): the one call for a catch site. An api, service or storage\n     failure logs the error's name and code only;"),
    ("'BA diagnostics · ' + conf('page', scrub(doc.title, 40) || 'page')", "'SongNodes diagnostics · ' + conf('page', 'page')"),
    ("conf('ds', 'not stated')", "conf('ds', SN.version || 'not stated')"),
    ("/* copy(): the dump to the clipboard (the hidden-textarea fallback for file:// pages, CPY-011); resolves true or false */",
     "/* copy(): the dump to the clipboard (the legacy execCommand fallback of CopyButton); resolves true or false */"),
    ("t.setAttribute('aria-hidden', 'true'); t.style.position = 'fixed'; t.style.opacity = '0';", "t.setAttribute('aria-hidden', 'true'); t.className = 'sn-sr';"),
    ("""      mark('loaded');
      var Q = window.LS_QUICK;   /* QSV-015, DIA-031 */
      if (Q && Q.on) { Q.on('step', function (s) { step('start', s.name, s.ms); }); Q.on('fail', function (f) { report(f.area || 'save-queue', f.error, { name: f.name, why: f.why, attempt: f.attempt }); });
        Q.on('kept', function (f) { report(f.area || 'save-queue', f.error, { name: f.name, why: f.why || 'away', level: 'warn', what: 'kept, will be sent when the folder is back' }); }); }
""", "      mark('loaded');   /* SongNodes.save logs its own steps, kept and failed saves through report() (QSV-015, DIA-014) */\n"),
    ("if (t && t !== window && t.tagName) log('error', 'resource', 'did not load',",
     "if (t && t !== window && t.tagName) log(t.hasAttribute('data-fallback') ? 'warn' : 'error', 'resource', 'did not load',"),
    ("return { version: '1.0.1', config:", "return { version: '1.0.0', source: 'LedgerSchedule BA_DIAG', config:"),
    ("warn: function (area, msg, ctx) { log('warn', area, msg, ctx); },",
     "debug: function (area, msg, ctx) { log('debug', area, msg, ctx); }, warn: function (area, msg, ctx) { log('warn', area, msg, ctx); },\n"
     "      error: function (area, msg, ctx) { log('error', area, msg, ctx); },"),
]
for a, b in REPL:
    assert s.count(a) == 1, ('not found once', a[:70])
    s = s.replace(a, b)
bad = [w for w in ('window.BA_DIAG', 'LS_QUICK', '[BA ', 'ba-', 'folder is back', 'doc.title') if w in s]
assert not bad, bad
open(out, 'w', encoding='utf-8').write(HEADER + s.rstrip() + "\n")
print("ported", len(s), "->", out)
