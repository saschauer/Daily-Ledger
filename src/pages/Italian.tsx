import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import * as api from '../lib/api';
import { isoWeekday } from '../lib/day';
import { GRADES, preview, review, type StoredCard } from '../lib/srs';
import { toast } from '../lib/toast';
import type { useLedger } from '../lib/useLedger';

type Ledger = ReturnType<typeof useLedger>;
interface ChapterMeta { n: number; heading: string; sha256: string; gulpease: number | null; words: number }
interface Work { id: string; title: string; author: string; died: number; sources: { name: string; page: string }[]; chapters: ChapterMeta[] }
interface Chapter extends ChapterMeta { work: string; title: string; author: string; paragraphs: string[] }
const base = import.meta.env.BASE_URL;
const TABS: [string, string][] = [['/library', 'Library'], ['/vocab', 'Vocabulary']];

/** Gulpease bands as given by its authors for readers with elementary / middle / higher schooling. */
const band = (g: number | null) => (g == null ? 'unknown' : g >= 80 ? 'easy' : g >= 60 ? 'medium' : g >= 40 ? 'hard' : 'very hard');

function tickItalian(ledger: Ledger) {
  for (const t of ledger.tasks.filter((x) => x.area === 'italian' && x.weekdays.includes(isoWeekday(ledger.today)))) {
    if (!ledger.history.done.get(t.id)?.has(ledger.today)) void ledger.actions.toggleDone(t.id);
  }
}

function Header({ title }: { title: string }) {
  const { pathname } = useLocation();
  return (
    <div className="row-between">
      <h1 className="serif big">{title}</h1>
      <nav className="tabs" aria-label="Italian sections">{TABS.map(([to, n]) => <Link key={to} to={to} className={'tab' + (pathname === to ? ' on' : '')}>{n}</Link>)}</nav>
    </div>
  );
}

