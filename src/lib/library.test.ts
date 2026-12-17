import { describe, expect, it } from 'vitest';
// Test strings are artificial ("Alfa beta gamma") — never literary text.
// @ts-expect-error plain JS module shared with the pipeline
import * as lib from '../../tools/library/lib.mjs';

const { stripLeadingHeadings, cleanGutenberg, compareChapter, decodeEntities, dehyphenate, gulpease, gutenbergUrls, normalise, paragraphs, splitChapters, stripGutenberg, wikisourceHtmlToText, wikisourceSubpages } = lib;

describe('Gutenberg cleaning', () => {
  const book = `Header\r\n*** START OF THE PROJECT GUTENBERG EBOOK X ***\nTitle\n\nCAPO I.\n\nAlfa _beta_ gamma.[1]\n\n[Illustrazione: Delta.]\n\nCAPO II.\n\nEpsilon zeta.{12}\n*** END OF THE PROJECT GUTENBERG EBOOK X ***\nLicense`;
  it('strips boilerplate, markup and splits chapters', () => {
    const ch = splitChapters(cleanGutenberg(stripGutenberg(book)), '^\\s*CAPO\\s+[IVXLC]+\\.?\\s*$');
    expect(ch.map((c: { heading: string }) => c.heading)).toEqual(['CAPO I.', 'CAPO II.']);
    expect(ch[0].body.trim()).toBe('Alfa beta gamma.');
    expect(ch[1].body).toBe('Epsilon zeta.');
  });
  it('lists the URL patterns to try, last one latin-1', () => {
    const u = gutenbergUrls(7);
    expect(u[0].url).toBe('https://www.gutenberg.org/ebooks/7.txt.utf-8');
    expect(u.map((x: { url: string }) => x.url)).toContain('https://www.gutenberg.org/cache/epub/7/pg7.txt');
    expect(u.at(-1)).toEqual({ url: 'https://www.gutenberg.org/files/7/7-8.txt', latin1: true });
  });
});

