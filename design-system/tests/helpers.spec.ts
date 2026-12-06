import { test, expect, openBlank, freezeTime, readDs } from './fixtures';

test.describe('helper surface', () => {
  test('window.SongNodes exposes the documented helpers', async ({ page }) => {
    await openBlank(page);
    const s = await page.evaluate(() => {
      const S = (window as any).SongNodes;
      const t = (x: any) => typeof x;
      return {
        version: S.version,
        fns: Object.fromEntries(['icon', 'infoTip', 'infoTips', 'toast', 'cardFlag', 'cardFlags', 'rowAsk', 'suggestionActions', 'suggestionTips', 'esc', 'sourceLink', 'goIcon', 'save'].map((k) => [k, t(S[k])])),
        objs: Object.fromEntries(['dismissal', 'live', 'diag', 'resp', 'prefs', 'format', 'calendar', 'html', 'CARD_FLAGS'].map((k) => [k, t(S[k])])),
        save: Object.fromEntries(['save', 'again', 'pending', 'on', 'stats', 'setting', 'settingValue', 'setToast', 'start', 'chunk'].map((k) => [k, t(S.save[k])])),
        diag: Object.fromEntries(['report', 'warn', 'error', 'debug', 'entries', 'dump', 'config', 'mark', 'step', 'time', 'copy'].map((k) => [k, t(S.diag[k])])),
        resp: Object.fromEntries(['skeleton', 'lazy', 'stale', 'debounce', 'kind', 'edit', 'on', 'stats'].map((k) => [k, t(S.resp[k])])),
        outbox: Object.fromEntries(['init', 'resume', 'flush', 'list', 'count', 'retry', 'discard', 'open', 'close'].map((k) => [k, t(S.resp.outbox[k])])),
        prefs: Object.fromEntries(['setTheme', 'setTextSize', 'setMotion', 'setDensity', 'init', 'get', 'keptForVisit'].map((k) => [k, t(S.prefs[k])])),
        dismissal: Object.fromEntries(['key', 'isDismissed', 'dismiss', 'restore'].map((k) => [k, t(S.dismissal[k])])),
        sameFn: S.save.save === S.save,
      };
    });
    expect(s.version).toBe(JSON.parse(readDs('tokens.json')).version);
    for (const group of [s.fns, s.save, s.diag, s.resp, s.outbox, s.prefs, s.dismissal]) {
      for (const [k, v] of Object.entries(group)) expect(v, k).toBe('function');
    }
    for (const [k, v] of Object.entries(s.objs)) expect(v, k).toBe('object');
    expect(s.sameFn, 'SongNodes.save.save is SongNodes.save').toBe(true);
  });

  test('SongNodes.icon warns once per unknown name and draws circle-help', async ({ page }) => {
    await openBlank(page);
    const warns: string[] = [];
    page.on('console', (m) => { if (m.type() === 'warning') warns.push(m.text()); });
    const out = await page.evaluate(() => {
      const S = (window as any).SongNodes;
      const a = S.icon('no-such-icon-xyz'), b = S.icon('no-such-icon-xyz'), c = S.icon('another-missing-icon'), ok = S.icon('info');
      return { same: a === b, svg: a.startsWith('<svg'), help: a === S.icon('circle-help'), okSvg: ok.startsWith('<svg'), okDiffers: ok !== a, c: c.startsWith('<svg') };
    });
    expect(out).toMatchObject({ same: true, svg: true, help: true, okSvg: true, okDiffers: true, c: true });
    const mine = warns.filter((w) => /SongNodes\.icon/.test(w));
    expect(mine.filter((w) => w.includes('no-such-icon-xyz'))).toHaveLength(1);
    expect(mine.filter((w) => w.includes('another-missing-icon'))).toHaveLength(1);
  });
});