export function Library() {
  const [works, setWorks] = useState<Work[] | null>(null);
  const [reading, setReading] = useState<api.Reading[]>([]);
  useEffect(() => {
    void fetch(`${base}library/index.json`).then((r) => r.json()).then((j) => setWorks(j.works)).catch(() => setWorks([]));
    void api.loadReading().then(setReading).catch(() => {});
  }, []);
  const read = (w: string, n: number) => reading.some((r) => r.work === w && r.chapter === n && r.finished_on);
  return (
    <div className="page single">
      <Header title="Italian" />
      <section className="card">
        <h2 className="serif">Library</h2>
        <p className="muted small">Public-domain texts, downloaded by a script from two independent transcriptions. A chapter appears only if both match letter for letter. Difficulty is the Gulpease readability index (0–100, higher is easier), computed from the text.</p>
        {works === null && <p className="muted">Loading…</p>}
        {works?.length === 0 && <p className="note">No verified texts yet. The library is built by the “Build library” GitHub Action; after it runs and its result is merged, texts appear here.</p>}
        {works?.map((w) => (
          <div key={w.id} className="work">
            <div className="row-between"><div><div className="strong">{w.title}</div><div className="muted small">{w.author} († {w.died}) · compared: {w.sources.map((s, i) => <span key={s.page}>{i ? ' + ' : ''}<a href={s.page} target="_blank" rel="noreferrer">{s.name}</a></span>)}</div></div>
              <span className="badge good">{w.chapters.length} chapters verified</span></div>
            <div className="chapter-grid">
              {w.chapters.map((c) => (
                <Link key={c.n} to={`/library/${w.id}/${c.n}`} className={'chapter' + (read(w.id, c.n) ? ' done' : '')} title={`Gulpease ${c.gulpease ?? '?'} (${band(c.gulpease)}) · ${c.words} words`}>
                  <b>{c.n}</b><span>{c.gulpease ?? '?'}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

export function Reader({ ledger }: { ledger: Ledger }) {
  const { work, chapter } = useParams();
  const [ch, setCh] = useState<Chapter | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pick, setPick] = useState<{ word: string; sentence: string } | null>(null);
  const [trans, setTrans] = useState<Record<number, string>>({});
  useEffect(() => {
    setCh(null); setErr(null);
    void fetch(`${base}library/${work}/${chapter}.json`).then((r) => { if (!r.ok) throw new Error('This chapter is not in the verified library.'); return r.json(); }).then(setCh).catch((e: Error) => setErr(e.message));
  }, [work, chapter]);

  async function translatePara(i: number, text: string) {
    try { const t = await api.translate(text.slice(0, 1500)); setTrans({ ...trans, [i]: t.translation }); }
    catch (e) { toast((e as Error).message, 'error'); }
  }
  async function finished() {
    try { await api.markRead(work!, Number(chapter), ledger.today); tickItalian(ledger); toast('Chapter marked as read'); }
    catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
  }
  const sentenceOf = (para: string, word: string) => para.split(/(?<=[.!?])\s+/).find((s) => s.includes(word)) ?? para.slice(0, 200);

  if (err) return <div className="page single"><p className="note">{err}</p><Link to="/library">← Library</Link></div>;
  if (!ch) return <div className="page single"><p className="muted">Loading…</p></div>;
  const n = Number(chapter);
  return (
    <div className="page single reader-page">
      <p><Link to="/library">← Library</Link></p>
      <h1 className="serif big">{ch.title}</h1>
      <p className="muted">{ch.author} · {ch.heading} · Gulpease {ch.gulpease} ({band(ch.gulpease)}) · {ch.words} words</p>
      <article className="card reader">
        {ch.paragraphs.map((p, i) => (
          <div key={i} className="para">
            <p>{p.split(/(\s+)/).map((tok, j) => {
              const w = tok.replace(/^[^\p{L}]+|[^\p{L}']+$/gu, '').replace(/'$/, '');
              return /\p{L}/u.test(tok) ? <span key={j} className="w" role="button" tabIndex={0} onClick={() => setPick({ word: w, sentence: sentenceOf(p, tok) })} onKeyDown={(e) => e.key === 'Enter' && setPick({ word: w, sentence: sentenceOf(p, tok) })}>{tok}</span> : tok;
            })}</p>
            {trans[i] ? <p className="translation"><span className="badge">DeepL · machine translation</span> {trans[i]}</p>
              : <button className="link small left" onClick={() => void translatePara(i, p)}>Translate paragraph</button>}
          </div>
        ))}
      </article>
      <div className="row-between">
        {n > 1 ? <Link className="btn" to={`/library/${work}/${n - 1}`}>← Chapter {n - 1}</Link> : <span />}
        <button className="btn primary" onClick={() => void finished()}>Mark as read</button>
        <Link className="btn" to={`/library/${work}/${n + 1}`}>Chapter {n + 1} →</Link>
      </div>
      <p className="muted small">Text sha256 (normalised): <code>{ch.sha256.slice(0, 16)}…</code></p>
      {pick && <WordSheet pick={pick} work={ch.title} onClose={() => setPick(null)} />}
    </div>
  );
}

function WordSheet({ pick, work, onClose }: { pick: { word: string; sentence: string }; work: string; onClose: () => void }) {
  const [word, setWord] = useState(pick.word.toLowerCase());
  const [defs, setDefs] = useState<{ pos: string; defs: string[] }[] | null | undefined>(undefined);
  const [meaning, setMeaning] = useState('');
  const [fromWiki, setFromWiki] = useState(false);
  useEffect(() => {
    setDefs(undefined);
    void api.wiktionary(word).then(setDefs).catch(() => setDefs(null));
  }, [word]);
  const link = `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}#Italian`;
  async function save() {
    try {
      await api.saveVocab({ word, meaning: meaning || null, meaning_source: fromWiki ? link : null, context: pick.sentence.slice(0, 400), work, due: new Date().toISOString() });
      toast(`“${word}” saved`); onClose();
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
  }
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet card" role="dialog" aria-label={`Word: ${word}`} onClick={(e) => e.stopPropagation()}>
        <div className="row-between"><label className="grow">Word (edit to the dictionary form if needed)<input value={word} onChange={(e) => setWord(e.target.value)} /></label><button className="icon-btn" aria-label="Close" onClick={onClose}>✕</button></div>
        <p className="muted small">“{pick.sentence}”</p>
        {defs === undefined && <p className="muted small">Looking up Wiktionary…</p>}
        {defs === null && <p className="muted small">No Italian entry for “{word}” on Wiktionary. Try the base form (e.g. infinitive, singular).</p>}
        {defs?.map((d, i) => (
          <div key={i}><div className="eyebrow">{d.pos}</div>
            {d.defs.map((x, j) => <button key={j} className={'pick-row' + (meaning === x ? ' on' : '')} onClick={() => { setMeaning(x); setFromWiki(true); }}>{x}</button>)}</div>
        ))}
        {defs && defs.length > 0 && <p className="muted small">Definitions: <a href={link} target="_blank" rel="noreferrer">Wiktionary</a>, CC BY-SA.</p>}
        <label>Meaning to save<input value={meaning} onChange={(e) => { setMeaning(e.target.value); setFromWiki(false); }} placeholder="Pick a definition or type your own" /></label>
        <button className="btn primary" disabled={!word.trim()} onClick={() => void save()}>Save to vocabulary</button>
      </div>
    </div>
  );
}

export function Vocabulary({ ledger }: { ledger: Ledger }) {
  const [list, setList] = useState<api.Vocab[] | null>(null);
  const [show, setShow] = useState(false);
  useEffect(() => { void api.loadVocab().then(setList).catch(() => setList([])); }, []);
  const now = new Date();
  const due = (list ?? []).filter((v) => new Date(v.due) <= now);
  const card = due[0];
  async function rate(g: (typeof GRADES)[number][0]) {
    const r = review(card.fsrs as StoredCard | null, g);
    try {
      const saved = await api.saveVocab({ id: card.id, fsrs: r.card, due: r.due });
      setList(list!.map((v) => (v.id === card.id ? saved : v))); setShow(false); tickItalian(ledger);
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
  }
  return (
    <div className="page single">
      <Header title="Italian" />
      <section className="card flash">
        <div className="row-between"><h2 className="serif">Review</h2><span className="badge">{due.length} due</span></div>
        {!card ? <p className="muted">Nothing due. Tap words while reading to collect them.</p> : (
          <>
            <div className="flash-word serif">{card.word}</div>
            {card.context && <p className="muted center-text">“{card.context}”</p>}
            {!show ? <button className="btn primary" onClick={() => setShow(true)}>Show meaning</button> : (
              <>
                <p className="flash-meaning">{card.meaning ?? <span className="muted">No meaning saved.</span>}{card.meaning_source && <a className="muted small" href={card.meaning_source} target="_blank" rel="noreferrer"> · Wiktionary</a>}</p>
                <div className="chips">{GRADES.map(([g, n]) => <button key={n} className="btn small" onClick={() => void rate(g)}>{n}<span className="muted small"> · {preview(card.fsrs as StoredCard | null, g)}</span></button>)}</div>
              </>
            )}
          </>
        )}
      </section>
      <section className="card">
        <h2 className="serif">All words ({list?.length ?? 0})</h2>
        {list?.map((v) => (
          <div className="rule" key={v.id}>
            <div><div className="strong">{v.word}</div><div className="muted small">{v.meaning ?? '—'}{v.work ? ` · ${v.work}` : ''}</div></div>
            <button className="btn small" onClick={() => { if (confirm(`Delete “${v.word}”?`)) void api.deleteVocab(v.id).then(() => setList(list.filter((x) => x.id !== v.id))); }}>Delete</button>
          </div>
        ))}
      </section>
    </div>
  );
}
