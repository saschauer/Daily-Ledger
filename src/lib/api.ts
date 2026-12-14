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

// ---------- catalogue and training places ----------
export interface EquipmentType { key: string; name: string; source: string }
export interface Machine {
  id: string; brand: string; model: string; article_no: string | null; kind: string; equipment: string[];
  details: string | null; source_url: string; second_source_url: string | null; checked_on: string | null;
  status: 'checked' | 'not checked'; note: string | null;
}
export interface Gym {
  id: string; name: string; chain: string | null; city: string; country: string; website: string | null;
  equipment: string[]; source_url: string | null; checked_on: string | null; status: 'checked' | 'not checked';
}
export interface Place { id: string; kind: 'home' | 'gym' | 'bodyweight'; name: string; machine_ids: string[]; gym_id: string | null; equipment: string[]; position: number }

export async function loadCatalogue() {
  const [e, m, g] = await Promise.all([
    db().from('equipment_types').select('key, name, source').order('name'),
    db().from('machines').select('*').order('brand').order('model'),
    db().from('gyms').select('*').order('city').order('name'),
  ]);
  fail(e.error); fail(m.error); fail(g.error);
  return { equipment: e.data as EquipmentType[], machines: m.data as Machine[], gyms: g.data as Gym[] };
}

export async function loadPlaces(): Promise<Place[]> {
  const { data, error } = await db().from('places').select('id, kind, name, machine_ids, gym_id, equipment, position').order('position');
  fail(error);
  return data as Place[];
}
export async function savePlace(p: Partial<Place>) {
  const { error } = p.id ? await db().from('places').update(p).eq('id', p.id) : await db().from('places').insert(p);
  fail(error);
}
export async function deletePlace(id: string) {
  const { error } = await db().from('places').delete().eq('id', id);
  fail(error);
}

// ---------- admin ----------
export interface AdminUser { id: string; email: string | null; provider: string | null; created_at: string; last_sign_in_at: string | null; banned_until: string | null; task_count: number }
export type StarterTask = Omit<Task, 'archived'>;

export async function adminUsers(): Promise<AdminUser[]> {
  const { data, error } = await db().rpc('admin_users');
  fail(error);
  return data as AdminUser[];
}
export async function loadStarterTasks(): Promise<StarterTask[]> {
  const { data, error } = await db().from('starter_tasks').select('id, name, url, tier, weekdays, minimum, position').order('position');
  fail(error);
  return data as StarterTask[];
}
export async function saveStarterTask(t: Partial<StarterTask>) {
  const { error } = t.id ? await db().from('starter_tasks').update(t).eq('id', t.id) : await db().from('starter_tasks').insert(t);
  fail(error);
}
export async function deleteStarterTask(id: string) {
  const { error } = await db().from('starter_tasks').delete().eq('id', id);
  fail(error);
}
export async function saveCatalogueRow(table: 'machines' | 'gyms', row: Record<string, unknown>) {
  const { error } = row.id ? await db().from(table).update(row).eq('id', row.id as string) : await db().from(table).insert(row);
  fail(error);
}
export async function deleteCatalogueRow(table: 'machines' | 'gyms', id: string) {
  const { error } = await db().from(table).delete().eq('id', id);
  fail(error);
}

/** Calls the "account" Edge Function (needs the secret key, so it runs on Supabase). */
export async function accountAction(action: 'delete_self' | 'ban' | 'unban' | 'delete', userId?: string) {
  const { data, error } = await db().functions.invoke('account', { body: { action, user_id: userId } });
  if (error) {
    let msg = error.message;
    try { msg = (await (error as { context?: Response }).context?.json())?.error ?? msg; } catch { /* keep message */ }
    throw new Error(msg);
  }
  return data;
}
