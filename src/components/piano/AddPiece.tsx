import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import * as api from '../../lib/pianoApi';
import { mainCatalogue, type ImslpHit, type ImslpWork } from '../../lib/imslp';
import { toast } from '../../lib/toast';
import { STATUS, STATUS_LABEL } from './Repertoire';
import { SectionHead } from './ui';

type Form = Partial<api.Piece>;
const http = (s: string | null | undefined) => (s && /^https?:\/\/\S+$/.test(s.trim()) ? s.trim() : null);
const blank: Form = { title: '', composer: '', status: 'wishlist' };

/**
 * "Add a piece": type a few letters → the Edge Function "imslp" searches IMSLP → pick a work →
 * its WORK INFO fields fill the form (only the ones the page has). Manual entry stays possible.
 */
export default function AddPiece({ editing, onSaved, onCancel }: { editing: api.Piece | null; onSaved: (p: api.Piece) => void; onCancel: () => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<ImslpHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState<string | null>(null);
  const [work, setWork] = useState<ImslpWork | null>(null);
  const [loadingWork, setLoadingWork] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(editing ? { ...editing } : null);
  const [saving, setSaving] = useState(false);
  const [active, setActive] = useState(-1);
  const seq = useRef(0);
  const listRef = useRef<HTMLUListElement>(null);

  // Debounced search: waits 400 ms after the last key press; late answers to old queries are ignored.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setHits(null); setSearchErr(null); setSearching(false); return; }
    const my = ++seq.current;
    setSearching(true);
    const t = setTimeout(() => {
      api.imslpSearch(term)
        .then((h) => { if (my === seq.current) { setHits(h); setSearchErr(null); setActive(-1); } })
        .catch((e: Error) => { if (my === seq.current) { setHits(null); setSearchErr(e.message); } })
        .finally(() => { if (my === seq.current) setSearching(false); });
    }, 400);
    return () => clearTimeout(t);
  }, [q]);

  async function pick(h: ImslpHit) {
    setLoadingWork(h.title);
    try {
      const w = await api.imslpWork(h.title);
      setWork(w);
      const base = form ?? blank;
      setForm({
        ...base,
        composer: w.composer ?? h.composer ?? base.composer ?? '',
        title: w.workTitle ?? h.work,
        catalogue: mainCatalogue(w.catalogue) ?? null,
        key: w.key ?? null,
        composed: w.composed?.slice(0, 60) ?? null,
        meta_source: w.key || w.composed ? w.url : null,
        imslp_url: w.url,
      });
      setHits(null); setQ('');
    } catch (e) { toast(`IMSLP: ${(e as Error).message}`, 'error'); }
    setLoadingWork(null);
  }

  function onKey(e: KeyboardEvent) {
    if (!hits?.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(hits.length - 1, a + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); }
    if (e.key === 'Enter' && active >= 0) { e.preventDefault(); void pick(hits[active]); }
    if (e.key === 'Escape') { setHits(null); }
  }
  useEffect(() => { listRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const set = (patch: Form) => setForm({ ...(form ?? blank), ...patch });
  const num = (s: string) => (s.trim() === '' ? null : Number(s));

  // Every check the database also enforces, explained in words before saving.
  function problems(f: Form): string[] {
    const out: string[] = [];
    if (!f.title?.trim()) out.push('Title is missing.');
    if (!f.composer?.trim()) out.push('Composer is missing.');
    if ((f.key || f.composed) && !http(f.meta_source)) out.push('Key and year need the link of the page they come from.');
    if (f.henle_level != null && (!Number.isInteger(f.henle_level) || f.henle_level < 1 || f.henle_level > 9)) out.push('Henle level is a whole number 1–9.');
    if (f.henle_level != null && !http(f.henle_source)) out.push('The Henle level needs its source link.');
    if (f.abrsm_grade != null && (!Number.isInteger(f.abrsm_grade) || f.abrsm_grade < 1 || f.abrsm_grade > 8)) out.push('ABRSM grade is a whole number 1–8.');
    if (f.abrsm_grade != null && !http(f.abrsm_source)) out.push('The ABRSM grade needs the syllabus page.');
    if (f.rcm_level && !http(f.rcm_source)) out.push('The RCM level needs its source link.');
    if (f.imslp_url && !/^https:\/\/imslp\.org\//.test(f.imslp_url)) out.push('The IMSLP link must start with https://imslp.org/.');
    return out;
  }

  async function save() {
    if (!form) return;
    const p = problems(form);
    if (p.length) { toast(p[0], 'error'); return; }
    setSaving(true);
    try {
      const row: Form = {
        id: form.id, title: form.title!.trim(), composer: form.composer!.trim(), catalogue: form.catalogue?.trim() || null, status: form.status ?? 'wishlist',
        key: form.key?.trim() || null, composed: form.composed?.trim() || null, meta_source: form.key || form.composed ? http(form.meta_source) : null,
        imslp_url: form.imslp_url?.trim() || null,
        henle_level: form.henle_level ?? null, henle_source: form.henle_level != null ? http(form.henle_source) : null,
        abrsm_grade: form.abrsm_grade ?? null, abrsm_source: form.abrsm_grade != null ? http(form.abrsm_source) : null,
        rcm_level: form.rcm_level?.trim() || null, rcm_source: form.rcm_level ? http(form.rcm_source) : null,
      };
      const saved = await api.savePiece(row);
      onSaved(saved);
      toast(form.id ? 'Piece saved' : `${saved.title} added`);
      setForm(null); setWork(null);
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
    setSaving(false);
  }
  function cancel() { setForm(null); setWork(null); onCancel(); }

  const issues = form ? problems(form) : [];
  const found = work ? ([['Composer', work.composer], ['Work title', work.workTitle], ['Catalogue', work.catalogue], ['Key', work.key], ['Composed', work.composed], ['First published', work.firstPublished], ['Instrumentation', work.instrumentation], ['Style', work.style]] as [string, string | undefined][]) : [];

  return (
    <section className="card pn-add" aria-labelledby="pn-add">
      <SectionHead title={form?.id ? 'Edit piece' : 'Add a piece'} id="pn-add">{!form && <button className="pn-link" onClick={() => setForm({ ...blank })}>Enter by hand</button>}</SectionHead>

      <label htmlFor="pn-q" className="pn-label">Search IMSLP</label>
      <div className="pn-search">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
        <input id="pn-q" type="search" value={q} placeholder="e.g. liebestraum, chopin nocturne 27" autoComplete="off"
          role="combobox" aria-expanded={!!hits?.length} aria-controls="pn-hits" aria-activedescendant={active >= 0 ? `pn-hit-${active}` : undefined}
          onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} />
        {searching && <span className="pn-spin" aria-label="Searching" />}
      </div>
      <div aria-live="polite" className="sr-only">{hits ? `${hits.length} results` : ''}</div>
      {searchErr && <div className="note pn-note" role="alert">Search failed: {searchErr}. You can still enter the piece by hand.</div>}
      {hits && hits.length === 0 && !searching && <div className="pn-empty small">No IMSLP work pages for “{q}”. Try the composer's name or another spelling (e.g. “Liebesträume”).</div>}
      {hits && hits.length > 0 && (
        <ul className="pn-hits" id="pn-hits" role="listbox" ref={listRef} aria-label="IMSLP results">
          {hits.map((h, i) => (
            <li key={h.title} id={`pn-hit-${i}`} role="option" aria-selected={i === active} data-i={i}>
              <button className={'pn-hit' + (i === active ? ' on' : '')} disabled={!!loadingWork} onClick={() => void pick(h)} tabIndex={-1}>
                <span className="strong">{h.work}</span><span className="small muted">{h.composer ?? 'Composer not in title'}</span>
                {loadingWork === h.title && <span className="pn-spin" aria-label="Loading work" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="small muted pn-hint">Pick a result and composer, title, catalogue number, key and year are filled in from the IMSLP work page. Fields the page does not have stay empty.</p>

      {work && (
        <div className="pn-found">
          <div className="pn-found-head"><span className="strong">From IMSLP</span><a className="small" href={work.url} target="_blank" rel="noreferrer">Open work page ↗</a></div>
          <dl>
            {found.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v ?? <span className="pn-src">not on the page</span>}</dd></div>)}
          </dl>
          {work.movements && (
            <details><summary className="small">{work.movementsHeader ?? `${work.movements.length} movements`}</summary>
              <ol className="small">{work.movements.map((m, i) => <li key={i}>{m}</li>)}</ol></details>
          )}
        </div>
      )}

      {form && (
        <div className="pn-form">
          <div className="form-grid">
            <label>Composer<input value={form.composer ?? ''} onChange={(e) => set({ composer: e.target.value })} required /></label>
            <label>Title<input value={form.title ?? ''} onChange={(e) => set({ title: e.target.value })} required /></label>
            <label>Catalogue no. (Op., BWV, S. …)<input value={form.catalogue ?? ''} onChange={(e) => set({ catalogue: e.target.value })} /></label>
            <label>Status<select value={form.status} onChange={(e) => set({ status: e.target.value as api.PieceStatus })}>{STATUS.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
            <label>Key<input value={form.key ?? ''} placeholder="from IMSLP" onChange={(e) => set({ key: e.target.value })} /></label>
            <label>Year / date of composition<input value={form.composed ?? ''} placeholder="from IMSLP" onChange={(e) => set({ composed: e.target.value })} /></label>
            {(form.key || form.composed) && <label>Source of key and year<input value={form.meta_source ?? ''} placeholder="https://imslp.org/wiki/…" onChange={(e) => set({ meta_source: e.target.value })} /></label>}
            <label>IMSLP page<input value={form.imslp_url ?? ''} placeholder="https://imslp.org/wiki/…" onChange={(e) => set({ imslp_url: e.target.value })} /></label>
          </div>
          <details className="pn-levels" open={form.henle_level != null || form.abrsm_grade != null || !!form.rcm_level}>
            <summary>Difficulty levels (Henle, ABRSM, RCM)</summary>
            <div className="form-grid">
              <label>Henle level (1–9)<input inputMode="numeric" value={form.henle_level ?? ''} onChange={(e) => set({ henle_level: num(e.target.value) })} /></label>
              <label>Henle source (required)<input value={form.henle_source ?? ''} placeholder="https://www.henle.de/…" onChange={(e) => set({ henle_source: e.target.value })} /></label>
              <label>ABRSM grade (1–8)<input inputMode="numeric" value={form.abrsm_grade ?? ''} onChange={(e) => set({ abrsm_grade: num(e.target.value) })} /></label>
              <label>ABRSM syllabus page (required)<input value={form.abrsm_source ?? ''} placeholder="https://…" onChange={(e) => set({ abrsm_source: e.target.value })} /></label>
              <label>RCM level<input value={form.rcm_level ?? ''} onChange={(e) => set({ rcm_level: e.target.value })} /></label>
              <label>RCM source (required)<input value={form.rcm_source ?? ''} placeholder="https://…" onChange={(e) => set({ rcm_source: e.target.value })} /></label>
            </div>
            <p className="small warm">A level is only saved with the page it comes from. Without it the piece shows “not checked” and is never used for suggestions.</p>
          </details>
          {issues.length > 0 && <ul className="pn-issues small" aria-live="polite">{issues.map((x) => <li key={x}>{x}</li>)}</ul>}
          <div className="pn-btnrow">
            <button className="pn-btn primary" disabled={issues.length > 0 || saving} onClick={() => void save()}>{saving ? 'Saving…' : form.id ? 'Save changes' : 'Save piece'}</button>
            <button className="pn-btn" onClick={cancel}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}