test.describe('SongNodes.save', () => {
  test('Saving shows at once; saves on one lane run in order, one at a time', async ({ page }) => {
    await openBlank(page, 'dark', '<button class="sn-btn" id="b" type="button">Save set</button>');
    const r = await page.evaluate(async () => {
      const Q = (window as any).SongNodes.save, b = document.getElementById('b')!;
      const order: string[] = []; let flying = 0, most = 0;
      const gate: Record<string, () => void> = {};
      const mk = (n: string, btn?: HTMLElement) => Q({ label: 'the set order', button: btn || null, quiet: !btn, run: () => new Promise<void>((res) => { flying++; most = Math.max(most, flying); gate[n] = () => { flying--; order.push(n); res(); }; }) });
      const a = mk('A', b);
      const atOnce = { busy: b.getAttribute('aria-busy'), text: b.textContent, disabled: (b as HTMLButtonElement).disabled };
      const bb = mk('B'), c = mk('C');
      const pending = Q.pending();
      await new Promise((res) => setTimeout(res, 50));
      const startedBeforeA = Object.keys(gate).join('');
      gate.A(); await a.done;
      await new Promise((res) => setTimeout(res, 50));
      const startedAfterA = Object.keys(gate).join('');
      gate.B(); await bb.done; await new Promise((res) => setTimeout(res, 50)); gate.C(); await c.done;
      return { atOnce, pending, startedBeforeA, startedAfterA, order: order.join(''), most, after: { text: b.textContent, busy: b.getAttribute('aria-busy') } };
    });
    expect(r.atOnce).toEqual({ busy: 'true', text: 'Saving', disabled: false });
    expect(r.pending).toBe(3);
    expect(r.startedBeforeA, 'B and C do not start while A is in flight').toBe('A');
    expect(r.startedAfterA).toBe('AB');
    expect(r.order).toBe('ABC');
    expect(r.most).toBe(1);
    expect(r.after).toEqual({ text: 'Save set', busy: null });
  });

  test('the job id (uid) stays the same across retries', async ({ page }) => {
    await openBlank(page);
    await freezeTime(page);
    await page.evaluate(() => {
      const Q = (window as any).SongNodes.save; const w = window as any; w.__ids = []; let n = 0;
      w.__job = Q({ label: 'the crate', quiet: true, run: (ctx: any) => { w.__ids.push(ctx.id); n++; return n < 3 ? Promise.reject(new Error('flaky')) : Promise.resolve(); } });
      w.__job.done.then(() => { w.__fin = true; });
    });
    await page.clock.runFor(10_000);
    const r = await page.evaluate(() => { const w = window as any; return { ids: w.__ids, uid: w.__job.uid, fin: w.__fin, state: w.__job.state }; });
    expect(r.ids).toHaveLength(3);
    expect(new Set(r.ids).size).toBe(1);
    expect(r.ids[0]).toBe(r.uid);
    expect(r.uid.length).toBeGreaterThan(8);
    expect(r.fin).toBe(true);
    expect(r.state).toBe('saved');
  });

  test('an offline rejection is "kept", not "fail": one try, a kept event, a status message, and Try again keeps the id', async ({ page }) => {
    await openBlank(page, 'dark', '<div class="sn-row"><button class="sn-btn" id="b" type="button">Save rating</button></div>');
    const r = await page.evaluate(async () => {
      const Q = (window as any).SongNodes.save, b = document.getElementById('b')!;
      const kept: any[] = [], fails: any[] = [], ids: string[] = []; let away = true;
      Q.on('kept', (e: any) => kept.push(e)); Q.on('fail', (e: any) => fails.push(e));
      const st0 = Q.stats();
      const j = Q({ label: 'the rating', name: 'track rating', lane: 'tidal', button: b, run: (ctx: any) => { ids.push(ctx.id); return away ? Promise.reject(Object.assign(new Error('gone'), { offline: true })) : Promise.resolve(); } });
      await j.done.catch(() => 0);
      const box = b.nextElementSibling as HTMLElement | null, st1 = Q.stats();
      const msg = { cls: box?.className, role: box?.getAttribute('role'), text: box?.textContent || '', action: !!box?.querySelector('.sn-inline-message__action') };
      away = false; const j2 = Q.again(j); await j2.done;
      return { tries: ids.length - 0, kept: kept.length, fails: fails.length, why: kept[0]?.why, state: j.state, keptStat: st1.kept - st0.kept, failedStat: st1.failed - st0.failed, msg, sameId: ids.length === 2 && ids[0] === ids[1] && j2.uid === j.uid, after: !document.querySelector('.sn-save-said'), saved: j2.state };
    });
    expect(r.kept).toBe(1); expect(r.fails).toBe(0); expect(r.why).toBe('away'); expect(r.state).toBe('kept');
    expect(r.keptStat).toBe(1); expect(r.failedStat).toBe(0);
    expect(r.msg.cls).toContain('sn-save-said'); expect(r.msg.role).toBe('status'); expect(r.msg.action, 'no Try again for a kept save').toBe(false);
    expect(r.msg.text).toMatch(/Kept on this device: the rating will be saved when TIDAL can be reached again/);
    expect(r.sameId).toBe(true); expect(r.saved).toBe('saved'); expect(r.after).toBe(true);
  });

  test('a refused save is tried once, says so with a Try again, and is not retried by the queue', async ({ page, errors }) => {
    errors.allow(/\] error save-queue: /);
    await openBlank(page, 'dark', '<div class="sn-row"><button class="sn-btn" id="b" type="button">Save set</button></div>');
    const r = await page.evaluate(async () => {
      const Q = (window as any).SongNodes.save, b = document.getElementById('b')!;
      const ids: string[] = [], fails: any[] = []; let refuse = true;
      Q.on('fail', (e: any) => fails.push(e));
      const j = Q({ label: 'the set “Peak time Friday”', name: 'set order', button: b, run: (ctx: any) => { ids.push(ctx.id); return refuse ? Promise.reject(Object.assign(new Error('409'), { refused: true })) : Promise.resolve(); } });
      await j.done.catch(() => 0);
      await new Promise((res) => setTimeout(res, 1500));
      const box = b.nextElementSibling as HTMLElement;
      const out = { tries: ids.length, fails: fails.length, why: fails[0]?.why, role: box.getAttribute('role'), status: box.getAttribute('data-status'), text: box.textContent, toasts: document.querySelectorAll('.sn-toast').length, state: j.state };
      refuse = false;
      (box.querySelector('.sn-inline-message__action') as HTMLElement).click();
      await new Promise((res) => setTimeout(res, 100));
      return { ...out, again: ids.length, sameId: ids[0] === ids[1], gone: !document.querySelector('.sn-save-said') };
    });
    expect(r.tries).toBe(1); expect(r.fails).toBe(1); expect(r.why).toBe('refused'); expect(r.state).toBe('failed');
    expect(r.role).toBe('alert'); expect(r.status).toBe('warn'); expect(r.toasts, 'a failure is never a toast').toBe(0);
    expect(r.text).toMatch(/Couldn’t save the set “Peak time Friday”: SongNodes refused it\./);
    expect(r.text).toContain('Try again');
    expect(r.again).toBe(2); expect(r.sameId).toBe(true); expect(r.gone).toBe(true);
  });

  test('an unanswered save with its own deadline is tried once', async ({ page, errors }) => {
    errors.allow(/\] error save-queue: /);
    await openBlank(page);
    await freezeTime(page);
    await page.evaluate(() => {
      const w = window as any; w.__n = 0; w.__ev = [];
      w.SongNodes.save.on('fail', (e: any) => w.__ev.push(e.why));
      w.SongNodes.save({ label: 'the upload', quiet: true, timeout: 300, run: () => { w.__n++; return new Promise(() => {}); } });
    });
    await page.clock.runFor(1000);
    expect(await page.evaluate(() => ({ n: (window as any).__n, ev: (window as any).__ev }))).toEqual({ n: 1, ev: ['unanswered'] });
  });
});

