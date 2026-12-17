/**
 * IMSLP parsing helpers (pure functions, no network).
 *
 * IMSLP is a MediaWiki site. A work page is titled "Work (Surname, First names)"
 * and its wikitext is one big template call `{{#fte:imslppage ... }}`. After the
 * marker `*****WORK INFO*****` come parameters like `|Opus/Catalogue Number=Op.27`.
 * We read only the parameters that are present and never fill in a missing one.
 *
 * This file is copied verbatim to supabase/functions/imslp/parse.ts (the Edge
 * Function runs on Deno and cannot import from src/). A unit test checks the copies match.
 */

export interface ImslpHit { title: string; work: string; composer: string | null; url: string }

export interface ImslpWork {
  title: string;               // page title, e.g. "Liebesträume, S.541 (Liszt, Franz)"
  url: string;                 // https://imslp.org/wiki/…  (stored as the source)
  composer?: string;           // from the page title, "Franz Liszt"
  workTitle?: string;          // |Work Title=
  alternativeTitle?: string;   // |Alternative Title=
  catalogue?: string;          // |Opus/Catalogue Number=
  key?: string;                // |Key=  (IMSLP {{Key|..}} template: lowercase = minor, uppercase = major)
  composed?: string;           // |Year/Date of Composition=
  firstPublished?: string;     // |Year of First Publication=
  instrumentation?: string;    // |Instrumentation=
  style?: string;              // |Piece Style=
  movementsHeader?: string;    // |Movements Header=
  movements?: string[];        // '#' list lines of |Number of Movements/Sections=
}

const BASE = 'https://imslp.org/wiki/';

/** Page title → wiki URL. Spaces become underscores; commas, colons and brackets stay readable. */
export function pageUrl(title: string): string {
  const t = encodeURIComponent(title.trim().replace(/ /g, '_'))
    .replace(/%2C/g, ',').replace(/%3A/g, ':').replace(/%28/g, '(').replace(/%29/g, ')');
  return BASE + t;
}

/** "Liebesträume, S.541 (Liszt, Franz)" → work "Liebesträume, S.541", composer "Franz Liszt". */
export function splitTitle(title: string): { work: string; composer: string | null } {
  const m = /^(.*\S)\s*\(([^()]+)\)\s*$/.exec(title.trim());
  if (!m) return { work: title.trim(), composer: null };
  const inner = m[2].trim();
  const comma = inner.indexOf(',');
  if (comma < 0) return { work: m[1], composer: null }; // not "Surname, First" → not a composer bracket
  const surname = inner.slice(0, comma).trim();
  const first = inner.slice(comma + 1).trim();
  return { work: m[1], composer: first ? `${first} ${surname}` : surname };
}

/** Is this page title shaped like an IMSLP work page? (People and categories are not.) */
export function isWorkTitle(title: string): boolean {
  return !/^[A-Za-z]+:/.test(title) && splitTitle(title).composer !== null;
}

/** Search API response (list=search) → work hits. */
export function parseSearch(json: unknown): ImslpHit[] {
  const list = (json as { query?: { search?: { title?: string }[] } })?.query?.search ?? [];
  const seen = new Set<string>();
  const out: ImslpHit[] = [];
  for (const r of list) {
    const t = r?.title;
    if (typeof t !== 'string' || seen.has(t) || !isWorkTitle(t)) continue;
    seen.add(t);
    const { work, composer } = splitTitle(t);
    out.push({ title: t, work, composer, url: pageUrl(t) });
  }
  return out;
}

/** Revisions API response → { title, wikitext } of the first page (follows the shapes old and new MediaWiki use). */
export function extractWikitext(json: unknown): { title: string; wikitext: string } | null {
  const pages = (json as { query?: { pages?: Record<string, unknown> | unknown[] } })?.query?.pages;
  if (!pages) return null;
  const first = (Array.isArray(pages) ? pages[0] : Object.values(pages)[0]) as
    { title?: string; missing?: unknown; revisions?: Record<string, unknown>[] } | undefined;
  if (!first || first.missing !== undefined || !first.revisions?.length) return null;
  const rev = first.revisions[0] as { slots?: { main?: Record<string, unknown> }; content?: unknown; '*'?: unknown };
  const text = rev.slots?.main?.['*'] ?? rev.slots?.main?.content ?? rev['*'] ?? rev.content;
  return typeof text === 'string' && typeof first.title === 'string' ? { title: first.title, wikitext: text } : null;
}

/**
 * Splits the WORK INFO part of the page template into `name → raw value`.
 * Splits on '|' only at nesting depth 0, so `{{Key|a}}` and `[[a|b]]` stay intact,
 * and stops at the '}}' that closes the page template.
 */
