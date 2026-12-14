import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JS module shared with the pipeline
import { gulpease, normalise, paragraphs, splitChapters, stripGutenberg } from '../../tools/library/lib.mjs';

describe('library pipeline', () => {
  const book = `Header\n*** START OF THE PROJECT GUTENBERG EBOOK X ***\nTitle\n\nCAPITOLO I.\n\nC’era una volta... —Un re!—\ndiranno subito.\n\nCAPITOLO II.\n\nNo, ragazzi.\n*** END OF THE PROJECT GUTENBERG EBOOK X ***\nLicense`;
  it('strips Gutenberg boilerplate and splits chapters', () => {
    const ch = splitChapters(stripGutenberg(book), '^\\s*CAPITOLO\\s+[IVXLC]+\\.?\\s*$');
    expect(ch.map((c: { heading: string }) => c.heading)).toEqual(['CAPITOLO I.', 'CAPITOLO II.']);
    expect(ch[1].body).toBe('No, ragazzi.');
  });
  it('normalises only spacing, punctuation, case and apostrophes', () => {
    expect(normalise("C’era una volta... —Un re!—")).toBe(normalise("c'era  una volta - un re!"));
    expect(normalise('una volta')).not.toBe(normalise('una vota'));      // a changed letter is a mismatch
    expect(normalise('città')).not.toBe(normalise('citta'));             // accents are kept
  });
  it('joins wrapped lines into paragraphs', () => {
    expect(paragraphs('a\nb\n\n[Illustrazione]\n\nc')).toEqual(['a b', 'c']);
  });
  it('computes the Gulpease index', () => {
    // 2 sentences, 6 words, 23 letters → 89 + (600 − 230) / 6 = 150.7 → 151
    expect(gulpease('Il cane corre. Il gatto dorme.')).toBe(Math.round(89 + (300 * 2 - 10 * 23) / 6));
  });
});