test.describe('SongNodes.diag', () => {
  test('captures a thrown error and an unhandled rejection, with no quoted text, token or path', async ({ page, errors }) => {
    errors.allow(/pageerror:|\] error (script|promise):/);
    await openBlank(page);
    await page.evaluate(() => {
      setTimeout(() => { throw new Error('Cannot place “Bicep – Glue” in slot 4, token=abc123 at /Users/dj/Music/sets/friday.json'); }, 0);
      Promise.reject(new TypeError('Bearer eyJhbGciOiJIUzI1NiJ9abcdef0123456789 rejected'));
    });
    await page.waitForFunction(() => (window as any).SongNodes.diag.entries().some((e: any) => / error promise: /.test(e.line)) && (window as any).SongNodes.diag.entries().some((e: any) => / error script: /.test(e.line)));
    const lines: string[] = await page.evaluate(() => (window as any).SongNodes.diag.entries().map((e: any) => e.line));
    expect(lines.some((l) => /^\[SN ds-test test\] error script: Cannot place \[text\] in slot 4, token=\[hidden\] at friday\.json/.test(l)), lines.join('\n')).toBe(true);
    expect(lines.some((l) => / error promise: Bearer \[hidden\] rejected \{type: TypeError\}/.test(l)), lines.join('\n')).toBe(true);
    expect(lines.join('\n')).not.toMatch(/Bicep|Glue|abc123|eyJ|Users|\/sets\//);
  });

  test('dump() hides quoted text and names the page, build and design system', async ({ page }) => {
    await openBlank(page);
    const dump: string = await page.evaluate(() => {
      const D = (window as any).SongNodes.diag;
      D.warn('service', 'Could not read “Overmono – So U Kno” from "Peak time Friday"', { code: 429, title: 'never kept' });
      D.report('save-queue', new Error('refused “Slow Burner”'), { name: 'set order', why: 'refused', level: 'warn' });
      return D.dump();
    });
    const rows = dump.split('\n');
    expect(rows[0]).toMatch(new RegExp(`^SongNodes diagnostics · ds-test · build test · design system ${JSON.parse(readDs('tokens.json')).version.replace(/\./g, '\\.')} · \\d+ lines · .* Melbourne$`));
    expect(dump).toMatch(/ warn service: Could not read \[text\] from \[text\] \{code: 429\}$/m);
    expect(dump).not.toMatch(/Overmono|Slow Burner|Peak time|never kept/);
  });

  test('diag never throws and keeps the last 300 lines, repeats capped at 5', async ({ page, errors }) => {
    errors.allow(/\] error undefined: /);
    await openBlank(page);
    const r = await page.evaluate(() => {
      const D = (window as any).SongNodes.diag; let threw = false;
      try { ['config', 'debug', 'warn', 'error', 'report', 'mark', 'step', 'time', 'entries', 'dump'].forEach((f) => D[f]()); D.time()(); } catch (e) { threw = true; }
      const n0 = D.entries().filter((e: any) => / render: same line/.test(e.line)).length;
      for (let i = 0; i < 20; i++) D.debug('render', 'same line');
      const rep = D.entries().filter((e: any) => / render: same line/.test(e.line)).length - n0;
      for (let i = 0; i < 400; i++) D.debug('render', 'line ' + i);
      return { threw, rep, n: D.entries().length };
    });
    expect(r).toEqual({ threw: false, rep: 5, n: 300 });
  });
});

