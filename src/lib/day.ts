import { formatInTimeZone } from 'date-fns-tz';

/** A ledger day as 'yyyy-MM-dd'. */
export type DayKey = string;

/**
 * Which ledger day a moment belongs to.
 * The day starts at `startHour` local time, so 01:30 on Tuesday still counts as Monday.
 * We read the local wall-clock date and hour in the given time zone (DST-safe),
 * and step back one calendar day if the hour is before the start.
 */
export function ledgerDay(at: Date, timeZone: string, startHour: number): DayKey {
  const local = formatInTimeZone(at, timeZone, 'yyyy-MM-dd HH');
  const [date, hour] = local.split(' ');
  return Number(hour) < startHour ? addDays(date, -1) : date;
}

/** Calendar arithmetic on day keys, independent of time zones. */
export function addDays(day: DayKey, n: number): DayKey {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(day: DayKey): number {
  const [y, m, d] = day.split('-').map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return w === 0 ? 7 : w;
}

/** Monday of the week the day is in. */
export function weekStart(day: DayKey): DayKey {
  return addDays(day, 1 - isoWeekday(day));
}
