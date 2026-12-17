/**
 * Technique tracker model (pure, unit-tested in src/lib/pianoTechnique.test.ts).
 *
 * Each technique is practised in a set of keys. Inside a key, a "variant" is one
 * combination of: hands (separate / together) × articulation × position (arpeggios) × octaves.
 * Stefan ticks a variant when he can play it, optionally with the tempo reached.
 * The list and descriptions are our own practice checklist, not an exam syllabus:
 * exam requirements are entered by Stefan as Targets with the syllabus link.
 */
import type { Target, TechRow } from '../../lib/pianoApi';
import { addDays, type DayKey } from '../../lib/day';

export type KeySet = 'major' | 'minor' | 'notes' | 'all';
export type Hands = 'hs' | 'ht';
export type Art = 'leg' | 'stac';
export type Pos = 'root' | 'inv1' | 'inv2';
export interface Technique {
  id: string; name: string; group: 'Scales' | 'Arpeggios & chords' | 'Other';
  desc: string; keys: KeySet; hands: Hands[]; art: Art[]; pos?: Pos[]; oct: number[];
}

export const TECHNIQUES: Technique[] = [
  { id: 'major', name: 'Major scales', group: 'Scales', desc: 'The plain major scale, up and down, with the standard fingering.', keys: 'major', hands: ['hs', 'ht'], art: ['leg', 'stac'], oct: [1, 2, 3, 4] },
  { id: 'harmonic-minor', name: 'Harmonic minor scales', group: 'Scales', desc: 'Minor scale with the raised 7th both ways: listen for the wide step between 6th and 7th.', keys: 'minor', hands: ['hs', 'ht'], art: ['leg', 'stac'], oct: [1, 2, 3, 4] },
  { id: 'melodic-minor', name: 'Melodic minor scales', group: 'Scales', desc: '6th and 7th raised going up, natural coming down.', keys: 'minor', hands: ['hs', 'ht'], art: ['leg', 'stac'], oct: [1, 2, 3, 4] },
  { id: 'chromatic', name: 'Chromatic scales', group: 'Scales', desc: 'Every semitone, starting on the given note. Keep the thumb on the white keys steady.', keys: 'notes', hands: ['hs', 'ht'], art: ['leg', 'stac'], oct: [1, 2, 3, 4] },
  { id: 'thirds', name: 'Scales a third apart', group: 'Scales', desc: 'Both hands play the major scale together, one hand starting a third above the other.', keys: 'major', hands: ['ht'], art: ['leg', 'stac'], oct: [1, 2, 3, 4] },
  { id: 'sixths', name: 'Scales a sixth apart', group: 'Scales', desc: 'Both hands play the major scale together, one hand starting a sixth above the other.', keys: 'major', hands: ['ht'], art: ['leg', 'stac'], oct: [1, 2, 3, 4] },
  { id: 'contrary', name: 'Contrary-motion scales', group: 'Scales', desc: 'Hands start on the same note and move away from each other, then come back.', keys: 'major', hands: ['ht'], art: ['leg', 'stac'], oct: [1, 2] },
  { id: 'octaves', name: 'Scales in octaves', group: 'Other', desc: 'The scale played in octaves in each hand, usually with a loose wrist.', keys: 'major', hands: ['hs', 'ht'], art: ['leg', 'stac'], oct: [1, 2] },
  { id: 'arp-major', name: 'Major arpeggios', group: 'Arpeggios & chords', desc: 'The notes of the major triad spread over the keyboard, in root position and both inversions.', keys: 'major', hands: ['hs', 'ht'], art: ['leg'], pos: ['root', 'inv1', 'inv2'], oct: [1, 2, 3, 4] },
  { id: 'arp-minor', name: 'Minor arpeggios', group: 'Arpeggios & chords', desc: 'The same with the minor triad.', keys: 'minor', hands: ['hs', 'ht'], art: ['leg'], pos: ['root', 'inv1', 'inv2'], oct: [1, 2, 3, 4] },
  { id: 'dom7', name: 'Dominant 7th arpeggios', group: 'Arpeggios & chords', desc: 'Arpeggio on the dominant 7th chord of the key (it starts on the 5th note of the key).', keys: 'major', hands: ['hs', 'ht'], art: ['leg'], oct: [1, 2, 3, 4] },
  { id: 'dim7', name: 'Diminished 7th arpeggios', group: 'Arpeggios & chords', desc: 'Arpeggio built from stacked minor thirds, starting on the given note.', keys: 'notes', hands: ['hs', 'ht'], art: ['leg'], oct: [1, 2, 3, 4] },
  { id: 'broken-chords', name: 'Broken chords', group: 'Arpeggios & chords', desc: 'The triad played one chord shape at a time, note by note, moving up through the inversions.', keys: 'all', hands: ['hs', 'ht'], art: ['leg'], oct: [1, 2] },
];
export const techniqueById = (id: string) => TECHNIQUES.find((t) => t.id === id);

