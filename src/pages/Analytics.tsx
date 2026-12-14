import { useEffect, useState } from 'react';
import * as api from '../lib/api';
import { addDays, isoWeekday } from '../lib/day';
import { coreProgress } from '../lib/streaks';
import { toast } from '../lib/toast';
import type { useLedger } from '../lib/useLedger';

type Ledger = ReturnType<typeof useLedger>;
const WEEKS = 12;

/** Simple SVG bar chart: one bar per week, value label on hover/focus. */
function Bars({ values, labels, unit, max, compact = false }: { values: number[]; labels: string[]; unit: string; max?: number; compact?: boolean }) {
  const top = Math.max(max ?? 0, ...values, 1);
  const W = compact ? 340 : 600, H = compact ? 110 : 140, bw = W / values.length, top_pad = 16;
  return (
    <svg viewBox={`0 ${-top_pad} ${W} ${H + 18 + top_pad}`} className="bars" role="img" aria-label={values.map((v, i) => `${labels[i]}: ${v} ${unit}`).join('; ')}>
      <line x1={0} x2={W} y1={H} y2={H} stroke="#E2DED5" />
      {values.map((v, i) => (
        <g key={i} className="bar" tabIndex={0}>
          <title>{`${labels[i]}: ${v} ${unit}`}</title>
          <rect x={i * bw + bw * 0.18} width={bw * 0.64} y={H - (v / top) * H} height={(v / top) * H} rx={3} fill={i === values.length - 1 ? '#1F4D3F' : '#8FB1A2'} />
          {v > 0 && <text x={i * bw + bw / 2} y={H - (v / top) * H - 4} textAnchor="middle" fontSize={11} fill="#5E5A52">{v}</text>}
          {(i % 2 === values.length % 2 || i === values.length - 1) && <text x={i * bw + bw / 2} y={H + 14} textAnchor="middle" fontSize={10} fill="#8A847A">{labels[i]}</text>}
        </g>
      ))}
    </svg>
  );
}

export default function Analytics({ ledger }: { ledger: Ledger }) {
  const { tasks, history, today, settings, streaks } = ledger;
  const [d, setD] = useState<{ sets: api.WorkoutSet[]; workouts: api.Workout[]; piano: api.PianoSession[]; math: api.MathRound[]; maps: api.MapRound[]; vocab: api.Vocab[]; cf: api.CfSolved[] } | null>(null);
  const [handle, setHandle] = useState(settings?.codeforces_handle ?? '');
  const load = () => Promise.all([api.loadWorkouts(addDays(today, -WEEKS * 7)), api.loadPiano(), api.loadMathRounds(), api.loadMapRounds(), api.loadVocab(), api.loadCf()])
    .then(([w, p, m, mp, v, cf]) => setD({ sets: w.sets, workouts: w.workouts, piano: p.sessions, math: m, maps: mp, vocab: v, cf }))
    .catch((e: Error) => toast(e.message, 'error'));
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const monday = addDays(today, 1 - isoWeekday(today));
  const weeks = Array.from({ length: WEEKS }, (_, i) => addDays(monday, (i - WEEKS + 1) * 7));
  const label = (w: string) => `${Number(w.slice(8))}.${Number(w.slice(5, 7))}.`;
  const inWeek = (day: string, w: string) => day >= w && day < addDays(w, 7);
  const corePct = weeks.map((w) => {
    let done = 0, sched = 0;
    for (let i = 0; i < 7; i++) { const day = addDays(w, i); if (day > today || history.restDays.has(day)) continue; const p = coreProgress(tasks, history, day); done += p.done; sched += p.scheduled; }
    return sched ? Math.round((done / sched) * 100) : 0;
  });
  const perTask = tasks.filter((t) => t.tier === 'core').map((t) => ({ t, s: streaks.per.get(t.id) ?? 0, last30: Array.from({ length: 30 }, (_, i) => addDays(today, -i)).filter((day) => history.done.get(t.id)?.has(day)).length }));

  async function sync() {
    try {
      if (handle !== (settings?.codeforces_handle ?? '')) await ledger.actions.saveSettings({ codeforces_handle: handle || null }, 'Handle saved');
      const n = await api.syncCodeforces(); toast(`Codeforces: ${n} solved problems synced`); await load();
    } catch (e) { toast((e as Error).message, 'error'); }
  }

  return (
    <div className="page single">
      <h1 className="serif big">Analytics</h1>
      <section className="card"><h2 className="serif">Core tasks done per week (%)</h2><Bars values={corePct} labels={weeks.map(label)} unit="%" max={100} /></section>
      <section className="card">
        <h2 className="serif">Core tasks</h2>
        {perTask.map(({ t, s, last30 }) => <div className="row-between line" key={t.id}><span className="strong">{t.name}</span><span className="muted">streak {s} · {last30} of last 30 days</span></div>)}
      </section>
      {!d ? <p className="muted">Loading…</p> : (
        <div className="split">
          <section className="card"><h2 className="serif">Sport: sets per week</h2><Bars values={weeks.map((w) => d.sets.filter((s) => inWeek(d.workouts.find((x) => x.id === s.workout_id)?.day ?? '', w)).length)} labels={weeks.map(label)} unit="sets" compact /></section>
          <section className="card"><h2 className="serif">Piano: minutes per week</h2><Bars values={weeks.map((w) => d.piano.filter((s) => inWeek(s.day, w)).reduce((a, s) => a + s.minutes, 0))} labels={weeks.map(label)} unit="min" compact /></section>
          <section className="card"><h2 className="serif">Mental math: best round per week</h2><Bars values={weeks.map((w) => Math.max(0, ...d.math.filter((r) => inWeek(r.day, w)).map((r) => r.correct)))} labels={weeks.map(label)} unit="correct" compact /></section>
          <section className="card"><h2 className="serif">Map quiz: best first-try % per week</h2><Bars values={weeks.map((w) => Math.max(0, ...d.maps.filter((r) => inWeek(r.day, w)).map((r) => Math.round((r.first_try / r.total) * 100))))} labels={weeks.map(label)} unit="%" max={100} compact /></section>
          <section className="card"><h2 className="serif">Italian: words saved per week</h2><Bars values={weeks.map((w) => d.vocab.filter((v) => inWeek(v.created_at.slice(0, 10), w)).length)} labels={weeks.map(label)} unit="words" compact /></section>
          <section className="card">
            <h2 className="serif">Codeforces: problems solved per week</h2>
            <Bars values={weeks.map((w) => d.cf.filter((c) => inWeek(c.solved_at.slice(0, 10), w)).length)} labels={weeks.map(label)} unit="problems" compact />
            <div className="set-entry"><label>Handle<input value={handle} onChange={(e) => setHandle(e.target.value.trim())} placeholder="your handle" /></label><button className="btn" disabled={!handle} onClick={() => void sync()}>Sync now</button></div>
            <p className="muted small">From the official Codeforces API. {settings?.codeforces_synced_at ? `Last synced ${new Date(settings.codeforces_synced_at).toLocaleString('en-GB')}.` : 'Not synced yet.'} Total solved: {d.cf.length}.</p>
          </section>
        </div>
      )}
    </div>
  );
}
