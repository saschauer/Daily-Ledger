// Edge Function "imslp": looks up piano works on IMSLP (MediaWiki API, https://imslp.org/api.php)
// for the "Add a piece" search. Signed-in users only. Returns only fields found on the work page;
// the page URL is returned as the source of every field.
//   POST { action: 'search', q: string }  → { hits: ImslpHit[] }
//   POST { action: 'work', title: string } → { work: ImslpWork }
import { createClient } from 'npm:@supabase/supabase-js@2';
import { parseSearch, extractWikitext, parseWork } from './parse.ts';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const API = 'https://imslp.org/api.php';
const UA = { 'User-Agent': 'DailyLedger/1.0 (personal practice tracker; metadata lookup)' };

async function call(params: Record<string, string>) {
  const r = await fetch(`${API}?${new URLSearchParams({ format: 'json', ...params })}`, { headers: UA, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`IMSLP answered ${r.status}`);
  return await r.json();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: me } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, ''));
  if (!me?.user) return reply(401, { error: 'Not signed in' });

  const body = await req.json().catch(() => ({}));
  try {
    if (body.action === 'search') {
      const q = String(body.q ?? '').trim().slice(0, 100);
      if (q.length < 2) return reply(400, { error: 'Type at least 2 letters.' });
      const j = await call({ action: 'query', list: 'search', srsearch: q, srnamespace: '0', srlimit: '20' });
      return reply(200, { hits: parseSearch(j).slice(0, 10) });
    }
    if (body.action === 'work') {
      const title = String(body.title ?? '').trim().slice(0, 300);
      if (!title) return reply(400, { error: 'Missing title.' });
      const j = await call({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: title });
      const page = extractWikitext(j);
      if (!page) return reply(404, { error: 'IMSLP has no page with that title.' });
      return reply(200, { work: parseWork(page.title, page.wikitext) });
    }
    return reply(400, { error: 'Unknown action.' });
  } catch (e) {
    return reply(502, { error: `IMSLP: ${(e as Error).message}` });
  }
});
