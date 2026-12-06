import type { Page } from '@playwright/test';
import { test, expect, openBlank, freezeTime } from './fixtures';

const MARKUP = `
<span class="sn-connection-status" data-state="live" role="status" id="conn">Live </span>
<table class="sn-table"><tbody>
  <tr><td><input class="sn-input" id="e-t1" type="number" aria-label="Energy for Bicep – Glue" value="6"></td></tr>
  <tr><td><input class="sn-input" id="e-t2" type="number" aria-label="Energy for Overmono – So U Kno" value="7"></td></tr>
</tbody></table>`;

async function boot(page: Page, { markup = true, mount = true } = {}): Promise<void> {
  await page.evaluate(({ markup, html, mount }) => {
    const w = window as any, S = w.SongNodes, R = S.resp;
    if (markup) document.body.insertAdjacentHTML('beforeend', html);
    w.__srv = { mode: 'ok', delay: 0, script: [] as string[], calls: [] as any[], inflight: 0, maxInflight: 0, server: {} as any };
    w.__ev = [] as any[];
    if (S.save && S.save.on) ['queued', 'sending', 'attempt', 'waiting', 'saved', 'kept', 'fail'].forEach((k) => S.save.on(k, (e: any) => w.__ev.push({ k, ...e })));
    R.kind('energy', {
      send(item: any, ctx: any) {
        const s = w.__srv, m = s.script.length ? s.script.shift() : s.mode;
        s.calls.push({ key: item.key, to: item.to, attempt: ctx && ctx.attempt, ctx: Object.keys(ctx || {}), id: (ctx && ctx.id) || item.uid || null, mode: m });
        s.inflight++; s.maxInflight = Math.max(s.maxInflight, s.inflight);
        return new Promise((res, rej) => setTimeout(() => {
          s.inflight--;
          if (m === 'ok') { s.server[item.key] = item.to; res(undefined); }
          else if (m === 'refuse') rej({ refused: true, reason: 'the set is locked' });
          else if (m === 'offline') rej({ offline: true });
          else if (m === 'neterr') rej(new TypeError('Failed to fetch'));
          else rej(new Error('boom'));
        }, s.delay));
      },
      show(item: any, v: any) { const i = document.getElementById('e-' + item.key) as HTMLInputElement | null; if (i) i.value = String(v); },
      find(item: any) { return document.getElementById('e-' + item.key); },
    });
    w.__edit = (key: string, from: number, to: number, extra: any = {}) => R.edit({ kind: 'energy', key, what: 'Energy for ' + key, from, to, ...extra });
    R.outbox.init({ mount: mount ? document.getElementById('conn') : null });
  }, { markup, html: MARKUP, mount });
}
const srv = (page: Page, patch: Record<string, unknown>) => page.evaluate((p) => Object.assign((window as any).__srv, p), patch);
const edit = (page: Page, key: string, from: number, to: number, extra: Record<string, unknown> = {}) =>
  page.evaluate(([k, f, t, x]) => { const r = (window as any).__edit(k, f, t, x); return r ? { id: r.id, state: r.state } : null; }, [key, from, to, extra] as [string, number, number, Record<string, unknown>]);

async function snap(page: Page, key = 't1') {
  return page.evaluate((k) => {
    const w = window as any, R = w.SongNodes.resp, input = document.getElementById('e-' + k) as HTMLInputElement;
    const m = input.parentElement!.querySelector(':scope > .sn-save-mark') as HTMLElement | null;
    return {
      value: input.value,
      dataSave: input.getAttribute('data-save'),
      mark: m ? { state: m.getAttribute('data-state'), role: m.getAttribute('role'), text: (m.textContent || '').replace(/\s+/g, ' ').trim(), buttons: Array.from(m.querySelectorAll('button')).map((b) => (b.textContent || '').trim()) } : null,
      count: R.outbox.count(),
      rows: R.outbox.list().map((r: any) => ({ key: r.key, state: r.state, from: r.from, to: r.to })),
      calls: w.__srv.calls.map((c: any) => ({ key: c.key, to: c.to, attempt: c.attempt, mode: c.mode })),
      server: { ...w.__srv.server },
      stored: (() => { try { return JSON.parse(localStorage.getItem('sn-outbox:blank') || 'null'); } catch { return 'unreadable'; } })(),
      say: (document.querySelector('.sn-lc-say') as HTMLElement | null)?.textContent || '',
    };
  }, key);
}

