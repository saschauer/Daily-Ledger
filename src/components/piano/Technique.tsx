import { useMemo, useState } from 'react';
import * as api from '../../lib/pianoApi';
import { addDays, weekStart } from '../../lib/day';
import { removeWithUndo, toast } from '../../lib/toast';
import {
  columns, HANDS, indexRows, keyLabel, keyLong, keyProgress, keysOf, keysStarted, newThisWeek, nextStep, pct, techniqueById,
  techniqueProgress, TECHNIQUES, targetProgress, totalProgress, variantId, variantLabel, type Index, type Technique as Tech,
} from './technique';
import { Bar, Ring, SectionHead, Sheet, shortDate, type Ctx } from './ui';

export default function Technique(ctx: Ctx) {
  const { data, ledger } = ctx;
  const ix = useMemo(() => indexRows(data.technique), [data.technique]);
  const [sel, setSel] = useState<string>(() => nextStep(ix)?.technique.id ?? 'major');
  const [open, setOpen] = useState<{ t: Tech; key: string; variant?: string } | null>(null);
  const t = techniqueById(sel)!;
  const total = totalProgress(ix);
  const week = newThisWeek(data.technique, ledger.today);
  const next = nextStep(ix);
  // Ticks per week, last 8 weeks (for the small chart).
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const from = addDays(weekStart(ledger.today), -7 * (7 - i)), to = addDays(from, 6);
    return { from, n: data.technique.filter((r) => r.reached_on >= from && r.reached_on <= to).length };
  });
  const wmax = Math.max(3, ...weeks.map((w) => w.n));
  const tp = techniqueProgress(ix, t);
  const started = keysStarted(ix, t);
  const groups = ['Scales', 'Arpeggios & chords', 'Other'] as const;

  return (
    <>
      <section className="card pn-tech-hero" aria-label="Technique progress">
        <div className="pn-hero-ring">
          <Ring value={total.done} max={total.total} size={96} stroke={9}><b>{pct(total)}%</b></Ring>
          <div>
            <div className="serif pn-hero-num">{total.done}<span className="muted"> / {total.total}</span></div>
            <div className="muted small">variants ticked across {TECHNIQUES.length} techniques</div>
          </div>
        </div>
        <div className="pn-hero-week">
          <div className={'pn-streakchip' + (week ? ' hot' : '')}>{week ? `+${week} new this week` : 'Nothing new this week yet'}</div>
          <div className="pn-mini-bars" role="img" aria-label={`Variants ticked per week, last 8 weeks: ${weeks.map((w) => w.n).join(', ')}`}>
            {weeks.map((w, i) => <div key={w.from} className={i === 7 ? 'now' : ''} style={{ height: `${Math.max(4, (w.n / wmax) * 100)}%` }} title={`Week of ${shortDate(w.from)}: ${w.n}`} />)}
          </div>
          <div className="small muted">last 8 weeks</div>
        </div>
        {next && (
          <div className="pn-next">
            <div className="eyebrow">Suggested next step</div>
            <div className="strong">{next.technique.name}, {keyLong(next.technique, next.key)}</div>
            <div className="small muted">{variantLabel(next.technique, next.variant)}</div>
            <button className="pn-btn primary" onClick={() => { setSel(next.technique.id); setOpen({ t: next.technique, key: next.key, variant: next.variant }); }}>Practise this</button>
          </div>
        )}
      </section>

      <div className="pn-tech">
        <nav className="card pn-tech-list" aria-label="Techniques">
          {groups.map((g) => (
            <div key={g} className="pn-tech-group">
              <div className="eyebrow">{g}</div>
              {TECHNIQUES.filter((x) => x.group === g).map((x) => {
                const p = techniqueProgress(ix, x);
                return (
                  <button key={x.id} className={'pn-tech-item' + (x.id === sel ? ' on' : '')} aria-current={x.id === sel} onClick={() => { setSel(x.id); document.getElementById('pn-tech-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
                    <span className="pn-tech-item-top"><span>{x.name}</span><span className="small muted">{pct(p)}%</span></span>
                    <Bar value={p.done} max={p.total} label={`${x.name} progress`} />
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <section className="card pn-tech-detail" id="pn-tech-detail" aria-labelledby="pn-tech-title">
          <SectionHead title={t.name} id="pn-tech-title"><span className="small muted">{started} of {keysOf(t.keys).length} {t.keys === 'notes' ? 'starting notes' : 'keys'} started</span></SectionHead>
          <p className="muted pn-desc">{t.desc}</p>
          <div className="pn-inline-progress"><Bar value={tp.done} max={tp.total} label={`${t.name}: variants ticked`} thick /><span className="small nowrap"><b>{tp.done}</b> / {tp.total}</span></div>
          <div className="small muted pn-dims">Each key: {[t.hands.map((h) => HANDS[h].toLowerCase()).join(' / '), t.art.length > 1 ? 'legato / staccato' : '', t.pos ? 'root position and both inversions' : '', `${t.oct[0]}–${t.oct[t.oct.length - 1]} octaves`].filter(Boolean).join(' × ')} = {columns(t).length * t.oct.length} variants</div>
          <div className={'pn-keygrid' + (t.keys === 'all' ? ' all' : '')}>
            {keysOf(t.keys).map((k) => {
              const p = keyProgress(ix, t, k);
              const best = Math.max(0, ...[...(ix.get(`${t.id}|${k}`)?.values() ?? [])].map((r) => r.bpm ?? 0));
              return (
                <button key={k} className={'pn-keytile' + (p.done === p.total ? ' full' : p.done ? ' some' : '')} onClick={() => setOpen({ t, key: k })}
                  aria-label={`${keyLong(t, k)}: ${p.done} of ${p.total} variants${best ? `, best ${best} bpm` : ''}`}>
                  <Ring value={p.done} max={p.total} size={44} stroke={4}><span className="pn-keyname">{keyLabel(k)}</span></Ring>
                  <span className="pn-keycount">{p.done}/{p.total}</span>
                  {best > 0 && <span className="pn-keybpm">{best}</span>}
                </button>
              );
            })}
          </div>
          <div className="pn-legend"><span><i className="ring-a" />in progress</span><span><i className="ring-b" />complete</span>{t.keys !== 'notes' && <span className="muted">lower case = minor</span>}</div>
        </section>
      </div>

      <Targets {...ctx} ix={ix} />

      {open && <KeySheet {...ctx} t={open.t} k={open.key} initial={open.variant} ix={ix} onClose={() => setOpen(null)} />}
    </>
  );
}

function KeySheet({ data, setData, update, ledger, tick, t, k, initial, ix, onClose }: Ctx & { t: Tech; k: string; initial?: string; ix: Index; onClose: () => void }) {
  const have = ix.get(`${t.id}|${k}`) ?? new Map<string, api.TechRow>();
  const [cur, setCur] = useState<string | null>(initial ?? null);
  const row = cur ? have.get(cur) : undefined;
  const [bpm, setBpm] = useState(row?.bpm ? String(row.bpm) : '');
  const [day, setDay] = useState(row?.reached_on ?? ledger.today);
  const [busy, setBusy] = useState(false);
  const p = keyProgress(ix, t, k);
  const cols = columns(t);

  function select(v: string) {
    setCur(v);
    const r = have.get(v);
    setBpm(r?.bpm ? String(r.bpm) : ''); setDay(r?.reached_on ?? ledger.today);
  }
  const bpmOk = bpm === '' || (/^\d+$/.test(bpm) && Number(bpm) >= 20 && Number(bpm) <= 400);
  async function tickIt() {
    if (!cur || !bpmOk) return;
    setBusy(true);
    try {
      const saved = await api.saveTechnique({ technique: t.id, key: k, variant: cur, bpm: bpm ? Number(bpm) : null, reached_on: day });
      setData({ ...data, technique: [...data.technique.filter((r) => !(r.technique === t.id && r.key === k && r.variant === cur)), saved] });
      if (!row) { tick(); toast(`✓ ${keyLong(t, k)}: ${variantLabel(t, cur)}`); } else toast('Updated');
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
    setBusy(false);
  }
  function untick() {
    if (!cur) return;
    const old = row!, v = cur;
    const same = (r: api.TechRow) => r.technique === t.id && r.key === k && r.variant === v;
    setBpm('');
    removeWithUndo(`Unticked: ${variantLabel(t, v)}`,
      () => update((d) => ({ ...d, technique: d.technique.filter((r) => !same(r)) })),
      () => update((d) => ({ ...d, technique: [...d.technique.filter((r) => !same(r)), old] })),
      () => api.deleteTechnique({ technique: t.id, key: k, variant: v }));
  }

  return (
    <Sheet label={`${t.name}, ${keyLong(t, k)}`} onClose={onClose} wide>
      <div className="pn-sheet-head">
        <Ring value={p.done} max={p.total} size={52} stroke={5}><span className="pn-keyname">{keyLabel(k)}</span></Ring>
        <div className="grow">
          <h2 className="serif">{keyLong(t, k)}</h2>
          <div className="small muted">{t.name} · {p.done} of {p.total} variants</div>
        </div>
        <button className="icon-btn pn-close" aria-label="Close" onClick={onClose}>✕</button>
      </div>
      <Bar value={p.done} max={p.total} label="Variants ticked in this key" thick />
      <p className="small muted pn-sheet-help">Tap a box to select it, then mark it as reached (optionally with the tempo). ✓ = you can play it.</p>
      <div className="pn-matrix-wrap">
        <table className="pn-matrix">
          <thead><tr><th scope="col"><span className="sr-only">Octaves</span></th>{cols.map((c, i) => <th key={i} scope="col"><b>{c.label}</b>{c.sub && <span>{c.sub}</span>}</th>)}</tr></thead>
          <tbody>
            {t.oct.map((o) => (
              <tr key={o}>
                <th scope="row">{o} oct.</th>
                {cols.map((c, i) => {
                  const v = variantId(c.hands, c.art, c.pos, o);
                  const r = have.get(v);
                  return (
                    <td key={i}>
                      <button className={'pn-cell' + (r ? ' done' : '') + (cur === v ? ' sel' : '')} aria-pressed={cur === v} data-autofocus={cur === v || (!cur && i === 0 && o === t.oct[0]) ? '' : undefined}
                        aria-label={`${variantLabel(t, v)}${r ? `, reached${r.bpm ? ` at ${r.bpm} bpm` : ''}` : ', not yet'}`} onClick={() => select(v)}>
                        {r ? <><span aria-hidden="true">✓</span>{r.bpm ? <small>{r.bpm}</small> : null}</> : <span aria-hidden="true" className="pn-cell-empty" />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {cur ? (
        <div className="pn-editor" aria-live="polite">
          <div className="strong">{variantLabel(t, cur)}</div>
          <div className="pn-editor-row">
            <label>Reached at (bpm)<input inputMode="numeric" value={bpm} placeholder="e.g. 120" aria-invalid={!bpmOk} onChange={(e) => setBpm(e.target.value.replace(/\D/g, '').slice(0, 3))} /></label>
            <label>Date<input type="date" value={day} max={ledger.today} onChange={(e) => setDay(e.target.value || ledger.today)} /></label>
          </div>
          <div className="pn-btnrow">
            <button className="pn-btn primary" disabled={busy || !bpmOk} onClick={() => void tickIt()}>{row ? 'Update' : '✓ Mark as reached'}</button>
            {row && <button className="pn-btn ghost danger" disabled={busy} onClick={() => untick()}>Untick</button>}
          </div>
        </div>
      ) : <div className="pn-empty small">Select a variant above.</div>}
    </Sheet>
  );
}

const emptyTarget = { title: '', source_url: '', technique: '', hands: '', octaves: '', bpm: '', due: '' };
function Targets({ data, setData, update, ix }: Ctx & { ix: Index }) {
  const [f, setF] = useState<typeof emptyTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const okUrl = (s: string) => /^https?:\/\/\S+$/.test(s.trim());
  const okBpm = (s: string) => s === '' || (/^\d+$/.test(s) && Number(s) >= 20 && Number(s) <= 400);
  const valid = f && f.title.trim() && okUrl(f.source_url) && okBpm(f.bpm);
  async function save() {
    if (!f || !valid || busy) return;
    setBusy(true);
    try {
      const saved = await api.saveTarget({ title: f.title.trim(), source_url: f.source_url.trim(), technique: f.technique || null, hands: (f.hands || null) as api.Target['hands'],
        octaves: f.octaves ? Number(f.octaves) : null, bpm: f.bpm ? Number(f.bpm) : null, due: f.due || null });
      setData({ ...data, targets: [...data.targets, saved] }); setF(null); toast('Target added');
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
    setBusy(false);
  }
  function del(g: api.Target) {
    removeWithUndo(`Target “${g.title}” removed`,
      () => update((d) => ({ ...d, targets: d.targets.filter((x) => x.id !== g.id) })),
      () => update((d) => ({ ...d, targets: [...d.targets.filter((x) => x.id !== g.id), g] })),
      () => api.deleteTarget(g.id));
  }
  return (
    <section className="card" aria-labelledby="pn-targets">
      <SectionHead title="Targets" id="pn-targets">{!f && <button className="pn-btn small" onClick={() => setF({ ...emptyTarget })}>Add target</button>}</SectionHead>
      <p className="small muted">Your own goals, for example from an exam syllabus. Write the requirement in your words and add the link to the page it comes from; nothing here is pre-filled.</p>
      {data.targets.length === 0 && !f && <div className="pn-empty">No targets yet.</div>}
      {data.targets.map((g) => {
        const p = targetProgress(ix, g);
        const t = g.technique ? techniqueById(g.technique) : undefined;
        return (
          <div className="pn-target" key={g.id}>
            <div className="pn-target-top">
              <div><div className="strong">{g.title}</div>
                <div className="small muted">{t ? [t.name, g.hands ? HANDS[g.hands].toLowerCase() : '', g.octaves ? `${g.octaves}+ octaves` : '', g.bpm ? `≥ ${g.bpm} bpm` : ''].filter(Boolean).join(' · ') : 'Not linked to a technique'}{g.due ? ` · by ${shortDate(g.due)}` : ''} · <a href={g.source_url} target="_blank" rel="noreferrer">source</a></div></div>
              <button className="pn-btn small ghost danger" aria-label={`Remove target ${g.title}`} onClick={() => del(g)}>Remove</button>
            </div>
            {p && <div className="pn-inline-progress"><Bar value={p.done} max={p.total} label={`${g.title} progress`} tone={p.done === p.total ? 'warm' : 'accent'} /><span className="small nowrap">{p.done} / {p.total} keys</span></div>}
          </div>
        );
      })}
      {f && (
        <div className="pn-form">
          <div className="form-grid">
            <label>Target (your words)<input value={f.title} maxLength={160} placeholder="e.g. Major scales, hands together, 4 octaves" onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
            <label>Source link (required)<input value={f.source_url} placeholder="https://… syllabus page" aria-invalid={!!f.source_url && !okUrl(f.source_url)} onChange={(e) => setF({ ...f, source_url: e.target.value })} /></label>
            <label>Technique (for the progress bar)<select value={f.technique} onChange={(e) => setF({ ...f, technique: e.target.value })}><option value="">—</option>{TECHNIQUES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
            <label>Hands<select value={f.hands} onChange={(e) => setF({ ...f, hands: e.target.value })}><option value="">any</option><option value="hs">separately</option><option value="ht">together</option></select></label>
            <label>At least … octaves<select value={f.octaves} onChange={(e) => setF({ ...f, octaves: e.target.value })}><option value="">any</option>{[1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></label>
            <label>At least … bpm<input inputMode="numeric" value={f.bpm} aria-invalid={!okBpm(f.bpm)} onChange={(e) => setF({ ...f, bpm: e.target.value.replace(/\D/g, '').slice(0, 3) })} /></label>
            <label>By (optional)<input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></label>
          </div>
          <div className="pn-btnrow"><button className="pn-btn primary" disabled={!valid || busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save target'}</button><button className="pn-btn" onClick={() => setF(null)}>Cancel</button></div>
        </div>
      )}
    </section>
  );
}
