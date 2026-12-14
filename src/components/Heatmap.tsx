import { useState } from 'react';
import { addDays, isoWeekday, type DayKey } from '../lib/day';
import { coreProgress, type History, type StreakTask } from '../lib/streaks';

const WEEKS = 16;
const SHADES = ['#E7E3DA', '#C8D6CF', '#8FB1A2', '#4F826D', '#1F4D3F'];
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const label = (d: DayKey) => `${DAY_NAMES[isoWeekday(d) - 1]} ${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;

/** 16 weeks of core-task completion; hover, focus or tap a square for the day's details. */
export default function Heatmap({ tasks, history, today }: { tasks: StreakTask[]; history: History; today: DayKey }) {
  const monday = addDays(today, 1 - isoWeekday(today));
  const start = addDays(monday, -(WEEKS - 1) * 7);
  const days = Array.from({ length: WEEKS * 7 }, (_, i) => addDays(start, i));
  const [active, setActive] = useState<DayKey>(today);

  const info = (d: DayKey) => {
    if (d > today) return `${label(d)} · upcoming`;
    if (history.restDays.has(d)) return `${label(d)} · rest day`;
    const p = coreProgress(tasks, history, d);
    return `${label(d)} · ${p.done} of ${p.scheduled} core tasks${d === today ? ' (today)' : ''}`;
  };
  const level = (d: DayKey) => {
    if (d > today) return 0;
    const p = coreProgress(tasks, history, d);
    return p.scheduled ? Math.round((p.done / p.scheduled) * 4) : 0;
  };

  return (
    <div>
      <div className="heatmap" role="grid" aria-label="Core tasks over the last 16 weeks">
        {days.map((d) => (
          <button
            key={d}
            className={'hcell' + (d === active ? ' on' : '') + (history.restDays.has(d) ? ' rest' : '')}
            style={{ background: SHADES[level(d)], opacity: d > today ? 0.35 : 1 }}
            aria-label={info(d)}
            onMouseEnter={() => setActive(d)}
            onFocus={() => setActive(d)}
            onClick={() => setActive(d)}
          />
        ))}
      </div>
      <div className="heat-info" aria-live="polite">{info(active)}</div>
    </div>
  );
}
