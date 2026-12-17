import { useMemo, useRef, useState } from 'react';
import * as api from '../../lib/pianoApi';
import { firstYear } from '../../lib/imslp';
import type { StoredCard } from '../../lib/srs';
import { removeWithUndo, toast } from '../../lib/toast';
import AddPiece from './AddPiece';
import { PieceTitle } from './Overview';
import { relDay, SectionHead, type Ctx } from './ui';

export const STATUS: api.PieceStatus[] = ['wishlist', 'learning', 'polishing', 'repertoire'];
export const STATUS_LABEL: Record<api.PieceStatus, string> = { wishlist: 'Wishlist', learning: 'Learning', polishing: 'Polishing', repertoire: 'Repertoire' };
const FILTERS = ['All', 'Repertoire', 'Polishing', 'Learning', 'Wishlist', 'Due today', 'Not checked'] as const;
type Filter = (typeof FILTERS)[number];

const notChecked = (p: api.Piece) => p.henle_level == null && p.abrsm_grade == null && p.rcm_level == null;
const isDue = (p: api.Piece, now: Date) => p.status === 'repertoire' && (!p.due || new Date(p.due) <= now);

/** FSRS stability → "holds ~N days" (how long until recall drops to 90 %). */
function memory(p: api.Piece): string {
  const c = p.fsrs as StoredCard | null;
  if (!c || !c.reps) return p.status === 'repertoire' ? 'not reviewed yet' : '—';
  const s = Math.round(c.stability);
  return s < 1 ? 'fresh' : `holds ~${s} day${s === 1 ? '' : 's'}`;
}

