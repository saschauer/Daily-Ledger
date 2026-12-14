import { describe, expect, it } from 'vitest';
import { addDays, isoWeekday, ledgerDay } from './day';
import { allCoreStreak, canRest, coreProgress, taskStreak, type History, type StreakTask } from './streaks';

const TZ = 'Europe/Vienna';
const every: number[] = [1, 2, 3, 4, 5, 6, 7];
const h = (done: Record<string, string[]>, rest: string[] = []): History => ({
  done: new Map(Object.entries(done).map(([k, v]) => [k, new Set(v)])),
  restDays: new Set(rest),
});

describe('ledgerDay', () => {
  it('counts 01:30 as the previous day when the day starts at 04:00', () => {
    // 2026-12-15 01:30 in Vienna (UTC+1) = 00:30 UTC
    expect(ledgerDay(new Date('2026-12-15T00:30:00Z'), TZ, 4)).toBe('2026-12-14');
  });
  it('counts 04:00 as the new day', () => {
    expect(ledgerDay(new Date('2026-12-15T03:00:00Z'), TZ, 4)).toBe('2026-12-15');
  });
  it('handles the summer-time switch (UTC+2)', () => {
    // 2026-07-01 03:30 local = 01:30 UTC → still June 30
    expect(ledgerDay(new Date('2026-07-01T01:30:00Z'), TZ, 4)).toBe('2026-06-30');
    expect(ledgerDay(new Date('2026-07-01T02:30:00Z'), TZ, 4)).toBe('2026-07-01');
  });
});

describe('day helpers', () => {
  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('knows 14 Dec 2026 is a Monday', () => expect(isoWeekday('2026-12-14')).toBe(1));
});

describe('taskStreak', () => {
  const t: StreakTask = { id: 'a', tier: 'core', weekdays: every };
  it('counts consecutive done days', () => {
    expect(taskStreak(t, h({ a: ['2026-12-12', '2026-12-13', '2026-12-14'] }), '2026-12-14')).toBe(3);
  });
  it('does not break on an unfinished today', () => {
    expect(taskStreak(t, h({ a: ['2026-12-12', '2026-12-13'] }), '2026-12-14')).toBe(2);
  });
  it('breaks on a missed past day', () => {
    expect(taskStreak(t, h({ a: ['2026-12-11', '2026-12-13'] }), '2026-12-14')).toBe(1);
  });
  it('skips rest days', () => {
    expect(taskStreak(t, h({ a: ['2026-12-11', '2026-12-13'] }, ['2026-12-12']), '2026-12-14')).toBe(2);
  });
  it('skips days the task is not scheduled', () => {
    const mwf: StreakTask = { id: 'b', tier: 'rotation', weekdays: [1, 3, 5] };
    // Fri 11, Wed 9, Mon 7 done; Sat/Sun/Tue/Thu not scheduled
    expect(taskStreak(mwf, h({ b: ['2026-12-07', '2026-12-09', '2026-12-11'] }), '2026-12-13')).toBe(3);
  });
  it('returns 0 with no data', () => expect(taskStreak(t, h({}), '2026-12-14')).toBe(0));
});

describe('allCoreStreak', () => {
  const tasks: StreakTask[] = [
    { id: 'x', tier: 'core', weekdays: every },
    { id: 'y', tier: 'core', weekdays: [1, 2, 3, 4, 5, 6] }, // not on Sunday
    { id: 'z', tier: 'optional', weekdays: every },
  ];
  it('needs every scheduled core task; optional tasks do not matter', () => {
    const hist = h({ x: ['2026-12-12', '2026-12-13'], y: ['2026-12-12'] });
    // Sun 13: only x scheduled → complete; Sat 12: x and y → complete
    expect(allCoreStreak(tasks, hist, '2026-12-13')).toBe(2);
  });
  it('breaks when one core task is missing', () => {
    const hist = h({ x: ['2026-12-11', '2026-12-12'], y: ['2026-12-12'] });
    expect(allCoreStreak(tasks, hist, '2026-12-12')).toBe(1);
  });
  it('reports progress per day', () => {
    expect(coreProgress(tasks, h({ x: ['2026-12-14'] }), '2026-12-14')).toEqual({ scheduled: 2, done: 1 });
  });
});

describe('canRest', () => {
  it('allows one rest day per week', () => {
    expect(canRest(new Set(), '2026-12-16', 1)).toBe(true);
    expect(canRest(new Set(['2026-12-14']), '2026-12-16', 1)).toBe(false);
    expect(canRest(new Set(['2026-12-13']), '2026-12-16', 1)).toBe(true); // previous week
  });
});