test.describe('resp.edit through SongNodes.save (the joined path)', () => {
  test.beforeEach(async ({ page }) => {
    await openBlank(page);
    await freezeTime(page);
    await boot(page);
  });

  test('an optimistic edit shows the new value at once and is sent through the save queue', async ({ page }) => {
    const before = await page.evaluate(() => (window as any).SongNodes.save.stats().saves);
    const r = await page.evaluate(() => {
      const w = window as any, row = w.__edit('t1', 6, 8);
      return { value: (document.getElementById('e-t1') as HTMLInputElement).value, state: row.state, sendCalls: w.__srv.calls.length, pending: w.SongNodes.save.pending() };
    });
    expect(r.value, 'the person\'s value shows synchronously').toBe('8');
    expect(r.state).toBe('sending');
    expect(r.sendCalls, 'the send itself is handed to the queue, not called inline').toBe(0);
    expect(r.pending, 'the queue holds the job').toBe(1);
    await page.clock.runFor(50);
    const s = await snap(page);
    expect(s.calls).toEqual([{ key: 't1', to: 8, attempt: 1, mode: 'ok' }]);
    expect(s.server).toEqual({ t1: 8 });
    expect(s.value).toBe('8');
    expect(s.mark, 'a change saved within 1 s shows no mark').toBeNull();
    const after = await page.evaluate(() => (window as any).SongNodes.save.stats());
    expect(after.saves - before, 'SongNodes.save.stats() counted exactly one save').toBe(1);
    expect(after.failed + after.kept).toBe(0);
    const ev = await page.evaluate(() => (window as any).__ev as any[]);
    expect(ev.map((e) => e.k)).toEqual(['queued', 'sending', 'saved']);
    expect(ev[0]).toMatchObject({ key: 'energy|t1', label: 'Energy for t1', lane: 'api', quiet: true, name: 'save' });
    expect(ev[0].uid.length).toBeGreaterThan(8);
    expect(Object.keys(ev[0]), 'save events never carry the saved value').not.toContain('to');
    expect(JSON.stringify(ev)).not.toContain('"to"');
    expect(s.count.total).toBe(0);
    expect(s.say).toBe('Energy for t1 saved');
  });

  test('a slow save shows the "Saving" mark after about 1 s and "Saved" after', async ({ page }) => {
    await srv(page, { delay: 3000 });
    await edit(page, 't1', 6, 8);
    await page.clock.runFor(900);
    let s = await snap(page);
    expect(s.mark, 'no mark before 1 s').toBeNull();
    expect(s.value).toBe('8');
    await page.clock.runFor(200);
    s = await snap(page);
    expect(s.mark).toMatchObject({ state: 'saving', role: 'status', text: 'Saving' });
    expect(s.dataSave).toBe('pending');
    expect(s.value).toBe('8');
    expect(s.count, 'in the outbox while it is sent').toMatchObject({ total: 1 });
    await page.clock.runFor(2300);
    s = await snap(page);
    expect(s.mark).toMatchObject({ state: 'saved', role: 'status', text: 'Saved' });
    expect(s.dataSave).toBeNull();
    expect(s.server).toEqual({ t1: 8 });
    expect(s.count.total).toBe(0);
    expect(s.stored, 'nothing left in storage once saved').toEqual([]);
    await page.clock.runFor(4100);
    s = await snap(page);
    expect(s.mark).toBeNull();
  });

  test('a refused save puts the old value back with the "Not applied" mark and Try again, and is not retried', async ({ page, errors }) => {
    errors.allow(/\] error save-queue: /);
    await srv(page, { mode: 'refuse' });
    await edit(page, 't1', 6, 8);
    await page.clock.runFor(20_000);
    const s = await snap(page);
    expect(s.calls, 'refused: tried once').toHaveLength(1);
    expect(s.value).toBe('6');
    expect(s.dataSave).toBe('back');
    expect(s.mark).toMatchObject({ state: 'back', role: 'alert', text: expect.stringMatching(/^Not applied: the set is locked\. Put back to 6/), buttons: ['Try again', 'Discard'] });
    expect(s.count).toEqual({ waiting: 0, needs: 1, total: 1 });
    expect(s.rows).toEqual([{ key: 't1', state: 'refused', from: 6, to: 8 }]);
    expect(s.say).toMatch(/not applied: put back to 6/);
    expect(await page.locator('.sn-toast').count(), 'a failure is never a toast').toBe(0);
    const ev = await page.evaluate(() => (window as any).__ev.map((e: any) => e.k + ':' + (e.why || '')));
    expect(ev).toEqual(['queued:', 'sending:', 'fail:refused']);
  });

  test('five failed tries put the old value back with the "Not saved" mark; Try again sends it again', async ({ page, errors }) => {
    errors.allow(/\] error save-queue: /);
    await srv(page, { mode: 'fail' });
    await edit(page, 't1', 6, 8);
    await page.clock.runFor(1100);
    let s = await snap(page);
    expect(s.mark, 'mid-retry the mark counts the tries').toMatchObject({ state: 'saving', text: 'Saving · try 2 of 5' });
    expect(s.value).toBe('8');
    await page.clock.runFor(20_000);
    s = await snap(page);
    expect(s.calls.map((c: { attempt: number }) => c.attempt), 'five tries').toEqual([1, 2, 3, 4, 5]);
    expect(s.value).toBe('6');
    expect(s.mark).toMatchObject({ state: 'back', role: 'alert', text: expect.stringMatching(/^Not saved: put back to 6\. You entered 8/), buttons: ['Try again', 'Discard'] });
    expect(s.count).toEqual({ waiting: 0, needs: 1, total: 1 });
    expect(s.rows[0]).toEqual({ key: 't1', state: 'notsaved', from: 6, to: 8 });

    await srv(page, { mode: 'ok' });
    await page.getByRole('button', { name: 'Try again' }).click();
    expect((await snap(page)).value, 'Try again shows the person\'s value again').toBe('8');
    await page.clock.runFor(100);
    s = await snap(page);
    expect(s.calls).toHaveLength(6);
    expect(s.server).toEqual({ t1: 8 });
    expect(s.count.total).toBe(0);
    expect((await page.evaluate(() => (window as any).SongNodes.save.stats()))).toMatchObject({ saves: 2, failed: 1 });
  });

  test('an offline rejection keeps the change as waiting, counts it, stores it, and sends it on flush', async ({ page }) => {
    await srv(page, { mode: 'offline' });
    await edit(page, 't1', 6, 8);
    await page.clock.runFor(100);
    let s = await snap(page);
    expect(s.calls, 'away is not retried').toHaveLength(1);
    expect(s.value, 'never put back while offline').toBe('8');
    expect(s.mark).toMatchObject({ state: 'waiting', text: 'Waiting to be sent · since 10:00' });
    expect(s.dataSave).toBe('pending');
    expect(s.count, 'SongNodes.resp.outbox.count()').toEqual({ waiting: 1, needs: 0, total: 1 });
    expect(s.rows).toEqual([{ key: 't1', state: 'waiting', from: 6, to: 8 }]);
    expect(s.stored, 'kept in browser storage').toMatchObject([{ kind: 'energy', key: 't1', from: 6, to: 8, state: 'waiting' }]);
    await expect(page.locator('.sn-outbox__count')).toHaveText('1 change waiting');
    const st = await page.evaluate(() => (window as any).SongNodes.save.stats());
    expect(st).toMatchObject({ kept: 1, failed: 0 });
    const ev = await page.evaluate(() => (window as any).__ev.map((e: any) => e.k));
    expect(ev, 'a kept event and no fail event').toEqual(['queued', 'sending', 'kept']);

    await page.clock.runFor(30_100);
    s = await snap(page);
    expect(s.calls).toHaveLength(2);
    expect(s.count.waiting).toBe(1);

    await srv(page, { mode: 'ok' });
    await page.evaluate(() => (window as any).SongNodes.resp.outbox.flush());
    await page.clock.runFor(100);
    s = await snap(page);
    expect(s.calls).toHaveLength(3);
    expect(s.server).toEqual({ t1: 8 });
    expect(s.count.total).toBe(0);
    expect(s.mark).toMatchObject({ state: 'saved', text: 'Saved' });
    expect(s.stored).toEqual([]);
  });

  test('two edits to the same field keep their order: one in flight, the second waits for the first', async ({ page }) => {
    await srv(page, { delay: 1000 });
    await edit(page, 't1', 6, 8);
    await edit(page, 't1', 8, 9);
    expect((await snap(page)).value, 'the newest value shows').toBe('9');
    await page.clock.runFor(500);
    let s = await snap(page);
    expect(s.calls.map((c: { to: number }) => c.to), 'only the first is sent while it is in flight').toEqual([8]);
    await page.clock.runFor(1100);
    s = await snap(page);
    expect(s.calls.map((c: { to: number }) => c.to)).toEqual([8, 9]);
    await page.clock.runFor(1500);
    s = await snap(page);
    expect(await page.evaluate(() => (window as any).__srv.maxInflight)).toBe(1);
    expect(s.server).toEqual({ t1: 9 });
    expect(s.value).toBe('9');
    expect(s.count.total).toBe(0);
    const ev = await page.evaluate(() => (window as any).__ev.filter((e: any) => e.k === 'saved' || e.k === 'sending').map((e: any) => e.k + ':' + e.id));
    expect(ev.map((x: string) => x.split(':')[0])).toEqual(['sending', 'saved', 'sending', 'saved']);
  });

  test('an older edit that fails never overwrites a newer value; its change stays in the outbox', async ({ page, errors }) => {
    errors.allow(/\] error save-queue: /);
    await srv(page, { delay: 500, script: ['refuse', 'ok'] });
    await edit(page, 't1', 6, 8);
    await edit(page, 't1', 8, 9);
    await page.clock.runFor(3000);
    const s = await snap(page);
    expect(s.value, 'the newer value stays').toBe('9');
    expect(s.server).toEqual({ t1: 9 });
    expect(s.mark?.state, 'no put-back mark over the newer change').not.toBe('back');
    expect(s.dataSave).not.toBe('back');
    expect(s.count).toEqual({ waiting: 0, needs: 1, total: 1 });
    expect(s.rows).toEqual([{ key: 't1', state: 'refused', from: 6, to: 8 }]);
  });

  test('two different items do not disturb each other', async ({ page }) => {
    await srv(page, { delay: 200 });
    await edit(page, 't1', 6, 8);
    await edit(page, 't2', 7, 3);
    await page.clock.runFor(1000);
    const s1 = await snap(page, 't1'), s2 = await snap(page, 't2');
    expect(s1.value).toBe('8'); expect(s2.value).toBe('3');
    expect(s1.server).toEqual({ t1: 8, t2: 3 });
    expect(s1.count.total).toBe(0);
  });
});