test.describe('InfoTip', () => {
  const tipHtml = (id: string) => '<p style="padding:48px"><span id="host">' + '' + '</span></p>';
  async function mount(page: import('@playwright/test').Page) {
    await openBlank(page, 'dark', tipHtml('t1'));
    await page.evaluate(() => {
      const S = (window as any).SongNodes;
      document.getElementById('host')!.innerHTML = S.infoTip({ id: 'tip-tiers', about: 'About the energy tiers', text: 'Energy runs 1 to 10 and is grouped in three tiers.' });
      S.infoTips();
    });
    return { btn: page.getByRole('button', { name: 'About the energy tiers' }), tip: page.locator('#tip-tiers') };
  }

  test('opens on keyboard focus, closes on Escape, and the button has no title attribute', async ({ page }) => {
    const { btn, tip } = await mount(page);
    await expect(tip).toBeHidden();
    await btn.focus();
    await expect(tip).toBeVisible();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(tip).toHaveAttribute('role', 'tooltip');
    await expect(btn).toHaveAttribute('aria-describedby', 'tip-tiers');
    expect(await btn.getAttribute('title'), 'FBK-084: an InfoTip button has no title').toBeNull();
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(btn).toBeFocused();
  });

  test('a tip opened by hover and closed with Escape stays closed until the pointer leaves', async ({ page }) => {
    const { btn, tip } = await mount(page);
    const box = (await btn.boundingBox())!;
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await expect(tip, 'opens after 500 ms of hover').toBeVisible({ timeout: 2500 });
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
    await page.mouse.move(cx + 2, cy + 1); await page.mouse.move(cx - 1, cy);
    await page.waitForTimeout(900);
    await expect(tip, 'stays closed while the pointer is still on it').toBeHidden();
    await page.mouse.move(cx + 300, cy + 200);
    await page.waitForTimeout(100);
    await page.mouse.move(cx, cy);
    await expect(tip, 'opens again after the pointer has left and come back').toBeVisible({ timeout: 2500 });
  });

  test('a hover that ends before 500 ms opens nothing', async ({ page }) => {
    const { btn, tip } = await mount(page);
    const box = (await btn.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(150);
    await page.mouse.move(box.x + 300, box.y + 200);
    await page.waitForTimeout(800);
    await expect(tip).toBeHidden();
  });
});

test.describe('preferences (SongNodes.prefs)', () => {
  test('the theme choice applies for the visit when localStorage.setItem throws, and is logged once', async ({ page }) => {
    await openBlank(page, 'dark');
    const r = await page.evaluate(() => {
      const S = (window as any).SongNodes, real = Storage.prototype.setItem;
      Storage.prototype.setItem = function () { throw new DOMException('no', 'SecurityError'); };
      const before = S.diag.entries().length;
      S.prefs.setTheme('booth'); S.prefs.setTheme('light');
      const lines = S.diag.entries().slice(before).map((e: any) => e.line);
      const out = { attr: document.documentElement.getAttribute('data-theme'), got: S.prefs.get().theme, kept: S.prefs.keptForVisit(), lines };
      Storage.prototype.setItem = real;
      S.prefs.setTheme('booth');
      return { ...out, backAttr: document.documentElement.getAttribute('data-theme'), keptAfter: S.prefs.keptForVisit(), stored: localStorage.getItem('sn-theme') };
    });
    expect(r.attr).toBe('light');
    expect(r.got).toBe('light');
    expect(r.kept).toContain('sn-theme');
    expect(r.lines.filter((l: string) => / warn storage: browser storage refused the theme setting: kept for this visit only/.test(l))).toHaveLength(1);
    expect(r.backAttr).toBe('booth');
    expect(r.stored).toBe('booth');
    expect(r.keptAfter).not.toContain('sn-theme');
  });

  test('init applies a stored theme and text size; setTheme("system") follows the colour scheme', async ({ page }) => {
    await openBlank(page, 'dark');
    await page.evaluate(() => { localStorage.setItem('sn-theme', 'booth'); localStorage.setItem('sn-text-size', 'l'); (window as any).SongNodes.prefs.init(); });
    expect(await page.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.textSize])).toEqual(['booth', 'l']);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.evaluate(() => (window as any).SongNodes.prefs.setTheme('system'));
    expect(await page.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem('sn-theme')])).toEqual(['light', null]);
  });

  test('dismissal: a dismissed warning stays dismissed for today (Melbourne) and restore brings it back', async ({ page }) => {
    await openBlank(page);
    const r = await page.evaluate(() => {
      const D = (window as any).SongNodes.dismissal;
      const before = D.isDismissed('library', 'no-key:12');
      D.dismiss('library', 'no-key:12');
      const during = D.isDismissed('library', 'no-key:12'), other = D.isDismissed('library', 'no-key:13');
      D.restore('library', 'no-key:12');
      return { before, during, other, after: D.isDismissed('library', 'no-key:12'), key: D.key('library', 'x') };
    });
    expect(r).toEqual({ before: false, during: true, other: false, after: false, key: 'sn-dismiss:library:x' });
  });
});

