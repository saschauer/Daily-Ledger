// Downloads every work in works.json from two independent sources, compares each
// chapter and writes public/library/. Runs in GitHub Actions (.github/workflows/library.yml);
// the sandbox used for development cannot reach the sources.
//
// Source A (sources[0]) defines the chapters. Each chapter of A is normalised and must
// occur, character for character, in the normalised full text of source B (sources[1]).
// Only those chapters are published. Everything else goes to report.json with the first
// differing position and context from both sources.
//
// Exit code 1 if a chapter that is already published would get a different SHA-256 or can
// no longer be verified (a source changed). Download failures keep the published files as
// they are and are listed as warnings.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import {
  NORMALISATION_VERSION, cleanGutenberg, compareChapter, dehyphenate, gulpease, gutenbergUrls, normalise, paragraphs,
  sha256, splitChapters, stripGutenberg, stripLeadingHeadings, wikisourceHtmlToText, wikisourceSubpages,
} from './lib.mjs';

const root = new URL('../../public/library/', import.meta.url);
const { works, skipDefault } = JSON.parse(readFileSync(new URL('./works.json', import.meta.url)));
const only = (process.env.LIBRARY_ONLY ?? '').split(',').map((s) => s.trim()).filter(Boolean);
if (!only.length) only.push(...works.map((w) => w.id));
const UA = 'DailyLedger-library/2.0 (personal reading site; https://github.com/saschauer/Daily-Ledger)';
const MIN_CHARS = 150; // shorter pieces are too small to verify meaningfully
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchRaw(url, { latin1 = false, tries = 5 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
      if (r.ok) {
        const buf = new Uint8Array(await r.arrayBuffer());
        return new TextDecoder(latin1 ? 'latin1' : 'utf-8').decode(buf);
      }
      last = `HTTP ${r.status}`;
      if (r.status === 404) break;
      if (r.status === 429 || r.status === 503) { // rate limited: honour Retry-After (at least 15 s)
        await sleep(Math.max(15, Number(r.headers.get('retry-after')) || 0) * 1000);
        continue;
      }
    } catch (e) { last = e.message; }
    await sleep(2000 * (i + 1));
  }
  throw new Error(`${last} for ${url}`);
}

// ---- source loaders: each returns { url, page, chapters: [{ heading, body }] | null, whole: string } ----

async function loadGutenberg(s) {
  const errors = [];
  for (const { url, latin1 } of gutenbergUrls(s.id)) {
    try {
      const raw = await fetchRaw(url, { latin1, tries: 2 });
      if (!/PROJECT GUTENBERG/i.test(raw)) { errors.push(`${url}: not a Gutenberg text`); continue; }
      console.log(`  gutenberg #${s.id}: downloaded ${url} (${raw.length} chars${latin1 ? ', latin-1' : ''})`);
      const text = cleanGutenberg(stripGutenberg(raw));
      return { url, page: `https://www.gutenberg.org/ebooks/${s.id}`, whole: text, chapters: s.split ? splitChapters(text, s.split) : null };
    } catch (e) { errors.push(e.message); }
  }
  throw new Error(`gutenberg #${s.id}: every URL failed: ${errors.join(' | ')}`);
}

const wsApi = (params) => `https://it.wikisource.org/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;
const wsPage = (title) => `https://it.wikisource.org/wiki/${encodeURIComponent(title.replace(/ /g, '_')).replace(/%2F/g, '/')}`;

async function wsParse(title) {
  const j = JSON.parse(await fetchRaw(wsApi({ action: 'parse', page: title, prop: 'text', redirects: '1', disableeditsection: '1' })));
  if (j.error) {
    let hint = '';
    try {
      const s = JSON.parse(await fetchRaw(wsApi({ action: 'query', list: 'search', srsearch: title, srnamespace: '0', srlimit: '8' })));
      hint = ' — search: ' + s.query.search.map((x) => x.title).join(' | ');
    } catch { /* hint is optional */ }
    throw new Error(`wikisource "${title}": ${j.error.code}${hint}`);
  }
  return { title: j.parse.title, html: j.parse.text };
}