test.describe('resp.edit when SongNodes.save is removed (its own chain)', () => {
  test.beforeEach(async ({ page }) => {
    await openBlank(page);
    await freezeTime(page);
    await page.evaluate(() => { delete (window as any).SongNodes.save; });
    await boot(page);
  });

  test('a normal edit is sent once through the chain and no queue is involved', async ({ page }) => {
    await edit(page, 't1', 6, 8);
    expect((await snap(page)).value).toBe('8');
    await page.clock.runFor(50);
    const s = await snap(page);
    expect(s.calls).toEqual([{ key: 't1', to: 8, attempt: 1, mode: 'ok' }]);
    expect(s.server).toEqual({ t1: 8 });
    expect(s.count.total).toBe(0);
    expect(await page.evaluate(() => (window as any).SongNodes.save)).toBeUndefined();
  });

  test('slow: Saving after 1 s, then Saved', async ({ page }) => {
    await srv(page, { delay: 3000 });
    await edit(page, 't1', 6, 8);
    await page.clock.runFor(900);
    expect((await snap(page)).mark).toBeNull();
    await page.clock.runFor(200);
    expect((await snap(page)).mark).toMatchObject({ state: 'saving', text: 'Saving' });
    await page.clock.runFor(2300);
    expect((await snap(page)).mark).toMatchObject({ state: 'saved', text: 'Saved' });
  });

  test('two edits to the same field keep order, one in flight at a time', async ({ page }) => {
    await srv(page, { delay: 1000 });
    await edit(page, 't1', 6, 8);
    await edit(page, 't1', 8, 9);
    await page.clock.runFor(500);
    expect((await snap(page)).calls.map((c: { to: number }) => c.to)).toEqual([8]);
    await page.clock.runFor(3000);
    const s = await snap(page);
    expect(s.calls.map((c: { to: number }) => c.to)).toEqual([8, 9]);
    expect(await page.evaluate(() => (window as any).__srv.maxInflight)).toBe(1);
    expect(s.server).toEqual({ t1: 9 });
  });

  test('refused: put back, not retried; offline: kept as waiting', async ({ page }) => {
    await srv(page, { mode: 'refuse' });
    await edit(page, 't1', 6, 8);
    await page.clock.runFor(20_000);
    let s = await snap(page);
    expect(s.calls).toHaveLength(1);
    expect(s.value).toBe('6');
    expect(s.mark).toMatchObject({ state: 'back', text: expect.stringMatching(/^Not applied/) });
    await srv(page, { mode: 'offline' });
    await edit(page, 't2', 7, 4);
    await page.clock.runFor(100);
    s = await snap(page, 't2');
    expect(s.value).toBe('4');
    expect(s.mark).toMatchObject({ state: 'waiting' });
    expect(s.count).toEqual({ waiting: 1, needs: 1, total: 2 });
  });

  test('five failed tries on its own chain put the value back as Not saved', async ({ page }) => {
    await srv(page, { mode: 'fail' });
    await edit(page, 't1', 6, 8);
    await page.clock.runFor(20_000);
    const s = await snap(page);
    expect(s.calls.map((c: { attempt: number }) => c.attempt)).toEqual([1, 2, 3, 4, 5]);
    expect(s.value).toBe('6');
    expect(s.mark).toMatchObject({ state: 'back', text: expect.stringMatching(/^Not saved: put back to 6\. You entered 8/) });
  });
});

