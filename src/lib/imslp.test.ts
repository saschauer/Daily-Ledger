import { describe, expect, it } from 'vitest';
import srcCopy from './imslp.ts?raw';
import fnCopy from '../../supabase/functions/imslp/parse.ts?raw';
import { cleanValue, extractWikitext, firstYear, isWorkTitle, keyName, mainCatalogue, pageUrl, parseSearch, parseWork, splitTitle, workInfoParams } from './imslp';

// TEST FIXTURE, written by hand for these tests. It imitates the template syntax of an
// IMSLP work page (field names as on imslp.org, checked 2026-12-14) but its values are invented
// placeholders, not data about a real work. Nothing from here is shown on the site.
const FIXTURE = `{{#fte:imslppage
|*****FILES*****=
{{#fte:imslpfile
|File Name 1=Fixture.pdf
}}
|*****WORK INFO*****=
|Work Title=Test Pieces
|Alternative Title=Fixture Set ''(placeholder)''
|Opus/Catalogue Number=Op.99 ; T.1
|Key={{Key|c#}}
|Movements Header=2 test pieces
|Number of Movements/Sections=2 pieces:
# Allegro test ({{K|Db}})
# [[Test Link|Lento test]] ({{K|a}})
|Dedication=
|Year/Date of Composition=1801-03 ca.
|Year of First Publication=1805<br>(revised 1810)
|Piece Style={{LinkStyle|Romantic}}Romantic
|Instrumentation=piano
|Tags=pf
}}`;

describe('IMSLP parsing', () => {
  it('splits page titles into work and composer', () => {
    expect(splitTitle('Test Pieces, Op.99 (Fixture, Anna Maria)')).toEqual({ work: 'Test Pieces, Op.99', composer: 'Anna Maria Fixture' });
    expect(splitTitle('Plain title')).toEqual({ work: 'Plain title', composer: null });
    expect(isWorkTitle('Category:Fixture, Anna')).toBe(false);
    expect(isWorkTitle('Something (with brackets)')).toBe(false);
  });

  it('builds readable page URLs', () => {
    expect(pageUrl('Test Pieces, Op.99 (Fixture, Anna)')).toBe('https://imslp.org/wiki/Test_Pieces,_Op.99_(Fixture,_Anna)');
    expect(pageUrl('Ä & B (X, Y)')).toBe('https://imslp.org/wiki/%C3%84_%26_B_(X,_Y)');
  });

  it('turns key template arguments into key names', () => {
    expect(keyName('a')).toBe('A minor');
    expect(keyName('Db')).toBe('D♭ major');
    expect(keyName('c#')).toBe('C♯ minor');
    expect(keyName('nonsense')).toBeNull();
  });

  it('cleans wiki markup and drops unknown templates', () => {
    expect(cleanValue('[[A|B]] and [[C]] {{Unknown|x}}<br/>end')).toBe('B and C ; end');
    expect(cleanValue('{{Key|E}}')).toBe('E major');
  });

  it('reads WORK INFO parameters at depth 0 only', () => {
    const p = workInfoParams(FIXTURE);
    expect(p.get('Key')).toBe('{{Key|c#}}\n');
    expect(p.has('File Name 1')).toBe(false); // belongs to FILES, before the marker
    expect(p.get('Tags')?.trim()).toBe('pf');
    expect(workInfoParams('no marker here').size).toBe(0);
  });

  it('parses a work page and returns only present fields', () => {
    const w = parseWork('Test Pieces, Op.99 (Fixture, Anna)', FIXTURE);
    expect(w).toEqual({
      title: 'Test Pieces, Op.99 (Fixture, Anna)',
      url: 'https://imslp.org/wiki/Test_Pieces,_Op.99_(Fixture,_Anna)',
      composer: 'Anna Fixture',
      workTitle: 'Test Pieces',
      alternativeTitle: 'Fixture Set (placeholder)',
      catalogue: 'Op.99 ; T.1',
      key: 'C♯ minor',
      composed: '1801-03 ca.',
      firstPublished: '1805; (revised 1810)',
      instrumentation: 'piano',
      style: 'Romantic',
      movementsHeader: '2 test pieces',
      movements: ['Allegro test (D♭ major)', 'Lento test (A minor)'],
    });
    expect(w).not.toHaveProperty('dedication');
  });

  it('never invents fields that are missing', () => {
    const w = parseWork('Bare (Fixture, Anna)', '{{#fte:imslppage\n|*****WORK INFO*****=\n|Work Title=Bare\n|Key=\n}}');
    expect(w).toEqual({ title: 'Bare (Fixture, Anna)', url: 'https://imslp.org/wiki/Bare_(Fixture,_Anna)', composer: 'Anna Fixture', workTitle: 'Bare' });
  });

  it('reads both API shapes for wikitext and handles missing pages', () => {
    expect(extractWikitext({ query: { pages: { '5': { title: 'T (A, B)', revisions: [{ '*': 'x' }] } } } })).toEqual({ title: 'T (A, B)', wikitext: 'x' });
    expect(extractWikitext({ query: { pages: { '5': { title: 'T', revisions: [{ slots: { main: { content: 'y' } } }] } } } })).toEqual({ title: 'T', wikitext: 'y' });
    expect(extractWikitext({ query: { pages: { '-1': { title: 'T', missing: '' } } } })).toBeNull();
    expect(extractWikitext(null)).toBeNull();
  });

  it('keeps only work pages from search results', () => {
    const hits = parseSearch({ query: { search: [{ title: 'Test Piece (Fixture, Anna)' }, { title: 'Category:Fixture, Anna' }, { title: 'Test Piece (Fixture, Anna)' }, { title: 'List of things' }] } });
    expect(hits).toEqual([{ title: 'Test Piece (Fixture, Anna)', work: 'Test Piece', composer: 'Anna Fixture', url: 'https://imslp.org/wiki/Test_Piece_(Fixture,_Anna)' }]);
    expect(parseSearch({})).toEqual([]);
  });

  it('small helpers', () => {
    expect(firstYear('1847-49 ca.')).toBe(1847);
    expect(firstYear('unknown')).toBeNull();
    expect(mainCatalogue('S.541 ; LW.A103')).toBe('S.541');
    expect(mainCatalogue(undefined)).toBeUndefined();
  });

  it('the Edge Function uses an identical copy of the parser', () => {
    expect(fnCopy.length).toBeGreaterThan(1000);
    expect(fnCopy).toBe(srcCopy);
  });
});
