import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { GLYPH, SN, SnIcon, TIER_LABEL } from '../../lib/songnodes';
import { usePageHeader } from '../../shell/AppShell';
import { loadLibrary, readSavedSets, readSavedSetsAsync, type LibraryFile, type SavedSet } from '../musicLibrary/data';
import { readDraft } from '../musicLibrary/storage';
import { cueHead, cueRows, pageCount, type CueHelpers } from './cueSheet';

/**
 * PrintSheet for a saved set (WQ00164): the print-ready route /sets/:id/print, opened from "Print set" in the
 * Set builder's More actions (PRT-006, the PrintSheet card). It prints itself once after the fonts are ready.
 */

const WORD: Record<string, string> = { perfect: 'Perfect', compatible: 'Compatible', possible: 'Possible', clash: 'Clash' };
type Tier = 'low' | 'building' | 'high';
const tierOf = (e: number) => SN.tier(e) as Tier | null;

const EnergyCell: React.FC<{ e: number | null }> = ({ e }) => {
  if (e == null) return <span className="sn-none">–</span>;
  const t = tierOf(e);
  return (
    <span className="sn-page-print__energy">
      <b>{e}</b>
      <span className="sn-page-print__ebar" aria-hidden="true">
        {Array.from({ length: 10 }, (_, k) => <i key={k} data-t={k < e ? tierOf(k + 1) ?? undefined : undefined} />)}
      </span>
      <span className="sn-sr"> of 10{t ? `, ${TIER_LABEL[t]}` : ''}</span>
    </span>
  );
};

const Legend: React.FC = () => (
  <p className="sn-page-print__key" aria-label="Energy bar patterns">
    {([['low', 'solid'], ['building', 'hatched'], ['high', 'cross-hatched']] as const).map(([t, how]) => (
      <span key={t}>{TIER_LABEL[t]} <span className="sn-page-print__ebar" aria-hidden="true"><i data-t={t} /><i data-t={t} /></span> {how} segments</span>
    ))}
  </p>
);

type Load = { state: 'loading' } | { state: 'missing' } | { state: 'ready'; set: SavedSet; lib: LibraryFile | null; final: boolean };