test.describe('the outbox survives a reload (real timers, browser storage)', () => {
  test('a change kept while offline is still there after a reload and is sent on resume', async ({ page }) => {
    await openBlank(page);
    await boot(page);
    await srv(page, { mode: 'offline' });
    await edit(page, 't1', 6, 8);
    await expect.poll(async () => (await snap(page)).count, { timeout: 5000 }).toEqual({ waiting: 1, needs: 0, total: 1 });
    expect((await snap(page)).stored).toMatchObject([{ kind: 'energy', key: 't1', from: 6, to: 8, state: 'waiting' }]);

    await page.reload();
    await page.waitForFunction(() => !!(window as any).SongNodes);
    await boot(page);
    let s = await snap(page);
    expect(s.value, 'the server still says 6').toBe('6');
    expect(s.count, 'init reads the kept row from browser storage').toEqual({ waiting: 1, needs: 0, total: 1 });
    expect(s.rows).toEqual([{ key: 't1', state: 'waiting', from: 6, to: 8 }]);
    expect(s.calls).toHaveLength(0);
    await expect(page.locator('.sn-outbox__count')).toHaveText('1 change waiting');

    await page.evaluate(() => (window as any).SongNodes.resp.outbox.resume());
    await expect.poll(async () => (await snap(page)).server, { timeout: 5000 }).toEqual({ t1: 8 });
    s = await snap(page);
    expect(s.value, 'resume shows the kept value again, then sends it').toBe('8');
    await expect.poll(async () => (await snap(page)).count.total, { timeout: 5000 }).toBe(0);
    expect((await snap(page)).stored).toEqual([]);
    await expect(page.locator('.sn-outbox__count')).toHaveCount(0);
  });
});