async function loadWikisource(s) {
  const main = await wsParse(s.page);
  const header = main.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300);
  console.log(`  wikisource "${main.title}": ${header}`);
  const skip = new RegExp(s.skip ?? skipDefault, 'i');
  const all = s.split === 'none' ? [] : wikisourceSubpages(main.html, main.title).filter((t) => !skip.test(t.slice(main.title.length + 1).split('/').pop()));
  // keep leaves only: if both "Work/Part 1" and "Work/Part 1/Cap. I" are linked, the part page is an index
  const subs = all.filter((t) => !all.some((u) => u.startsWith(t + '/')));
  if (!subs.length) {
    const text = wikisourceHtmlToText(main.html);
    return { url: wsPage(main.title), page: wsPage(main.title), whole: text, chapters: [{ heading: main.title, body: text, page: wsPage(main.title) }] };
  }
  console.log(`  wikisource: ${subs.length} subpages: ${subs.slice(0, 3).join(' | ')} … ${subs.slice(-2).join(' | ')}`);
  const chapters = [];
  for (const t of subs) {
    await sleep(300);
    const p = await wsParse(t);
    const nested = s.nested ? wikisourceSubpages(p.html, p.title).filter((x) => !skip.test(x.slice(p.title.length + 1).split('/').pop())) : [];
    if (nested.length) {
      for (const n of nested) {
        await sleep(300);
        const q = await wsParse(n);
        chapters.push({ heading: q.title.slice(main.title.length + 1), body: wikisourceHtmlToText(q.html), page: wsPage(q.title) });
      }
    } else {
      chapters.push({ heading: p.title.slice(main.title.length + 1), body: wikisourceHtmlToText(p.html), page: wsPage(p.title) });
    }
  }
  return { url: wsPage(main.title), page: wsPage(main.title), whole: chapters.map((c) => c.body).join('\n\n'), chapters };
}

async function loadArchive(s) {
  const url = `https://archive.org/download/${s.id}/${s.id}_djvu.txt`;
  const text = dehyphenate(await fetchRaw(url));
  console.log(`  archive.org ${s.id}: downloaded ${url} (${text.length} chars)`);
  return { url, page: `https://archive.org/details/${s.id}`, whole: text, chapters: s.split ? splitChapters(text, s.split) : null };
}

const loaders = { gutenberg: loadGutenberg, wikisource: loadWikisource, archive: loadArchive };
const describe = (s) => s.name ?? ({ gutenberg: `Project Gutenberg #${s.id}`, wikisource: `Wikisource: ${s.page}`, archive: `Internet Archive: ${s.id}` })[s.type];

// ---- main ----

const prevIndex = existsSync(new URL('index.json', root)) ? JSON.parse(readFileSync(new URL('index.json', root))) : { works: [] };
const prevById = Object.fromEntries((prevIndex.works ?? []).map((w) => [w.id, w]));
const index = [], report = [], failures = [], warnings = [];
const rebaseline = (prevIndex.normalisation ?? 1) !== NORMALISATION_VERSION && (prevIndex.works ?? []).length > 0;
if (rebaseline) console.log(`Normalisation changed (v${prevIndex.normalisation ?? 1} → v${NORMALISATION_VERSION}): published hashes are re-baselined in this run.`);

