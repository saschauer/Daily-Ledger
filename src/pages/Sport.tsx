import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import * as api from '../lib/api';
import { addDays, isoWeekday } from '../lib/day';
import { loadExercises, MUSCLES, planVolume, progression, usable, type Exercise, type ExerciseData } from '../lib/sport';
import { toast } from '../lib/toast';
import type { useLedger } from '../lib/useLedger';

type Ledger = ReturnType<typeof useLedger>;
type Catalogue = Awaited<ReturnType<typeof api.loadCatalogue>>;
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TABS: [string, string][] = [['/sport', 'Today'], ['/sport/plan', 'Plan'], ['/sport/history', 'History'], ['/sport/exercises', 'Exercises']];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Equipment keys available at a place: its machines, its gym and the ticked extras. */
function placeEquipment(p: api.Place | undefined, cat: Catalogue | null) {
  if (!p) return ['body only'];
  const set = new Set<string>(['body only']);
  if (p.kind !== 'bodyweight') for (const e of p.equipment) set.add(e);
  for (const id of p.machine_ids) for (const e of cat?.machines.find((m) => m.id === id)?.equipment ?? []) set.add(e);
  for (const e of cat?.gyms.find((g) => g.id === p.gym_id)?.equipment ?? []) set.add(e);
  return [...set];
}

