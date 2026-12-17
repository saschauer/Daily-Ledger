import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../../lib/pianoApi';
import { addDays, weekStart } from '../../lib/day';
import { firstYear } from '../../lib/imslp';
import { GRADES, preview, review, type StoredCard } from '../../lib/srs';
import { removeWithUndo, toast } from '../../lib/toast';
import Metronome from '../Metronome';
import { indexRows, keyLabel, keysOf, keyProgress, pct, techniqueProgress, TECHNIQUES, targetProgress, type Index } from './technique';
import { Bar, fmtMinutes, relDay, SectionHead, type Ctx } from './ui';

const FOCUS = ['pieces', 'technique', 'scales', 'sight-reading', 'theory', 'aural'];
// Our own words for the four FSRS answers (Again / Hard / Good / Easy), as in the approved draft.
const RATE = ['Forgot', 'Shaky', 'Solid', 'Effortless'];
const QUICK = [10, 20, 30, 45, 60];
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Overview(ctx: Ctx) {
  const ix = useMemo(() => indexRows(ctx.data.technique), [ctx.data.technique]);
  return (
    <>
      <div className="pn-cols">
        <div className="pn-main">
          <Review {...ctx} />
          <LogPractice {...ctx} />
          <Timeline pieces={ctx.data.pieces} />
        </div>
        <aside className="pn-side">
          <Week {...ctx} />
          <Progress {...ctx} ix={ix} />
          <NowStudying pieces={ctx.data.pieces} />
          <KeysGlance ix={ix} />
        </aside>
      </div>
      <Sources />
    </>
  );
}

export function PieceTitle({ p }: { p: api.Piece }) {
  const t = `${p.title}${p.catalogue ? `, ${p.catalogue}` : ''}`;
  return p.imslp_url ? <a className="pn-title-link" href={p.imslp_url} target="_blank" rel="noreferrer" title="Open the IMSLP work page">{t}</a> : <span className="strong">{t}</span>;
}