export default function Repertoire({ data, update }: Ctx) {
  const [f, setF] = useState<Filter>('All');
  const [edit, setEdit] = useState<api.Piece | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const now = new Date();
  const counts = useMemo(() => Object.fromEntries(STATUS.map((s) => [s, data.pieces.filter((p) => p.status === s).length])) as Record<api.PieceStatus, number>, [data.pieces]);
  const count = (x: Filter) => x === 'All' ? data.pieces.length : x === 'Due today' ? data.pieces.filter((p) => isDue(p, now)).length : x === 'Not checked' ? data.pieces.filter(notChecked).length : counts[x.toLowerCase() as api.PieceStatus];
  const rows = data.pieces.filter((p) => f === 'All' || (f === 'Due today' ? isDue(p, now) : f === 'Not checked' ? notChecked(p) : p.status === f.toLowerCase()));
  const order: Record<api.PieceStatus, number> = { repertoire: 0, polishing: 1, learning: 2, wishlist: 3 };
  rows.sort((a, b) => order[a.status] - order[b.status] || a.composer.localeCompare(b.composer) || a.title.localeCompare(b.title));

  function del(p: api.Piece) {
    removeWithUndo(`“${p.title}” deleted`,
      () => update((d) => ({ ...d, pieces: d.pieces.filter((x) => x.id !== p.id) })),
      () => update((d) => ({ ...d, pieces: [...d.pieces.filter((x) => x.id !== p.id), p] })),
      () => api.deletePiece(p.id));
  }
  async function setStatus(p: api.Piece, status: api.PieceStatus) {
    setBusy(p.id);
    try { const s = await api.savePiece({ id: p.id, status }); update((d) => ({ ...d, pieces: d.pieces.map((x) => (x.id === p.id ? s : x)) })); toast(`${p.title}: ${STATUS_LABEL[status]}`); }
    catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
    setBusy(null);
  }
  function startEdit(p: api.Piece) {
    setEdit(p);
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
  const total = data.pieces.length;
  function addNew() {
    setEdit(null);
    requestAnimationFrame(() => { formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); document.getElementById('pn-q')?.focus({ preventScroll: true }); });
  }

  return (
    <>
      <section className="card pn-status-card" aria-label="Pieces by status">
        <div className="pn-stack" role="img" aria-label={STATUS.map((s) => `${STATUS_LABEL[s]} ${counts[s]}`).join(', ')}>
          {total === 0 ? <div className="pn-stack-empty" /> : [...STATUS].reverse().map((s) => counts[s] > 0 && <div key={s} className={`st-${s}`} style={{ flexGrow: counts[s] }} />)}
        </div>
        <div className="pn-stack-legend">
          {[...STATUS].reverse().map((s) => <span key={s}><i className={`st-${s}`} />{STATUS_LABEL[s]} <b>{counts[s]}</b></span>)}
          <span className="muted">{total ? `${Math.round((counts.repertoire / total) * 100)}% of your list is playable` : 'Add your first piece below'}</span>
        </div>
      </section>

      <div className="pn-filterbar">
        <div className="pn-filters" role="group" aria-label="Filter pieces">
          {FILTERS.map((x) => <button key={x} className={'pn-pill' + (f === x ? ' on' : '')} aria-pressed={f === x} onClick={() => setF(x)}>{x} <span className="pn-count">{count(x)}</span></button>)}
        </div>
        <button className="pn-btn primary" onClick={addNew}>+ Add a piece</button>
      </div>

      <section className="card pn-table-card">
        {rows.length === 0 ? (
          <div className="pn-empty">{total === 0 ? 'Your list is empty. Search IMSLP below to add a piece with its metadata.' : 'No pieces match this filter.'}</div>
        ) : (
          <div className="table-wrap">
            <table className="pn-table">
              <thead><tr><th>Piece</th><th>Year · key</th><th>Henle level</th><th>Exam listing</th><th>Status</th><th>Memory</th><th>Next review</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td className="pn-td-piece"><PieceTitle p={p} /><div className="small muted">{p.composer}</div></td>
                    <td><span className="pn-td-label">Year · key</span>{p.composed || p.key ? <>{[firstYear(p.composed) ?? p.composed, p.key].filter(Boolean).join(' · ')}{p.meta_source && <a className="pn-src ok" href={p.meta_source} target="_blank" rel="noreferrer">✓ {p.meta_source.includes('imslp.org') ? 'IMSLP' : 'source'}</a>}</> : <span className="pn-src">not checked</span>}</td>
                    <td><span className="pn-td-label">Henle</span><Level v={p.henle_level} src={p.henle_source} host="henle.de" /></td>
                    <td><span className="pn-td-label">Exam</span>
                      {p.abrsm_grade == null && p.rcm_level == null ? <span className="pn-src">not checked</span> : <>
                        {p.abrsm_grade != null && <Level v={`ABRSM Gr. ${p.abrsm_grade}`} src={p.abrsm_source} host="syllabus" />}
                        {p.rcm_level != null && <Level v={`RCM ${p.rcm_level}`} src={p.rcm_source} host="syllabus" />}</>}
                    </td>
                    <td><span className="pn-td-label">Status</span>
                      <select className={`pn-status st-${p.status}`} value={p.status} disabled={busy === p.id} aria-label={`Status of ${p.title}`} onChange={(e) => void setStatus(p, e.target.value as api.PieceStatus)}>
                        {STATUS.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                      </select></td>
                    <td className="muted"><span className="pn-td-label">Memory</span>{memory(p)}</td>
                    <td className="nowrap"><span className="pn-td-label">Next review</span>{p.status === 'repertoire' ? (isDue(p, now) ? <b className="warm">Today</b> : relDay(p.due)) : '—'}</td>
                    <td className="pn-actions">
                      <button className="pn-btn small" onClick={() => startEdit(p)} aria-label={`Edit ${p.title}`}>Edit</button>
                      <button className="pn-btn small ghost danger" disabled={busy === p.id} onClick={() => del(p)} aria-label={`Delete ${p.title}`}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="pn-two">
        <div ref={formRef} className="pn-form-anchor">
          <AddPiece key={edit?.id ?? 'new'} editing={edit} onCancel={() => setEdit(null)}
            onSaved={(saved) => { update((d) => ({ ...d, pieces: [...d.pieces.filter((p) => p.id !== saved.id), saved] })); setEdit(null); }} />
        </div>
        <Suggested pieces={data.pieces} onOpen={startEdit} />
      </div>
    </>
  );
}

function Level({ v, src, host }: { v: string | number | null; src: string | null; host: string }) {
  if (v == null) return <span className="pn-src">not checked</span>;
  return <div><div className="strong">{v}</div>{src ? <a className="pn-src ok" href={src} target="_blank" rel="noreferrer">✓ {safeHost(src) ?? host}</a> : <span className="pn-src">no source</span>}</div>;
}
function safeHost(u: string) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } }

/**
 * Suggested next (our rule, explained on screen): from your wishlist, the piece with a checked Henle level
 * closest above the median Henle level of the pieces you already play. Unchecked levels are never used.
 */
function Suggested({ pieces, onOpen }: { pieces: api.Piece[]; onOpen: (p: api.Piece) => void }) {
  const known = pieces.filter((p) => (p.status === 'repertoire' || p.status === 'polishing') && p.henle_level != null).map((p) => p.henle_level!).sort((a, b) => a - b);
  const median = known.length ? known[Math.floor((known.length - 1) / 2)] : null;
  const wish = pieces.filter((p) => p.status === 'wishlist' && p.henle_level != null);
  const pick = median == null ? null : [...wish].sort((a, b) => {
    const da = a.henle_level! - median, db = b.henle_level! - median;
    const sa = da >= 1 ? da : 100 - da, sb = db >= 1 ? db : 100 - db; // one step up first, then closest
    return sa - sb;
  })[0];
  return (
    <section className="card" aria-labelledby="pn-sugg">
      <SectionHead title="Suggested next" id="pn-sugg" />
      <p className="small muted pn-rule">Rule: from your wishlist, the piece whose checked Henle level is closest above the median of the pieces you can play{median != null ? ` (median: ${median})` : ''}. Pieces without a checked level are never suggested.</p>
      {pick ? (
        <div className="pn-suggest">
          <div className="pn-suggest-top"><PieceTitle p={pick} /><span className="pn-badge">Henle {pick.henle_level}</span></div>
          <div className="small muted">{pick.composer}{pick.composed ? ` · ${firstYear(pick.composed) ?? pick.composed}` : ''}</div>
          {pick.henle_source && <a className="small" href={pick.henle_source} target="_blank" rel="noreferrer">Source: {safeHost(pick.henle_source)}</a>}
          <div className="pn-btnrow">
            <button className="pn-btn primary" onClick={() => onOpen({ ...pick, status: 'learning' })}>Start learning</button>
            {pick.imslp_url && <a className="pn-btn" href={pick.imslp_url} target="_blank" rel="noreferrer">Score on IMSLP</a>}
          </div>
        </div>
      ) : (
        <div className="pn-empty">{median == null ? 'Add a checked Henle level (with its henle.de link) to pieces you can play, and to wishlist pieces, to get a suggestion.' : 'No wishlist piece has a checked Henle level yet.'}</div>
      )}
    </section>
  );
}