export default function Sport({ ledger }: { ledger: Ledger }) {
  const { pathname } = useLocation();
  const [data, setData] = useState<ExerciseData | null>(null);
  const [cat, setCat] = useState<Catalogue | null>(null);
  const [places, setPlaces] = useState<api.Place[]>([]);
  const [plan, setPlan] = useState<api.PlanDay[]>([]);
  const [log, setLog] = useState<{ workouts: api.Workout[]; sets: api.WorkoutSet[] }>({ workouts: [], sets: [] });
  const [err, setErr] = useState<string | null>(null);

  const reload = () => Promise.all([api.loadCatalogue(), api.loadPlaces(), api.loadPlan(), api.loadWorkouts(addDays(ledger.today, -180))])
    .then(([c, p, pl, w]) => { setCat(c); setPlaces(p); setPlan(pl); setLog(w); setErr(null); })
    .catch((e: Error) => setErr(e.message));
  useEffect(() => { void loadExercises().then(setData).catch((e: Error) => setErr(e.message)); void reload(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const byId = useMemo(() => new Map((data?.exercises ?? []).map((e) => [e.id, e])), [data]);
  const ctx = { ledger, data, byId, cat, places, plan, setPlan, log, setLog, reload };

  return (
    <div className="page single">
      <div className="row-between">
        <h1 className="serif big">Sport</h1>
        <nav className="tabs" aria-label="Sport sections">
          {TABS.map(([to, n]) => <Link key={to} to={to} className={'tab' + (pathname === to ? ' on' : '')}>{n}</Link>)}
        </nav>
      </div>
      {err && <p className="note">{err}</p>}
      {!data ? <p className="muted">Loading exercises…</p>
        : pathname === '/sport/plan' ? <PlanTab {...ctx} />
        : pathname === '/sport/history' ? <HistoryTab {...ctx} />
        : pathname === '/sport/exercises' ? <ExercisesTab {...ctx} />
        : <TodayTab {...ctx} />}
      <p className="muted small">Exercise steps: free-exercise-db (public domain, commit {data?.commit.slice(0, 7)}), not yet reviewed one by one. Training rules: see <Link to="/sources">Sources</Link>.</p>
    </div>
  );
}

type Ctx = {
  ledger: Ledger; data: ExerciseData | null; byId: Map<string, Exercise>; cat: Catalogue | null; places: api.Place[];
  plan: api.PlanDay[]; setPlan: (p: api.PlanDay[]) => void; log: { workouts: api.Workout[]; sets: api.WorkoutSet[] };
  setLog: (l: { workouts: api.Workout[]; sets: api.WorkoutSet[] }) => void; reload: () => Promise<unknown>;
};

/* ---------------- Today ---------------- */
function TodayTab({ ledger, byId, cat, places, plan, log, setLog }: Ctx) {
  const today = ledger.today;
  const existing = log.workouts.find((w) => w.day === today);
  const [placeId, setPlaceId] = useState<string | null>(existing?.place_id ?? places[0]?.id ?? null);
  const [extra, setExtra] = useState<string[]>([]);
  const [cardio, setCardio] = useState({ cardio_minutes: existing?.cardio_minutes ?? '', cardio_km: existing?.cardio_km ?? '', cardio_kmh: existing?.cardio_kmh ?? '', cardio_incline: existing?.cardio_incline ?? '' });
  useEffect(() => { if (!placeId && places[0]) setPlaceId(places[0].id); }, [places, placeId]);

  const place = places.find((p) => p.id === placeId);
  const equip = placeEquipment(place, cat);
  const day = plan.find((d) => d.weekday === isoWeekday(today));
  const items = [...(day?.items ?? []), ...extra.map((ex) => ({ ex, sets: 3, min: 8, max: 12 }))];
  const todaysSets = log.sets.filter((s) => s.workout_id === existing?.id);

  /** Makes sure today's workout row exists, then returns it. */
  async function workout(): Promise<api.Workout> {
    if (existing) return existing;
    const w = await api.saveWorkout({ day: today, place_id: placeId });
    setLog({ ...log, workouts: [...log.workouts, w] });
    return w;
  }
  /** Logging sport ticks the ledger task(s) linked to the sport area. */
  function tickLedger() {
    for (const t of ledger.tasks.filter((x) => x.area === 'sport' && x.weekdays.includes(isoWeekday(today)))) {
      if (!ledger.history.done.get(t.id)?.has(today)) void ledger.actions.toggleDone(t.id);
    }
  }
  async function logSet(ex: string, reps: number, kg: number | null) {
    try {
      const w = await workout();
      const n = todaysSets.filter((s) => s.exercise === ex).length + 1;
      const s = await api.addSet({ workout_id: w.id, exercise: ex, set_no: n, reps, kg });
      setLog({ workouts: existing ? log.workouts : [...log.workouts, w], sets: [...log.sets, s] });
      tickLedger();
      toast(`Set ${n} saved`);
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
  }
  async function removeSet(id: string) {
    try { await api.deleteSet(id); setLog({ ...log, sets: log.sets.filter((s) => s.id !== id) }); toast('Set removed'); }
    catch (e) { toast(`Couldn't remove: ${(e as Error).message}`, 'error'); }
  }
  async function saveCardio() {
    try {
      const w = await workout();
      const num = (v: unknown) => (v === '' || v == null ? null : Number(v));
      const saved = await api.saveWorkout({ id: w.id, place_id: placeId, cardio_minutes: num(cardio.cardio_minutes), cardio_km: num(cardio.cardio_km), cardio_kmh: num(cardio.cardio_kmh), cardio_incline: num(cardio.cardio_incline) });
      setLog({ ...log, workouts: [...log.workouts.filter((x) => x.id !== saved.id), saved] });
      if (saved.cardio_minutes) tickLedger();
      toast('Cardio saved');
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
  }

  if (!places.length) {
    return <section className="card"><h2 className="serif">Where do you train?</h2><p className="muted">Add your places (home gym, gym, bodyweight) in <Link to="/settings">Settings → Training places</Link>. Exercises are then filtered by what is there.</p></section>;
  }

  return (
    <>
      <section className="card">
        <div className="eyebrow">Today's place</div>
        <div className="chips">
          {places.map((p) => <button key={p.id} className={'chip' + (p.id === placeId ? ' on' : '')} aria-pressed={p.id === placeId} onClick={() => setPlaceId(p.id)}>{p.name}</button>)}
        </div>
        <p className="muted small">{day ? `Plan for ${WEEK[day.weekday - 1]}: ${day.title || 'untitled'}` : <>No plan for today. <Link to="/sport/plan">Build a plan</Link> or add exercises below.</>}</p>
      </section>

      {items.map((it, i) => {
        const ex = byId.get(it.ex);
        if (!ex) return null;
        return <ExerciseLog key={it.ex + i} ex={ex} item={it} ok={usable(ex, equip)} sets={todaysSets.filter((s) => s.exercise === it.ex)}
          last={lastSession(log, it.ex, today)} onLog={(r, k) => void logSet(it.ex, r, k)} onRemove={(id) => void removeSet(id)} />;
      })}

      <AddExercise byId={byId} equip={equip} onAdd={(id) => setExtra([...extra, id])} />

      {equip.includes('treadmill') && (
        <section className="card">
          <h2 className="serif">Treadmill</h2>
          <div className="form-grid">
            <label>Minutes<input inputMode="decimal" value={cardio.cardio_minutes as string} onChange={(e) => setCardio({ ...cardio, cardio_minutes: e.target.value })} /></label>
            <label>Distance (km)<input inputMode="decimal" value={cardio.cardio_km as string} onChange={(e) => setCardio({ ...cardio, cardio_km: e.target.value })} /></label>
            <label>Speed (km/h)<input inputMode="decimal" value={cardio.cardio_kmh as string} onChange={(e) => setCardio({ ...cardio, cardio_kmh: e.target.value })} /></label>
            <label>Incline (%)<input inputMode="decimal" value={cardio.cardio_incline as string} onChange={(e) => setCardio({ ...cardio, cardio_incline: e.target.value })} /></label>
          </div>
          <div className="chips" style={{ marginTop: 10 }}><button className="btn primary" onClick={() => void saveCardio()}>Save treadmill</button></div>
        </section>
      )}
    </>
  );
}

function lastSession(log: Ctx['log'], ex: string, today: string) {
  const prev = log.workouts.filter((w) => w.day < today).sort((a, b) => (a.day < b.day ? 1 : -1));
  for (const w of prev) {
    const s = log.sets.filter((x) => x.workout_id === w.id && x.exercise === ex);
    if (s.length) return { day: w.day, sets: s };
  }
  return null;
}

function ExerciseLog({ ex, item, ok, sets, last, onLog, onRemove }: {
  ex: Exercise; item: api.PlanItem; ok: boolean; sets: api.WorkoutSet[]; last: { day: string; sets: api.WorkoutSet[] } | null;
  onLog: (reps: number, kg: number | null) => void; onRemove: (id: string) => void;
}) {
  const [reps, setReps] = useState(String(last?.sets[0]?.reps ?? item.max));
  const [kg, setKg] = useState(last?.sets[0]?.kg != null ? String(last.sets[0].kg) : '');
  const [open, setOpen] = useState(false);
  const hint = last ? progression(last.sets, item.max) : null;
  return (
    <section className={'card ex-card' + (sets.length >= item.sets ? ' done' : '')}>
      <div className="row-between">
        <div>
          <h3 className="ex-name">{ex.name}</h3>
          <div className="muted small">{item.sets} × {item.min}–{item.max} · {ex.primary.map(cap).join(', ')} · {ex.equipment}</div>
        </div>
        <span className="badge">{sets.length}/{item.sets} sets</span>
      </div>
      {!ok && <p className="note">Needs {ex.equipment}, which isn't at this place.</p>}
      {ex.flag && <p className="note">⚠ {ex.flag}</p>}
      {last && <p className="muted small">Last time ({last.day}): {last.sets.map((s) => `${s.reps}${s.kg ? ` × ${s.kg} kg` : ''}`).join(', ')}</p>}
      {hint && <p className="small ok tip" tabIndex={0} data-tip="ACSM 2009 position stand: when you do 1–2 reps more than the target on every set, raise the load by 2–10 %.">↑ Ready for more: try {hint.low}–{hint.high} kg (was {hint.from} kg)</p>}
      <div className="set-list">
        {sets.map((s) => <span key={s.id} className="set-pill">Set {s.set_no}: {s.reps}{s.kg ? ` × ${s.kg} kg` : ''}<button aria-label={`Remove set ${s.set_no}`} onClick={() => onRemove(s.id)}>×</button></span>)}
      </div>
      <div className="set-entry">
        <label>Reps<input inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} /></label>
        <label>kg<input inputMode="decimal" placeholder="—" value={kg} onChange={(e) => setKg(e.target.value)} /></label>
        <button className="btn primary" disabled={!/^\d+$/.test(reps)} onClick={() => onLog(Number(reps), kg === '' ? null : Number(kg.replace(',', '.')))}>Log set</button>
      </div>
      <button className="link small left" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide steps' : 'How to do it'}</button>
      {open && <ol className="steps">{ex.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>}
    </section>
  );
}

function AddExercise({ byId, equip, onAdd }: { byId: Map<string, Exercise>; equip: string[]; onAdd: (id: string) => void }) {
  const [q, setQ] = useState('');
  const hits = q.length < 2 ? [] : [...byId.values()].filter((e) => usable(e, equip) && e.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  return (
    <section className="card">
      <label>Add an exercise for today (only ones possible at this place)<input value={q} placeholder="e.g. row, squat, curl" onChange={(e) => setQ(e.target.value)} /></label>
      {hits.map((e) => <button key={e.id} className="pick-row" onClick={() => { onAdd(e.id); setQ(''); }}><b>{e.name}</b><span className="muted small">{e.primary.map(cap).join(', ')} · {e.equipment}</span></button>)}
    </section>
  );
}

/* ---------------- Plan ---------------- */
function PlanTab({ byId, plan, setPlan, places, cat }: Ctx) {
  const [placeId, setPlaceId] = useState<string | null>(places[0]?.id ?? null);
  const equip = placeEquipment(places.find((p) => p.id === placeId), cat);
  const days = WEEK.map((_, i) => plan.find((d) => d.weekday === i + 1) ?? { weekday: i + 1, title: '', items: [] });
  const { sets, days: freq } = planVolume(plan, byId);

  async function save(d: api.PlanDay) {
    const next = [...plan.filter((x) => x.weekday !== d.weekday), d].sort((a, b) => a.weekday - b.weekday);
    setPlan(next);
    try { await api.savePlanDay(d); toast(`${WEEK[d.weekday - 1]} saved`); }
    catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
  }

  return (
    <>
      <section className="card">
        <h2 className="serif">Plan check</h2>
        <p className="muted small">Weekly sets and training days per muscle, counting each exercise's primary muscles only. Guidance: every major muscle at least twice a week (Schoenfeld et al. 2016; ACSM 2026) and about 10 sets per muscle per week for growth (ACSM 2026).</p>
        <div className="vol-grid">
          {MUSCLES.map((m) => {
            const s = sets.get(m) ?? 0; const f = freq.get(m)?.size ?? 0;
            const state = s === 0 ? 'none' : f >= 2 && s >= 10 ? 'good' : 'low';
            return <div key={m} className={'vol ' + state} tabIndex={0} title={`${cap(m)}: ${s} sets on ${f} day(s) per week`}><b>{cap(m)}</b><span>{s} sets · {f}×/wk</span></div>;
          })}
        </div>
      </section>
      <section className="card">
        <div className="eyebrow">Show exercises possible at</div>
        <div className="chips">{places.map((p) => <button key={p.id} className={'chip' + (p.id === placeId ? ' on' : '')} onClick={() => setPlaceId(p.id)}>{p.name}</button>)}
          {!places.length && <span className="muted small">Add training places in <Link to="/settings">Settings</Link> to filter exercises; bodyweight only for now.</span>}</div>
      </section>
      {days.map((d) => <PlanDayCard key={d.weekday} d={d} byId={byId} equip={equip} onSave={(x) => void save(x)} />)}
    </>
  );
}

function PlanDayCard({ d, byId, equip, onSave }: { d: api.PlanDay; byId: Map<string, Exercise>; equip: string[]; onSave: (d: api.PlanDay) => void }) {
  const [edit, setEdit] = useState<api.PlanDay | null>(null);
  const cur = edit ?? d;
  const set = (i: number, k: keyof api.PlanItem, v: number) => setEdit({ ...cur, items: cur.items.map((it, j) => (j === i ? { ...it, [k]: v } : it)) });
  return (
    <section className="card">
      <div className="row-between">
        <h3 className="serif plan-day">{WEEK[d.weekday - 1]}{cur.title ? ` · ${cur.title}` : ''}</h3>
        {!edit ? <button className="btn small" onClick={() => setEdit({ ...d, items: [...d.items] })}>Edit</button>
          : <span className="row-actions"><button className="btn small" onClick={() => setEdit(null)}>Cancel</button><button className="btn small primary" onClick={() => { onSave(cur); setEdit(null); }}>Save</button></span>}
      </div>
      {!edit && (d.items.length ? <p className="muted small">{d.items.map((it) => `${byId.get(it.ex)?.name ?? it.ex} ${it.sets}×${it.min}–${it.max}`).join(' · ')}</p> : <p className="muted small">Rest / nothing planned.</p>)}
      {edit && (
        <div className="stack">
          <label>Title<input value={cur.title} maxLength={80} placeholder="e.g. Upper body" onChange={(e) => setEdit({ ...cur, title: e.target.value })} /></label>
          {cur.items.map((it, i) => (
            <div key={i} className="plan-item">
              <span className="strong">{byId.get(it.ex)?.name ?? it.ex}</span>
              <label>Sets<input inputMode="numeric" value={it.sets} onChange={(e) => set(i, 'sets', Number(e.target.value) || 0)} /></label>
              <label>Reps from<input inputMode="numeric" value={it.min} onChange={(e) => set(i, 'min', Number(e.target.value) || 0)} /></label>
              <label>to<input inputMode="numeric" value={it.max} onChange={(e) => set(i, 'max', Number(e.target.value) || 0)} /></label>
              <button className="btn small" onClick={() => setEdit({ ...cur, items: cur.items.filter((_, j) => j !== i) })}>Remove</button>
            </div>
          ))}
          <AddExercise byId={byId} equip={equip} onAdd={(id) => setEdit({ ...cur, items: [...cur.items, { ex: id, sets: 3, min: 8, max: 12 }] })} />
        </div>
      )}
    </section>
  );
}

/* ---------------- History ---------------- */
function HistoryTab({ log, byId, ledger }: Ctx) {
  const since = addDays(ledger.today, -6);
  const week = log.workouts.filter((w) => w.day >= since).map((w) => w.id);
  const perMuscle = new Map<string, number>();
  for (const s of log.sets.filter((x) => week.includes(x.workout_id))) for (const m of byId.get(s.exercise)?.primary ?? []) perMuscle.set(m, (perMuscle.get(m) ?? 0) + 1);
  // Best set per exercise = highest weight, then most reps at that weight.
  const best = new Map<string, api.WorkoutSet>();
  for (const s of log.sets) {
    const b = best.get(s.exercise);
    if (!b || (s.kg ?? 0) > (b.kg ?? 0) || ((s.kg ?? 0) === (b.kg ?? 0) && s.reps > b.reps)) best.set(s.exercise, s);
  }
  const sessions = [...log.workouts].sort((a, b) => (a.day < b.day ? 1 : -1));
  return (
    <>
      <section className="card">
        <h2 className="serif">Last 7 days: sets per muscle</h2>
        {perMuscle.size === 0 ? <p className="muted small">No sets logged in the last 7 days.</p>
          : <div className="vol-grid">{[...perMuscle].sort((a, b) => b[1] - a[1]).map(([m, n]) => <div key={m} className={'vol ' + (n >= 10 ? 'good' : 'low')}><b>{cap(m)}</b><span>{n} sets</span></div>)}</div>}
      </section>
      <section className="card">
        <h2 className="serif">Best sets</h2>
        {best.size === 0 && <p className="muted small">Nothing logged yet.</p>}
        {[...best].map(([ex, s]) => <div className="row-between line" key={ex}><span className="strong">{byId.get(ex)?.name ?? ex}</span><span>{s.reps}{s.kg ? ` × ${s.kg} kg` : ' reps'}</span></div>)}
      </section>
      <section className="card">
        <h2 className="serif">Sessions</h2>
        {sessions.length === 0 && <p className="muted small">No sessions yet.</p>}
        {sessions.map((w) => {
          const s = log.sets.filter((x) => x.workout_id === w.id);
          const names = [...new Set(s.map((x) => byId.get(x.exercise)?.name ?? x.exercise))];
          return <div className="line" key={w.id}><div className="row-between"><span className="strong">{w.day}</span><span className="muted small">{s.length} sets{w.cardio_minutes ? ` · treadmill ${w.cardio_minutes} min` : ''}</span></div><div className="muted small">{names.join(', ') || '—'}</div></div>;
        })}
      </section>
    </>
  );
}

/* ---------------- Exercise library ---------------- */
function ExercisesTab({ data }: Ctx) {
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState('');
  const [equip, setEquip] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const all = data!.exercises;
  const equipments = [...new Set(all.map((e) => e.equipment))].sort();
  const hits = all.filter((e) => (!q || e.name.toLowerCase().includes(q.toLowerCase())) && (!muscle || e.primary.includes(muscle)) && (!equip || e.equipment === equip));
  return (
    <section className="card">
      <div className="form-grid">
        <label>Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name" /></label>
        <label>Muscle<select value={muscle} onChange={(e) => setMuscle(e.target.value)}><option value="">All</option>{MUSCLES.map((m) => <option key={m} value={m}>{cap(m)}</option>)}</select></label>
        <label>Equipment<select value={equip} onChange={(e) => setEquip(e.target.value)}><option value="">All</option>{equipments.map((m) => <option key={m}>{m}</option>)}</select></label>
      </div>
      <p className="muted small">{hits.length} of {all.length} exercises</p>
      {hits.slice(0, 100).map((e) => (
        <div className="line" key={e.id}>
          <button className="pick-row" aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? null : e.id)}>
            <b>{e.name}{e.flag ? ' ⚠' : ''}</b><span className="muted small">{e.primary.map(cap).join(', ')} · {e.equipment} · {e.level}</span>
          </button>
          {open === e.id && <>{e.flag && <p className="note">{e.flag}</p>}<ol className="steps">{e.steps.map((s, i) => <li key={i}>{s}</li>)}</ol></>}
        </div>
      ))}
      {hits.length > 100 && <p className="muted small">Showing the first 100. Narrow the search.</p>}
    </section>
  );
}
