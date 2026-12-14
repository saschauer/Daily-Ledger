import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import * as api from '../lib/api';
import { isoWeekday } from '../lib/day';
import { GRADES, preview, review, type StoredCard } from '../lib/srs';
import { toast } from '../lib/toast';
import type { useLedger } from '../lib/useLedger';
import Metronome from '../components/Metronome';

type Ledger = ReturnType<typeof useLedger>;
type Data = Awaited<ReturnType<typeof api.loadPiano>>;
const TABS: [string, string][] = [['/piano', 'Practice'], ['/piano/repertoire', 'Repertoire'], ['/piano/skills', 'Skills'], ['/piano/metronome', 'Metronome']];
const FOCUS = ['pieces', 'technique', 'scales', 'sight-reading', 'theory', 'aural'];
const STATUS: api.Piece['status'][] = ['wishlist', 'learning', 'polishing', 'repertoire'];
// Own self-rating scale. Skill names follow the areas exam marking schemes assess; the ABRSM page is linked, not copied.
const SKILLS: [string, string][] = [['notes', 'Notes & accuracy'], ['rhythm', 'Pulse & rhythm'], ['tone', 'Tone'], ['shape', 'Shape & dynamics'], ['performance', 'Performance'],
  ['technique', 'Technique'], ['scales', 'Scales & arpeggios'], ['sight-reading', 'Sight-reading'], ['aural', 'Aural']];
const SCALE = ['', 'Not yet', 'Shaky', 'Getting there', 'Secure', 'Confident'];

export default function Piano({ ledger }: { ledger: Ledger }) {
  const { pathname } = useLocation();
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const reload = () => api.loadPiano().then(setData).catch((e: Error) => setErr(e.message));
  useEffect(() => { void reload(); }, []);

  function tick() {
    for (const t of ledger.tasks.filter((x) => x.area === 'piano' && x.weekdays.includes(isoWeekday(ledger.today)))) {
      if (!ledger.history.done.get(t.id)?.has(ledger.today)) void ledger.actions.toggleDone(t.id);
    }
  }
  const ctx = { ledger, data: data!, setData, reload, tick };

  return (
    <div className="page single">
      <div className="row-between">
        <h1 className="serif big">Piano</h1>
        <nav className="tabs" aria-label="Piano sections">{TABS.map(([to, n]) => <Link key={to} to={to} className={'tab' + (pathname === to ? ' on' : '')}>{n}</Link>)}</nav>
      </div>
      {err && <p className="note">{err}</p>}
      {pathname === '/piano/metronome' ? <Metronome />
        : !data ? <p className="muted">Loading…</p>
        : pathname === '/piano/repertoire' ? <Repertoire {...ctx} />
        : pathname === '/piano/skills' ? <Skills {...ctx} />
        : <Practice {...ctx} />}
    </div>
  );
}
type Ctx = { ledger: Ledger; data: Data; setData: (d: Data) => void; reload: () => Promise<unknown>; tick: () => void };

