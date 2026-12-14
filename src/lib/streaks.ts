import { addDays, isoWeekday, type DayKey } from './day';

export interface StreakTask {
  id: string;
  tier: 'core' | 'rotation' | 'optional';
  weekdays: number[];
}

/** Lookup structures built once from the database rows. */
export interface History {
  /** task id → set of days it was completed */
  done: Map<string, Set<DayKey>>;
  restDays: Set<DayKey>;
}

const LOOKBACK_LIMIT = 3660; // ten years; stops the loop on empty data

const scheduled = (t: StreakTask, day: DayKey) => t.weekdays.includes(isoWeekday(day));

/**
 * Days in a row a task was done, counting back from today.
 * - Days the task is not scheduled are skipped (they neither count nor break).
 * - Rest days are skipped.
 * - Today only counts if already done; an unfinished today does not break the streak yet.
 */
export function taskStreak(task: StreakTask, h: History, today: DayKey, since?: DayKey): number {
  const done = h.done.get(task.id) ?? new Set<DayKey>();
  let count = 0;
  for (let i = 0; i < LOOKBACK_LIMIT; i++) {
    const day = addDays(today, -i);
    if (since && day < since) break;
    if (!scheduled(task, day) || h.restDays.has(day)) continue;
    if (done.has(day)) { count++; continue; }
    if (day === today) continue;
    break;
  }
  return count;
}

/** Core tasks scheduled on a day, and how many of them were done. */
export function coreProgress(tasks: StreakTask[], h: History, day: DayKey) {
  const core = tasks.filter((t) => t.tier === 'core' && scheduled(t, day));
  const doneCount = core.filter((t) => h.done.get(t.id)?.has(day)).length;
  return { scheduled: core.length, done: doneCount };
}

/**
 * The big streak: days in a row on which every scheduled core task was done.
 * Days with no core task scheduled, and rest days, are skipped.
 */
export function allCoreStreak(tasks: StreakTask[], h: History, today: DayKey, since?: DayKey): number {
  let count = 0;
  for (let i = 0; i < LOOKBACK_LIMIT; i++) {
    const day = addDays(today, -i);
    if (since && day < since) break;
    if (h.restDays.has(day)) continue;
    const p = coreProgress(tasks, h, day);
    if (p.scheduled === 0) continue;
    if (p.done === p.scheduled) { count++; continue; }
    if (day === today) continue;
    break;
  }
  return count;
}

/** Whether another rest day fits in the week of `day` under the weekly limit. */
export function canRest(restDays: Set<DayKey>, day: DayKey, perWeek: number): boolean {
  const monday = addDays(day, 1 - isoWeekday(day));
  let used = 0;
  for (let i = 0; i < 7; i++) if (restDays.has(addDays(monday, i))) used++;
  return used < perWeek;
}
