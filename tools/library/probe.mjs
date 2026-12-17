// Diagnostic only (writes nothing): prints raw source data to the Actions log so the
// cleaning rules can be checked against what the sources really send.
// Usage: LIBRARY_PROBE="ws:Page title|gut:12345:search words|gutgrep:12345:regex" node tools/library/probe.mjs
const UA = 'DailyLedger-library/2.0 (personal reading site; https://github.com/saschauer/Daily-Ledger)';
const get = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': UA } }); return r.text(); };
for (const item of (process.env.LIBRARY_PROBE ?? '').split('|').filter(Boolean)) {
  const [kind, a, ...rest] = item.split(':');
  const b = rest.length ? rest.join(':') : undefined;
  console.log(`\n######## ${item}`);
  if (kind === 'ws') {
    const u = `https://it.wikisource.org/w/api.php?${new URLSearchParams({ action: 'parse', page: a, prop: 'text', format: 'json', formatversion: '2', redirects: '1', disableeditsection: '1' })}`;
    const j = JSON.parse(await get(u));
    const html = j.parse?.text ?? JSON.stringify(j.error);
    const classes = {};
    for (const m of html.matchAll(/<(\w+)[^>]*class="([^"]*)"/g)) classes[`${m[1]}.${m[2]}`] = (classes[`${m[1]}.${m[2]}`] ?? 0) + 1;
    console.log('classes:', JSON.stringify(classes));
    const clean = html.replace(/<style[\s\S]*?<\/style>/g, '');
    const at = clean.indexOf('prp-pages-output');
    const body = at > 0 ? clean.slice(at - 20) : clean.replace(/<(?!a )[^>]*>/g, '');
    console.log(body.slice(0, Number(b ?? 6000)));
  } else if (kind === 'wssearch') {
    const u = `https://it.wikisource.org/w/api.php?${new URLSearchParams({ action: 'query', list: 'search', srsearch: a, srnamespace: '0', srlimit: '6', format: 'json', formatversion: '2' })}`;
    const j = JSON.parse(await get(u));
    console.log((j.query?.search ?? []).map((x) => x.title).join(' | '));
  } else if (kind === 'gut') {
    const t = await get(`https://www.gutenberg.org/ebooks/${a}.txt.utf-8`);
    const s = t.search(/\*\*\*\s*START OF/);
    console.log(t.slice(s, s + Number(b ?? 3000)));
  } else if (kind === 'gutgrep') {
    const t = await get(`https://www.gutenberg.org/ebooks/${a}.txt.utf-8`);
    const re = new RegExp(b, 'g');
    for (const m of [...t.matchAll(re)].slice(0, 5)) console.log('---\n' + t.slice(Math.max(0, m.index - 300), m.index + 500));
  }
}