function Practice({ ledger, data, setData, tick }: Ctx) {
  const [minutes, setMinutes] = useState('20');
  const [focus, setFocus] = useState<string[]>(['pieces']);
  const now = new Date();
  const due = data.pieces.filter((p) => p.status === 'repertoire' && (!p.due || new Date(p.due) <= now));
  const todayMin = data.sessions.filter((s) => s.day === ledger.today).reduce((a, s) => a + s.minutes, 0);
  const week = data.sessions.filter((s) => s.day > new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)).reduce((a, s) => a + s.minutes, 0);

  async function rate(p: api.Piece, grade: (typeof GRADES)[number][0]) {
    const r = review(p.fsrs as StoredCard | null, grade);
    try {
      const saved = await api.savePiece({ id: p.id, fsrs: r.card, due: r.due });
      setData({ ...data, pieces: data.pieces.map((x) => (x.id === p.id ? saved : x)) });
      tick(); toast(`${p.title}: next review ${preview(p.fsrs as StoredCard | null, grade)}`);
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
  }
  async function log() {
    const m = Number(minutes);
    if (!m) return;
    try {
      const s = await api.addPianoSession({ day: ledger.today, minutes: m, focus, note: null });
      setData({ ...data, sessions: [s, ...data.sessions] });
      tick(); toast(`${m} min logged`);
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
  }

  return (
    <>
      <section className="card">
        <div className="row-between"><h2 className="serif">Log practice</h2><span className="muted small">Today {todayMin} min · last 7 days {week} min</span></div>
        <div className="set-entry">
          <label>Minutes<input inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
          <button className="btn primary" disabled={!/^\d+$/.test(minutes) || Number(minutes) < 1} onClick={() => void log()}>Log</button>
        </div>
        <div className="chips">{FOCUS.map((f) => { const on = focus.includes(f); return <button key={f} className={'chip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => setFocus(on ? focus.filter((x) => x !== f) : [...focus, f])}>{on ? '✓ ' : ''}{f}</button>; })}</div>
      </section>
      <section className="card">
        <h2 className="serif">Due for review ({due.length})</h2>
        <p className="muted small">Play each piece through once, then rate it. Reviews are spaced with FSRS so pieces you know well come back less often.</p>
        {due.length === 0 && <p className="muted small">Nothing due. Pieces with status “repertoire” appear here when they need a play-through.</p>}
        {due.map((p) => (
          <div className="line" key={p.id}>
            <div className="strong">{p.composer}: {p.title}{p.catalogue ? `, ${p.catalogue}` : ''}</div>
            <div className="chips grade-row">
              {GRADES.map(([g, n, d]) => <button key={n} className="btn small tip" data-tip={d} onClick={() => void rate(p, g)}>{n}<span className="muted small"> · {preview(p.fsrs as StoredCard | null, g)}</span></button>)}
            </div>
          </div>
        ))}
      </section>
    </>
  );
}

function Level({ v, src, name }: { v: string | number | null; src: string | null; name: string }) {
  if (v == null) return <span className="badge tip" tabIndex={0} data-tip={`No ${name} source entered`}>{name}: not checked</span>;
  return <a className="badge good" href={src!} target="_blank" rel="noreferrer" title="Open the source">{name} {v}</a>;
}

function Repertoire({ data, setData }: Ctx) {
  const [edit, setEdit] = useState<Partial<api.Piece> | null>(null);
  const [filter, setFilter] = useState<string>('');
  const list = data.pieces.filter((p) => !filter || p.status === filter);
  const url = (s: string | null | undefined) => (s && /^https?:\/\//.test(s) ? s : null);
  async function save() {
    if (!edit) return;
    try {
      const row = { ...edit, henle_source: edit.henle_level ? url(edit.henle_source) : null, abrsm_source: edit.abrsm_grade ? url(edit.abrsm_source) : null, rcm_source: edit.rcm_level ? url(edit.rcm_source) : null };
      if ((row.henle_level && !row.henle_source) || (row.abrsm_grade && !row.abrsm_source) || (row.rcm_level && !row.rcm_source)) {
        toast('Every level needs the link to the page it comes from.', 'error'); return;
      }
      const saved = await api.savePiece(row);
      setData({ ...data, pieces: [...data.pieces.filter((p) => p.id !== saved.id), saved] });
      setEdit(null); toast('Piece saved');
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
  }
  const num = (s: string) => (s === '' ? null : Number(s));
  return (
    <>
      <section className="card">
        <div className="row-between">
          <div className="chips">{['', ...STATUS].map((s) => <button key={s} className={'chip' + (filter === s ? ' on' : '')} onClick={() => setFilter(s)}>{s || 'all'} ({s ? data.pieces.filter((p) => p.status === s).length : data.pieces.length})</button>)}</div>
          <button className="btn small" onClick={() => setEdit({ status: 'learning', title: '', composer: '' })}>Add piece</button>
        </div>
        {list.length === 0 && <p className="muted small">No pieces yet.</p>}
        {list.map((p) => (
          <div className="rule" key={p.id}>
            <div>
              <div className="strong">{p.composer}: {p.title}{p.catalogue ? `, ${p.catalogue}` : ''} <span className="badge">{p.status}</span></div>
              <div className="chips small-chips"><Level v={p.henle_level} src={p.henle_source} name="Henle" /><Level v={p.abrsm_grade} src={p.abrsm_source} name="ABRSM" /><Level v={p.rcm_level} src={p.rcm_source} name="RCM" />
                {p.imslp_url ? <a className="badge" href={p.imslp_url} target="_blank" rel="noreferrer">IMSLP</a> : <a className="badge" href={`https://imslp.org/index.php?search=${encodeURIComponent(`${p.composer} ${p.title}`)}`} target="_blank" rel="noreferrer">Search IMSLP</a>}</div>
            </div>
            <span className="row-actions"><button className="btn small" onClick={() => setEdit({ ...p })}>Edit</button>
              <button className="btn small" onClick={() => { if (confirm(`Delete ${p.title}?`)) void api.deletePiece(p.id).then(() => setData({ ...data, pieces: data.pieces.filter((x) => x.id !== p.id) })); }}>Delete</button></span>
          </div>
        ))}
      </section>
      {edit && (
        <section className="card dashed">
          <h2 className="serif">{edit.id ? 'Edit piece' : 'New piece'}</h2>
          <div className="form-grid">
            <label>Composer<input value={edit.composer ?? ''} onChange={(e) => setEdit({ ...edit, composer: e.target.value })} /></label>
            <label>Title<input value={edit.title ?? ''} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></label>
            <label>Catalogue no. (Op., BWV, K. …)<input value={edit.catalogue ?? ''} onChange={(e) => setEdit({ ...edit, catalogue: e.target.value || null })} /></label>
            <label>Status<select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value as api.Piece['status'] })}>{STATUS.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label>Henle level (1–9)<input inputMode="numeric" value={edit.henle_level ?? ''} onChange={(e) => setEdit({ ...edit, henle_level: num(e.target.value) })} /></label>
            <label>Henle source (link)<input value={edit.henle_source ?? ''} placeholder="https://www.henle.de/…" onChange={(e) => setEdit({ ...edit, henle_source: e.target.value })} /></label>
            <label>ABRSM grade (1–8)<input inputMode="numeric" value={edit.abrsm_grade ?? ''} onChange={(e) => setEdit({ ...edit, abrsm_grade: num(e.target.value) })} /></label>
            <label>ABRSM source (syllabus page)<input value={edit.abrsm_source ?? ''} placeholder="https://…" onChange={(e) => setEdit({ ...edit, abrsm_source: e.target.value })} /></label>
            <label>RCM level<input value={edit.rcm_level ?? ''} onChange={(e) => setEdit({ ...edit, rcm_level: e.target.value || null })} /></label>
            <label>RCM source<input value={edit.rcm_source ?? ''} placeholder="https://…" onChange={(e) => setEdit({ ...edit, rcm_source: e.target.value })} /></label>
            <label>IMSLP page<input value={edit.imslp_url ?? ''} placeholder="https://imslp.org/wiki/…" onChange={(e) => setEdit({ ...edit, imslp_url: e.target.value || null })} /></label>
          </div>
          <p className="muted small">Levels are only saved with the page they come from. Leave them empty if you have no source: the piece then shows “not checked”.</p>
          <div className="chips"><button className="btn primary" disabled={!edit.title || !edit.composer} onClick={() => void save()}>Save</button><button className="btn" onClick={() => setEdit(null)}>Cancel</button></div>
        </section>
      )}
    </>
  );
}

function Skills({ ledger, data, setData }: Ctx) {
  const latest = new Map<string, api.PianoRating>();
  for (const r of data.ratings) latest.set(r.skill, r);
  const [draft, setDraft] = useState<Record<string, number>>(Object.fromEntries([...latest].map(([k, r]) => [k, r.rating])));
  async function save() {
    const rows = Object.entries(draft).map(([skill, rating]) => ({ day: ledger.today, skill, rating }));
    try { await api.saveRatings(rows); setData({ ...data, ratings: [...data.ratings.filter((r) => r.day !== ledger.today), ...rows] }); toast('Self-assessment saved'); }
    catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
  }
  return (
    <section className="card">
      <h2 className="serif">Self-assessment</h2>
      <p className="muted small">Rate yourself honestly, ideally after recording a run-through. This is your own 1–5 scale, not an exam mark. To see how examiners judge each area, read the marking criteria in the <a href="https://www.abrsm.org" target="_blank" rel="noreferrer">ABRSM</a> piano syllabus.</p>
      {SKILLS.map(([k, n]) => {
        const hist = data.ratings.filter((r) => r.skill === k).slice(-12);
        return (
          <div className="rule" key={k}>
            <div><div className="strong">{n}</div><div className="spark" aria-label={`History: ${hist.map((h) => h.rating).join(', ') || 'none'}`}>{hist.map((h, i) => <i key={i} style={{ height: h.rating * 4 }} title={`${h.day}: ${h.rating}`} />)}</div></div>
            <div className="chips">{[1, 2, 3, 4, 5].map((v) => <button key={v} className={'chip tip' + (draft[k] === v ? ' on' : '')} data-tip={SCALE[v]} aria-pressed={draft[k] === v} onClick={() => setDraft({ ...draft, [k]: v })}>{v}</button>)}</div>
          </div>
        );
      })}
      <div className="chips" style={{ marginTop: 10 }}><button className="btn primary" disabled={!Object.keys(draft).length} onClick={() => void save()}>Save today's ratings</button></div>
    </section>
  );
}