test.describe('Toast', () => {
  test('the toast region has role="status", is polite, and a toast is only a confirmation', async ({ page }) => {
    await openBlank(page);
    await page.evaluate(() => (window as any).SongNodes.toast('Set saved'));
    const region = page.locator('.sn-toast__region');
    await expect(region).toHaveAttribute('role', 'status');
    await expect(region).toHaveAttribute('aria-live', 'polite');
    await expect(region.locator('.sn-toast')).toContainText('Set saved');
    await expect(page.locator('[role="alert"]')).toHaveCount(0);
    await expect(region.getByRole('button', { name: 'Dismiss notification' })).toBeVisible();
  });

  test('a toast with an action calls it once and closes; with no handler it draws no action button', async ({ page }) => {
    await openBlank(page);
    await page.evaluate(() => { const w = window as any; w.__n = 0; w.SongNodes.toast({ text: 'Added to Peak time Friday', action: 'Undo', onAction: () => { w.__n++; } }); });
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('.sn-toast')).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__n)).toBe(1);
    await page.evaluate(() => (window as any).SongNodes.toast({ text: 'No handler', action: 'Undo' }));
    await expect(page.locator('.sn-toast')).toContainText('No handler');
    await expect(page.locator('.sn-toast__action')).toHaveCount(0);
  });
});