export function workInfoParams(wikitext: string): Map<string, string> {
  const out = new Map<string, string>();
  const start = wikitext.indexOf('*****WORK INFO*****');
  if (start < 0) return out;
  const text = wikitext.slice(start);
  let depth = 0; let cur = ''; const parts: string[] = [];
  for (let i = 0; i < text.length; i++) {
    const two = text.slice(i, i + 2);
    if (two === '{{' || two === '[[') { depth++; cur += two; i++; continue; }
    if (two === '}}' || two === ']]') {
      if (depth === 0) break;            // end of the page template
      depth--; cur += two; i++; continue;
    }
    if (text[i] === '|' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += text[i];
  }
  parts.push(cur);
  for (const p of parts.slice(1)) {      // parts[0] is the marker itself
    const eq = p.indexOf('=');
    if (eq < 0) continue;
    const name = p.slice(0, eq).trim();
    if (name && !name.startsWith('*')) out.set(name, p.slice(eq + 1));
  }
  return out;
}

const ACC: Record<string, string> = { '#': '♯', b: '♭', s: '♯', f: '♭' };

/** Argument of IMSLP's key template → key name. "a" → "A minor", "Db" → "D♭ major", "c#" → "C♯ minor". */
export function keyName(arg: string): string | null {
  const m = /^\s*([A-Ga-g])(#|b)?\s*$/.exec(arg);
  if (!m) return null;
  const minor = m[1] === m[1].toLowerCase();
  return `${m[1].toUpperCase()}${m[2] ? ACC[m[2]] : ''} ${minor ? 'minor' : 'major'}`;
}

/** Wiki markup → plain text. Unknown templates are dropped, never guessed. */
export function cleanValue(raw: string): string {
  let s = raw;
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/\{\{\s*(?:Key|K)\s*\|\s*([^}|]+?)\s*\}\}/g, (_, a: string) => keyName(a) ?? '');
  for (let i = 0; i < 5 && /\{\{[^{}]*\}\}/.test(s); i++) s = s.replace(/\{\{[^{}]*\}\}/g, '');
  s = s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1');               // [[target|text]] → text
  s = s.replace(/\[https?:\/\/\S+\s+([^\]]+)\]/g, '$1');                  // [url text] → text
  s = s.replace(/<br\s*\/?>/gi, '; ').replace(/<[^>]+>/g, '');
  s = s.replace(/'''?/g, '').replace(/&nbsp;/g, ' ');
  return s.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}

/** First four-digit year in a date text ("1847-49 ca." → 1847), or null. */
export function firstYear(text: string | null | undefined): number | null {
  const m = /\b(1[0-9]{3}|20[0-9]{2})\b/.exec(text ?? '');
  return m ? Number(m[1]) : null;
}

/** Page title + wikitext → the work fields that are actually present. */
export function parseWork(title: string, wikitext: string): ImslpWork {
  const p = workInfoParams(wikitext);
  const w: ImslpWork = { title, url: pageUrl(title) };
  const { composer } = splitTitle(title);
  if (composer) w.composer = composer;
  const one = (name: string) => { const v = p.get(name); if (v === undefined) return undefined; const c = cleanValue(v).replace(/\n/g, ' ').trim(); return c || undefined; };
  const set = <K extends keyof ImslpWork>(k: K, v: ImslpWork[K] | undefined) => { if (v !== undefined) w[k] = v; };
  set('workTitle', one('Work Title'));
  set('alternativeTitle', one('Alternative Title'));
  set('catalogue', one('Opus/Catalogue Number'));
  set('key', one('Key'));
  set('composed', one('Year/Date of Composition'));
  set('firstPublished', one('Year of First Publication'));
  set('instrumentation', one('Instrumentation'));
  set('style', one('Piece Style'));
  set('movementsHeader', one('Movements Header'));
  const mv = p.get('Number of Movements/Sections');
  if (mv !== undefined) {
    const lines = cleanValue(mv).split('\n');
    const items = lines.filter((l) => /^#/.test(l)).map((l) => l.replace(/^#+\s*/, '').trim()).filter(Boolean);
    if (items.length) w.movements = items;
    else if (!w.movementsHeader && lines.join(' ').trim()) w.movementsHeader = lines.join(' ').trim();
  }
  return w;
}

/** The first catalogue number of "S.541 ; LW.A103" → "S.541". */
export function mainCatalogue(c: string | undefined): string | undefined {
  const first = c?.split(/\s*;\s*/)[0]?.trim();
  return first ? first.slice(0, 60) : undefined;
}
