// Edge Function "latest": opens the newest issue of a newsletter whose address
// changes every day. Only sources in the list below are allowed (no open redirect).
// Called from a normal link, so it runs without a login (verify_jwt = false).
const SOURCES: Record<string, { archive: string; base: string; pattern: RegExp }> = {
  // The archive page lists issues newest first, as /issues/<slug>.
  morningbrew: { archive: 'https://www.morningbrew.com/archive', base: 'https://www.morningbrew.com', pattern: /href="(\/issues\/[a-z0-9-]+)"/i },
};
const cache = new Map<string, { url: string; at: number }>();

Deno.serve(async (req) => {
  const src = new URL(req.url).searchParams.get('src') ?? '';
  const s = SOURCES[src];
  if (!s) return new Response('Unknown source', { status: 400 });
  const hit = cache.get(src);
  let target = hit && Date.now() - hit.at < 30 * 60 * 1000 ? hit.url : null;
  if (!target) {
    try {
      const html = await (await fetch(s.archive, { headers: { 'User-Agent': 'DailyLedger/1.0 (+https://ledger.saschauer.com)' } })).text();
      const m = html.match(s.pattern);
      if (m) { target = s.base + m[1]; cache.set(src, { url: target, at: Date.now() }); }
    } catch { /* fall back to the archive */ }
  }
  return Response.redirect(target ?? s.archive, 302);
});