test.describe('CardFlag', () => {
  const FLAGS = [
    { flag: 'key-clash', id: 'f-clash', data: { from: '8A', to: '3B', prev: 3, slot: 4 }, href: '/sets#slot-4' },
    { flag: 'duplicate', id: 'f-dup', data: { other: 7 }, href: '#slot-7' },
    { flag: 'analysis-pending', id: 'f-pend', data: { date: 'Fri 13 Nov' } },
  ];
  test('SongNodes.cardFlags renders one button per flag, each with an accessible name, in group order', async ({ page }) => {
    await openBlank(page, 'dark', '<div id="row" style="padding:40px"></div>');
    await page.evaluate((f) => { const S = (window as any).SongNodes; document.getElementById('row')!.innerHTML = S.cardFlags(f, { label: 'Flags for Bicep – Glue' }); S.infoTips(); }, FLAGS);
    const group = page.getByRole('group', { name: 'Flags for Bicep – Glue' });
    await expect(group.getByRole('button')).toHaveCount(3);
    const names = await group.getByRole('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')));
    expect(names).toEqual(['Twice in this set', 'Key clash', 'Analysis pending']);
    for (const n of names) await expect(group.getByRole('button', { name: n!, exact: true })).toBeVisible();
  });

  test('a warn or bad flag\'s tip ends with its source link; an info flag has none', async ({ page }) => {
    await openBlank(page, 'dark', '<div id="row" style="padding:40px"></div>');
    await page.evaluate((f) => { const S = (window as any).SongNodes; document.getElementById('row')!.innerHTML = S.cardFlags(f); S.infoTips(); }, FLAGS);
    const ends = await page.evaluate(() => Array.from(document.querySelectorAll('.sn-cflag__tip')).map((t) => {
      const last = t.lastElementChild as HTMLElement | null;
      return { id: t.id, lastIsSrc: !!last && last.classList.contains('sn-cflag__src'), link: !!last?.querySelector('a[href]'), text: last?.textContent || '' };
    }));
    const by = Object.fromEntries(ends.map((e) => [e.id, e]));
    expect(by['f-clash']).toMatchObject({ lastIsSrc: true, link: true });
    expect(by['f-clash'].text).toContain('Change slot 4 in the set builder');
    expect(by['f-dup']).toMatchObject({ lastIsSrc: true, link: true });
    expect(by['f-pend']).toMatchObject({ lastIsSrc: false, link: false });

    await expect(page.locator('[data-flag="key-clash"] .sn-cflag__w')).toHaveText('Key clash');
  });

  test('a flag opens its tip on focus and Escape on its link hands focus back and closes', async ({ page }) => {
    await openBlank(page, 'dark', '<div id="row" style="padding:40px"></div>');
    await page.evaluate((f) => { const S = (window as any).SongNodes; document.getElementById('row')!.innerHTML = S.cardFlags(f); S.infoTips(); }, FLAGS);
    const btn = page.getByRole('button', { name: 'Twice in this set' });
    await btn.focus();
    await expect(page.locator('#f-dup')).toBeVisible();
    await expect(page.locator('#f-dup')).toContainText('Also in slot 7.');
    await page.locator('#f-dup a').focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('#f-dup')).toBeHidden();
    await expect(btn).toBeFocused();
  });

  test('a warn flag without href warns on the console (and still renders)', async ({ page }) => {
    await openBlank(page);
    const warns: string[] = [];
    page.on('console', (m) => { if (m.type() === 'warning') warns.push(m.text()); });
    const html = await page.evaluate(() => (window as any).SongNodes.cardFlag({ flag: 'no-bpm', id: 'f-nb' }));
    expect(html).toContain('aria-label="No BPM"');
    expect(warns.some((w) => /SongNodes\.cardFlag: "no-bpm" is a warning and needs href/.test(w))).toBe(true);
  });
});

