import { useState } from 'react';
import { addDays, isoWeekday, type DayKey } from '../lib/day';
import { coreProgress } from '../lib/streaks';
import type { useLedger } from '../lib/useLedger';

type Ledger = ReturnType<typeof useLedger>;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const longDate = (d: DayKey) => `${WEEKDAYS[isoWeekday(d) - 1]}, ${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;

export default function History({ ledger }: { ledger: Ledger }) {
  const { tasks, history, today, visits, completions, settings } = ledger;
  const [month, setMonth] = useState(today.slice(0, 7)); // 'yyyy-MM'
  const [sel, setSel] = useState<DayKey>(today);

  const first = `${month}-01`;
  const lead = isoWeekday(first) - 1;
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (DayKey | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => addDays(first, i))];
  while (cells.length % 7) cells.push(null);
  const shift = (n: number) => setMonth(addDays(`${month}-15`, n * 30).slice(0, 7));

  const color = (d: DayKey) => {
    if (d > today) return { background: '#FBFAF7', color: '#B8B2A6' };
    if (history.restDays.has(d)) return { background: '#F6EBDD' };
    const p = coreProgress(tasks, history, d);
    if (!p.scheduled) return { background: '#F1EEE7' };
    if (p.done === p.scheduled) return { background: '#1F4D3F', color: '#FFFFFF' };
    return { background: p.done * 2 >= p.scheduled ? '#C8D6CF' : '#EDE9E0' };
  };

  const dayDone = completions.filter((c) => c.day === sel);
  const dayVisits = visits.filter((v) => v.day === sel);
  const nameOf = (id: string | null) => tasks.find((t) => t.id === id)?.name ?? 'Removed task';
  const tz = settings?.timezone ?? 'Europe/Vienna';

  return (
    <div className="page two">
      <section className="card">
        <div className="month-head">
          <button className="icon-btn" aria-label="Previous month" onClick={() => shift(-1)}>‹</button>
          <h1 className="serif">{MONTHS[m - 1]} {y}</h1>
          <button className="icon-btn" aria-label="Next month" onClick={() => shift(1)} disabled={month >= today.slice(0, 7)}>›</button>
        </div>
        <div className="cal weekdays">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}</div>
        <div className="cal">
          {cells.map((d, i) => d
            ? <button key={d} className={'cal-day' + (d === sel ? ' sel' : '')} style={color(d)} disabled={d > today} onClick={() => setSel(d)} aria-label={d}>
                <span>{Number(d.slice(8))}</span>
                <small>{history.restDays.has(d) ? 'rest' : d <= today ? `${coreProgress(tasks, history, d).done}/${coreProgress(tasks, history, d).scheduled}` : ''}</small>
              </button>
            : <span key={'e' + i} />)}
        </div>
      </section>
      <section className="card">
        <div className="muted small">Selected day</div>
        <h2 className="serif">{longDate(sel)}</h2>
        <div className="eyebrow">Done</div>
        {dayDone.length === 0 && <p className="muted small">Nothing marked done.</p>}
        {dayDone.map((c) => <div className="row" key={c.task_id}><span>{nameOf(c.task_id)}</span><span className="muted small">{c.minimum ? 'minimum' : 'full'}</span></div>)}
        <div className="eyebrow" style={{ marginTop: 16 }}>Opened</div>
        {dayVisits.length === 0 && <p className="muted small">No links opened (kept for 120 days).</p>}
        {dayVisits.map((v, i) => <div className="row" key={i}><span className="muted mono">{new Date(v.opened_at).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit', timeZone: tz })}</span><span>{nameOf(v.task_id)}</span></div>)}
      </section>
    </div>
  );
}