test.describe('joined path: job id, resume, offline', () => {
  test.beforeEach(async ({ page }) => {
    await openBlank(page);
    await freezeTime(page);
    await boot(page);
  });

  test('the kind\'s send() gets a job id that is the same on every try and on Try again (QSV-021)', async ({ page, errors }) => {
    errors.allow(/\] error save-queue: /);
    await srv(page, { script: ['fail', 'fail', 'ok'] });
    await edit(page, 't1', 6, 8);
    await page.clock.runFor(10_000);
    const ids = await page.evaluate(() => (window as any).__srv.calls.map((c: any) => c.id));
    expect(ids).toHaveLength(3);
    expect(ids[0], 'an id is handed to send()').toBeTruthy();
    expect(new Set(ids).size, 'same id on every try').toBe(1);

    await srv(page, { script: ['refuse', 'ok'] });
    await edit(page, 't2', 7, 3);
    await page.clock.runFor(100);
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.clock.runFor(100);
    const ids2 = await page.evaluate(() => (window as any).__srv.calls.slice(3).map((c: any) => c.id));
    expect(ids2).toHaveLength(2);
    expect(ids2[0]).toBeTruthy();
    expect(ids2[0], 'Try again keeps the job id').toBe(ids2[1]);
  });

  test('resume() confirms "Kept from earlier" with a Toast when nothing needs the person (OBX)', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem('sn-outbox:blank', JSON.stringify([{ id: 'k1', kind: 'energy', key: 't1', what: 'Energy for t1', from: 6, to: 8, at: Date.now() - 60000, state: 'waiting', keep: true }]));
      const R = (window as any).SongNodes.resp; R.outbox.init({}); R.outbox.resume();
    });
    await page.clock.runFor(50);
    await expect(page.locator('.sn-toast__region .sn-toast')).toContainText('Kept from earlier: 1 change waiting');
  });

  test('with the browser offline, a failed fetch is kept as waiting, not put back', async ({ page, context }) => {
    await context.setOffline(true);
    await srv(page, { mode: 'neterr' });
    await edit(page, 't1', 6, 8);
    await page.clock.runFor(20_000);
    const s = await snap(page);
    expect(s.value, 'not put back while offline').toBe('8');
    expect(s.mark).toMatchObject({ state: 'waiting' });
    expect(s.count).toEqual({ waiting: 1, needs: 0, total: 1 });
  });
});

