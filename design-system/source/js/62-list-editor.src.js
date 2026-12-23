/* SongNodes 2.4.0 (19 Dec 2026), ported from Bean Alliance LS_LIST 1.0.0: SongNodes.listEditor, the one editor of a short list that other
   pages choose from (genres, mood words, skip reasons), and the functions every reading page uses on the same file (INP-482 to INP-518).
   2.6.0 (20 Dec 2026), ported from Bean Alliance LS_LIST 1.1.0 (LED-038): SongNodes.listEditor 1.1.0, a field may carry p, its column's
   data-p for SongNodes.tableFit (INP-521): 1 keeps it on a narrow screen, a higher number steps it out sooner; left out, it stays 2.
   No styles of its own (bundle.css, 70-list-editor.css), no network, no storage: the page reads and writes the file.

   THE FILE  { v: 1, rows: [{ id, name, retired, into, aka, locked, def, ...the page's own fields }], log: [{ at, by, type, id, name, was, now, why }] }
     rows are in the list's order; id never changes; retired keeps a row for old records; into is the id a merged row now reads as;
     aka holds earlier names, so a record that stored a name still finds its row; locked: a row the software acts on (renamed, never retired
     or merged), true or the reason in words; def: a setting's default values ({ value: 30 }).
   FOR A READING PAGE (no DOM)
     SongNodes.listEditor.seed(list)            the file made from a list that was in code: ['UK garage', …] or [{ id, name, … }, …]
     SongNodes.listEditor.choices(file, held)   the rows to offer, in order; held = the value a record holds, offered too when it is retired
     SongNodes.listEditor.find(file, value)     the row a stored id or name means today, after renames and merges; null when unknown
     SongNodes.listEditor.label(file, value)    its name, else the stored value itself
     SongNodes.listEditor.apply(file, event)    the file with one change made; throws an Error with .code (duplicate, gone, last, locked, empty)
   FOR THE OWNER PAGE
     SongNodes.listEditor.mount(host, o) -> { draw(file), file(), el }    o:
       noun, nouns      'genre', 'genres'
       file             the file read, or seed(...) when there is none yet
       person()         the signed-in person's name; '' when nobody is signed in (then nothing can be saved)
       canEdit          false for someone who may not change the list (a viewer with a shared link): no button is drawn
       onSave(event)    read the file again, apply(thatFile, event), write it, and return it (or a Promise of it). A throw or a rejection
                        keeps the dialog open with its words; an error from apply is said in words
       fields           [{ key, label, type: 'text' | 'number' | 'select' | 'check', options: [[value, words]], unit, min, max, required, tip, p }]
                        p: the column's data-p for SongNodes.tableFit (1 never steps out; left out, 2) (INP-521)
       uses(row)        how many records use the row (a number), or words; left out, no Used by column
       unit             'track|tracks', the records uses() counts; 'record|records' when left out
       usesTip          words for an InfoTip after the Used by header
       order            false when the list's order means nothing: no Move up, Move down
       fixed            true for a table of settings: rows are changed and put back to their default (row.def), never added, moved or retired
       now()            the time as an ISO string; left out, the device's clock */
