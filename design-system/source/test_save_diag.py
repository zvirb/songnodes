#!/usr/bin/env python3
"""Self-test for SongNodes.save (QuickSave) and SongNodes.diag (Diagnostics) in headless Chromium.
Usage, from the project root after source/build_bundle.py:  python3 source/test_save_diag.py
Blank harness documents, no app and no network. Prints one line per check and PASS n/n or FAIL."""
import asyncio, json, os, re, sys, tempfile
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = """<!doctype html><html data-theme="dark"><head><meta charset="utf-8"><meta name="sn-page" content="self-test"><meta name="sn-build" content="t1">
<link rel="stylesheet" href="file://%(r)s/tokens.css"><link rel="stylesheet" href="file://%(r)s/components/bundle.css">
<script src="file://%(r)s/components/bundle.js"></script></head><body><div class="sn-row" id="row"><button class="sn-btn" id="b1" type="button">Save set</button></div></body></html>"""
JS = r"""
async () => {
  const S = SongNodes, Q = S.save, out = {}, sleep = ms => new Promise(r => setTimeout(r, ms));
  const lines = () => S.diag ? S.diag.entries().map(e => e.line) : [];
  const sq = () => lines().filter(l => l.indexOf(' save-queue: ') > 0);
  // 1 queue order, one in flight, Saving at once
  { const order = []; let flying = 0, most = 0; const b = document.getElementById('b1');
    const mk = (n, ms) => Q({ label: 'the set order', name: 'set order', button: n === 'A' ? b : null, quiet: n !== 'A',
      run: () => { flying++; most = Math.max(most, flying); return sleep(ms).then(() => { flying--; order.push(n); }); } });
    const a = mk('A', 120); out.busyAtOnce = b.getAttribute('aria-busy') === 'true' && /Saving/.test(b.textContent) && !b.disabled;
    const bb = mk('B', 10), c = mk('C', 10); out.pending3 = Q.pending() === 3;
    await Promise.all([a.done, bb.done, c.done]);
    out.order = order.join(''); out.oneInFlight = most === 1; out.labelBack = b.textContent === 'Save set' && !b.hasAttribute('aria-busy'); }
  // 2 the same job id on each of the module's tries
  { const ids = []; let n = 0;
    const j = Q({ label: 'the crate', quiet: true, run: ctx => { ids.push(ctx.id); n++; return n < 3 ? Promise.reject(new Error('flaky')) : Promise.resolve(); } });
    await j.done; out.sameIdOnTries = ids.length === 3 && ids.every(x => x === j.uid) && j.uid.length > 8; }
  // 3 refused: tried once, fail event, InlineMessage with Try again, same id on Try again, one diag error line
  { const b = document.getElementById('b1'), ids = [], ev = []; let refuse = true;
    const off = Q.on('fail', e => ev.push(e));
    const before = sq().length;
    const j = Q({ label: 'the set “Peak time Friday”', name: 'set order', button: b,
      run: ctx => { ids.push(ctx.id); return refuse ? Promise.reject(Object.assign(new Error('409'), { refused: true })) : Promise.resolve(); } });
    await j.done.catch(() => 0);
    const box = b.nextElementSibling;
    out.refusedOnce = ids.length === 1 && ev.length === 1 && ev[0].why === 'refused' && ev[0].attempt === 1;
    out.refusedMsg = !!box && box.classList.contains('sn-save-said') && box.getAttribute('role') === 'alert' && box.getAttribute('data-status') === 'warn' && /Couldn’t save the set .* SongNodes refused it/.test(box.textContent) && !document.querySelector('.sn-toast');
    const l = sq().slice(before); if (S.diag) out.refusedLine = l.length === 1 && / error save-queue: /.test(l[0]) && /why: refused/.test(l[0]) && /name: api set order/.test(l[0]) && l[0].indexOf('Peak') < 0;
    refuse = false; let savedEv = null; const off2 = Q.on('saved', e => { savedEv = e; });
    box.querySelector('.sn-inline-message__action').click(); await sleep(60);
    out.tryAgainSameId = ids.length === 2 && ids[1] === ids[0] && savedEv && savedEv.uid === ids[0] && !document.querySelector('.sn-save-said'); off(); off2(); }
  // 4 away -> kept -> sent: one try, kept event, no fail, warn line, no error line; sent once when the service is back, same id
  { const ids = [], kept = [], fails = [], written = []; let away = true; const b = document.getElementById('b1');
    const o1 = Q.on('kept', e => kept.push(e)), o2 = Q.on('fail', e => fails.push(e)); const before = sq().length, st0 = Q.stats();
    const j = Q({ label: 'the rating', name: 'track rating', lane: 'tidal', button: b,
      run: ctx => { ids.push(ctx.id); if (away) return Promise.reject(Object.assign(new Error('gone'), { offline: true })); written.push(ctx.id); return Promise.resolve(); } });
    await j.done.catch(() => 0);
    const box = b.nextElementSibling, st1 = Q.stats(), l = sq().slice(before);
    out.keptOnce = ids.length === 1 && kept.length === 1 && fails.length === 0 && kept[0].why === 'away' && j.state === 'kept';
    out.keptStats = st1.kept === st0.kept + 1 && st1.failed === st0.failed;
    out.keptMsg = !!box && box.getAttribute('role') === 'status' && /Kept on this device: the rating will be saved when TIDAL can be reached again/.test(box.textContent) && !box.querySelector('.sn-inline-message__action');
    if (S.diag) out.keptLine = l.length === 1 && / warn save-queue: kept, will be sent when the service is back /.test(l[0]) && /type: Away/.test(l[0]) && /why: away/.test(l[0]);
    away = false; const j2 = Q.again(j); await j2.done;
    out.keptThenSent = written.length === 1 && written[0] === j.uid && j2.uid === j.uid && j2.state === 'saved' && !document.querySelector('.sn-save-said') && sq().length === before + (S.diag ? 1 : 0);
    o1(); o2(); }
  // 5 lanes: a slow Spotify write does not hold the SongNodes API; order kept inside a lane
  { const done = [];
    const w = (n, lane, ms) => Q({ label: n, lane: lane, quiet: true, run: () => sleep(ms).then(() => done.push(n)) });
    const all = [w('s1', 'spotify', 200), w('s2', 'spotify', 10), w('a1', 'api', 10), w('a2', 'api', 10)];
    out.pendingLanes = Q.pending() === 4 && Q.pending('spotify') === 2;
    await Promise.all(all.map(j => j.done)); out.lanes = done.join(','); }
  // 6 a deadline of its own: tried once, unanswered
  { let n = 0; const ev = []; const off = Q.on('fail', e => ev.push(e)); const t = performance.now();
    const j = Q({ label: 'the upload', quiet: true, timeout: 300, run: () => { n++; return new Promise(() => {}); } });
    await j.done.catch(() => 0); out.deadline = n === 1 && ev.length === 1 && ev[0].why === 'unanswered' && performance.now() - t < 600; off(); }
  // 7 a view setting storage refuses: applies for the visit, logged once
  { const real = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('no', 'SecurityError'); };
    const before = lines().length; const r1 = Q.setting('sn-theme', 'booth'), r2 = Q.setting('sn-theme', 'light');
    const l = lines().slice(before);
    out.settingKept = r1 === false && r2 === false && Q.settingValue('sn-theme') === 'light';
    if (S.diag) out.settingLine = l.length === 1 && / warn storage: storage refused the view setting: kept for this visit only /.test(l[0]) && /name: sn-theme setting/.test(l[0]);
    Storage.prototype.setItem = real; out.settingBack = Q.setting('sn-theme', 'dark') === true && Q.settingValue('sn-theme') === 'dark'; Q.setting('sn-theme', null); }
  // 8 start(): steps after the first paint, in order, chunk slices
  { const seen = []; let sum = 0; const list = []; for (let i = 0; i < 300000; i++) list.push(i);
    await Q.start([{ name: 'read the library', run: () => { seen.push('a'); } }, { name: 'fold the plays', run: () => Q.chunk(list, x => { sum += Math.sqrt(x); }) }, { name: 'draw', run: () => { seen.push('c'); } }]);
    const st = Q.stats(); out.start = seen.join('') === 'ac' && st.steps.length === 3 && st.firstPaint != null && sum > 0; out.longest = Math.round(st.longest); }
  // 9 diag: a thrown error, an unhandled rejection, an asset that did not load; nothing it should not hold
  if (S.diag) {
    const before = lines().length;
    setTimeout(() => { throw new Error('Cannot place “Bicep – Glue” in slot 4, token=abc123 at /Users/dj/Music/sets/friday.json'); }, 0);
    Promise.reject(new TypeError('Bearer eyJhbGciOiJIUzI1NiJ9abcdef0123456789 rejected'));
    const im = new Image(); im.src = 'file:///nowhere/covers/missing-cover.png'; document.body.appendChild(im);
    const im2 = new Image(); im2.setAttribute('data-fallback', ''); im2.src = 'file:///nowhere/covers/other-cover.png'; document.body.appendChild(im2);
    await sleep(300);
    const l = lines().slice(before), all = l.join('\n');
    out.diagScript = l.some(x => /^\[SN self-test t1\] error script: Cannot place \[text\] in slot 4, token=\[hidden\] at friday\.json/.test(x));
    out.diagPromise = l.some(x => / error promise: Bearer \[hidden\] rejected \{type: TypeError\}/.test(x));
    out.diagAsset = l.some(x => / error resource: did not load \{name: missing-cover\.png, type: img\}/.test(x));
    out.diagFallbackWarn = l.some(x => / warn resource: did not load \{name: other-cover\.png, type: img\}/.test(x));
    out.diagClean = !/Bicep|Glue|abc123|eyJ|Users|nowhere/.test(all);
    S.diag.debug('render', 'graph drawn', { count: 412, ms: 38, title: 'never kept' }); S.diag.warn('service', 'Spotify rate limited', { code: 429 });
    const d = S.diag.dump().split('\n');
    out.diagDump = /^SongNodes diagnostics · self-test · build t1 · design system \S+ · \d+ lines · .* Melbourne$/.test(d[0]) && /^\+\d+ ms \[SN self-test t1\] /.test(d[1]);
    out.diagLevels = d.some(x => / debug render: graph drawn \{count: 412, ms: 38\}$/.test(x)) && d.some(x => / warn service: Spotify rate limited \{code: 429\}$/.test(x));
    let threw = false; try { ['config', 'debug', 'warn', 'error', 'report', 'mark', 'step', 'time', 'entries', 'dump'].forEach(f => S.diag[f]()); S.diag.time()(); } catch (e) { threw = true; }
    out.diagNeverThrows = !threw;
    const n0 = lines().filter(x => / render: same line/.test(x)).length; for (let i = 0; i < 20; i++) S.diag.debug('render', 'same line');
    out.diagRepeatCap = lines().filter(x => / render: same line/.test(x)).length - n0 === 5;
    for (let i = 0; i < 400; i++) S.diag.debug('render', 'line ' + i); out.diagBuffer300 = S.diag.entries().length === 300;
  }
  return out;
}
"""
EXPECT_ORDER, EXPECT_LANES = 'ABC', 'a1,a2,s1,s2'
async def main():
    ok = True; n = 0; good = 0
    async with async_playwright() as p:
        b = await p.chromium.launch()
        f = os.path.join(tempfile.mkdtemp(), 't.html'); open(f, 'w', encoding='utf-8').write(PAGE % {'r': ROOT})
        for mode in ('with diag', 'without diag', 'browser offline'):
            ctx = await b.new_context(); pg = await ctx.new_page(); cons = []
            pg.on('console', lambda m: cons.append((m.type, m.text)))
            await pg.goto('file://' + f)
            if mode == 'without diag':
                await pg.wait_for_timeout(200); await pg.evaluate("delete SongNodes.diag"); cons.clear()
            if mode == 'browser offline':
                await ctx.set_offline(True)
                r = await pg.evaluate("""async () => { const Q = SongNodes.save, kept = []; let n = 0; Q.on('kept', e => kept.push(e));
                  const j = Q({ label: 'the set order', name: 'set order', button: document.getElementById('b1'), run: () => { n++; return Promise.reject(new TypeError('Failed to fetch')); } });
                  await j.done.catch(() => 0); const box = document.getElementById('b1').nextElementSibling;
                  return { offlineKept: n === 1 && kept.length === 1 && kept[0].why === 'away' && /when you are back online/.test(box.textContent) }; }""")
                await ctx.set_offline(False)
                r2 = await pg.evaluate("""async () => { const Q = SongNodes.save; let n = 0; const ev = [];
                  Q.on('fail', e => ev.push(e));
                  const j = Q({ label: 'the set order', quiet: true, timeout: 5000, run: () => { n++; return Promise.reject(new TypeError('Failed to fetch')); } });
                  await j.done.catch(() => 0); return { onlineTypeErrorFailed: n === 1 && ev.length === 1 && ev[0].why === 'failed' }; }""")
                r.update(r2)
            else:
                r = await pg.evaluate(JS)
                r['order'] = r['order'] == EXPECT_ORDER; r['lanes'] = r['lanes'] == EXPECT_LANES
                longest = r.pop('longest'); r['longestSliceUnder50'] = longest <= 50
                if mode == 'with diag':
                    sn = [(k, t) for k, t in cons if t.startswith('[SN')]; errs = [t for k, t in sn if k == 'error']
                    r['consoleFormat'] = len(sn) > 10 and all(re.match(r'\[SN self-test t1\] (debug|warn|error) [a-z-]+: ', t) for k, t in sn)
                    r['errorsAreFaults'] = len(errs) > 0 and all(' error ' in t for t in errs) and not any('kept' in t for t in errs)
                else:
                    r['noConsoleWithoutDiag'] = not [t for k, t in cons if t.startswith('[SN')]
            for k, v in r.items():
                n += 1; good += 1 if v is True else 0; ok = ok and v is True
                print(('ok   ' if v is True else 'FAIL ') + mode + ': ' + k + ('' if v is True else ' = ' + json.dumps(v)))
            await ctx.close()
        await b.close()
    print(('PASS %d/%d' if ok else 'FAIL %d/%d') % (good, n)); sys.exit(0 if ok else 1)
asyncio.run(main())
