// Edge Function "translate": Italian → English with DeepL API Free.
// Needs the secret DEEPL_API_KEY (Supabase → Edge Functions → Secrets). Without it, answers 501.
// Only signed-in users may call it; text is limited to 1,500 characters per call.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const key = Deno.env.get('DEEPL_API_KEY');
  if (!key) return reply(501, { error: 'Translation is not set up yet (DEEPL_API_KEY missing).' });
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await sb.auth.getUser((req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, ''));
  if (error || !data.user) return reply(401, { error: 'Not signed in' });
  let text = '';
  try { text = String((await req.json()).text ?? ''); } catch { return reply(400, { error: 'Bad request' }); }
  if (!text.trim() || text.length > 1500) return reply(400, { error: 'Text must be 1–1500 characters' });
  const r = await fetch('https://api-free.deepl.com/v2/translate', {
    method: 'POST',
    headers: { Authorization: `DeepL-Auth-Key ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: [text], source_lang: 'IT', target_lang: 'EN-GB' }),
  });
  if (!r.ok) return reply(502, { error: `DeepL answered ${r.status}` });
  const j = await r.json();
  return reply(200, { translation: j.translations?.[0]?.text ?? '', provider: 'DeepL (machine translation)' });
});