(function () {
  'use strict';
  var S = window.SongNodes; if (!S || S.listEditor) return;
  var VERSION = '1.1.0', KNOWN = { duplicate: 1, gone: 1, last: 1, locked: 1, empty: 1 };

  /* ---- the file: pure functions, the same on every page ---- */
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function same(a, b) { return norm(a).toLowerCase() === norm(b).toLowerCase(); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function fail(code, words) { var e = new Error(words); e.code = code; return e; }
  function q(s) { return '\u201c' + s + '\u201d'; }
  function slug(name, rows) {
    var b = norm(name).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item', k = b, n = 2;
    while (rows.some(function (r) { return r.id === k; })) k = b + '-' + n++;
    return k;
  }
  function byId(file, id) { return file.rows.filter(function (r) { return r.id === id; })[0] || null; }
  function seed(list) {
    var rows = [];
    (list || []).forEach(function (x) {
      var r = x && typeof x === 'object' ? copy(x) : { name: String(x) };
      r.name = norm(r.name); r.id = r.id == null || r.id === '' ? slug(r.name, rows) : String(r.id); rows.push(r);
    });
    return { v: 1, rows: rows, log: [] };
  }
  function find(file, value) {
    var v = norm(value), r, seen = {}, named;
    if (!file || !file.rows || !v) return null;
    named = file.rows.filter(function (x) { return same(x.name, v); });
    r = byId(file, v) || named.filter(function (x) { return !x.retired; })[0] || named[0] ||
      file.rows.filter(function (x) { return (x.aka || []).some(function (a) { return same(a, v); }); })[0] || null;
    while (r && r.into && !seen[r.id]) { seen[r.id] = 1; r = byId(file, r.into) || r; }
    return r;
  }
  function label(file, value) { var r = find(file, value); return r ? r.name : norm(value); }
  function live(file) { return file.rows.filter(function (r) { return !r.retired; }); }
  function choices(file, held) {
    var out = live(file || { rows: [] }), k = held == null || held === '' ? null : find(file, held);
    return k && out.indexOf(k) < 0 ? out.concat([k]) : out;
  }
  /* a name another row has, or had: records that stored it would move to the new row */
  function taken(file, name, id) {
    var t = file.rows.filter(function (r) { return r.id !== id && same(r.name, name); })[0];
    if (t) return q(t.name) + ' is in the list already' + (t.into ? ', merged into ' + q(label(file, t.into)) : t.retired ? ', retired. Show the retired ones and put it back instead' : '') + '.';
    t = file.rows.filter(function (r) { return r.id !== id && (r.aka || []).some(function (a) { return same(a, name); }); })[0];
    return t ? q(norm(name)) + ' is an earlier name of ' + q(t.name) + ', and older records may still use it. Choose another name.' : '';
  }
  function apply(file, ev) {
    var f = copy(file || { v: 1, rows: [], log: [] }), r = ev.id == null ? null : byId(f, ev.id), was = {}, now = {}, name, t, list, i, j;
    f.log = f.log || [];
    if (ev.type !== 'add' && !r) throw fail('gone', 'This one is no longer in the list. Close this and look at the list again.');
    if ((ev.type === 'add' || ev.type === 'edit') && (ev.type === 'add' || 'name' in (ev.values || {}))) {
      name = norm((ev.values || {}).name); if (!name) throw fail('empty', 'Type a name first.');
      t = taken(f, name, r && r.id); if (t) throw fail('duplicate', t);
    }
    if (ev.type === 'add') {
      r = { id: ev.newId && !byId(f, String(ev.newId)) ? String(ev.newId) : slug(name, f.rows) };
      Object.keys(ev.values).forEach(function (k) { if (k !== 'id') r[k] = k === 'name' ? name : ev.values[k]; });
      f.rows.push(r); now = copy(r); delete now.id;
    } else if (ev.type === 'edit') {
      Object.keys(ev.values || {}).forEach(function (k) {
        var v = k === 'name' ? name : ev.values[k]; if (r[k] === v || k === 'id') return;
        was[k] = r[k] == null ? '' : r[k]; now[k] = v;
        if (k === 'name') r.aka = (r.aka || []).filter(function (a) { return !same(a, v) && !same(a, r.name); }).concat(same(r.name, v) ? [] : [r.name]);
        r[k] = v;
      });
      if (!Object.keys(now).length) return f;
    } else if (ev.type === 'default') {
      Object.keys(r.def || {}).forEach(function (k) { if (r[k] !== r.def[k]) { was[k] = r[k] == null ? '' : r[k]; now[k] = r.def[k]; r[k] = r.def[k]; } });
      if (!Object.keys(now).length) return f;
    } else if (ev.type === 'retire' || ev.type === 'merge') {
      if (r.locked) throw fail('locked', typeof r.locked === 'string' ? r.locked : 'SongNodes needs this one, so it stays in the list. Its name can be changed.');
      if (r.retired) throw fail('gone', 'This one is retired already.');
      if (live(f).length < 2) throw fail('last', 'This is the last one in use. Add another before this one goes.');
      if (ev.type === 'merge') {
        t = byId(f, ev.into); if (!t || t.retired || t === r) throw fail('gone', 'Choose one that is in use to merge into.');
        r.into = t.id; now = { into: t.name };
      }
      r.retired = true;
    } else if (ev.type === 'restore') {
      if (!r.retired) return f;
      if (r.into) was = { into: label(f, r.into) };
      delete r.retired; delete r.into;
    } else if (ev.type === 'move') {
      list = live(f); i = list.indexOf(r); t = list[i + (ev.dir < 0 ? -1 : 1)]; if (i < 0 || !t) return f;
      was = { place: i + 1 }; now = { place: list.indexOf(t) + 1 };
      i = f.rows.indexOf(r); j = f.rows.indexOf(t); f.rows.splice(i, 1); f.rows.splice(j, 0, r);
    } else throw new Error('SongNodes.listEditor: no such change: ' + ev.type);
    f.log.push({ at: ev.at, by: ev.by, type: ev.type, id: r.id, name: r.name, was: was, now: now, why: norm(ev.why) });
    return f;
  }

  /* ---- the owner page ---- */
  var esc = S.esc, uid = 0;
  function icon(n) { try { return S.icon(n, { size: 16 }); } catch (e) { return ''; } }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function when(iso) { var d = iso ? new Date(iso) : null; return d && !isNaN(d) ? S.format.dateTime(d) : ''; }
  var DID = { add: 'Added', edit: 'Changed', retire: 'Retired', restore: 'Put back', merge: 'Merged', move: 'Moved', 'default': 'Put back to the default' };

  function mount(host, o) {
    o = o || {};
    var file = o.file || seed([]), noun = o.noun || 'item', nouns = o.nouns || noun + 's', fields = o.fields || [], showOld = false, me = ++uid, busy = false;
    var can = o.canEdit !== false, AN = /^[aeiou]/i.test(noun) ? 'an ' : 'a ', units = String(o.unit || 'record|records').split('|');
    var NAME = { key: 'name', label: 'Name', required: true };
    host.classList.add('sn-list-editor');
    if (S.infoTips) S.infoTips(); if (S.suggestionTips) S.suggestionTips(); if (S.rowMenus) S.rowMenus();
    function person() { try { return norm(o.person ? o.person() : ''); } catch (e) { return ''; } }
    function count(n) { return S.format.count(n) + ' ' + (n === 1 ? units[0] : units[1] || units[0]); }
    function send(ev) {
      ev.by = person(); ev.at = o.now ? o.now() : new Date().toISOString();
      return new Promise(function (ok) { ok(o.onSave(ev)); }).then(function (f) { if (!f || !f.rows) throw new Error('not saved'); file = f; draw(); return f; });
    }
    function words(e) { return e && KNOWN[e.code] ? e.message : 'This could not be saved. Nothing was changed and what you typed is kept. Try again.'; }
    function field(k) { return fields.filter(function (x) { return x.key === k; })[0]; }
    function plain(x, v) {   /* a field's value in words; '' when it is not set */
      var p;
      if (x.type === 'check') return v ? 'Yes' : 'No';
      if (v == null || v === '') return '';
      if (x.type === 'select') { p = (x.options || []).filter(function (y) { return String(y[0]) === String(v); })[0]; return String(p ? p[1] : v); }
      return (x.type === 'number' ? S.format.count(Number(v)) : String(v)) + (x.unit ? (x.unit === '%' ? '' : ' ') + x.unit : '');
    }
    function last(row) { var l = (file.log || []).filter(function (x) { return x.id === row.id; }); return l[l.length - 1]; }
    function reasonOff(row, n) { return row.locked ? (typeof row.locked === 'string' ? row.locked : 'SongNodes needs this one.') : row.retired ? 'It is retired. Put it back first.' : n < 2 ? 'It is the last one in use.' : ''; }

    /* Move up and Move down are the row's own controls, not row actions (RAC-051); the rest come from SongNodes.rowActions (RAC-050) */
    function mover(row, i, n) {
      if (o.fixed || o.order === false || row.retired) return o.fixed || o.order === false ? '' : '<span class="sn-list-editor__move" aria-hidden="true"></span>';
      function b(act, ic, name, off) {
        return '<button type="button" class="sn-btn sn-btn--quiet sn-btn--sm sn-btn--icon" data-le="' + act + '" aria-label="' + esc(name + ': ' + row.name + (off ? ' (' + off + ')' : '')) + '"' + (off ? ' aria-disabled="true"' : '') + '>' + icon(ic) + '</button>';
      }
      return '<span class="sn-list-editor__move">' + b('up', 'arrow-up', 'Move up', i === 0 && 'first already') + b('down', 'arrow-down', 'Move down', i === n - 1 && 'last already') + '</span>';
    }
    function acts(row, i, n) {
      var pre = 'le' + me + '-' + i, list, off, def;
      if (o.fixed) {
        def = row.def && Object.keys(row.def).every(function (k) { return row[k] === row.def[k]; });
        list = [{ id: 'le:edit', name: 'Change', icon: 'pencil', tip: 'Change the value, or see who changed it before.' }];
        if (row.def) list.push({ id: 'le:default', name: 'Put back the default', icon: 'rotate-ccw', tip: def ? 'Not available: it has its default already.' : 'Put back the value it started with.', state: def ? 'unavailable' : '' });
        return S.rowActions(list, { row: row.name, id: pre });
      }
      off = reasonOff(row, n);
      list = [row.retired ? { id: 'le:restore', name: 'Put back', icon: 'archive-restore', tip: 'Offer ' + q(row.name) + ' in the list again.' }
        : { id: 'le:edit', name: 'Change', icon: 'pencil', tip: 'Change the name or details, or see who changed it before.' },
        { id: 'le:merge', name: 'Merge into another\u2026', icon: 'git-merge', menu: true, reason: off },
        { id: 'le:retire', name: 'Retire\u2026', icon: 'archive', menu: true, reason: off }];
      return S.rowActions(list, { row: row.name, id: pre });
    }
    function draw(f) {
      if (f) file = f;
      var a = document.activeElement, keep = a && host.contains(a) && a.closest('tr[data-id]') ? [a.closest('tr[data-id]').getAttribute('data-id'), a.getAttribute('data-le') || a.getAttribute('data-act') || (a.classList.contains('sn-ract-kebab') ? 'kebab' : '')] : null;
      var on = live(file), old = file.rows.filter(function (r) { return r.retired; }), rows = on.concat(showOld ? old : []), who = person(), edit = can && !!who;
      var bar = (can && !o.fixed ? '<button type="button" class="sn-btn sn-btn--primary" data-le="add"' + (who ? '' : ' disabled') + '>' + icon('plus') + '<span>Add ' + AN + esc(noun) + '\u2026</span></button>' : '') +
        (old.length ? '<button type="button" class="sn-btn" data-le="old" aria-pressed="' + showOld + '">' + (showOld ? 'Hide' : 'Show') + ' retired (' + old.length + ')</button>' : '') +
        (can && !who ? '<p class="sn-list-editor__note">Sign in to change the list.</p>' : '');
      var usesHead = o.uses ? '<th scope="col" data-p="3"' + (o.usesTip ? ' data-label="Used by"' : '') + '>Used by' + (o.usesTip ? S.infoTip({ id: 'le' + me + '-uses', about: 'About used by', text: o.usesTip }) : '') + '</th>' : '';
      var table = '<div class="sn-tablebox sn-data-table__box"><table class="sn-table sn-table--fit sn-list-editor__table"><caption class="sn-sr">' + esc(cap(nouns)) + '</caption><thead><tr>' +
        '<th scope="col">' + (o.fixed ? 'Setting' : 'Name') + '</th>' +
        fields.map(function (x) { return '<th scope="col" data-p="' + (parseInt(x.p, 10) >= 1 ? parseInt(x.p, 10) : 2) + '"' + (x.type === 'number' ? ' class="num"' : '') + '>' + esc(x.label) + '</th>'; }).join('') + usesHead +
        '<th scope="col" data-p="4">Last change</th>' + (edit ? '<th scope="col" class="sn-data-table__actions"><span class="sn-sr">Actions</span></th>' : '') + '</tr></thead><tbody>' +
        rows.map(function (r, i) {
          var l = last(r), u = o.uses ? o.uses(r) : null;
          return '<tr data-id="' + esc(r.id) + '"' + (r.retired ? ' class="sn-list-editor__old"' : '') + '><th scope="row">' + esc(r.name) +
            (r.into ? ' <span class="sn-tag sn-list-editor__tag">Merged into ' + esc(label(file, r.into)) + '</span>' : r.retired ? ' <span class="sn-tag sn-list-editor__tag">Retired</span>' : '') + '</th>' +
            fields.map(function (x) { var v = plain(x, r[x.key]); return '<td' + (x.type === 'number' ? ' class="num"' : '') + '>' + (v ? esc(v) : '<span class="sn-list-editor__none">Not set</span>') + '</td>'; }).join('') +
            (o.uses ? '<td>' + esc(typeof u === 'number' ? count(u) : u == null ? '' : u) + '</td>' : '') +
            '<td>' + (l ? esc(when(l.at)) + (l.by ? ' \u00b7 ' + esc(l.by) : '') : '<span class="sn-list-editor__none">As first set up</span>') + '</td>' +
            (edit ? '<td class="sn-data-table__actions"><div class="sn-list-editor__acts">' + mover(r, i, on.length) + acts(r, i, on.length) + '</div></td>' : '') + '</tr>';
        }).join('') + '</tbody></table></div>';
      var empty = '<div class="sn-empty-state sn-empty-state--compact"><div class="sn-empty-state__icon">' + icon('list') + '</div><h3 class="sn-empty-state__title">No ' + esc(nouns) + ' yet</h3>' +
        (can ? '<p class="sn-empty-state__text">Add the first one. The other pages offer it once it is saved.</p>' : '') + '</div>';
      host.innerHTML = (bar ? '<div class="sn-list-editor__bar">' + bar + '</div>' : '') + '<div class="sn-list-editor__msg" role="alert"></div>' +
        '<div class="sn-data-table">' + (rows.length ? table : empty) + '</div>';
      if (keep) back(keep[0], keep[1]);
    }
    function failed(t) { var m = host.querySelector('.sn-list-editor__msg'); if (m) m.innerHTML = t ? '<p class="sn-inline-message" data-status="bad">' + esc(t) + '</p>' : ''; }
    /* focus goes back to the same control of the same row, else the row's first live control, else the bar (INP-508) */
    function back(id, act) {
      var tr = id ? [].filter.call(host.querySelectorAll('tr[data-id]'), function (r) { return r.getAttribute('data-id') === id; })[0] : null;
      var live1 = ':not([aria-disabled="true"]):not([disabled])', b = null;
      if (tr && act) b = act === 'kebab' ? tr.querySelector('.sn-ract-kebab') : tr.querySelector('[data-le="' + act + '"]' + live1 + ', [data-act="' + act + '"]' + live1);
      if (!b && tr) b = tr.querySelector('.sn-list-editor__acts button' + live1);
      if (!b && !tr && act) b = host.querySelector('.sn-list-editor__bar [data-le="' + act + '"]' + live1);
      b = b || host.querySelector('.sn-list-editor__bar button' + live1) || host.querySelector('.sn-list-editor__acts button' + live1);
      if (b) b.focus();
    }

    /* one dialog for every change: its fields, the reason, the history; what was typed stays when the save fails (INP-503 to INP-509) */
    function form(p) {
      var hid = 'le-d' + (++uid), d = document.createElement('dialog'), sending = false, rowId = p.row && p.row.id, done = false;
      d.className = 'sn-dialog ' + (p.small ? 'sn-dialog--s' : 'sn-dialog--m') + ' sn-list-editor__dialog'; d.setAttribute('aria-labelledby', hid + '-t');
      d.innerHTML = '<div class="sn-dialog__head"><div class="sn-dialog__title"><h2 class="sn-title title-s" id="' + hid + '-t">' + (p.lead ? '<span class="sn-lead">' + esc(p.lead) + ':</span> ' : '') + esc(p.title) + '</h2>' +
        (p.sub ? '<p class="sn-dialog__sub">' + esc(p.sub) + '</p>' : '') + '</div><button type="button" class="sn-btn sn-btn--icon sn-btn--quiet" data-x aria-label="Close">' + icon('x') + '</button></div>' +
        '<form class="sn-dialog__body sn-list-editor__form" id="' + hid + '-f" novalidate>' + (p.lede ? '<p class="sn-list-editor__lede" id="' + hid + '-l">' + esc(p.lede) + '</p>' : '') +
        '<div class="sn-list-editor__msg" role="alert"></div><div class="sn-list-editor__fields">' + (p.inputs || '') +
        '<div class="sn-field sn-list-editor__wide"><label class="sn-field__label" for="' + hid + '-y">' + (p.needWhy ? 'Why' : 'Why (optional)') + '</label><textarea class="sn-textarea" id="' + hid + '-y" name="why" rows="2"' + (p.needWhy ? ' required aria-required="true"' : '') + '></textarea></div></div>' +
        (p.after || '') + '</form>' +
        '<div class="sn-dialog__foot"><span class="sn-list-editor__who">Saved for everyone, dated, as ' + esc(person()) + '</span><button type="button" class="sn-btn" data-x>Cancel</button><button type="submit" class="sn-btn sn-btn--primary" form="' + hid + '-f" data-go>' + esc(p.go) + '</button></div>';
      if (p.lede) d.setAttribute('aria-describedby', hid + '-l');
      document.body.appendChild(d);
      var f = d.querySelector('form'), go = d.querySelector('[data-go]'), msg = d.querySelector('.sn-list-editor__msg');
      function close() { if (done) return; done = true; if (d.open) d.close(); }
      d.addEventListener('close', function () { done = true; if (d.parentNode) d.parentNode.removeChild(d); back(rowId, p.act); });
      [].forEach.call(d.querySelectorAll('[data-x]'), function (b) { b.addEventListener('click', close); });
      function nameOf(x) { var l = f.querySelector('label[for="' + x.id + '"]'); return l ? norm(l.textContent) : x.name; }
      function clear() {
        [].forEach.call(f.querySelectorAll('.sn-field__error'), function (e) { e.parentNode.removeChild(e); });
        [].forEach.call(f.elements, function (y) { if (y.hasAttribute('aria-invalid')) { y.removeAttribute('aria-invalid'); y.setAttribute('aria-describedby', (y.getAttribute('aria-describedby') || '').replace(/\s*\S+-err$/, '')); if (!y.getAttribute('aria-describedby')) y.removeAttribute('aria-describedby'); } });
        msg.innerHTML = '';
      }
      function bad(x, t) {   /* the field's error under the field, focus on it (FBK-114) */
        var e = document.createElement('span'); e.className = 'sn-field__error'; e.id = x.id + '-err'; e.textContent = t; x.parentNode.appendChild(e);
        x.setAttribute('aria-invalid', 'true'); x.setAttribute('aria-describedby', ((x.getAttribute('aria-describedby') || '') + ' ' + e.id).trim()); x.focus();
      }
      function submit() {
        var x, ev; if (sending) return;
        clear();
        x = [].filter.call(f.elements, function (y) { return y.required && !norm(y.value) && !(y.validity && y.validity.badInput); })[0];
        if (x) { bad(x, x.name === 'why' ? 'Say why, so the next person knows.' : 'Fill in ' + nameOf(x).replace(/\s*\(.*\)$/, '').toLowerCase() + '.'); return; }
        x = [].filter.call(f.elements, function (y) { return y.type === 'number' && !y.validity.valid; })[0];
        if (x) { bad(x, nameOf(x) + (x.validity.badInput ? ' needs a number.' : x.min !== '' && x.max !== '' ? ' must be from ' + x.min + ' to ' + x.max + '.' : x.min !== '' ? ' must be ' + x.min + ' or more.' : ' must be ' + x.max + ' or less.')); return; }
        ev = p.event(f); ev.why = norm(f.elements.why.value); if (ev.same) { close(); return; } delete ev.same;
        sending = true; go.setAttribute('aria-busy', 'true'); go.setAttribute('aria-disabled', 'true'); go.textContent = 'Saving\u2026';
        send(ev).then(function (nf) {
          if (ev.type === 'add') rowId = nf.rows[nf.rows.length - 1].id;
          close(); S.toast(p.said(ev));
        }, function (e) {
          sending = false; go.removeAttribute('aria-busy'); go.removeAttribute('aria-disabled'); go.textContent = p.go;
          if (done) { failed(words(e)); return; }
          if (e && e.code === 'duplicate' && f.elements.name) bad(f.elements.name, words(e));
          else msg.innerHTML = '<p class="sn-inline-message" data-status="bad">' + esc(words(e)) + '</p>';
        });
      }
      f.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
      d.showModal();
      var first = f.querySelector('input, select, textarea'); if (first) first.focus();
    }
    function input(x, row) {
      var id = 'le-f' + (++uid), v = row && row[x.key] != null ? row[x.key] : '', req = x.required ? ' required aria-required="true"' : '', at = 'id="' + id + '" name="' + esc(x.key) + '"', h;
      var tip = x.tip ? S.infoTip({ id: id + '-t', about: 'About ' + x.label.toLowerCase(), text: x.tip }) : '', by = x.tip ? ' aria-describedby="' + id + '-t"' : '';
      if (x.type === 'select') h = '<select class="sn-select" ' + at + req + by + '>' + (x.required && v !== '' ? '' : '<option value="">' + (x.required ? 'Choose\u2026' : 'Not set') + '</option>') + (x.options || []).map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(p[0]) === String(v) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>';
      else if (x.type === 'check') h = '<select class="sn-select" ' + at + by + '><option value="">No</option><option value="1"' + (v ? ' selected' : '') + '>Yes</option></select>';
      else h = '<input class="sn-input' + (x.type === 'number' ? ' sn-input--data' : '') + '" ' + at + ' type="' + (x.type === 'number' ? 'number" step="any" inputmode="decimal' : 'text') + '" autocomplete="off" value="' + esc(v) + '"' + (x.min != null ? ' min="' + x.min + '"' : '') + (x.max != null ? ' max="' + x.max + '"' : '') + req + by + '>';
      return '<div class="sn-field' + (x.key === 'name' ? ' sn-list-editor__wide' : '') + '"><div class="sn-field__head"><label class="sn-field__label" for="' + id + '">' + esc(x.label + (x.unit ? ' (' + x.unit + ')' : '')) + '</label>' + tip + '</div>' + h + '</div>';
    }
    /* what the dialog changes: every field for a new row, only the changed ones otherwise */
    function read(f, row) {
      var v = {};
      (o.fixed ? [] : [NAME]).concat(fields).forEach(function (x) {
        var e = f.elements[x.key], n = x.type === 'check' ? e.value === '1' : x.type === 'number' ? (e.value === '' ? '' : Number(e.value)) : norm(e.value), w = row && row[x.key];
        if (x.type === 'select') { n = (x.options || []).filter(function (p) { return String(p[0]) === e.value; })[0]; n = n ? n[0] : ''; }
        if (w == null) w = x.type === 'check' ? false : '';
        if (!row || w !== n) v[x.key] = n;
      });
      return v;
    }
    function history(row) {
      var l = (file.log || []).filter(function (x) { return x.id === row.id; }).reverse();
      function part(k, v) { var x = field(k); return (x ? plain(x, v) : norm(v)) || 'not set'; }
      return '<h3 class="sn-title title-s sn-list-editor__hh">History</h3>' + (l.length ? '<ol class="sn-list-editor__history">' + l.map(function (x) {
        var d = x.type === 'add' ? '' : Object.keys(x.now || {}).map(function (k) { var y = field(k); return (k === 'into' ? 'into' : k === 'place' ? 'place' : y ? y.label.toLowerCase() : k) + (x.was && k in x.was ? ' ' + part(k, x.was[k]) + ' to ' : ' ') + part(k, x.now[k]); }).join('; ');
        return '<li>' + icon('history') + '<div><b>' + esc(DID[x.type] || x.type) + '</b> \u00b7 ' + esc(when(x.at)) + (x.by ? ' \u00b7 ' + esc(x.by) : '') + (d ? '<br>' + esc(cap(d)) : '') + (x.why ? '<br>Why: ' + esc(x.why) : '') + '</div></li>';
      }).join('') + '</ol>' : '<p class="sn-list-editor__none">No change since it was first set up.</p>');
    }
    /* who uses the row, in words: "The 23 tracks with “Bassline”" */
    function users(row) {
      var u = o.uses ? o.uses(row) : null, plural = units[1] || units[0];
      if (typeof u === 'number') return 'The ' + count(u) + ' with ' + q(row.name) + (u === 1 ? ' keeps' : ' keep');
      return cap(plural) + ' with ' + q(row.name) + (u == null || u === '' ? '' : ' (' + u + ')') + ' keep';
    }
    var run = {
      add: function () {
        form({ act: 'add', title: 'Add ' + AN + noun, go: 'Add ' + noun, inputs: [NAME].concat(fields).map(function (x) { return input(x); }).join(''),
          event: function (f) { return { type: 'add', values: read(f) }; }, said: function (e) { return 'Added ' + q(norm(e.values.name)); } });
      },
      edit: function (r) {
        form({ act: 'le:edit', row: r, lead: 'Change', title: r.name, go: 'Save changes', needWhy: true, inputs: (o.fixed ? [] : [NAME]).concat(fields).map(function (x) { return input(x, r); }).join(''),
          sub: o.fixed ? '' : 'Records already saved follow a new name by themselves.', after: history(r),
          event: function (f) { var v = read(f, r); return { type: 'edit', id: r.id, values: v, same: !Object.keys(v).length }; }, said: function (e) { return 'Saved ' + q(norm(e.values.name || r.name)); } });
      },
      retire: function (r) {
        form({ act: 'kebab', row: r, small: true, lead: 'Retire', title: q(r.name), go: 'Retire', needWhy: true, lede: 'It is no longer offered for new ' + (units[1] || units[0]) + '. ' + users(r) + ' it, and it can be put back.',
          event: function () { return { type: 'retire', id: r.id }; }, said: function () { return 'Retired ' + q(r.name); } });
      },
      merge: function (r) {
        var id = 'le-m' + (++uid);
        form({ act: 'kebab', row: r, small: true, lead: 'Merge', title: q(r.name), go: 'Merge', needWhy: true, lede: 'For the same ' + noun + ' entered twice. ' + users(r).replace(/ keeps?$/, '') + (/ keeps$/.test(users(r)) ? ' then counts' : ' then count') + ' as the one you choose, and nothing saved is rewritten. Put back undoes it.',
          inputs: '<div class="sn-field sn-list-editor__wide"><label class="sn-field__label" for="' + id + '">Merge into</label><select class="sn-select" id="' + id + '" name="into" required aria-required="true"><option value="">Choose\u2026</option>' + live(file).filter(function (x) { return x.id !== r.id; }).map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>'; }).join('') + '</select></div>',
          event: function (f) { return { type: 'merge', id: r.id, into: f.elements.into.value }; }, said: function (e) { return 'Merged ' + q(r.name) + ' into ' + q(label(file, e.into)); } });
      }
    };
    /* a move, Put back and the default need no dialog: one press, saved and said; the opposite press undoes it (INP-506) */
    function quick(ev, row, act, said) {
      if (busy) return; busy = true; failed('');
      send(ev).then(function (f) { busy = false; back(row.id, act); said(f); }, function (e) { busy = false; failed(words(e)); back(row.id, act); });
    }
    function closeMenu(item) {
      var panel = item.closest('.sn-ract-panel'), kb = panel && host.querySelector('.sn-ract-kebab[aria-controls="' + panel.id + '"]');
      if (panel) panel.hidden = true; if (kb) { kb.setAttribute('aria-expanded', 'false'); kb.focus(); }
    }
    host.addEventListener('click', function (e) {
      var b = e.target.closest('[data-le], .sn-ract-zone [data-act]'), act, tr, row;
      if (!b || !host.contains(b)) return;
      act = b.getAttribute('data-le') || b.getAttribute('data-act'); tr = b.closest('tr[data-id]'); row = tr ? byId(file, tr.getAttribute('data-id')) : null;
      if (b.getAttribute('role') === 'menuitem') { e.stopPropagation(); if (b.getAttribute('aria-disabled') === 'true') return; closeMenu(b); }
      if (b.getAttribute('aria-disabled') === 'true' || b.disabled) return;
      if (act === 'old') { showOld = !showOld; draw(); back(null, 'old'); return; }
      if (!can || !person()) { draw(); return; }
      act = act.replace(/^le:/, '');
      if (act === 'add') run.add();
      else if (!row) return;
      else if (act === 'up' || act === 'down') quick({ type: 'move', id: row.id, dir: act === 'up' ? -1 : 1 }, row, act, function (f) { var l = live(f); S.say(row.name + ' moved to ' + (l.indexOf(byId(f, row.id)) + 1) + ' of ' + l.length); });
      else if (act === 'restore') quick({ type: 'restore', id: row.id }, row, 'le:edit', function () { S.toast('Put back ' + q(row.name)); });
      else if (act === 'default') quick({ type: 'default', id: row.id }, row, 'le:default', function () { S.toast(q(row.name) + ' has its default again'); });
      else if (run[act]) run[act](row);
    });
    draw();
    return { draw: draw, file: function () { return file; }, el: host };
  }

  S.listEditor = { version: VERSION, seed: seed, choices: choices, find: find, label: label, apply: apply, mount: mount };
})();
