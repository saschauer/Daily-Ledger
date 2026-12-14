import { supabase } from './supabase';
import type { DayKey } from './day';

export type Tier = 'core' | 'rotation' | 'optional';
export type Area = 'sport' | 'piano' | 'math' | 'maps' | 'italian' | 'codeforces';

export interface Task {
  id: string;
  name: string;
  url: string | null;
  tier: Tier;
  weekdays: number[];
  minimum: string | null;
  position: number;
  archived: boolean;
  area?: Area | null;
}

export interface Settings {
  codeforces_handle?: string | null;
  codeforces_synced_at?: string | null;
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
  const { data, error } = await db().from('settings').select('timezone, day_start_hour, rest_days_per_week, layout, codeforces_handle, codeforces_synced_at').single();
  fail(error);
  return data as Settings;
}

export async function saveSettings(patch: Partial<Settings>) {
  const { error } = await db().from('settings').update(patch).eq('user_id', (await db().auth.getUser()).data.user!.id);
  fail(error);
}

export async function loadTasks(): Promise<Task[]> {
  const { data, error } = await db().from('tasks')
    .select('id, name, url, tier, weekdays, minimum, position, archived, area')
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

// ---------- sport ----------
export interface PlanItem { ex: string; sets: number; min: number; max: number }
export interface PlanDay { weekday: number; title: string; items: PlanItem[] }
export interface Workout { id: string; day: DayKey; place_id: string | null; note: string | null; cardio_minutes: number | null; cardio_km: number | null; cardio_kmh: number | null; cardio_incline: number | null }
export interface WorkoutSet { id: string; workout_id: string; exercise: string; set_no: number; reps: number; kg: number | null; created_at: string }

export async function loadPlan(): Promise<PlanDay[]> {
  const { data, error } = await db().from('plan_days').select('weekday, title, items').order('weekday');
  fail(error);
  return data as PlanDay[];
}
export async function savePlanDay(d: PlanDay) {
  const { error } = await db().from('plan_days').upsert(d, { onConflict: 'user_id,weekday' });
  fail(error);
}
export async function loadWorkouts(since: DayKey): Promise<{ workouts: Workout[]; sets: WorkoutSet[] }> {
  const w = await db().from('workouts').select('id, day, place_id, note, cardio_minutes, cardio_km, cardio_kmh, cardio_incline').gte('day', since).order('day');
  fail(w.error);
  const ids = (w.data ?? []).map((x) => x.id);
  if (!ids.length) return { workouts: [], sets: [] };
  const s = await db().from('workout_sets').select('id, workout_id, exercise, set_no, reps, kg, created_at').in('workout_id', ids).order('created_at');
  fail(s.error);
  return { workouts: w.data as Workout[], sets: s.data as WorkoutSet[] };
}
export async function saveWorkout(w: Partial<Workout>): Promise<Workout> {
  const q = w.id ? db().from('workouts').update(w).eq('id', w.id) : db().from('workouts').insert(w);
  const { data, error } = await q.select('id, day, place_id, note, cardio_minutes, cardio_km, cardio_kmh, cardio_incline').single();
  fail(error);
  return data as Workout;
}
export async function addSet(s: Omit<WorkoutSet, 'id' | 'created_at'>): Promise<WorkoutSet> {
  const { data, error } = await db().from('workout_sets').insert(s).select('id, workout_id, exercise, set_no, reps, kg, created_at').single();
  fail(error);
  return data as WorkoutSet;
}
export async function deleteSet(id: string) {
  const { error } = await db().from('workout_sets').delete().eq('id', id);
  fail(error);
}

// ---------- trainers ----------
export interface MathRound { id: string; day: DayKey; topics: string[]; seconds: number; correct: number; attempted: number; created_at: string }
export interface MapRound { id: string; day: DayKey; region: string; mode: string; total: number; first_try: number; seconds: number; misses: Record<string, number>; created_at: string }

export async function loadMathRounds(): Promise<MathRound[]> {
  const { data, error } = await db().from('math_rounds').select('id, day, topics, seconds, correct, attempted, created_at').order('created_at', { ascending: false }).limit(200);
  fail(error);
  return data as MathRound[];
}
export async function saveMathRound(r: Omit<MathRound, 'id' | 'created_at'>) {
  const { error } = await db().from('math_rounds').insert(r);
  fail(error);
}
export async function loadMapRounds(): Promise<MapRound[]> {
  const { data, error } = await db().from('map_rounds').select('id, day, region, mode, total, first_try, seconds, misses, created_at').order('created_at', { ascending: false }).limit(200);
  fail(error);
  return data as MapRound[];
}
export async function saveMapRound(r: Omit<MapRound, 'id' | 'created_at'>) {
  const { error } = await db().from('map_rounds').insert(r);
  fail(error);
}

// ---------- piano ----------
export interface Piece {
  id: string; title: string; composer: string; catalogue: string | null; status: 'wishlist' | 'learning' | 'polishing' | 'repertoire';
  henle_level: number | null; henle_source: string | null; abrsm_grade: number | null; abrsm_source: string | null;
  rcm_level: string | null; rcm_source: string | null; imslp_url: string | null; note: string | null; fsrs: unknown; due: string | null;
}
export interface PianoSession { id: string; day: DayKey; minutes: number; focus: string[]; note: string | null }
export interface PianoRating { day: DayKey; skill: string; rating: number }

export async function loadPiano() {
  const [p, s, r] = await Promise.all([
    db().from('pieces').select('*').order('composer').order('title'),
    db().from('piano_sessions').select('id, day, minutes, focus, note').order('day', { ascending: false }).limit(400),
    db().from('piano_ratings').select('day, skill, rating').order('day'),
  ]);
  fail(p.error); fail(s.error); fail(r.error);
  return { pieces: p.data as Piece[], sessions: s.data as PianoSession[], ratings: r.data as PianoRating[] };
}
export async function savePiece(p: Partial<Piece>): Promise<Piece> {
  const q = p.id ? db().from('pieces').update(p).eq('id', p.id) : db().from('pieces').insert(p);
  const { data, error } = await q.select('*').single();
  fail(error);
  return data as Piece;
}
export async function deletePiece(id: string) { const { error } = await db().from('pieces').delete().eq('id', id); fail(error); }
export async function addPianoSession(s: Omit<PianoSession, 'id'>): Promise<PianoSession> {
  const { data, error } = await db().from('piano_sessions').insert(s).select('id, day, minutes, focus, note').single();
  fail(error);
  return data as PianoSession;
}
export async function saveRatings(rows: PianoRating[]) {
  const { error } = await db().from('piano_ratings').upsert(rows, { onConflict: 'user_id,day,skill' });
  fail(error);
}

// ---------- Italian ----------
export interface Vocab { id: string; word: string; meaning: string | null; meaning_source: string | null; context: string | null; work: string | null; fsrs: unknown; due: string; created_at: string }
export interface Reading { work: string; chapter: number; finished_on: string | null }

export async function loadVocab(): Promise<Vocab[]> {
  const { data, error } = await db().from('vocab').select('*').order('due');
  fail(error);
  return data as Vocab[];
}
export async function saveVocab(v: Partial<Vocab>): Promise<Vocab> {
  const q = v.id ? db().from('vocab').update(v).eq('id', v.id) : db().from('vocab').upsert(v, { onConflict: 'user_id,word' });
  const { data, error } = await q.select('*').single();
  fail(error);
  return data as Vocab;
}
export async function deleteVocab(id: string) { const { error } = await db().from('vocab').delete().eq('id', id); fail(error); }
export async function loadReading(): Promise<Reading[]> {
  const { data, error } = await db().from('reading').select('work, chapter, finished_on');
  fail(error);
  return data as Reading[];
}
export async function markRead(work: string, chapter: number, day: DayKey) {
  const { error } = await db().from('reading').upsert({ work, chapter, finished_on: day, updated_at: new Date().toISOString() }, { onConflict: 'user_id,work,chapter' });
  fail(error);
}
export async function translate(text: string): Promise<{ translation: string; provider: string }> {
  const { data, error } = await db().functions.invoke('translate', { body: { text } });
  if (error) {
    let msg = error.message;
    try { msg = (await (error as { context?: Response }).context?.json())?.error ?? msg; } catch { /* keep */ }
    throw new Error(msg);
  }
  return data;
}

/** Wiktionary (CC BY-SA): Italian definitions of a word, straight from the public REST API. */
export async function wiktionary(word: string): Promise<{ pos: string; defs: string[] }[] | null> {
  const r = await fetch(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Wiktionary answered ${r.status}`);
  const j = await r.json();
  // DOMParser never runs scripts or loads images, so the HTML from Wiktionary is only read as text.
  const strip = (h: string) => (new DOMParser().parseFromString(h, 'text/html').body.textContent ?? '').trim();
  return (j.it ?? []).map((e: { partOfSpeech: string; definitions: { definition: string }[] }) => ({
    pos: e.partOfSpeech, defs: e.definitions.map((d) => strip(d.definition)).filter(Boolean).slice(0, 4),
  }));
}

// ---------- widgets and Codeforces ----------
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
/** Creates a new widget link. The token is shown once; only its SHA-256 is stored. */
export async function newWidgetToken(): Promise<string> {
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const token = btoa(String.fromCharCode(...raw)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const hash = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  const uid = (await db().auth.getUser()).data.user!.id;
  const { error } = await db().from('widget_tokens').upsert({ user_id: uid, token_hash: hash }, { onConflict: 'user_id' });
  fail(error);
  return token;
}
export async function hasWidgetToken() {
  const { data, error } = await db().from('widget_tokens').select('created_at').maybeSingle();
  fail(error);
  return data?.created_at as string | undefined;
}
export async function revokeWidgetToken() {
  const { error } = await db().from('widget_tokens').delete().not('user_id', 'is', null);
  fail(error);
}
export const widgetUrl = (token: string) => `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/widget?t=${token}`;

export interface CfSolved { problem: string; name: string | null; rating: number | null; solved_at: string }
export async function loadCf(): Promise<CfSolved[]> {
  const { data, error } = await db().from('cf_solved').select('problem, name, rating, solved_at').order('solved_at');
  fail(error);
  return data as CfSolved[];
}
export async function syncCodeforces(): Promise<number> {
  const { data, error } = await db().functions.invoke('codeforces', { body: {} });
  if (error) {
    let msg = error.message;
    try { msg = (await (error as { context?: Response }).context?.json())?.error ?? msg; } catch { /* keep */ }
    throw new Error(msg);
  }
  return data.solved;
}