const CueSheet: React.FC = () => {
  const { id = '' } = useParams();
  const [load, setLoad] = useState<Load>(() => {
    const local = readSavedSets().find((s) => s.id === id);
    return local ? { state: 'ready', set: local, lib: null, final: false } : { state: 'loading' };
  });
  const [notes, setNotes] = useState(false);
  const printed = useRef(false);
  usePageHeader({ lead: 'Print set', title: load.state === 'ready' ? load.set.name : 'Saved set', current: 'sets' });

  useEffect(() => {
    let live = true;
    void Promise.allSettled([readSavedSetsAsync(), loadLibrary()]).then(([sets, lib]) => {
      if (!live) return;
      const all = sets.status === 'fulfilled' ? sets.value.sets : readSavedSets();
      const remapped = sets.status === 'fulfilled' ? sets.value.remapped[id] : undefined;
      const set = all.find((s) => s.id === id || s.id === remapped);
      setLoad(set ? { state: 'ready', set, lib: lib.status === 'fulfilled' ? lib.value : null, final: true } : { state: 'missing' });
    });
    return () => { live = false; };
  }, [id]);

  useEffect(() => {
    document.body.classList.add('sn-page-print');
    return () => document.body.classList.remove('sn-page-print');
  }, []);

  const ready = load.state === 'ready' && load.final;
  useEffect(() => {
    if (!ready || printed.current) return;
    printed.current = true;
    void document.fonts.ready.then(() => window.print());
  }, [ready]);

  const view = useMemo(() => {
    if (load.state !== 'ready') return null;
    const byId = new Map((load.lib?.tracks ?? []).map((t) => [t.id, t]));
    const draft = readDraft();
    const locks = draft.id === load.set.id ? load.set.tracks.map((st, i) => draft.slots[i]?.id === st.id && draft.slots[i].lock) : [];
    return { rows: cueRows(load.set, byId, SN as unknown as CueHelpers, locks), head: cueHead(load.set, byId) };
  }, [load]);

  if (load.state === 'loading') {
    return <main className="sn-page__main" id="main" tabIndex={-1}><p className="sn-loading-state__msg" role="status">Loading the set…</p></main>;
  }
  if (load.state === 'missing' || !view) {
    return (
      <main className="sn-page__main" id="main" tabIndex={-1}>
        <section className="sn-error-state" data-status="warn" role="alert" aria-labelledby="print-err">
          <div className="sn-error-state__icon"><SnIcon name="list-music" /></div>
          <h1 className="sn-error-state__title" id="print-err">This set is not saved on this device or the server</h1>
          <div className="sn-error-state__text">Only saved sets can be printed. Open the Set builder, save the set, then choose Print set from More actions.</div>
          <div className="sn-error-state__actions"><Link className="sn-btn" to="/sets">Open the Set builder</Link></div>
        </section>
      </main>
    );
  }

  const { set } = load;
  const { rows, head } = view;
  const pages = pageCount(rows.length);
  const url = `${window.location.origin}/sets?open=${encodeURIComponent(set.id)}`;
  const libStamp = load.lib?.generated ?? load.lib?.ledger_updated ?? null;
  const mix = Object.entries(set.mix ?? {}).filter(([, v]) => Number(v) > 0).map(([k, v]) => `${k} ${v}`).join(' · ');

  return (
    <main className="sn-page__main" id="main" tabIndex={-1}>
      <div className="sn-page-print__desk">
        <div className="sn-page-print__bar" data-print="hide">
          <span>Print preview · A4 portrait · {pages} {pages === 1 ? 'page' : 'pages'}</span>
          <label className="sn-checkbox">
            <input type="checkbox" checked={notes} onChange={(e) => setNotes(e.target.checked)} />
            <span className="sn-checkbox__text"><span>Add a notes column</span></span>
          </label>
          <button className="sn-btn sn-btn--primary" type="button" onClick={() => window.print()}><SnIcon name="printer" />Print</button>
        </div>
        <article className="sn-page-print__paper" data-theme="light" aria-labelledby="ps-title">
          <header className="sn-page-print__head">
            <div>
              <h1 className="sn-title title-l" id="ps-title"><span className="sn-lead">Set:</span> {set.name}</h1>
              <p className="sn-page-print__meta">
                <span>Shape <b>{head.shape}</b></span>
                <span>Length <b>{SN.format.span(head.seconds)}</b></span>
                <span><b>{SN.format.count(head.tracks)}</b> tracks</span>
                <span>{head.bpmLow != null ? <><b>{SN.format.bpm(head.bpmLow)}–{SN.format.bpm(head.bpmHigh!)}</b> BPM</> : <>BPM <b>–</b></>}</span>
                {mix ? <span>{mix}</span> : null}
              </p>
            </div>
            <Legend />
          </header>
          <table className="sn-page-print__table">
            <caption className="sn-sr">Running order, {rows.length} slots</caption>
            <thead>
              <tr>
                <th scope="col">Slot</th><th scope="col" className="num">Time in</th><th scope="col">Track</th><th scope="col" className="num">BPM</th>
                <th scope="col">Key</th><th scope="col">Energy</th><th scope="col">Transition in</th>
                {notes ? <th scope="col" className="sn-page-print__notes">Notes</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.slot}>
                  <td className="sn-page-print__slot">{String(r.slot).padStart(2, '0')}{r.locked ? <SnIcon name="lock" label="Locked" /> : null}</td>
                  <td className="num">{SN.format.duration(r.timeIn)}</td>
                  <td className="sn-page-print__track">{r.artist || r.title ? <><span>{r.artist ?? '–'} –</span> {r.title ?? '–'}</> : <span className="sn-none">–</span>}</td>
                  <td className="num">{r.bpm != null ? SN.format.bpm(r.bpm) : '–'}</td>
                  <td className="sn-page-print__mono">{r.key ? `${r.key} ${SN.keyName(r.key) ?? ''}`.trim() : '–'}</td>
                  <td><EnergyCell e={r.energy} /></td>
                  <td>
                    <span className="sn-page-print__trans">
                      {r.transition
                        ? <>{r.transition.worst ? <b>{GLYPH[r.transition.worst]} {WORD[r.transition.worst]}</b> : <b>–</b>} · {r.transition.parts.join(' · ')}</>
                        : 'Opener'}
                    </span>
                  </td>
                  {notes ? <td /> : null}
                </tr>
              ))}
            </tbody>
          </table>
          <footer className="sn-page-print__foot">
            <span>{set.name} · Set builder · SongNodes</span><code>{url}</code>
            <span>Printed {SN.format.stamp(new Date().toISOString())} · Library as of {libStamp ? SN.format.stamp(libStamp) : '–'}</span>
            <span className="sn-page-print__pageno">Page 1 of {pages}</span>
          </footer>
        </article>
      </div>
    </main>
  );
};

export default CueSheet;
