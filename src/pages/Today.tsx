import { useState } from 'react';
import { Link } from 'react-router-dom';
import type * as api from '../lib/api';
import { isoWeekday } from '../lib/day';
import { canRest, coreProgress } from '../lib/streaks';
import type { useLedger } from '../lib/useLedger';
import Heatmap from '../components/Heatmap';
import { Flame } from '../components/Icons';
import { openUrl, titleTarget } from '../lib/links';

type Ledger = ReturnType<typeof useLedger>;
const BLOCKS: [string, string][] = [['opened', 'Opened today'], ['heatmap', 'Heatmap'], ['rotation', 'Rotation'], ['optional', 'Get smarter']];
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Readable schedule: "Every day", "Mon–Sat", "Mon, Wed, Fri". */
function schedule(days: number[]) {
  const d = [...days].sort();
  if (d.length === 7) return 'Every day';
  const run = d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  return run ? `${WEEK[d[0] - 1]}–${WEEK[d[d.length - 1] - 1]}` : d.map((x) => WEEK[x - 1]).join(', ');
}

export default function Today({ ledger }: { ledger: Ledger }) {
  const { tasks, history, streaks, today, visits, settings, completions, actions } = ledger;
  const saved = new Set(settings?.layout.hidden ?? []);
  // While customizing, changes are kept in a draft until Save is pressed.
  const [draft, setDraft] = useState<Set<string> | null>(null);
  const hidden = draft ?? saved;
  const show = (k: string) => !hidden.has(k);

  const wd = isoWeekday(today);
  const isRest = history.restDays.has(today);
  const todays = tasks.filter((t) => t.weekdays.includes(wd));
  const core = todays.filter((t) => t.tier === 'core');
  const rotation = todays.filter((t) => t.tier === 'rotation');
  const optional = todays.filter((t) => t.tier === 'optional');
  const progress = coreProgress(tasks, history, today);
  const completion = (id: string) => completions.find((c) => c.task_id === id && c.day === today);

  const open = (t: api.Task) => {
    if (!t.url) return;
    window.open(openUrl(t.url), '_blank', 'noopener');
    void actions.logVisit(t.id);
  };
  const toggleBlock = (k: string) => {
    const next = new Set(hidden);
    if (next.has(k)) next.delete(k); else next.add(k);
    setDraft(next);
  };
  const saveLayout = async () => {
    await actions.saveSettings({ layout: { ...settings!.layout, hidden: [...hidden] } }, 'Layout saved');
    setDraft(null);
  };

  const nameOf = (id: string | null) => tasks.find((t) => t.id === id)?.name ?? 'Link';
  const urlOf = (id: string | null) => tasks.find((t) => t.id === id)?.url ?? '';
  const opened = visits.filter((v) => v.day === today).slice().reverse();
  const tz = settings?.timezone ?? 'Europe/Vienna';
  const time = (iso: string) => new Date(iso).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit', timeZone: tz });
  const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const pct = progress.scheduled ? (progress.done / progress.scheduled) * 100 : 0;
  const restAllowed = isRest || canRest(history.restDays, today, settings?.rest_days_per_week ?? 1);

  return (
    <div className="page today">
      <aside className="side">
        {show('opened') && (
          <section className="card">
            <div className="eyebrow">Opened today</div>
            {opened.length === 0 && <p className="muted small">Links you open with “Open” show up here.</p>}
            {opened.map((v, i) => (
              <div className="opened" key={i}>
                <span className="muted mono">{time(v.opened_at)}</span>
                <div><div className="strong">{nameOf(v.task_id)}</div><div className="muted small">{host(urlOf(v.task_id))}</div></div>
              </div>
            ))}
            <p className="muted small">Clears at {String(settings?.day_start_hour ?? 4).padStart(2, '0')}:00. Older days: <Link to="/history">History</Link>.</p>
          </section>
        )}
        {show('heatmap') && (
          <section className="card">
            <div className="eyebrow">Last 16 weeks · core</div>
            <Heatmap tasks={tasks} history={history} today={today} />
            <div className="row-between muted small heat-foot">
              <span>Big streak: {streaks.allCore} {streaks.allCore === 1 ? 'day' : 'days'}</span>
              <span>Rest days: {settings?.rest_days_per_week ?? 1}/week</span>
            </div>
          </section>
        )}
      </aside>

      <main className="main">
        <section className="hero">
          <div>
            <h1 className="serif">{isRest ? 'Rest day' : `${progress.done} of ${progress.scheduled} core done`}</h1>
            <p className="muted">{isRest ? 'Streaks are paused today, not broken.' : 'Everything below the core is optional.'}</p>
          </div>
          <div className="hero-right">
            <div className="bar" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Core progress"><div style={{ width: `${pct}%` }} /></div>
          </div>
        </section>
        <div className="hero-actions">
          {restAllowed && (
            <button className="btn small" onClick={() => void actions.toggleRest()} title="A rest day pauses all streaks for today instead of breaking them.">
              {isRest ? 'Undo rest day' : 'Take a rest day'}
            </button>
          )}
          {!draft && <button className="btn small" onClick={() => setDraft(new Set(saved))}>Customize</button>}
        </div>

        {draft && (
          <section className="card dashed">
            <div className="row-between">
              <strong>Customize this page</strong>
              <span className="row-actions">
                <button className="btn small" onClick={() => setDraft(null)}>Cancel</button>
                <button className="btn small primary" onClick={() => void saveLayout()}>Save</button>
              </span>
            </div>
            <div className="chips">
              {BLOCKS.map(([k, n]) => (
                <button key={k} className={'chip' + (show(k) ? ' on' : '')} aria-pressed={show(k)} onClick={() => toggleBlock(k)}>
                  {show(k) ? '✓ ' : ''}{n}
                </button>
              ))}
            </div>
            <p className="muted small">Tap a block to show or hide it, then Save. Tasks, tiers and minimum versions are edited in <Link to="/settings">Settings</Link>.</p>
          </section>
        )}

        <section>
          <div className="section-head"><h2 className="serif">Core</h2><span className="muted small">Counts for the big streak</span></div>
          <div className="grid-cards">
            {core.map((t) => {
              const c = completion(t.id);
              const done = !!c && !c.minimum;
              const min = !!c && c.minimum;
              const s = streaks.per.get(t.id) ?? 0;
              return (
                <article key={t.id} className={'task' + (c ? ' done' : '')}>
                  <div className="task-top">
                    <span className="tag">{schedule(t.weekdays)}</span>
                    <span className="streak tip" tabIndex={0} data-tip={`${s} scheduled ${s === 1 ? 'day' : 'days'} in a row. A rest day pauses the streak instead of breaking it.`}>
                      <Flame /> {s}
                    </span>
                  </div>
                  <div>
                    <TaskTitle t={t} onOpen={() => open(t)} />
                    {t.url && <div className="muted">{host(t.url)}</div>}
                    {min && <div className="small warm">Minimum version counted</div>}
                  </div>
                  <div className="task-actions">
                    {t.url && <button className="btn grow" onClick={() => open(t)}>Open</button>}
                    <button className={'btn mark' + (done ? ' primary' : '')} disabled={isRest} aria-pressed={done} onClick={() => void actions.toggleDone(t.id, false)}>
                      {done ? '✓ Done' : 'Mark'}
                    </button>
                  </div>
                  {t.minimum && (
                    <button className={'link small left' + (min ? ' strong' : '')} disabled={isRest} aria-pressed={min} onClick={() => void actions.toggleDone(t.id, true)}>
                      {min ? '✓ ' : ''}Minimum: {t.minimum}
                    </button>
                  )}
                </article>
              );
            })}
            {core.length === 0 && <p className="muted">No core tasks today. Add some in <Link to="/settings">Settings</Link>.</p>}
          </div>
        </section>

        {show('rotation') && (
          <section className="card">
            <div className="section-head"><h2 className="serif">Rotation</h2><span className="muted small">Optional · no streak</span></div>
            <div className="week">
              {WEEK.map((d, i) => {
                const names = tasks.filter((t) => t.tier === 'rotation' && t.weekdays.includes(i + 1)).map((t) => t.name).join(', ');
                return (
                  <div key={d} className={'week-day tip' + (i + 1 === wd ? ' on' : '')} tabIndex={0} data-tip={`${d}: ${names || 'nothing scheduled'}`}>
                    <b>{d}</b><span>{names || '—'}</span>{names && <i className="week-dot" aria-hidden="true" />}
                  </div>
                );
              })}
            </div>
            {rotation.length === 0 && <p className="muted small">Nothing in the rotation today.</p>}
            {rotation.map((t) => {
              const done = !!completion(t.id);
              return (
                <div className="rot-today" key={t.id}>
                  <div><div className={'strong' + (done ? ' struck' : '')}>Today: <TaskTitle t={t} onOpen={() => open(t)} plain /></div><div className="muted small">Skip it freely if the core took long.</div></div>
                  <span className="row-actions">
                    {t.url && <button className="btn dark" onClick={() => open(t)}>Open</button>}
                    <button className={'btn' + (done ? ' primary' : '')} aria-pressed={done} onClick={() => void actions.toggleDone(t.id)}>{done ? '✓' : 'Mark'}</button>
                  </span>
                </div>
              );
            })}
          </section>
        )}

        {show('optional') && optional.length > 0 && (
          <section>
            <div className="section-head"><h2 className="serif">Get smarter</h2><span className="muted small">Optional — for when you are bored</span></div>
            <div className="grid-small">
              {optional.map((t) => {
                const done = !!completion(t.id);
                return (
                  <div key={t.id} className={'opt' + (done ? ' done' : '')}>
                    <button className="opt-main" onClick={() => open(t)} disabled={!t.url}>
                      <div className="strong">{t.name}</div>
                      <div className="muted small">{t.url ? host(t.url) : 'No link'}</div>
                    </button>
                    <button className={'check' + (done ? ' on' : '')} aria-pressed={done} aria-label={`Mark ${t.name} done`} onClick={() => void actions.toggleDone(t.id)}>✓</button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

/** Task name as a link: to its site page (area) or its website (logged as opened). */
function TaskTitle({ t, onOpen, plain = false }: { t: api.Task; onOpen: () => void; plain?: boolean }) {
  const target = titleTarget(t);
  const cls = plain ? 'title-link' : 'task-name title-link';
  if (target.internal) return <Link className={cls} to={target.internal}>{t.name}</Link>;
  if (target.external) return <a className={cls} href={target.external} target="_blank" rel="noopener noreferrer" onClick={(e) => { e.preventDefault(); onOpen(); }}>{t.name} <span aria-hidden="true" className="ext">↗</span></a>;
  return <span className={plain ? '' : 'task-name'}>{t.name}</span>;
}