async function saveButtons(page: Page): Promise<void> {
  await page.evaluate(() => {
    const S = (window as any).SongNodes;
    document.body.insertAdjacentHTML('beforeend', '<div class="sn-row"><button class="sn-btn" id="b1" type="button">' + S.icon('save', { size: 16 }) + 'Save set</button>' +
      '<button class="sn-btn" id="b2" type="button">Save rating</button></div>');
    const w = window as any; w.__saved = [];
    S.save.on('saved', () => {
      const b = document.getElementById('b1')!;
      w.__saved.push({ cls: b.classList.contains('is-saved'), first: b.firstElementChild ? b.firstElementChild.getAttribute('class') : null,
        anims: b.getAnimations().map((a: any) => ({ name: a.animationName, ms: a.effect.getTiming().duration, n: a.effect.getTiming().iterations })) });
    });
    w.__press = (id: string, mode: string, ms: number, extra: any = {}) => S.save({ label: 'the set', button: document.getElementById(id), ...extra,
      run: () => new Promise((res, rej) => setTimeout(() => (mode === 'ok' ? res(1) : mode === 'offline' ? rej({ offline: true }) : rej({ refused: true })), ms)) });
  });
}
const btnState = (page: Page, id = 'b1') => page.evaluate((i) => {
  const b = document.getElementById(i)!;
  return { saved: b.classList.contains('is-saved'), tick: !!b.querySelector(':scope > .sn-btn__saved'), first: b.firstElementChild ? b.firstElementChild.getAttribute('class') : null, text: (b.textContent || '').trim(), busy: b.getAttribute('aria-busy') };
}, id);

