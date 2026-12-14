import { supabase } from './supabase';
import type { DayKey } from './day';

export type Tier = 'core' | 'rotation' | 'optional';

export interface Task {
  id: string;
  name: string;
  url: string | null;
  tier: Tier;
  weekdays: number[];
  minimum: string | null;
  position: number;
  archived: boolean;
}

export interface Settings {
  timezone: string;
  day_start_hour: number;
  rest_days_per_week: number;
  layout: { hidden?: string[] };
}

export interface Completion { task_id: string; day: DayKey; minimum: boolean }
export interface Visit { task_id: string | null; day: DayKey; opened_at: string }

function db() {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}

const fail = (e: { message: string } | null) => { if (e) throw new Error(e.message); };

export async function loadSettings(): Promise<Settings> {
  const { data, error } = await db().from('settings').select('timezone, day_start_hour, rest_days_per_week, layout').single();
  fail(error);
  return data as Settings;
}

export async function saveSettings(patch: Partial<Settings>) {
  const { error } = await db().from('settings').update(patch).eq('user_id', (await db().auth.getUser()).data.user!.id);
  fail(error);
}

export async function loadTasks(): Promise<Task[]> {
  const { data, error } = await db().from('tasks')
    .select('id, name, url, tier, weekdays, minimum, position, archived')
    .eq('archived', false).order('position');
  fail(error);
  return data as Task[];
}

export async function saveTask(task: Partial<Task> & { id?: string }) {
  const { error } = task.id
    ? await db().from('tasks').update(task).eq('id', task.id)
    : await db().from('tasks').insert(task);
  fail(error);
}

/** Archiving keeps history and streak data intact. */
export async function archiveTask(id: string) {
  const { error } = await db().from('tasks').update({ archived: true }).eq('id', id);
  fail(error);
}

export async function loadCompletions(since: DayKey): Promise<Completion[]> {
  const { data, error } = await db().from('completions').select('task_id, day, minimum').gte('day', since);
  fail(error);
  return data as Completion[];
}

export async function setDone(taskId: string, day: DayKey, done: boolean, minimum = false) {
  const q = db().from('completions');
  const { error } = done
    ? await q.upsert({ task_id: taskId, day, minimum }, { onConflict: 'task_id,day' })
    : await q.delete().eq('task_id', taskId).eq('day', day);
  fail(error);
}

export async function loadVisits(since: DayKey): Promise<Visit[]> {
  const { data, error } = await db().from('visits').select('task_id, day, opened_at').gte('day', since).order('opened_at');
  fail(error);
  return data as Visit[];
}

export async function logVisit(taskId: string, day: DayKey) {
  const { error } = await db().from('visits').insert({ task_id: taskId, day });
  fail(error);
}

export async function loadRestDays(since: DayKey): Promise<DayKey[]> {
  const { data, error } = await db().from('rest_days').select('day').gte('day', since);
  fail(error);
  return (data as { day: DayKey }[]).map((r) => r.day);
}

export async function setRestDay(day: DayKey, rest: boolean) {
  const q = db().from('rest_days');
  const { error } = rest ? await q.insert({ day }) : await q.delete().eq('day', day);
  fail(error);
}
