// Pure helpers for the library pipeline (tested in src/lib/library.test.ts).
// Nothing here creates text: every function only removes markup or unifies the
// way the same characters are encoded, so two transcriptions can be compared.
import { createHash } from 'node:crypto';

export const sha256 = (s) => createHash('sha256').update(s).digest('hex');

// ---------------------------------------------------------------------------
// Source-specific cleaning (removes what is not part of the author's text)
// ---------------------------------------------------------------------------

/** Text between Project Gutenberg's START and END markers (or the whole text). */
export function stripGutenberg(t) {
  t = t.replace(/\r\n?/g, '\n').replace(/^﻿/, '');
  const s = t.search(/\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG E-?BOOK[^\n]*\n/i);
  const e = t.search(/\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG E-?BOOK/i);
  const from = s >= 0 ? t.indexOf('\n', s) + 1 : 0;
  return t.slice(from, e >= 0 ? e : undefined);
}

/**
 * Removes Project Gutenberg markup that is not the author's text:
 * [Illustrazione: …] / [Illustration …] notes, footnote markers like [12] or [A],
 * page markers like {12} or [p. 12], and the _underscores_ / =equals= used for italics/bold.
 */
export function cleanGutenberg(t) {
  return t
    .replace(/\[(Illustrazione|Illustration)[^\]]*\]/gi, '')
    .replace(/\[(\d{1,3}|[A-Z])\]/g, '')
    .replace(/\{\d+\}|\[p\.\s*\d+\]|\[Pg\s*\d+\]/gi, '')
    .replace(/_/g, '')
    .replace(/=(\S[^=\n]*?)=/g, '$1');
}

/** Wikisource page marker, e.g. "[p. 12 modifica]" or "[p. xii]". */
const WS_PAGE_MARK = /[ \t]?\[\s*p\.\s*[^\]]{0,20}?(\s+modifica)?\s*\]/gi;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '­', mdash: '—', ndash: '–', hellip: '…', laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Elements dropped from Wikisource HTML with everything inside them (headers, navigation, notes, page numbers, edit links). */
const DROP_TAGS = new Set(['style', 'script', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'sup', 'table', 'noscript', 'link', 'meta', 'figure', 'figcaption', 'audio', 'video', 'form', 'input']);
const DROP_CLASS = /\b(noprint|ws-noexport|ws-summary|reference|references|mw-references-wrap|numeropagina|pagenumber|ws-pagenum|mw-editsection|intestazione|mw-heading|toccolours|navbox|mw-empty-elt|nota|note|mySpan1|imgCaption|newFreedImg|numeroriga|metadata|thumb|thumbcaption)\b/i;
/** Decorative initials (drop caps) are part of the first word, so they must not start a new block. */
const INLINE_CLASS = /\b(dropinitial|capolettera)\b/i;
/** Small capitals are a font, not lower-case text: their content is written in capitals (as printed). */
const SMALLCAPS = (cls, attrs) => /\b(smallcaps|small-caps|sc)\b/i.test(cls) || /font-variant\s*:\s*small-caps/i.test(attrs);
const DROP_ID = /^(intestazione|testo_intestazione|toc|headertemplate|ws-data)/i;
const BLOCK = new Set(['p', 'div', 'br', 'li', 'dd', 'dt', 'tr', 'blockquote', 'center', 'poem', 'ul', 'ol', 'dl', 'section']);
const VOID = new Set(['br', 'img', 'hr', 'wbr', 'link', 'meta', 'input', 'source']);

/**
 * Plain text from the HTML that the MediaWiki parse API returns for a Wikisource page.
 * Paragraph-like blocks become blank-line separated; <br> (verse lines) becomes a newline.
 * Headers, navigation, footnotes and page markers are removed (see DROP_* above).
 */