describe('Wikisource cleaning', () => {
  const html = `<div class="mw-parser-output"><div id="intestazione">Header Autore</div><table class="toccolours"><tr><td>nav</td></tr></table>
    <h2>Capo 1</h2><p>Alfa <i>beta</i> gamma<sup class="reference"><a href="#n1">[1]</a></sup>.</p>
    <p><span class="numeropagina"><a>[p. 12 modifica]</a></span>Delta &amp; epsilon&#160;zeta [p. 13 modifica].</p>
    <div class="poem"><p>Verso uno<br>verso due</p></div>
    <ol class="references"><li>Nota editoriale.</li></ol><!-- comment --></div>`;
  it('keeps the text, drops header, navigation, headings, notes and page markers', () => {
    const t = wikisourceHtmlToText(html);
    expect(t).toBe('Alfa beta gamma.\n\nDelta & epsilon zeta.\n\nVerso uno\nverso due'.replace(' ', ' '));
    expect(t).not.toMatch(/Header|nav|Capo 1|Nota|\[p\./);
  });
  it('drops image captions and verse line numbers, keeps drop caps inside the word', () => {
    const h = '<p>Alfa beta.<span class="mySpan1 floatnone"><span class="newFreedImg"><img src="x"></span><span class="imgCaption">Didascalia.</span></span></p>'
      + '<div class="poem"><p>Verso uno<span class="numeroriga">5</span><br>verso due</p></div>'
      + '<p><div class="dropinitial"><p>G</p></div>amma delta.</p><figure><figcaption>Fig.</figcaption></figure>';
    expect(wikisourceHtmlToText(h)).toBe('Alfa beta.\n\nVerso uno\nverso due\n\nGamma delta.');
  });
  it('writes small capitals as capitals', () => {
    expect(wikisourceHtmlToText('<p><span style="font-variant:small-caps">Alfa</span> beta.</p>')).toBe('ALFA beta.');
  });
  it('decodes entities', () => {
    expect(decodeEntities('&laquo;a&raquo; &#232; &#xE8;')).toBe('«a» è è');
  });
  it('finds subpages in document order, without duplicates', () => {
    const idx = '<a href="/wiki/Opera_X/Capo_2">2</a><a href="/wiki/Opera_X/Capo_1">1</a><a href="/wiki/Opera_X/Capo_2">2</a><a href="/wiki/Altro">x</a><a href="/wiki/Opera_X/Capo_%C3%A8">è</a>';
    expect(wikisourceSubpages(idx, 'Opera X')).toEqual(['Opera X/Capo 2', 'Opera X/Capo 1', 'Opera X/Capo è']);
  });
});

describe('normalise: only encoding and layout differences', () => {
  const same = (a: string, b: string) => expect(normalise(a)).toBe(normalise(b));
  const diff = (a: string, b: string) => expect(normalise(a)).not.toBe(normalise(b));
  it('NFC: combining accent equals precomposed', () => same('perché', 'perché'));
  it('removes soft hyphens and zero-width characters', () => same('al­fa be​ta', 'alfa beta'));
  it('expands ligatures', () => same('ﬁne ﬂuo', 'fine fluo'));
  it('unifies apostrophes', () => { same('l’alfa', "l'alfa"); same('l`alfa', "l'alfa"); });
  it('unifies double quote styles', () => { same('«Alfa»', '“Alfa”'); same('„Alfa"', '"Alfa"'); });
  it('unifies dashes', () => { same('alfa -- beta', 'alfa — beta'); same('alfa – beta', 'alfa—beta'); });
  it('unifies ellipsis, whatever the number of dots', () => { same('alfa…', 'alfa...'); same('alfa....', 'alfa...'); same('alfa. . . .', 'alfa...'); });
  it('keeps a single full stop distinct from an ellipsis', () => diff('alfa.', 'alfa...'));
  it('treats º and ° as the same glyph', () => same('1.º', '1.°'));
  it('unifies section-break asterisms', () => { same('alfa.\n⁂\nBeta', 'alfa.\n* * *\nBeta'); same('⁂', '***'); });
  it('collapses whitespace and line breaks, also around punctuation', () => {
    same('alfa\n  beta', 'alfa beta');
    same('alfa , beta !', 'alfa, beta!');
    same('— Alfa', '—Alfa');
  });
  it('keeps real differences', () => {
    diff('alfa beta', 'alfa beto');      // a changed letter
    diff('città', 'citta');              // accents
    diff('perché', 'perchè');            // accent direction
    diff('Alfa', 'alfa');                // case
    diff('alfa, beta', 'alfa; beta');    // punctuation
    diff('alfa beta', 'alfabeta');       // word boundary
    diff('alfa beta', 'alfa  beta gamma');
  });
});

describe('stripLeadingHeadings', () => {
  it('removes number and capitalised title blocks at the start only', () => {
    expect(stripLeadingHeadings('II.\n\nALFA BETA del GAMMA\n\nDelta epsilon.\n\nZETA')).toBe('Delta epsilon.\n\nZETA');
  });
  it('keeps a normal first paragraph', () => {
    expect(stripLeadingHeadings('Alfa beta.\n\nGamma.')).toBe('Alfa beta.\n\nGamma.');
  });
  it('never removes the last block', () => expect(stripLeadingHeadings('ALFA')).toBe('ALFA'));
});

describe('dehyphenate (scans only)', () => {
  it('joins a word split at a line end', () => expect(dehyphenate('alfa be-\nta gamma')).toBe('alfa beta gamma'));
  it('leaves a hyphen before a capital (likely a real compound/name)', () => expect(dehyphenate('Alfa-\nBeta')).toBe('Alfa-\nBeta'));
});

describe('compareChapter', () => {
  const hay = normalise('Prologo. Alfa beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau. Epilogo.');
  it('matches a chapter contained in the other source', () => {
    const r = compareChapter(normalise('Alfa beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi'), hay);
    expect(r.match).toBe(true);
  });
  it('reports the first differing position with context from both sources', () => {
    const a = normalise('Alfa beta gamma delta epsilon zeta eta theta iota kappa lambda MU nu xi');
    const r = compareChapter(a, hay, 10);
    expect(r.match).toBe(false);
    expect(r.position).toBe(a.indexOf('MU'));
    expect(r.a).toContain('MU');
    expect(r.b).toContain('mu nu');
  });
  it('reports text that is not in the other source at all', () => {
    const r = compareChapter(normalise('Qualcosa di completamente diverso e abbastanza lungo da cercare.'), hay);
    expect(r.match).toBe(false);
    expect(r.note).toMatch(/not found/);
  });
});

describe('display and difficulty', () => {
  it('joins wrapped lines into paragraphs', () => {
    expect(paragraphs('a\nb\n\n\nc')).toEqual(['a b', 'c']);
  });
  it('computes the Gulpease index', () => {
    // 2 sentences, 6 words, 23 letters → 89 + (600 − 230) / 6 = 150.7 → 151
    expect(gulpease('Il cane corre. Il gatto dorme.')).toBe(Math.round(89 + (300 * 2 - 10 * 23) / 6));
  });
});
