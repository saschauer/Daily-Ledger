// Edge Function "account": actions that need Supabase's secret key, so they
// cannot run in the browser.
//   { action: "delete_self" }              any signed-in user deletes their own account
//   { action: "ban" | "unban" | "delete", user_id }   admins only
// The secret key (SUPABASE_SERVICE_ROLE_KEY) is provided by Supabase inside
// Edge Functions and never leaves the server.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });

  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  // Who is calling? Checked with the caller's own login token.
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: me, error: meErr } = await admin.auth.getUser(token);
  if (meErr || !me.user) return reply(401, { error: 'Not signed in' });

  let body: { action?: string; user_id?: string };
  try { body = await req.json(); } catch { return reply(400, { error: 'Bad request' }); }

  if (body.action === 'delete_self') {
    const { error } = await admin.auth.admin.deleteUser(me.user.id);
    return error ? reply(500, { error: error.message }) : reply(200, { ok: true });
  }

  if (me.user.app_metadata?.role !== 'admin') return reply(403, { error: 'Admins only' });
  const target = body.user_id;
  if (!target || !/^[0-9a-f-]{36}$/i.test(target)) return reply(400, { error: 'user_id missing' });
  if (target === me.user.id) return reply(400, { error: 'Use your own Settings for your account' });

  const { error } =
    body.action === 'ban' ? await admin.auth.admin.updateUserById(target, { ban_duration: '876000h' }) :
    body.action === 'unban' ? await admin.auth.admin.updateUserById(target, { ban_duration: 'none' }) :
    body.action === 'delete' ? await admin.auth.admin.deleteUser(target) :
    { error: { message: 'Unknown action' } };
  return error ? reply(400, { error: error.message }) : reply(200, { ok: true });
});