export function wikisourceHtmlToText(html) {
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>|([^<]+)/g;
  let out = '', skip = 0;
  const stack = [];
  for (const m of html.matchAll(re)) {
    if (m[0].startsWith('<!--')) continue;
    if (m[5] !== undefined) { if (!skip) out += stack.some((e) => e.caps) ? decodeEntities(m[5]).toUpperCase() : m[5]; continue; }
    const close = m[1] === '/', tag = m[2].toLowerCase(), attrs = m[3] ?? '', selfClose = m[4] === '/' || VOID.has(tag);
    if (!close) {
      const cls = /\bclass\s*=\s*"([^"]*)"/i.exec(attrs)?.[1] ?? '';
      const id = /\bid\s*=\s*"([^"]*)"/i.exec(attrs)?.[1] ?? '';
      const drop = DROP_TAGS.has(tag) || DROP_CLASS.test(cls) || DROP_ID.test(id);
      const block = BLOCK.has(tag) && !INLINE_CLASS.test(cls) && !stack.some((e) => e.inline);
      if (block && !skip) out += tag === 'br' ? '\n' : '\n\n';
      if (selfClose) continue;
      stack.push({ tag, drop, inline: INLINE_CLASS.test(cls), caps: SMALLCAPS(cls, attrs) });
      if (drop) skip++;
    } else {
      // close the innermost open element with this name (tolerates sloppy nesting)
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag !== tag) continue;
        const closed = stack.splice(i);
        for (const el of closed) if (el.drop) skip--;
        if (BLOCK.has(tag) && !skip && !closed[0].inline && !stack.some((e) => e.inline)) out += '\n\n';
        break;
      }
    }
  }
  return decodeEntities(out)
    .replace(WS_PAGE_MARK, '')
    .replace(/[ \t ]*\n[ \t ]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Titles of subpages linked from a Wikisource page, in the order they appear (e.g. "Work/Capitolo 1"). */
export function wikisourceSubpages(html, page) {
  const norm = (s) => s.replace(/_/g, ' ').trim();
  const prefix = norm(page) + '/';
  const seen = new Set(), out = [];
  for (const m of html.matchAll(/<a\b[^>]*\bhref="\/wiki\/([^"#?]+)"/g)) {
    let t;
    try { t = norm(decodeURIComponent(m[1])); } catch { continue; }
    if (t.startsWith(prefix) && !seen.has(t)) { seen.add(t); out.push(t); }
  }
  return out;
}

/**
 * Removes up to `max` heading blocks at the start of a chapter (title, number, "CAPITOLO II."):
 * blocks whose letters are mostly capitals, or that are only a number. Transcriptions format
 * headings differently (case, full stop, small caps), and the heading is shown separately anyway.
 */
export function stripLeadingHeadings(t, max = 3) {
  const blocks = t.split(/\n\s*\n/);
  let i = 0;
  for (; i < Math.min(max, blocks.length - 1); i++) {
    const b = blocks[i].trim();
    const letters = b.match(/\p{L}/gu) ?? [];
    const upper = b.match(/\p{Lu}/gu) ?? [];
    const numberOnly = /^[\sIVXLCDM\d.,:;—–-]*$/.test(b);
    const caps = letters.length > 0 && upper.length / letters.length >= 0.6 && b.length <= 120;
    if (!(b === '' || numberOnly || caps)) break;
  }
  return blocks.slice(i).join('\n\n').trim();
}

/** Joins words split at a line end by a scan hyphen ("paro-\nla" → "parola"). Only used for OCR / scan text. */
export function dehyphenate(t) {
  return t.replace(/(\p{L})[-­]\s*\n\s*(\p{Ll})/gu, '$1$2');
}

// ---------------------------------------------------------------------------
// Chapter splitting
// ---------------------------------------------------------------------------

/** Splits on chapter headings; returns [{ heading, body }]. Text before the first heading is dropped. */
export function splitChapters(t, pattern) {
  const re = new RegExp(pattern, 'gim');
  const marks = [...t.matchAll(re)];
  return marks.map((m, i) => ({
    heading: m[0].trim(),
    body: t.slice(m.index + m[0].length, i + 1 < marks.length ? marks[i + 1].index : undefined).trim(),
  }));
}

// ---------------------------------------------------------------------------
// Normalisation: what is compared. Every rule removes only a difference in
// encoding or layout, never a difference in words, letters, accents, case or
// punctuation. Each rule is unit-tested.
// ---------------------------------------------------------------------------

/**
 * Bump when a rule below changes. Stored in index.json; a run with a new version re-baselines the
 * published SHA-256 values instead of failing (a reviewed code change, not a change in a source).
 */
export const NORMALISATION_VERSION = 2;

export const NORMALISATION_RULES = [
  // 1. Unicode NFC: "è" typed as e + combining accent equals the single character "è".
  ['unicode-nfc', (t) => t.normalize('NFC')],
  // 2. Invisible characters: soft hyphen, zero-width space/joiners, byte-order mark.
  ['invisible', (t) => t.replace(/[­​-‍⁠﻿]/g, '')],
  // 3. Typographic ligatures become their letters (ﬁ → fi). Real letters like æ, œ stay.
  ['ligatures', (t) => t.replace(/ﬀ/g, 'ff').replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').replace(/ﬃ/g, 'ffi').replace(/ﬄ/g, 'ffl').replace(/[ﬅﬆ]/g, 'st')],
  // 4. Apostrophes and single quotes: ’ ‘ ‛ ` ´ ʼ ′ → '
  ['apostrophes', (t) => t.replace(/[’‘‛`´ʼ′‹›]/g, "'")],
  // 5. Double quotes of any style (« » “ ” „ ‟ ″ ") → "   (only the quote style differs between editions/encodings)
  ['quotes', (t) => t.replace(/[«»“”„‟″]/g, '"')],
  // 6. Dashes: em/en/figure/horizontal-bar dash and ASCII "--" (Gutenberg's plain-text dash) → —
  ['dashes', (t) => t.replace(/-{2,}/g, '—').replace(/[–―‒]/g, '—')],
  // 7. Ellipsis: the character … and any run of three or more dots → ...  (editions print the
  //    ellipsis with 3, 4 or more dots; the number of dots is typography, not a word)
  ['ellipsis', (t) => t.replace(/…/g, '...').replace(/\.(\s*\.){2,}/g, '...')],
  // 7b. Look-alike glyphs: masculine ordinal º (U+00BA) printed/scanned as degree sign ° → °
  ['ordinal-degree', (t) => t.replace(/º/g, '°')],
  // 8. Section-break asterisms: ⁂ and "* * *" (any spacing) → ***
  ['asterism', (t) => t.replace(/⁂/g, '***').replace(/\*(\s*\*){2,}/g, '***')],
  // 9. Whitespace: any run of spaces/line breaks/nbsp is one space; spaces next to punctuation are removed
  //    ("parola ," = "parola,"; "— Ciao" = "—Ciao"). Spaces between two letters/digits stay, so "a lato" ≠ "alato".
  ['whitespace', (t) => t.replace(/\s+/gu, ' ').replace(/ ?([^\p{L}\p{N} ]) ?/gu, '$1').trim()],
];

export function normalise(t) {
  return NORMALISATION_RULES.reduce((s, [, f]) => f(s), t);
}

// ---------------------------------------------------------------------------
// Comparison
// ---------------------------------------------------------------------------

/**
 * Looks for chapter text `a` (normalised) inside the whole normalised text `b` of the other source.
 * Returns { match: true, at } or { match: false, position, a, b } with the first differing position
 * (in `a`) and ±ctx characters of context from each source.
 */
export function compareChapter(a, b, ctx = 60) {
  const at = b.indexOf(a);
  if (at >= 0) return { match: true, at };
  // Align on a short anchor taken from several places in `a`.
  const anchorLen = 40;
  for (let k = 0; k + anchorLen <= a.length; k += 200) {
    const j = b.indexOf(a.slice(k, k + anchorLen));
    if (j < 0) continue;
    const start = j - k; // where `a` would begin in `b` if they were aligned here
    let pos = 0;
    while (pos < a.length && start + pos >= 0 && a[pos] === b[start + pos]) pos++;
    return {
      match: false,
      position: pos,
      a: a.slice(Math.max(0, pos - ctx), pos + ctx),
      b: b.slice(Math.max(0, start + pos - ctx), Math.max(0, start + pos + ctx)),
    };
  }
  return { match: false, position: 0, a: a.slice(0, 2 * ctx), b: null, note: 'not found in the other source' };
}

/** Paragraphs for display: blank-line separated, inner line breaks joined with a space. */
export function paragraphs(t) {
  return t.replace(/\r/g, '').split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
}

/**
 * Gulpease readability index for Italian (Lucisano & Piemontese 1988):
 * 89 + (300 × sentences − 10 × letters) / words. 0–100, higher = easier.
 */
export function gulpease(t) {
  const words = t.match(/[\p{L}']+/gu) ?? [];
  const letters = words.join('').replace(/'/g, '').length;
  const sentences = Math.max(1, (t.match(/[.!?]+(\s|$)/g) ?? []).length);
  if (!words.length) return null;
  return Math.round(89 + (300 * sentences - 10 * letters) / words.length);
}

/** Gutenberg plain-text URLs to try, in order. `latin1` marks files that must be decoded as ISO-8859-1. */
export function gutenbergUrls(id) {
  return [
    { url: `https://www.gutenberg.org/ebooks/${id}.txt.utf-8` },
    { url: `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt` },
    { url: `https://www.gutenberg.org/files/${id}/${id}-0.txt` },
    { url: `https://www.gutenberg.org/files/${id}/${id}.txt` },
    { url: `https://www.gutenberg.org/files/${id}/${id}-8.txt`, latin1: true },
  ];
}