function Review({ data, setData, tick }: Ctx) {
  const now = new Date();
  const due = data.pieces.filter((p) => p.status === 'repertoire' && (!p.due || new Date(p.due) <= now));
  const [busy, setBusy] = useState<string | null>(null);
  async function rate(p: api.Piece, grade: (typeof GRADES)[number][0]) {
    const r = review(p.fsrs as StoredCard | null, grade);
    setBusy(p.id);
    try {
      const saved = await api.savePiece({ id: p.id, fsrs: r.card, due: r.due });
      setData({ ...data, pieces: data.pieces.map((x) => (x.id === p.id ? saved : x)) });
      tick(); toast(`${p.title}: next review ${preview(p.fsrs as StoredCard | null, grade)}`);
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
    setBusy(null);
  }
  const total = data.pieces.filter((p) => p.status === 'repertoire').length;
  return (
    <section className="card" aria-labelledby="pn-review">
      <SectionHead title="Review today" id="pn-review"><span className="muted small">How well did it hold up? The next date is scheduled from your answer (FSRS).</span></SectionHead>
      {total > 0 && <div className="pn-inline-progress"><Bar value={total - due.length} max={total} label="Repertoire pieces reviewed and not due" /><span className="small muted nowrap">{total - due.length} of {total} up to date</span></div>}
      {due.length === 0 && (
        <div className="pn-empty">
          {total ? <><b>All caught up.</b> Every repertoire piece is reviewed; the next one comes back when it is due.</>
            : <>No pieces in your repertoire yet. Mark a piece as <i>repertoire</i> in <Link to="/piano/repertoire">Repertoire &amp; wishlist</Link> and it will come back here for play-throughs.</>}
        </div>
      )}
      {due.map((p) => {
        const last = (p.fsrs as StoredCard | null)?.last_review;
        return (
          <div className="pn-row" key={p.id}>
            <div className="pn-row-main">
              <PieceTitle p={p} />
              <div className="small muted">{p.composer}{p.abrsm_grade ? ` · ABRSM Gr. ${p.abrsm_grade}` : ''} · {last ? `last played ${relDay(last).toLowerCase()}` : 'first review'}</div>
            </div>
            <div className="pn-rates" role="group" aria-label={`Rate ${p.title}`}>
              {GRADES.map(([g, , d], i) => (
                <button key={i} className="pn-btn pn-rate tip" data-tip={`${d}. Next: ${preview(p.fsrs as StoredCard | null, g)}`} disabled={busy === p.id} onClick={() => void rate(p, g)}>
                  {RATE[i]}<small>{preview(p.fsrs as StoredCard | null, g)}</small>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function LogPractice({ ledger, data, setData, tick, update }: Ctx) {
  const [minutes, setMinutes] = useState('20');
  const [focus, setFocus] = useState<string[]>(['pieces']);
  const [saving, setSaving] = useState(false);
  const from = weekStart(ledger.today);
  const days = DOW.map((d, i) => { const day = addDays(from, i); return { d, day, m: data.sessions.filter((s) => s.day === day).reduce((a, s) => a + s.minutes, 0) }; });
  const max = Math.max(30, ...days.map((x) => x.m));
  const todays = data.sessions.filter((s) => s.day === ledger.today);
  const valid = /^\d+$/.test(minutes) && Number(minutes) >= 1 && Number(minutes) <= 600;

  async function log() {
    if (!valid) return;
    setSaving(true);
    try {
      const s = await api.addPianoSession({ day: ledger.today, minutes: Number(minutes), focus, note: null });
      setData({ ...data, sessions: [s, ...data.sessions] });
      tick(); toast(`${minutes} min logged`);
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
    setSaving(false);
  }
  function remove(id: string) {
    const s = data.sessions.find((x) => x.id === id);
    if (!s) return;
    removeWithUndo(`${s.minutes} min session removed`,
      () => update((d) => ({ ...d, sessions: d.sessions.filter((x) => x.id !== id) })),
      () => update((d) => ({ ...d, sessions: [s, ...d.sessions.filter((x) => x.id !== id)] })),
      () => api.deletePianoSession(id));
  }
  return (
    <section className="card" aria-labelledby="pn-log">
      <SectionHead title="Log practice" id="pn-log"><span className="muted small">Today {fmtMinutes(todays.reduce((a, s) => a + s.minutes, 0))}</span></SectionHead>
      <div className="pn-log">
        <label className="pn-minutes">Minutes<input inputMode="numeric" value={minutes} aria-invalid={!valid} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, '').slice(0, 3))} onKeyDown={(e) => { if (e.key === 'Enter') void log(); }} /></label>
        <div className="pn-quick" role="group" aria-label="Quick minutes">{QUICK.map((q) => <button key={q} className={'pn-chip' + (minutes === String(q) ? ' on' : '')} aria-pressed={minutes === String(q)} onClick={() => setMinutes(String(q))}>{q}</button>)}</div>
        <button className="pn-btn primary" disabled={!valid || saving} onClick={() => void log()}>{saving ? 'Saving…' : 'Log session'}</button>
      </div>
      <div className="pn-focus" role="group" aria-label="What did you practise?">
        <span className="small muted">Focus</span>
        {FOCUS.map((f) => { const on = focus.includes(f); return <button key={f} className={'pn-chip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => setFocus(on ? focus.filter((x) => x !== f) : [...focus, f])}>{on ? '✓ ' : ''}{f}</button>; })}
      </div>
      <div className="pn-weekbars" aria-label="Minutes per day this week">
        {days.map((x) => (
          <div key={x.day} className={'pn-wb tip' + (x.day === ledger.today ? ' is-today' : '') + (x.day > ledger.today ? ' future' : '')} tabIndex={0} data-tip={`${x.d}: ${x.m} min`}>
            <div className="pn-wb-col"><div style={{ height: `${Math.round((x.m / max) * 100)}%` }} /></div>
            <span>{x.d}</span>
          </div>
        ))}
      </div>
      {todays.length > 0 && (
        <div className="pn-today-list">
          {todays.map((s) => (
            <div key={s.id} className="pn-session"><span><b>{s.minutes} min</b> <span className="muted small">{s.focus.join(', ')}</span></span>
              <button className="pn-btn small ghost" aria-label={`Remove ${s.minutes}-minute session`} onClick={() => remove(s.id)}>Remove</button></div>
          ))}
        </div>
      )}
    </section>
  );
}

function Week({ ledger, data, setData }: Ctx) {
  const from = weekStart(ledger.today);
  const week = data.sessions.filter((s) => s.day >= from && s.day <= ledger.today);
  const mins = week.reduce((a, s) => a + s.minutes, 0);
  const daysOn = new Set(week.map((s) => s.day)).size;
  const goal = data.prefs.weekly_goal_minutes;
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState(String(goal ?? 180));
  // Practice-day streak: consecutive days with a session, ending today or yesterday.
  const daysSet = new Set(data.sessions.map((s) => s.day));
  let streak = 0; let d = daysSet.has(ledger.today) ? ledger.today : addDays(ledger.today, -1);
  while (daysSet.has(d)) { streak++; d = addDays(d, -1); }
  const okVal = /^\d+$/.test(val) && Number(val) >= 10 && Number(val) <= 3000;
  const [savingGoal, setSavingGoal] = useState(false);
  async function save() {
    if (!okVal || savingGoal) return;
    setSavingGoal(true);
    try { const p = await api.savePrefs({ weekly_goal_minutes: Number(val) }); setData({ ...data, prefs: p }); setEdit(false); toast('Weekly goal saved'); }
    catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
    setSavingGoal(false);
  }
  const left = goal ? Math.max(0, goal - mins) : 0;
  return (
    <section className="card" aria-labelledby="pn-week">
      <SectionHead title="This week" id="pn-week">{!edit && <button className="pn-link" onClick={() => setEdit(true)}>{goal ? 'Change goal' : 'Set a goal'}</button>}</SectionHead>
      <div className="pn-bignum"><span className="serif">{fmtMinutes(mins)}</span>{goal ? <span className="muted"> of {fmtMinutes(goal)}</span> : null}</div>
      {goal ? <Bar value={mins} max={goal} label="Minutes this week against your goal" thick tone={mins >= goal ? 'warm' : 'accent'} /> : null}
      <div className="small muted pn-week-note">
        {goal ? (left ? `${fmtMinutes(left)} to go · ` : 'Goal reached — well done · ') : 'No weekly goal yet · '}
        {daysOn} practice day{daysOn === 1 ? '' : 's'} · streak {streak} day{streak === 1 ? '' : 's'}
      </div>
      {edit && (
        <div className="pn-goal-edit">
          <label>Weekly goal (minutes)<input inputMode="numeric" value={val} aria-invalid={!okVal} onChange={(e) => setVal(e.target.value.replace(/\D/g, '').slice(0, 4))} onKeyDown={(e) => { if (e.key === 'Enter') void save(); }} /></label>
          <button className="pn-btn primary" disabled={!okVal || savingGoal} onClick={() => void save()}>{savingGoal ? 'Saving…' : 'Save'}</button>
          <button className="pn-btn" onClick={() => setEdit(false)}>Cancel</button>
        </div>
      )}
    </section>
  );
}

function Progress({ data, ix }: Ctx & { ix: Index }) {
  const active = data.pieces.filter((p) => p.status !== 'wishlist');
  const secure = active.filter((p) => p.status === 'repertoire').length;
  const groups = (['Scales', 'Arpeggios & chords', 'Other'] as const).map((g) => {
    const p = TECHNIQUES.filter((t) => t.group === g).map((t) => techniqueProgress(ix, t)).reduce((a, b) => ({ done: a.done + b.done, total: a.total + b.total }), { done: 0, total: 0 });
    return { g, p };
  });
  const targets = data.targets.map((t) => ({ t, p: targetProgress(ix, t) })).filter((x) => x.p);
  return (
    <section className="card" aria-labelledby="pn-prog">
      <SectionHead title="Progress" id="pn-prog"><Link className="pn-link" to="/piano/skills">Technique →</Link></SectionHead>
      <div className="pn-prow">
        <div className="pn-prow-top"><span>Pieces you can play</span><span className="muted">{secure} of {active.length}</span></div>
        <Bar value={secure} max={active.length} label="Pieces in repertoire out of pieces you are working on" />
      </div>
      {groups.map(({ g, p }) => (
        <div className="pn-prow" key={g}>
          <div className="pn-prow-top"><span>{g}</span><span className="muted">{p.done} of {p.total} · {pct(p)}%</span></div>
          <Bar value={p.done} max={p.total} label={`${g}: variants ticked`} tone={pct(p) < 10 ? 'warm' : 'accent'} />
        </div>
      ))}
      {targets.map(({ t, p }) => (
        <div className="pn-prow" key={t.id}>
          <div className="pn-prow-top"><a href={t.source_url} target="_blank" rel="noreferrer">{t.title}</a><span className="muted">{p!.done} of {p!.total} keys</span></div>
          <Bar value={p!.done} max={p!.total} label={`Target ${t.title}`} />
        </div>
      ))}
    </section>
  );
}

function NowStudying({ pieces }: { pieces: api.Piece[] }) {
  const p = pieces.find((x) => x.status === 'polishing') ?? pieces.find((x) => x.status === 'learning');
  return (
    <section className="pn-dark" aria-labelledby="pn-now">
      <div className="pn-head"><h2 className="serif" id="pn-now">Now studying</h2><Link className="pn-dark-link" to="/piano/metronome">Metronome</Link></div>
      {p ? (
        <div>
          {p.imslp_url ? <a className="pn-dark-title" href={p.imslp_url} target="_blank" rel="noreferrer">{p.title}{p.catalogue ? `, ${p.catalogue}` : ''}</a> : <div className="pn-dark-title">{p.title}{p.catalogue ? `, ${p.catalogue}` : ''}</div>}
          <div className="pn-dark-muted small">{p.composer}{p.key ? ` · ${p.key}` : ''} · {p.status}</div>
        </div>
      ) : <div className="pn-dark-muted small">Nothing marked as learning or polishing. <Link className="pn-dark-link" to="/piano/repertoire">Pick a piece</Link>.</div>}
      <Metronome compact initialBpm={72} />
    </section>
  );
}

function KeysGlance({ ix }: { ix: Index }) {
  const tiles = [...keysOf('major'), ...keysOf('minor')].map((k) => {
    const minor = k[0] === k[0].toLowerCase();
    const ts = TECHNIQUES.filter((t) => t.keys === 'all' || t.keys === (minor ? 'minor' : 'major'));
    const p = ts.map((t) => keyProgress(ix, t, k)).reduce((a, b) => ({ done: a.done + b.done, total: a.total + b.total }), { done: 0, total: 0 });
    const level = p.done === 0 ? 0 : p.done / p.total >= 0.5 ? 2 : 1;
    return { k, p, level, minor };
  });
  return (
    <section className="card" aria-labelledby="pn-keys">
      <SectionHead title="Keys at a glance" id="pn-keys"><span className="muted small">All 24 keys</span></SectionHead>
      <div className="pn-keymini">
        {tiles.map(({ k, p, level, minor }) => (
          <Link key={k} to="/piano/skills" className={`pn-km l${level} tip`} data-tip={`${keyLabel(k)} ${minor ? 'minor' : 'major'}: ${p.done} of ${p.total} variants`} aria-label={`${keyLabel(k)} ${minor ? 'minor' : 'major'}: ${pct(p)} percent`}>{keyLabel(k)}</Link>
        ))}
      </div>
      <div className="pn-legend"><span><i className="l2" />Half or more of the variants</span><span><i className="l1" />Started</span><span className="muted">lower case = minor</span></div>
    </section>
  );
}

function Timeline({ pieces }: { pieces: api.Piece[] }) {
  const dated = pieces.map((p) => ({ p, y: firstYear(p.composed) })).filter((x): x is { p: api.Piece; y: number } => x.y !== null).sort((a, b) => a.y - b.y);
  const undated = pieces.length - dated.length;
  const lo = dated.length ? Math.min(1650, Math.floor(dated[0].y / 50) * 50) : 1650;
  const hi = dated.length ? Math.max(2000, Math.ceil((dated[dated.length - 1].y + 1) / 50) * 50) : 2000;
  const ticks: number[] = []; for (let y = lo; y <= hi; y += 50) ticks.push(y);
  const pos = (y: number) => `${(((y - lo) / (hi - lo)) * 100).toFixed(2)}%`;
  // Labels go into the first of four lanes (below, above, further below, further above) where they don't overlap.
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(700);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 700)); ro.observe(el);
    return () => ro.disconnect();
  }, [dated.length]);
  const label = (p: api.Piece, y: number) => `${p.composer.split(' ').slice(-1)[0]} · ${y}`;
  const lanesEnd = [-1e9, -1e9, -1e9, -1e9];
  const lane = dated.map(({ p, y }) => {
    const x = ((y - lo) / (hi - lo)) * width, w = label(p, y).length * 6.2 + 10;
    let l = lanesEnd.findIndex((end) => x - w / 2 > end);
    if (l < 0) l = lanesEnd.indexOf(Math.min(...lanesEnd));
    lanesEnd[l] = x + w / 2;
    return l;
  });
  const kind = (s: api.PieceStatus) => (s === 'repertoire' || s === 'polishing' ? 'play' : s === 'learning' ? 'learn' : 'wish');
  return (
    <section className="card" aria-labelledby="pn-time">
      <SectionHead title="Your pieces through time" id="pn-time">
        <div className="pn-legend"><span><i className="dot play" />Can play</span><span><i className="dot learn" />Learning</span><span><i className="dot wish" />Wishlist</span></div>
      </SectionHead>
      {dated.length === 0 ? (
        <div className="pn-empty">No composition years yet. Pieces added through the IMSLP search bring their year with them.</div>
      ) : (
        <div className="pn-timeline" ref={ref} role="list" aria-label="Pieces by year of composition">
          <div className="pn-axis" aria-hidden="true">{ticks.map((t) => <span key={t} style={{ left: pos(t) }}>{t}</span>)}</div>
          <div className="pn-line" aria-hidden="true" />
          {dated.map(({ p, y }, i) => (
            <div key={p.id} role="listitem" className={`pn-tdot ${kind(p.status)} lane${lane[i]} tip`} tabIndex={0} style={{ left: pos(y) }}
              data-tip={`${p.composer}: ${p.title} · ${p.composed} (IMSLP) · ${p.status}`}>
              <i aria-hidden="true" />
              <span>{label(p, y)}</span>
            </div>
          ))}
        </div>
      )}
      <div className="small muted">Years come from the IMSLP work page of each piece{undated ? ` · ${undated} piece${undated === 1 ? '' : 's'} without a checked year` : ''}.</div>
    </section>
  );
}

function Sources() {
  return (
    <section className="pn-sources" aria-label="Sources used on this page">
      <div className="eyebrow">Sources used on this page</div>
      <div className="pn-sources-grid">
        <div><a href="https://imslp.org" target="_blank" rel="noreferrer">IMSLP</a> work pages: composer, key, year (each piece links to its page)</div>
        <div>Henle / ABRSM / RCM levels: only as entered by you, with the link you gave</div>
        <div>Review schedule: FSRS algorithm (<a href="https://github.com/open-spaced-repetition/ts-fsrs" target="_blank" rel="noreferrer">ts-fsrs</a>)</div>
        <div>Technique checklist and descriptions: our own list; exam requirements only as your Targets with their link</div>
      </div>
    </section>
  );
}