test.describe('the saved moment (QuickSave)', () => {
  test.beforeEach(async ({ page }) => { await openBlank(page); await freezeTime(page); await saveButtons(page); });

  test('[QSV-037] a written save gives its Button .is-saved for 1.2 s: one duration-fast pulse and a check in place of its leading icon', async ({ page }) => {
    const iconCls = (await btnState(page)).first;
    await page.evaluate(() => (window as any).__press('b1', 'ok', 200));
    await page.clock.runFor(100);
    expect((await btnState(page)).saved, 'not while saving').toBe(false);
    await page.clock.runFor(200);
    const at = await page.evaluate(() => (window as any).__saved[0]);
    const fast = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--duration-fast')));
    expect(at.cls).toBe(true);
    expect(at.first).toContain('sn-btn__saved');
    expect(at.anims.filter((a: any) => a.name === 'sn-btn-saved')).toEqual([{ name: 'sn-btn-saved', ms: fast, n: 1 }]);
    let s = await btnState(page);
    expect(s).toMatchObject({ saved: true, tick: true, text: 'Save set' });
    await page.clock.runFor(1250);
    s = await btnState(page);
    expect(s.saved, 'gone after 1.2 s').toBe(false);
    expect(s.tick).toBe(false);
    expect(s.first, 'the leading icon is back').toBe(iconCls);
  });

  test('[QSV-037] a Button with no leading icon gets the check before its label', async ({ page }) => {
    await page.evaluate(() => (window as any).__press('b2', 'ok', 50));
    await page.clock.runFor(100);
    const s = await btnState(page, 'b2');
    expect(s).toMatchObject({ saved: true, tick: true, text: 'Save rating' });
    expect(s.first).toContain('sn-btn__saved');
  });

  test('[QSV-039] two saves on one Button pulse once, after the second; a failed, kept or quiet save gives none', async ({ page, errors }) => {
    errors.allow(/\] error save-queue: /);
    await page.evaluate(() => { const w = window as any; w.__press('b1', 'ok', 200); w.__press('b1', 'ok', 200); });
    await page.clock.runFor(300);
    expect((await btnState(page)).saved, 'the first is written but the second still runs').toBe(false);
    await page.clock.runFor(200);
    expect((await btnState(page)).saved).toBe(true);
    await page.clock.runFor(1300);
    for (const [mode, extra] of [['refuse', {}], ['offline', {}], ['ok', { quiet: true }]] as const) {
      await page.evaluate(([m, x]) => (window as any).__press('b2', m, 50, x), [mode, extra] as const);
      await page.clock.runFor(200);
      expect((await btnState(page, 'b2')).saved, `${mode} ${JSON.stringify(extra)}`).toBe(false);
    }
  });

  for (const how of ['data-motion', 'system'] as const) {
    test(`[QSV-038] under reduced motion (${how}) the check shows with no pulse`, async ({ page }) => {
      if (how === 'system') await page.emulateMedia({ reducedMotion: 'reduce' });
      else await page.evaluate(() => document.documentElement.setAttribute('data-motion', 'reduce'));
      await page.evaluate(() => (window as any).__press('b1', 'ok', 50));
      await page.clock.runFor(100);
      const at = await page.evaluate(() => (window as any).__saved[0]);
      expect(at.cls).toBe(true);
      expect(at.first).toContain('sn-btn__saved');
      expect(at.anims.filter((a: any) => a.name === 'sn-btn-saved')).toEqual([]);
    });
  }

  test('[QSV-038] Full motion overrides the system setting: the pulse plays', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => document.documentElement.setAttribute('data-motion', 'full'));
    await page.evaluate(() => (window as any).__press('b1', 'ok', 50));
    await page.clock.runFor(100);
    const at = await page.evaluate(() => (window as any).__saved[0]);
    expect(at.anims.map((a: any) => a.name)).toContain('sn-btn-saved');
  });
});