test.describe('RowActions in-row ask (SongNodes.rowAsk)', () => {
  const ROW = '<table class="sn-table"><tbody><tr id="r1"><td>Bicep – Glue</td><td><span class="sn-ract-zone" id="zone"><button class="sn-btn sn-btn--sm" id="rm" type="button">Remove Bicep – Glue</button></span></td></tr><tr id="r2"><td>Overmono – So U Kno</td><td><span class="sn-ract-zone"><button class="sn-btn sn-btn--sm" id="rm2" type="button">Remove Overmono</button></span></td></tr></tbody></table>';
  test('Cancel has focus, the question names the thing, Escape cancels and returns focus to the control', async ({ page }) => {
    await openBlank(page, 'dark', ROW);
    await page.evaluate(() => { const w = window as any; w.__cancel = 0; w.__yes = 0; w.SongNodes.rowAsk(document.getElementById('rm'), { question: 'Remove “Bicep – Glue” from Peak time Friday?', confirm: 'Remove Glue', onConfirm: () => { w.__yes++; }, onCancel: () => { w.__cancel++; } }); });
    const ask = page.getByRole('group', { name: 'Remove “Bicep – Glue” from Peak time Friday?' });
    await expect(ask).toBeVisible();
    await expect(ask).toContainText('Bicep – Glue');
    await expect(ask.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await expect(page.locator('#zone')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(ask).toHaveCount(0);
    await expect(page.locator('#zone')).toBeVisible();
    await expect(page.locator('#rm')).toBeFocused();
    expect(await page.evaluate(() => [(window as any).__cancel, (window as any).__yes])).toEqual([1, 0]);
  });

  test('the confirm button names the action and calls onConfirm once; focus moves on when the row goes', async ({ page }) => {
    await openBlank(page, 'dark', ROW);
    await page.evaluate(() => { const w = window as any; w.__yes = 0; w.SongNodes.rowAsk(document.getElementById('rm'), { question: 'Remove “Bicep – Glue” from Peak time Friday?', confirm: 'Remove Glue', onConfirm: () => { w.__yes++; document.getElementById('r1')!.remove(); } }); });
    await page.getByRole('button', { name: 'Remove Glue', exact: true }).click();
    expect(await page.evaluate(() => (window as any).__yes)).toBe(1);
    await expect(page.locator('.sn-rask')).toHaveCount(0);
    await expect(page.locator('#rm2')).toBeFocused();
  });
});

test.describe('SuggestionActions', () => {
  const LIST = [
    { id: 'sa-add', label: 'Add Sammy Virji – If U Need It to the set', tip: 'Add it to slot 6.', icon: 'plus', act: 'add' },
    { id: 'sa-pv', label: 'Play preview of Sammy Virji – If U Need It', tip: 'Not available: neither TIDAL nor Spotify has a preview clip of this track.', icon: 'play', act: 'preview', state: 'unavailable' },
    { id: 'sa-done', label: 'Bicep – Glue is in slot 6', tip: 'Added to slot 6.', icon: 'plus', act: 'add', state: 'done' },
    { id: 'sa-q', label: 'Overmono – So U Kno is waiting to be added', tip: 'Waiting: offline. It is added to slot 6 as soon as the connection is back, and is never dropped.', icon: 'plus', act: 'add', state: 'queued' },
  ];
  test('not available, done and queued are exposed to assistive tech (name, description, aria-disabled, state attribute)', async ({ page }) => {
    await openBlank(page, 'dark', '<div id="s" style="padding:40px"></div>');
    await page.evaluate((l) => { const S = (window as any).SongNodes; document.getElementById('s')!.innerHTML = S.suggestionActions(l, { label: 'Actions for Sammy Virji – If U Need It' }); S.suggestionTips(); }, LIST);
    const group = page.getByRole('group', { name: 'Actions for Sammy Virji – If U Need It' });
    await expect(group.getByRole('button')).toHaveCount(4);
    const un = group.getByRole('button', { name: 'Play preview of Sammy Virji – If U Need It' });
    await expect(un).toHaveAttribute('aria-disabled', 'true');
    await expect(un).toHaveAttribute('data-state', 'unavailable');
    expect(await un.getAttribute('disabled'), 'keeps its focus stop: aria-disabled, not disabled').toBeNull();
    await expect(un).toHaveAccessibleDescription(/^Not available: /);
    const done = group.getByRole('button', { name: 'Bicep – Glue is in slot 6' });
    await expect(done).toHaveAttribute('data-state', 'done');
    await expect(done).toHaveAccessibleDescription('Added to slot 6.');
    expect(await done.locator('svg').count(), 'done swaps the icon').toBeGreaterThan(0);
    const q = group.getByRole('button', { name: 'Overmono – So U Kno is waiting to be added' });
    await expect(q).toHaveAttribute('data-state', 'queued');
    await expect(q).toHaveAccessibleDescription(/^Waiting: offline\./);

    const add = group.getByRole('button', { name: 'Add Sammy Virji – If U Need It to the set' });
    expect(await add.getAttribute('data-state')).toBeNull();
    expect(await add.getAttribute('aria-disabled')).toBeNull();
    await un.focus();
    await expect(un).toBeFocused();
    await expect(page.locator('#sa-pv')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#sa-pv')).toBeHidden();
  });

  test('at most four icon actions are drawn (a fifth is dropped with a console warning)', async ({ page }) => {
    await openBlank(page);
    const warns: string[] = [];
    page.on('console', (m) => { if (m.type() === 'warning') warns.push(m.text()); });
    const n = await page.evaluate((l) => (window as any).SongNodes.suggestionActions([...l, { id: 'sa-5', label: 'Fifth', tip: 'x', icon: 'plus' }]).match(/sn-sugact__item/g).length, LIST);
    expect(n).toBe(4);
    expect(warns.some((w) => /at most four icon actions/.test(w))).toBe(true);
  });
});
