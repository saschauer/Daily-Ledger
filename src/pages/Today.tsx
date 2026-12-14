import { useState } from 'react';
import * as api from '../lib/api';
import { isoWeekday } from '../lib/day';
import { canRest, coreProgress } from '../lib/streaks';
import type { useLedger } from '../lib/useLedger';
import Heatmap from '../components/Heatmap';

type Ledger = ReturnType<typeof useLedger>;
const BLOCKS: [string, string][] = [['opened', 'Opened today'], ['heatmap', 'Heatmap'], ['rotation', 'Rotation'], ['optional', 'Optional']];
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Today({ ledger }: { ledger: Ledger }) {
  const { tasks, history, streaks, today, visits, settings } = ledger;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const hidden = new Set(settings?.layout.hidden ?? []);
  const show = (k: string) => !hidden.has(k);

  const wd = isoWeekday(today);
  const isRest = history.restDays.has(today);
  const todays = tasks.filter((t) => t.weekdays.includes(wd));
  const core = todays.filter((t) => t.tier === 'core');
  const rotation = todays.filter((t) => t.tier === 'rotation');
  const optional = todays.filter((t) => t.tier === 'optional');
  const progress = coreProgress(tasks, history, today);
  const doneToday = (id: string) => history.done.get(id)?.has(today) ?? false;
  const minimumToday = (id: string) => ledger.completions.some((c) => c.task_id === id && c.day === today && c.minimum);

  async function run(key: string, fn: () => Promise<unknown>) {
    setBusy(key);
    try { await fn(); await ledger.reload(); } finally { setBusy(null); }
  }
  // Same button again = undo; the other button switches between full and minimum.
  const toggle = (id: string, minimum = false) => {
    const undo = doneToday(id) && minimumToday(id) === minimum;
    return run(id, () => api.setDone(id, today, !undo, minimum));
  };
  const open = (t: api.Task) => {
    if (!t.url) return;
    window.open(t.url, '_blank', 'noopener');
    void api.logVisit(t.id, today).then(ledger.reload);
  };
  async function toggleBlock(k: string) {
    const next = new Set(hidden);
    if (next.has(k)) next.delete(k); else next.add(k);
    const layout = { ...settings!.layout, hidden: [...next] };
    ledger.setSettings({ ...settings!, layout });
    await api.saveSettings({ layout });
  }

  const nameOf = (id: string | null) => tasks.find((t) => t.id === id)?.name ?? 'Link';
  const opened = visits.filter((v) => v.day === today);
  const tz = settings?.timezone ?? 'Europe/Vienna';
  const time = (iso: string) => new Date(iso).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit', timeZone: tz });

  return (
    <div className="page today">
      <aside className="side">
        {show('opened') && (
          <section className="card">
            <div className="eyebrow">Opened today</div>
            {opened.length === 0 && <p className="muted small">Links you open from here show up in this list.</p>}
            {opened.map((v, i) => (
              <div className="row" key={i}><span className="muted mono">{time(v.opened_at)}</span><span>{nameOf(v.task_id)}</span></div>
            ))}
            <p className="muted small">Clears when the day starts at {String(settings?.day_start_hour ?? 4).padStart(2, '0')}:00.</p>
          </section>
        )}
        {show('heatmap') && (
          <section className="card">
            <div className="eyebrow">Last 16 weeks · core</div>
            <Heatmap tasks={tasks} history={history} today={today} />
          </section>
        )}
      </aside>

      <main className="main">
        <section className="hero">
          <div>
            <h1 className="serif">{isRest ? 'Rest day' : `${progress.done} of ${progress.scheduled} core done`}</h1>
            <p className="muted">{isRest ? 'Streaks are paused today.' : 'Everything below the core is optional.'}</p>
          </div>
          <div className="hero-right">
            <div className="bar"><div style={{ width: `${progress.scheduled ? (progress.done / progress.scheduled) * 100 : 0}%` }} /></div>
            <div className="hero-actions">
              {(isRest || canRest(history.restDays, today, settings?.rest_days_per_week ?? 1)) && (
                <button className="btn small" onClick={() => run('rest', () => api.setRestDay(today, !isRest))}>{isRest ? 'Undo rest day' : 'Take a rest day'}</button>
              )}
              <button className="btn small" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? 'Done customizing' : 'Customize'}</button>
            </div>
          </div>
        </section>

        {editing && (
          <section className="card dashed">
            <strong>Show or hide blocks</strong>
            <div className="chips">
              {BLOCKS.map(([k, n]) => (
                <button key={k} className={'chip' + (show(k) ? ' on' : '')} aria-pressed={show(k)} onClick={() => void toggleBlock(k)}>{n}</button>
              ))}
            </div>
            <p className="muted small">Tasks, tiers and minimum versions are edited in Settings.</p>
          </section>
        )}

        <section>
          <div className="section-head"><h2 className="serif">Core</h2><span className="muted small">Counts for the big streak</span></div>
          <div className="grid-cards">
            {core.map((t) => {
              const done = doneToday(t.id);
              const min = minimumToday(t.id);
              const s = streaks.per.get(t.id) ?? 0;
              return (
                <article key={t.id} className={'task' + (done ? ' done' : '')}>
                  <div className="task-top">
                    <span className="tag">{t.name}</span>
                    <span className="streak" title={`${s} scheduled days in a row. A rest day pauses the streak instead of breaking it.`}>🔥 {s}</span>
                  </div>
                  {t.minimum && <p className="muted small">Minimum: {t.minimum}</p>}
                  <div className="task-actions">
                    {t.url && <button className="btn" onClick={() => open(t)}>Open</button>}
                    <button className={'btn' + (done && !min ? ' primary' : '')} disabled={busy === t.id || isRest} aria-pressed={done && !min} onClick={() => void toggle(t.id, false)}>{done && !min ? 'Done' : 'Mark done'}</button>
                    {t.minimum && <button className={'btn' + (min ? ' primary' : '')} disabled={busy === t.id || isRest} aria-pressed={min} onClick={() => void toggle(t.id, true)}>Minimum</button>}
                  </div>
                </article>
              );
            })}
            {core.length === 0 && <p className="muted">No core tasks today. Add some in Settings.</p>}
          </div>
        </section>

        {show('rotation') && (
          <section className="card">
            <div className="section-head"><h2 className="serif">Rotation</h2><span className="muted small">Optional · no effect on the big streak</span></div>
            <div className="week">
              {WEEK.map((d, i) => {
                const names = tasks.filter((t) => t.tier === 'rotation' && t.weekdays.includes(i + 1)).map((t) => t.name).join(', ');
                return <div key={d} className={'week-day' + (i + 1 === wd ? ' on' : '')} title={names || 'Nothing scheduled'}><b>{d}</b><span>{names || '—'}</span>{names && <i className="week-dot" aria-hidden="true" />}</div>;
              })}
            </div>
            {rotation.map((t) => <TaskRow key={t.id} t={t} done={doneToday(t.id)} onOpen={() => open(t)} onToggle={() => void toggle(t.id)} />)}
          </section>
        )}

        {show('optional') && optional.length > 0 && (
          <section className="card">
            <div className="section-head"><h2 className="serif">Optional</h2><span className="muted small">For when you have time</span></div>
            {optional.map((t) => <TaskRow key={t.id} t={t} done={doneToday(t.id)} onOpen={() => open(t)} onToggle={() => void toggle(t.id)} />)}
          </section>
        )}
      </main>
    </div>
  );
}

function TaskRow({ t, done, onOpen, onToggle }: { t: api.Task; done: boolean; onOpen: () => void; onToggle: () => void }) {
  return (
    <div className="task-row">
      <span className={done ? 'struck' : ''}>{t.name}</span>
      <span className="row-actions">
        {t.url && <button className="btn small" onClick={onOpen}>Open</button>}
        <button className={'btn small' + (done ? ' primary' : '')} aria-pressed={done} onClick={onToggle}>{done ? 'Done' : 'Mark done'}</button>
      </span>
    </div>
  );
}
