import { useEffect, useState } from 'react';
import * as api from '../lib/api';
import { toast } from '../lib/toast';

type Catalogue = Awaited<ReturnType<typeof api.loadCatalogue>>;
const KIND: Record<api.Place['kind'], string> = { home: 'Home', gym: 'Gym', bodyweight: 'Bodyweight' };

/** Status badge: only rows with two matching sources count as checked. */
export function Status({ s, tip }: { s: 'checked' | 'not checked'; tip?: string | null }) {
  return <span className={'badge tip ' + (s === 'checked' ? 'good' : 'warn')} tabIndex={0} data-tip={tip ?? (s === 'checked' ? 'Confirmed by two sources.' : 'Not confirmed by two sources yet.')}>{s}</span>;
}

/** Settings section: where you train and what equipment is there. */
export default function Places() {
  const [cat, setCat] = useState<Catalogue | null>(null);
  const [places, setPlaces] = useState<api.Place[]>([]);
  const [draft, setDraft] = useState<Partial<api.Place> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = () => Promise.all([api.loadCatalogue(), api.loadPlaces()])
    .then(([c, p]) => { setCat(c); setPlaces(p); setErr(null); })
    .catch((e: Error) => setErr(e.message));
  useEffect(() => { void load(); }, []);

  const typeName = (k: string) => cat?.equipment.find((e) => e.key === k)?.name ?? k;
  const machine = (id: string) => cat?.machines.find((m) => m.id === id);
  /** Everything usable at a place: chosen machines + gym equipment + ticked extras. */
  const equipmentOf = (p: Partial<api.Place>) => {
    const set = new Set<string>(p.kind === 'bodyweight' ? ['body only'] : ['body only', ...(p.equipment ?? [])]);
    for (const id of p.machine_ids ?? []) for (const e of machine(id)?.equipment ?? []) set.add(e);
    const gym = cat?.gyms.find((g) => g.id === p.gym_id);
    for (const e of gym?.equipment ?? []) set.add(e);
    return [...set];
  };

  async function save() {
    if (!draft) return;
    try {
      await api.savePlace({ ...draft, position: draft.position ?? places.length + 1 });
      setDraft(null); await load(); toast('Place saved');
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
  }
  async function remove(p: api.Place) {
    if (!confirm(`Remove "${p.name}"?`)) return;
    try { await api.deletePlace(p.id); await load(); toast('Place removed'); }
    catch (e) { toast(`Couldn't remove: ${(e as Error).message}`, 'error'); }
  }
  const toggle = (list: string[] | undefined, v: string) => {
    const s = new Set(list ?? []); if (s.has(v)) s.delete(v); else s.add(v); return [...s];
  };

  return (
    <section className="card">
      <div className="section-head">
        <h2 className="serif">Training places</h2>
        <button className="btn small" onClick={() => setDraft({ kind: 'home', name: 'Home gym', machine_ids: [], equipment: [] })}>Add place</button>
      </div>
      <p className="muted small">The sport plan will only suggest exercises for the equipment at the place you pick each day.</p>
      {err && <p className="note">{err}</p>}
      {places.length === 0 && !err && <p className="muted small">No places yet.</p>}
      {places.map((p) => (
        <div className="rule" key={p.id}>
          <div>
            <div className="strong">{p.name} <span className="badge">{KIND[p.kind]}</span></div>
            <div className="muted small">
              {p.machine_ids.map((id) => machine(id)).filter(Boolean).map((m) => `${m!.brand} ${m!.model}`).join(', ')}
              {p.machine_ids.length > 0 && ' · '}
              {equipmentOf(p).map(typeName).join(', ')}
            </div>
          </div>
          <span className="row-actions">
            <button className="btn small" onClick={() => setDraft({ ...p })}>Edit</button>
            <button className="btn small" onClick={() => void remove(p)}>Remove</button>
          </span>
        </div>
      ))}

      {draft && cat && (
        <div className="card dashed place-form">
          <div className="form-grid">
            <label>Kind
              <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as api.Place['kind'] })}>
                <option value="home">Home</option><option value="gym">Gym</option><option value="bodyweight">Bodyweight (anywhere)</option>
              </select>
            </label>
            <label>Name<input value={draft.name ?? ''} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
          </div>

          {draft.kind === 'home' && (
            <div className="stack">
              <div className="eyebrow">Machines from the catalogue</div>
              {cat.machines.length === 0 && <p className="muted small">The catalogue is empty so far.</p>}
              {cat.machines.map((m) => {
                const on = draft.machine_ids?.includes(m.id);
                return (
                  <label key={m.id} className="pick">
                    <input type="checkbox" checked={!!on} onChange={() => setDraft({ ...draft, machine_ids: toggle(draft.machine_ids, m.id) })} />
                    <span>
                      <span className="strong">{m.brand} {m.model}</span> <Status s={m.status} tip={m.note} />
                      <span className="muted small block">{m.equipment.map(typeName).join(', ')} · <a href={m.source_url} target="_blank" rel="noreferrer">source</a>{m.second_source_url && <> · <a href={m.second_source_url} target="_blank" rel="noreferrer">second source</a></>}</span>
                    </span>
                  </label>
                );
              })}
              <p className="muted small">Machine missing? Tick the equipment below instead; the admin can add it to the catalogue with a source.</p>
            </div>
          )}

          {draft.kind === 'gym' && (
            <label>Gym
              <select value={draft.gym_id ?? ''} onChange={(e) => setDraft({ ...draft, gym_id: e.target.value || null })}>
                <option value="">Not in the list — I'll tick the equipment myself</option>
                {cat.gyms.map((g) => <option key={g.id} value={g.id}>{g.name}, {g.city}{g.status === 'checked' ? '' : ' (equipment not checked)'}</option>)}
              </select>
            </label>
          )}

          {draft.kind !== 'bodyweight' && (
            <div className="stack">
              <div className="eyebrow">Equipment there</div>
              <div className="chips">
                {cat.equipment.filter((e) => e.key !== 'body only').map((e) => {
                  const fromMachine = equipmentOf({ ...draft, equipment: [] }).includes(e.key);
                  const on = fromMachine || draft.equipment?.includes(e.key);
                  return (
                    <button key={e.key} type="button" className={'chip' + (on ? ' on' : '')} aria-pressed={!!on} disabled={fromMachine}
                      title={fromMachine ? 'Comes with a chosen machine or gym' : undefined}
                      onClick={() => setDraft({ ...draft, equipment: toggle(draft.equipment, e.key) })}>
                      {on ? '✓ ' : ''}{e.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="chips">
            <button className="btn primary" disabled={!draft.name} onClick={() => void save()}>Save</button>
            <button className="btn" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}
