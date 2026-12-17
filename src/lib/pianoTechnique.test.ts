import { describe, expect, it } from 'vitest';
import { columns, indexRows, keyLabel, keyLong, keyProgress, keysOf, newThisWeek, nextStep, targetProgress, techniqueById, techniqueProgress, TECHNIQUES, totalProgress, variantLabel, variants } from '../components/piano/technique';
import type { TechRow } from './pianoApi';

const T = (id: string) => techniqueById(id)!;
const row = (technique: string, key: string, variant: string, bpm: number | null = null, reached_on = '2026-12-14'): TechRow => ({ technique, key, variant, bpm, reached_on });

describe('technique model', () => {
  it('has unique ids that match the database checks', () => {
    const ids = TECHNIQUES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TECHNIQUES) {
      for (const k of keysOf(t.keys)) expect(k).toMatch(/^[A-Ga-g](#|b)?$/);
      const vs = variants(t);
      expect(new Set(vs.map((v) => v.id)).size).toBe(vs.length);
      for (const v of vs) expect(v.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+){0,5}$/);
      expect(vs.length).toBe(columns(t).length * t.oct.length);
    }
  });

  it('builds the variant matrix', () => {
    expect(variants(T('major'))).toHaveLength(16);       // 2 hands × 2 articulations × 4 octaves
    expect(variants(T('arp-major'))).toHaveLength(24);   // 2 hands × 3 positions × 4 octaves
    expect(variants(T('thirds'))).toHaveLength(8);       // together only
    expect(variants(T('major'))[0].id).toBe('hs-leg-1o');
    expect(variantLabel(T('arp-minor'), 'ht-leg-inv1-2o')).toBe('Hands together · 1st inversion · 2 octaves');
    expect(variantLabel(T('major'), 'hs-stac-3o')).toBe('Hands separately · staccato · 3 octaves');
  });

  it('labels keys', () => {
    expect(keyLabel('F#')).toBe('F♯');
    expect(keyLabel('bb')).toBe('b♭');
    expect(keyLong(T('harmonic-minor'), 'bb')).toBe('B♭ minor');
    expect(keyLong(T('major'), 'Db')).toBe('D♭ major');
    expect(keyLong(T('chromatic'), 'Eb')).toBe('starting on E♭');
    expect(keysOf('all')).toHaveLength(24);
  });

  it('counts progress and ignores unknown rows', () => {
    const ix = indexRows([row('major', 'C', 'hs-leg-1o'), row('major', 'C', 'ht-leg-1o'), row('major', 'G', 'hs-leg-1o'), row('major', 'C', 'bogus'), row('nope', 'C', 'hs-leg-1o')]);
    expect(keyProgress(ix, T('major'), 'C')).toEqual({ done: 2, total: 16 });
    expect(techniqueProgress(ix, T('major'))).toEqual({ done: 3, total: 192 });
    expect(totalProgress(ix).done).toBe(3);
  });

  it('counts the last 7 days', () => {
    const rows = [row('major', 'C', 'hs-leg-1o', null, '2026-12-14'), row('major', 'G', 'hs-leg-1o', null, '2026-12-08'), row('major', 'D', 'hs-leg-1o', null, '2026-12-07')];
    expect(newThisWeek(rows, '2026-12-14')).toBe(2);
  });

  it('suggests continuing the most advanced unfinished key', () => {
    expect(nextStep(indexRows([]))).toMatchObject({ key: 'C', variant: 'hs-leg-1o' });
    expect(nextStep(indexRows([]))!.technique.id).toBe('major');
    const s = nextStep(indexRows([row('arp-minor', 'e', 'hs-leg-root-1o'), row('arp-minor', 'e', 'hs-leg-root-2o'), row('arp-minor', 'a', 'hs-leg-root-1o')]))!;
    expect(s.technique.id).toBe('arp-minor');
    expect(s.key).toBe('e');
    expect(s.variant).not.toBe('hs-leg-root-1o');
  });

  it('measures targets by keys meeting all conditions', () => {
    const ix = indexRows([row('major', 'C', 'ht-leg-2o', 120), row('major', 'G', 'ht-leg-2o', 100), row('major', 'D', 'hs-leg-4o', 130), row('major', 'A', 'ht-leg-4o', 126)]);
    const g = { id: 'x', title: 't', source_url: 'https://example.com', technique: 'major', hands: 'ht' as const, octaves: 2, bpm: 120, due: null };
    expect(targetProgress(ix, g)).toEqual({ done: 2, total: 12 });
    expect(targetProgress(ix, { ...g, technique: null })).toBeNull();
  });
});