test.describe('quiet writes and the kept-and-saved toast', () => {
  test.beforeEach(async ({ page }) => { await openBlank(page); await freezeTime(page); await boot(page); });
  const toasts = (page: Page) => page.evaluate(() => { const w = window as any; return w.__toasts as string[]; });
  async function watchToasts(page: Page) {
    await page.evaluate(() => { const w = window as any, S = w.SongNodes, t0 = S.toast; w.__toasts = []; S.toast = (o: any) => { w.__toasts.push(typeof o === 'string' ? o : o.text); return t0(o); }; });
  }

  test('[SVM-028] a quiet write is listed in the Outbox but shows no mark, says nothing and raises no toast', async ({ page }) => {
    await watchToasts(page);
    await srv(page, { delay: 3000 });
    await edit(page, 't1', 6, 8, { quiet: true });
    await page.clock.runFor(1500);
    let s = await snap(page);
    expect(s.mark, 'no Saving mark').toBeNull();
    expect(s.dataSave).toBeNull();
    expect(s.count.total, 'listed like any change').toBe(1);
    await page.clock.runFor(2000);
    s = await snap(page);
    expect(s.server).toEqual({ t1: 8 });
    expect(s.mark, 'no Saved mark').toBeNull();
    expect(s.say, 'no live-region line').toBe('');
    expect(await toasts(page)).toEqual([]);
  });

  test('[SVM-028] a quiet write kept while away has no mark and no toast when written; a quiet failure is said as any other', async ({ page, errors }) => {
    errors.allow(/\] error save-queue: /);
    await watchToasts(page);
    await srv(page, { mode: 'offline' });
    await edit(page, 't1', 6, 8, { quiet: true });
    await page.clock.runFor(100);
    let s = await snap(page);
    expect(s.rows).toEqual([{ key: 't1', state: 'waiting', from: 6, to: 8 }]);
    expect(s.mark).toBeNull();
    await srv(page, { mode: 'ok' });
    await page.evaluate(() => (window as any).SongNodes.resp.outbox.flush());
    await page.clock.runFor(1000);
    s = await snap(page);
    expect(s.server).toEqual({ t1: 8 });
    expect(s.mark).toBeNull();
    expect(await toasts(page)).toEqual([]);
    await srv(page, { mode: 'refuse' });
    await edit(page, 't2', 7, 3, { quiet: true });
    await page.clock.runFor(100);
    s = await snap(page, 't2');
    expect(s.value).toBe('7');
    expect(s.mark).toMatchObject({ state: 'back', role: 'alert' });
    expect(s.say).toMatch(/Energy for t2 not applied: put back to 7/);
  });

  test('[OBX-034] changes kept while offline say they are saved with one toast on reconnect; a first-send save raises none', async ({ page, context }) => {
    await watchToasts(page);
    await edit(page, 't1', 6, 5);
    await page.clock.runFor(200);
    expect(await toasts(page), 'saved at its first send: no kept toast').toEqual([]);
    await context.setOffline(true);
    await srv(page, { mode: 'neterr' });
    await edit(page, 't1', 5, 8);
    await edit(page, 't2', 7, 3);
    await page.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<input id="e-t3" value="1">'); (window as any).__edit('t3', 1, 2); });
    await page.clock.runFor(200);
    expect((await snap(page)).count).toMatchObject({ waiting: 3, total: 3 });
    await srv(page, { mode: 'ok' });
    await context.setOffline(false);
    await page.clock.runFor(1000);
    expect((await snap(page)).count.total).toBe(0);
    expect(await toasts(page)).toEqual(['3 changes saved that were kept while offline']);
    await expect(page.locator('.sn-toast__region .sn-toast')).toContainText('3 changes saved that were kept while offline');
  });

  test('[OBX-034] one kept change names itself; kept while the service could not be reached says so', async ({ page }) => {
    await watchToasts(page);
    await srv(page, { mode: 'offline' });
    await edit(page, 't1', 6, 8);
    await page.clock.runFor(100);
    await srv(page, { mode: 'ok' });
    await page.evaluate(() => (window as any).SongNodes.resp.outbox.flush());
    await page.clock.runFor(1000);
    expect(await toasts(page)).toEqual(['Energy for t1 saved, kept while SongNodes could not be reached']);
  });
});