for (const w of works) {
  if (!only.includes(w.id)) { if (prevById[w.id]) index.push(prevById[w.id]); continue; }
  console.log(`\n== ${w.id}: ${w.title} (${w.author})`);
  let a, b;
  try {
    [a, b] = await Promise.all(w.sources.map((s) => loaders[s.type](s)));
  } catch (e) {
    console.log(`  ! ${e.message}`);
    warnings.push(`${w.id}: ${e.message}`);
    report.push({ work: w.id, status: 'download-failed', error: e.message });
    if (prevById[w.id]) index.push(prevById[w.id]);
    continue;
  }
  const chapters = a.chapters ?? [{ heading: w.title, body: a.whole }];
  const drop = w.sources[0].dropLines ? new RegExp(w.sources[0].dropLines, 'gim') : null;
  const hb = normalise(b.whole);
  const entry = {
    id: w.id, title: w.title, author: w.author, died: w.died,
    ...(w.translator ? { translator: w.translator, translatorDied: w.translatorDied } : {}),
    sources: w.sources.map((s, i) => ({ name: describe(s), page: [a, b][i].page, url: [a, b][i].url })),
    chapters: [],
  };
  mkdirSync(new URL(`${w.id}/`, root), { recursive: true });
  const prevCh = Object.fromEntries((prevById[w.id]?.chapters ?? []).map((c) => [c.n, c]));
  let matched = 0;
  for (let i = 0; i < chapters.length; i++) {
    const n = i + 1, c = chapters[i];
    const body = stripLeadingHeadings(drop ? c.body.replace(drop, '') : c.body);
    const na = normalise(body);
    const base = { work: w.id, chapter: n, heading: c.heading, ...(c.page ? { page: c.page } : {}) };
    if (na.length < MIN_CHARS) { report.push({ ...base, status: 'too-short', length: na.length }); continue; }
    const cmp = compareChapter(na, hb);
    if (!cmp.match) {
      report.push({ ...base, status: 'mismatch', position: cmp.position, length: na.length, contextA: cmp.a, contextB: cmp.b, ...(cmp.note ? { note: cmp.note } : {}) });
      console.log(`  ✗ ${n} ${c.heading}: differs at ${cmp.position}/${na.length}\n      A: ${JSON.stringify(cmp.a)}\n      B: ${JSON.stringify(cmp.b)}`);
      if (prevCh[n] && !rebaseline) { failures.push(`${w.id} ${n}: was published (sha ${prevCh[n].sha256.slice(0, 12)}) but no longer matches`); entry.chapters.push(prevCh[n]); }
      continue;
    }
    const paras = paragraphs(body);
    const text = paras.join('\n');
    const ch = { n, heading: c.heading, sha256: sha256(na), gulpease: gulpease(text), words: (text.match(/[\p{L}']+/gu) ?? []).length };
    if (!rebaseline && prevCh[n] && prevCh[n].sha256 !== ch.sha256) {
      failures.push(`${w.id} ${n}: SHA-256 changed ${prevCh[n].sha256.slice(0, 12)} → ${ch.sha256.slice(0, 12)}`);
      entry.chapters.push(prevCh[n]);
      continue;
    }
    writeFileSync(new URL(`${w.id}/${n}.json`, root), JSON.stringify({ ...ch, work: w.id, title: w.title, author: w.author, source: c.page ?? a.page, paragraphs: paras }));
    entry.chapters.push(ch);
    matched++;
    report.push({ ...base, status: 'match', sha256: ch.sha256 });
  }
  console.log(`  → ${matched}/${chapters.length} chapters match`);
  const words = entry.chapters.reduce((s, c) => s + c.words, 0);
  entry.words = words;
  entry.gulpease = words ? Math.round(entry.chapters.reduce((s, c) => s + (c.gulpease ?? 0) * c.words, 0) / words) : null;
  if (entry.chapters.length) index.push(entry);
  // remove chapter files that are no longer verified (only possible after a reviewed re-baseline)
  const keep = new Set(entry.chapters.map((c) => `${c.n}.json`));
  for (const f of readdirSync(new URL(`${w.id}/`, root))) if (!keep.has(f)) { rmSync(new URL(`${w.id}/${f}`, root)); console.log(`  removed unverified ${w.id}/${f}`); }
  if (!entry.chapters.length) rmSync(new URL(`${w.id}/`, root), { recursive: true });
}

// easiest (highest Gulpease) first
index.sort((x, y) => (y.gulpease ?? 0) - (x.gulpease ?? 0));
// keep the old timestamp when nothing else changed, so a quiet weekly run makes no commit
function writeStamped(name, data) {
  const file = new URL(name, root);
  const prev = existsSync(file) ? JSON.parse(readFileSync(file)) : null;
  const same = prev && JSON.stringify({ ...prev, generated: null }) === JSON.stringify({ generated: null, ...data });
  writeFileSync(file, JSON.stringify({ generated: same ? prev.generated : new Date().toISOString(), ...data }, null, 1));
}
writeStamped('index.json', { normalisation: NORMALISATION_VERSION, works: index });
writeStamped('report.json', { failures, warnings, chapters: report });

const counts = {};
for (const r of report) (counts[r.work] ??= {})[r.status] = ((counts[r.work] ??= {})[r.status] ?? 0) + 1;
console.log('\nSummary per work:');
console.table(counts);
if (warnings.length) console.log('Warnings:\n  ' + warnings.join('\n  '));
if (failures.length) {
  console.error('\nFAILED: already published chapters changed:\n  ' + failures.join('\n  '));
  process.exit(1);
}
