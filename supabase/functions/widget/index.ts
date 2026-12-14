// Edge Function "widget": today's core progress and the all-core streak for the
// iPhone widget (Scriptable). Called with ?t=<token> — no login, so it must be
// deployed with JWT verification off. Returns only these numbers.
// The streak rule mirrors src/lib/streaks.ts (allCoreStreak): rest days pause,
// an unfinished today does not break the streak.
import { createClient } from 'npm:@supabase/supabase-js@2';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const sha256 = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

function ledgerDay(at: Date, tz: string, startHour: number) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(at).map((x) => [x.type, x.value]));
  const day = `${p.year}-${p.month}-${p.day}`;
  return Number(p.hour) < startHour ? addDays(day, -1) : day;
}
function addDays(day: string, n: number) { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
const weekday = (day: string) => ((new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1;

Deno.serve(async (req) => {
  const t = new URL(req.url).searchParams.get('t') ?? '';
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(t)) return json(400, { error: 'missing token' });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: tok } = await db.from('widget_tokens').select('user_id').eq('token_hash', await sha256(t)).maybeSingle();
  if (!tok) return json(404, { error: 'unknown token' });
  const uid = tok.user_id;
  const { data: s } = await db.from('settings').select('timezone, day_start_hour').eq('user_id', uid).single();
  const today = ledgerDay(new Date(), s?.timezone ?? 'Europe/Vienna', s?.day_start_hour ?? 4);
  const since = addDays(today, -400);
  const [{ data: tasks }, { data: comps }, { data: rests }] = await Promise.all([
    db.from('tasks').select('id, name, weekdays, tier').eq('user_id', uid).eq('archived', false).eq('tier', 'core'),
    db.from('completions').select('task_id, day').eq('user_id', uid).gte('day', since),
    db.from('rest_days').select('day').eq('user_id', uid).gte('day', since),
  ]);
  const done = new Set((comps ?? []).map((c) => `${c.task_id}|${c.day}`));
  const rest = new Set((rests ?? []).map((r) => r.day));
  const core = tasks ?? [];
  const scheduled = (day: string) => core.filter((x) => x.weekdays.includes(weekday(day)));
  const allDone = (day: string) => scheduled(day).every((x) => done.has(`${x.id}|${day}`));

  let streak = 0;
  for (let d = today, i = 0; i < 400; i++, d = addDays(d, -1)) {
    if (rest.has(d) || scheduled(d).length === 0) continue;
    if (allDone(d)) { streak++; continue; }
    if (d === today) continue;          // today is not over yet
    break;
  }
  const todays = scheduled(today);
  return json(200, {
    day: today, rest: rest.has(today), streak,
    core: { done: todays.filter((x) => done.has(`${x.id}|${today}`)).length, total: todays.length },
    tasks: todays.map((x) => ({ name: x.name, done: done.has(`${x.id}|${today}`) })),
  });
});
