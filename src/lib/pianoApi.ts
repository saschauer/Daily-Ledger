import { supabase } from './supabase';
import type { DayKey } from './day';
import type { ImslpHit, ImslpWork } from './imslp';

/** All Supabase calls of the Piano area (tables from 20261214235000_piano.sql and 20261215020000_piano_technique.sql). */

export type PieceStatus = 'wishlist' | 'learning' | 'polishing' | 'repertoire';
export interface Piece {
  id: string; title: string; composer: string; catalogue: string | null; status: PieceStatus;
  henle_level: number | null; henle_source: string | null; abrsm_grade: number | null; abrsm_source: string | null;
  rcm_level: string | null; rcm_source: string | null; imslp_url: string | null; note: string | null; fsrs: unknown; due: string | null;
  key: string | null; composed: string | null; meta_source: string | null; created_at?: string;
}
export interface PianoSession { id: string; day: DayKey; minutes: number; focus: string[]; note: string | null }
export interface TechRow { id?: string; technique: string; key: string; variant: string; bpm: number | null; reached_on: DayKey }
export interface Target { id: string; title: string; source_url: string; technique: string | null; hands: 'hs' | 'ht' | null; octaves: number | null; bpm: number | null; due: DayKey | null }
export interface Prefs { weekly_goal_minutes: number | null }
export interface PianoData { pieces: Piece[]; sessions: PianoSession[]; technique: TechRow[]; targets: Target[]; prefs: Prefs }

function db() {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}
const fail = (e: { message: string } | null) => { if (e) throw new Error(e.message); };
const TECH_COLS = 'id, technique, key, variant, bpm, reached_on';
const TARGET_COLS = 'id, title, source_url, technique, hands, octaves, bpm, due';

export async function loadPiano(): Promise<PianoData> {
  const [p, s, t, g, f] = await Promise.all([
    db().from('pieces').select('*').order('composer').order('title'),
    db().from('piano_sessions').select('id, day, minutes, focus, note').order('day', { ascending: false }).limit(400),
    db().from('piano_technique').select(TECH_COLS),
    db().from('piano_targets').select(TARGET_COLS).order('created_at'),
    db().from('piano_prefs').select('weekly_goal_minutes').maybeSingle(),
  ]);
  fail(p.error); fail(s.error); fail(t.error); fail(g.error); fail(f.error);
  return { pieces: p.data as Piece[], sessions: s.data as PianoSession[], technique: t.data as TechRow[], targets: g.data as Target[], prefs: (f.data as Prefs | null) ?? { weekly_goal_minutes: null } };
}

export async function savePiece(p: Partial<Piece>): Promise<Piece> {
  const { id, created_at: _c, ...rest } = p;
  const q = id ? db().from('pieces').update(rest).eq('id', id) : db().from('pieces').insert(rest);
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
export async function deletePianoSession(id: string) { const { error } = await db().from('piano_sessions').delete().eq('id', id); fail(error); }

export async function saveTechnique(r: Omit<TechRow, 'id'>): Promise<TechRow> {
  const { data, error } = await db().from('piano_technique').upsert(r, { onConflict: 'user_id,technique,key,variant' }).select(TECH_COLS).single();
  fail(error);
  return data as TechRow;
}
export async function deleteTechnique(r: Pick<TechRow, 'technique' | 'key' | 'variant'>) {
  const { error } = await db().from('piano_technique').delete().match(r);
  fail(error);
}

export async function saveTarget(t: Partial<Target>): Promise<Target> {
  const { id, ...rest } = t;
  const q = id ? db().from('piano_targets').update(rest).eq('id', id) : db().from('piano_targets').insert(rest);
  const { data, error } = await q.select(TARGET_COLS).single();
  fail(error);
  return data as Target;
}
export async function deleteTarget(id: string) { const { error } = await db().from('piano_targets').delete().eq('id', id); fail(error); }

export async function savePrefs(p: Prefs): Promise<Prefs> {
  // user_id is filled by its column default auth.uid(); the conflict on it turns the insert into an update.
  const { data, error } = await db().from('piano_prefs').upsert({ ...p, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }).select('weekly_goal_minutes').single();
  fail(error);
  return data as Prefs;
}

/** Edge Function "imslp". Errors carry the function's own message when there is one. */
async function imslp<T>(body: Record<string, string>): Promise<T> {
  const { data, error } = await db().functions.invoke('imslp', { body });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const msg = ctx && typeof ctx.json === 'function' ? await ctx.json().then((j: { error?: string }) => j.error).catch(() => null) : null;
    throw new Error(msg ?? error.message);
  }
  return data as T;
}
export async function imslpSearch(q: string): Promise<ImslpHit[]> { return (await imslp<{ hits: ImslpHit[] }>({ action: 'search', q })).hits; }
export async function imslpWork(title: string): Promise<ImslpWork> { return (await imslp<{ work: ImslpWork }>({ action: 'work', title })).work; }

