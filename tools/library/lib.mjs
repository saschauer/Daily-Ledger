// Pure helpers for the library pipeline (tested in src/lib/library.test.ts).
import { createHash } from 'node:crypto';

/** Text between Project Gutenberg's START and END markers (or the whole text). */
export function stripGutenberg(t) {
  const s = t.search(/\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\n/i);
  const e = t.search(/\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG EBOOK/i);
  const from = s >= 0 ? t.indexOf('\n', s) + 1 : 0;
  return t.slice(from, e >= 0 ? e : undefined);
}

/** Splits on chapter headings; returns [{ heading, body }]. Text before the first heading is dropped. */
export function splitChapters(t, pattern) {
  const re = new RegExp(pattern, 'gim');
  const marks = [...t.matchAll(re)];
  return marks.map((m, i) => ({
    heading: m[0].trim(),
    body: t.slice(m.index + m[0].length, i + 1 < marks.length ? marks[i + 1].index : undefined).trim(),
  }));
}

/** What is compared: letters only, lower case, unified accents and apostrophes. Line breaks, punctuation and spacing differ between transcriptions. */
export function normalise(t) {
  return t.normalize('NFC').toLowerCase().replace(/[’‘`´]/g, "'").replace(/[^\p{L}]/gu, '');
}
export const sha256 = (s) => createHash('sha256').update(s).digest('hex');

/** Paragraphs for display: blank-line separated, inner line breaks joined, Gutenberg [Illustration] notes removed. */
export function paragraphs(t) {
  return t.replace(/\r/g, '').replace(/\[Illustrazione[^\]]*\]|\[Illustration[^\]]*\]/gi, '')
    .split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').replace(/_/g, '').trim()).filter(Boolean);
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