// Key ids as stored in the database: upper case = major / starting note, lower case = minor.
const MAJOR = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'];
const MINOR = ['a', 'e', 'b', 'f#', 'c#', 'g#', 'eb', 'bb', 'f', 'c', 'g', 'd'];
const NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export function keysOf(set: KeySet): string[] {
  return set === 'major' ? MAJOR : set === 'minor' ? MINOR : set === 'notes' ? NOTES : [...MAJOR, ...MINOR];
}
/** "F#" → "F♯", "bb" → "b♭". */
export const keyLabel = (k: string) => k.replace('#', '♯').replace(/^([A-Ga-g])b$/, '$1♭');
/** Long name for headings: "F♯ major", "b♭ minor" → "B♭ minor", notes: "starting on E♭". */
export function keyLong(t: Technique, k: string): string {
  const l = keyLabel(k);
  if (t.keys === 'notes') return `starting on ${l}`;
  const minor = k[0] === k[0].toLowerCase();
  return `${l[0].toUpperCase()}${l.slice(1)} ${minor ? 'minor' : 'major'}`;
}

export const HANDS: Record<Hands, string> = { hs: 'Hands separately', ht: 'Hands together' };
export const ART: Record<Art, string> = { leg: 'Legato', stac: 'Staccato' };
export const POS: Record<Pos, string> = { root: 'Root position', inv1: '1st inversion', inv2: '2nd inversion' };
const SHORT = { hs: 'HS', ht: 'HT', leg: 'legato', stac: 'staccato', root: 'root', inv1: '1st inv.', inv2: '2nd inv.' } as Record<string, string>;

export interface Variant { id: string; hands: Hands; art: Art; pos?: Pos; oct: number; rank: number }
export const variantId = (hands: Hands, art: Art, pos: Pos | undefined, oct: number) => [hands, art, pos, `${oct}o`].filter(Boolean).join('-');

/** Columns of the sheet matrix (everything except octaves). */
export function columns(t: Technique): { hands: Hands; art: Art; pos?: Pos; label: string; sub: string }[] {
  const out: { hands: Hands; art: Art; pos?: Pos; label: string; sub: string }[] = [];
  for (const hands of t.hands) for (const art of t.art) for (const pos of (t.pos ?? [undefined]) as (Pos | undefined)[]) {
    const sub = [t.art.length > 1 ? SHORT[art] : '', pos ? SHORT[pos] : ''].filter(Boolean).join(' · ');
    out.push({ hands, art, pos, label: SHORT[hands], sub });
  }
  return out;
}

/**
 * All variants of a technique, in a suggested learning order (our own heuristic):
 * fewer octaves first, hands separately before together, legato before staccato, root before inversions.
 */
export function variants(t: Technique): Variant[] {
  const v: Variant[] = [];
  for (const c of columns(t)) for (const oct of t.oct) {
    const rank = (oct - 1) * 1 + (c.hands === 'ht' ? 1.5 : 0) + (c.art === 'stac' ? 2.2 : 0) + (c.pos ? ['root', 'inv1', 'inv2'].indexOf(c.pos) * 0.6 : 0);
    v.push({ id: variantId(c.hands, c.art, c.pos, oct), hands: c.hands, art: c.art, pos: c.pos, oct, rank });
  }
  return v.sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id));
}
export function variantLabel(t: Technique, id: string): string {
  const v = variants(t).find((x) => x.id === id);
  if (!v) return id;
  return [HANDS[v.hands], t.art.length > 1 ? ART[v.art].toLowerCase() : '', v.pos ? POS[v.pos].toLowerCase() : '', `${v.oct} octave${v.oct > 1 ? 's' : ''}`].filter(Boolean).join(' · ');
}

