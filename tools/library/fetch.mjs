// Downloads every work from both sources, compares chapter by chapter and writes
// public/library/. Run in GitHub Actions (.github/workflows/library.yml).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gulpease, normalise, paragraphs, sha256, splitChapters, stripGutenberg } from './lib.mjs';

const root = new URL('../../public/library/', import.meta.url);
const { works } = JSON.parse(readFileSync(new URL('./works.json', import.meta.url)));
const get = async (url) => {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': 'DailyLedger-library/1.0 (+https://ledger.saschauer.com)' } });
    if (r.ok) return r.text();
    await new Promise((s) => setTimeout(s, 2000 * (i + 1)));
  }
  throw new Error(`download failed: ${url}`);
};

const index = [], report = [];
for (const w of works) {
  const texts = await Promise.all(w.sources.map(async (s) => splitChapters(stripGutenberg(await get(s.url)), w.chapters)));
  const [a, b] = texts;
  const entry = { id: w.id, title: w.title, author: w.author, died: w.died, sources: w.sources.map(({ name, page }) => ({ name, page })), chapters: [] };
  mkdirSync(new URL(`${w.id}/`, root), { recursive: true });
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const na = a[i] && normalise(a[i].body), nb = b[i] && normalise(b[i].body);
    if (!na || na !== nb) {
      report.push({ work: w.id, chapter: i + 1, heading: a[i]?.heading ?? b[i]?.heading, status: 'mismatch', lengths: [na?.length ?? 0, nb?.length ?? 0] });
      continue;
    }
    const paras = paragraphs(a[i].body);
    const text = paras.join('\n');
    const ch = { n: i + 1, heading: a[i].heading, sha256: sha256(na), gulpease: gulpease(text), words: (text.match(/[\p{L}']+/gu) ?? []).length };
    writeFileSync(new URL(`${w.id}/${i + 1}.json`, root), JSON.stringify({ ...ch, work: w.id, title: w.title, author: w.author, paragraphs: paras }));
    entry.chapters.push(ch);
    report.push({ work: w.id, chapter: i + 1, heading: ch.heading, status: 'match', sha256: ch.sha256 });
  }
  index.push(entry);
}
writeFileSync(new URL('index.json', root), JSON.stringify({ generated: new Date().toISOString(), works: index }, null, 1));
writeFileSync(new URL('report.json', root), JSON.stringify(report, null, 1));
console.log(report.reduce((s, r) => ({ ...s, [r.status]: (s[r.status] ?? 0) + 1 }), {}));
