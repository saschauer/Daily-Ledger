// Edge Function "codeforces": fetches the signed-in user's accepted submissions
// from the official Codeforces API (user.status) and stores solved problems.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: me } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, ''));
  if (!me?.user) return reply(401, { error: 'Not signed in' });
  const { data: s } = await db.from('settings').select('codeforces_handle').eq('user_id', me.user.id).single();
  const handle = s?.codeforces_handle;
  if (!handle) return reply(400, { error: 'Set your Codeforces handle in Settings first.' });

  const r = await fetch(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=10000`);
  const j = await r.json().catch(() => null);
  if (!j || j.status !== 'OK') return reply(502, { error: `Codeforces: ${j?.comment ?? r.status}` });

  const solved = new Map<string, { problem: string; name: string | null; rating: number | null; solved_at: string }>();
  for (const sub of j.result) {
    if (sub.verdict !== 'OK' || !sub.problem?.contestId) continue;
    const key = `${sub.problem.contestId}${sub.problem.index}`;
    const at = new Date(sub.creationTimeSeconds * 1000).toISOString();
    const prev = solved.get(key);
    if (!prev || at < prev.solved_at) solved.set(key, { problem: key, name: sub.problem.name ?? null, rating: sub.problem.rating ?? null, solved_at: at });
  }
  const rows = [...solved.values()].map((x) => ({ ...x, user_id: me.user.id }));
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from('cf_solved').upsert(rows.slice(i, i + 500), { onConflict: 'user_id,problem' });
    if (error) return reply(500, { error: error.message });
  }
  await db.from('settings').update({ codeforces_synced_at: new Date().toISOString() }).eq('user_id', me.user.id);
  return reply(200, { solved: rows.length });
});