export interface Prog { done: number; total: number }
export const pct = (p: Prog) => (p.total ? Math.round((p.done / p.total) * 100) : 0);

/** Index of ticked variants: "technique|key" → Map(variant → row). Unknown ids (old data) are ignored. */
export function indexRows(rows: TechRow[]) {
  const m = new Map<string, Map<string, TechRow>>();
  for (const r of rows) {
    const t = techniqueById(r.technique);
    if (!t || !keysOf(t.keys).includes(r.key) || !variants(t).some((v) => v.id === r.variant)) continue;
    const k = `${r.technique}|${r.key}`;
    if (!m.has(k)) m.set(k, new Map());
    m.get(k)!.set(r.variant, r);
  }
  return m;
}
export type Index = ReturnType<typeof indexRows>;

export function keyProgress(ix: Index, t: Technique, key: string): Prog {
  return { done: ix.get(`${t.id}|${key}`)?.size ?? 0, total: variants(t).length };
}
export function techniqueProgress(ix: Index, t: Technique): Prog {
  const keys = keysOf(t.keys);
  return keys.reduce((a, k) => ({ done: a.done + keyProgress(ix, t, k).done, total: a.total + variants(t).length }), { done: 0, total: 0 });
}
export function totalProgress(ix: Index): Prog {
  return TECHNIQUES.reduce((a, t) => { const p = techniqueProgress(ix, t); return { done: a.done + p.done, total: a.total + p.total }; }, { done: 0, total: 0 });
}
/** Keys with at least one variant ticked ("started") and keys with every variant ticked. */
export function keysStarted(ix: Index, t: Technique) { return keysOf(t.keys).filter((k) => keyProgress(ix, t, k).done > 0).length; }

/** Variants ticked in the 7 days ending today. */
export function newThisWeek(rows: TechRow[], today: DayKey): number {
  const from = addDays(today, -6);
  return rows.filter((r) => r.reached_on >= from && r.reached_on <= today).length;
}

/**
 * Suggested next step: keep going where you already are.
 * Technique = the started one with the highest completion below 100 % (else the first technique);
 * key = its started key with the most ticks below 100 % (else the first key in circle-of-fifths order without ticks);
 * variant = the first unticked one in learning order.
 */
export function nextStep(ix: Index): { technique: Technique; key: string; variant: string } | null {
  const started = TECHNIQUES.map((t) => ({ t, p: techniqueProgress(ix, t) })).filter((x) => x.p.done > 0 && x.p.done < x.p.total);
  started.sort((a, b) => b.p.done / b.p.total - a.p.done / a.p.total);
  const pool = started.length ? started.map((x) => x.t) : TECHNIQUES.filter((t) => techniqueProgress(ix, t).done < techniqueProgress(ix, t).total);
  const t = pool[0];
  if (!t) return null;
  const keys = keysOf(t.keys).map((k, i) => ({ k, i, p: keyProgress(ix, t, k) })).filter((x) => x.p.done < x.p.total);
  const inProgress = keys.filter((x) => x.p.done > 0).sort((a, b) => b.p.done - a.p.done || a.i - b.i);
  const key = (inProgress[0] ?? keys[0]).k;
  const have = ix.get(`${t.id}|${key}`);
  const variant = variants(t).find((v) => !have?.has(v.id))!;
  return { technique: t, key, variant: variant.id };
}

/** Does a ticked variant satisfy a target's conditions? */
function meets(t: Technique, row: TechRow, g: Target): boolean {
  const v = variants(t).find((x) => x.id === row.variant);
  if (!v) return false;
  if (g.hands && v.hands !== g.hands) return false;
  if (g.octaves && v.oct < g.octaves) return false;
  if (g.bpm && (row.bpm == null || row.bpm < g.bpm)) return false;
  return true;
}
/** Target progress = keys of the technique in which at least one ticked variant meets every condition. */
export function targetProgress(ix: Index, g: Target): Prog | null {
  const t = g.technique ? techniqueById(g.technique) : undefined;
  if (!t) return null;
  const keys = keysOf(t.keys);
  const done = keys.filter((k) => [...(ix.get(`${t.id}|${k}`)?.values() ?? [])].some((r) => meets(t, r, g))).length;
  return { done, total: keys.length };
}
