import { useEffect, useState } from 'react';
import * as api from '../lib/api';
import { toast } from '../lib/toast';
import { Status } from '../components/Places';

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const fmt = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const isBanned = (u: api.AdminUser) => !!u.banned_until && new Date(u.banned_until) > new Date();

/**
 * Admin (scope a): accounts without their data, the starter list for new
 * accounts, and the gym/machine catalogue. Nobody can read other users' logs
 * from here: the database only returns account details and a task count.
 */
export default function Admin() {
  const [users, setUsers] = useState<api.AdminUser[]>([]);
  const [starter, setStarter] = useState<api.StarterTask[]>([]);
  const [cat, setCat] = useState<Awaited<ReturnType<typeof api.loadCatalogue>> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [task, setTask] = useState<Partial<api.StarterTask> | null>(null);
  const [machine, setMachine] = useState<Partial<api.Machine> | null>(null);
  const [gym, setGym] = useState<Partial<api.Gym> | null>(null);

  const load = () => Promise.all([api.adminUsers(), api.loadStarterTasks(), api.loadCatalogue()])
    .then(([u, s, c]) => { setUsers(u); setStarter(s); setCat(c); setErr(null); })
    .catch((e: Error) => setErr(e.message));
  useEffect(() => { void load(); }, []);

  async function act(label: string, fn: () => Promise<unknown>) {
    try { await fn(); await load(); toast(label); } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
  }
  const typeName = (k: string) => cat?.equipment.find((e) => e.key === k)?.name ?? k;
  const toggle = (list: string[] | undefined, v: string) => { const s = new Set(list ?? []); if (s.has(v)) s.delete(v); else s.add(v); return [...s]; };
  const blankStatus = (row: { status?: string }) => row.status ?? 'not checked';

  const equipmentChips = (value: string[] | undefined, set: (v: string[]) => void) => (
    <div className="chips">
      {cat?.equipment.map((e) => {
        const on = value?.includes(e.key);
        return <button key={e.key} type="button" className={'chip' + (on ? ' on' : '')} aria-pressed={!!on} onClick={() => set(toggle(value, e.key))}>{on ? '✓ ' : ''}{e.name}</button>;
      })}
    </div>
  );

  return (
    <div className="page single">
      <h1 className="serif big">Admin</h1>
      {err && <p className="note">{err}</p>}

      <section className="card">
        <div className="section-head"><h2 className="serif">Accounts</h2><span className="muted small">{users.length} total · no personal logs shown</span></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Account</th><th>Login</th><th>Joined</th><th>Last sign-in</th><th>Tasks</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><b className="break">{u.email ?? '—'}</b>{isBanned(u) && <div><span className="badge warn">blocked</span></div>}</td>
                  <td>{u.provider ?? '—'}</td>
                  <td>{fmt(u.created_at)}</td>
                  <td>{fmt(u.last_sign_in_at)}</td>
                  <td>{u.task_count}</td>
                  <td className="nowrap actions-cell">
                    {isBanned(u)
                      ? <button className="btn small" onClick={() => void act('Account unblocked', () => api.accountAction('unban', u.id))}>Unblock</button>
                      : <button className="btn small" onClick={() => { if (confirm(`Block ${u.email}? They can no longer sign in.`)) void act('Account blocked', () => api.accountAction('ban', u.id)); }}>Block</button>}{' '}
                    <button className="btn small danger" onClick={() => { if (confirm(`Delete ${u.email} and all their data? This cannot be undone.`)) void act('Account deleted', () => api.accountAction('delete', u.id)); }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="section-head"><h2 className="serif">Starter list for new accounts</h2>
          <button className="btn small" onClick={() => setTask({ name: '', url: '', tier: 'optional', weekdays: [1, 2, 3, 4, 5, 6, 7], minimum: '' })}>Add</button></div>
        <p className="muted small">Copied once into each new account. Existing accounts are not changed.</p>
        {starter.map((t) => (
          <div className="rule" key={t.id}>
            <div><div className="strong">{t.name} <span className={'tier ' + t.tier}>{t.tier}</span></div>
              <div className="muted small">{t.weekdays.length === 7 ? 'Every day' : t.weekdays.map((d) => DAYS[d - 1]).join(' ')}{t.minimum ? ` · minimum: ${t.minimum}` : ''}</div></div>
            <span className="row-actions">
              <button className="btn small" onClick={() => setTask({ ...t, url: t.url ?? '', minimum: t.minimum ?? '' })}>Edit</button>
              <button className="btn small" onClick={() => { if (confirm(`Remove "${t.name}" from the starter list?`)) void act('Removed', () => api.deleteStarterTask(t.id)); }}>Remove</button>
            </span>
          </div>
        ))}
        {task && (
          <div className="card dashed place-form">
            <div className="form-grid">
              <label>Name<input value={task.name ?? ''} maxLength={80} onChange={(e) => setTask({ ...task, name: e.target.value })} /></label>
              <label>Link (optional)<input value={task.url ?? ''} onChange={(e) => setTask({ ...task, url: e.target.value })} /></label>
              <label>Tier<select value={task.tier} onChange={(e) => setTask({ ...task, tier: e.target.value as api.Tier })}><option value="core">Core</option><option value="rotation">Rotation</option><option value="optional">Optional</option></select></label>
              <label>Minimum version<input value={task.minimum ?? ''} maxLength={200} onChange={(e) => setTask({ ...task, minimum: e.target.value })} /></label>
            </div>
            <div className="chips">{DAYS.map((d, i) => { const on = task.weekdays?.includes(i + 1); return <button key={d} className={'chip' + (on ? ' on' : '')} onClick={() => { const s = new Set(task.weekdays); if (on) s.delete(i + 1); else s.add(i + 1); setTask({ ...task, weekdays: [...s].sort() }); }}>{d}</button>; })}</div>
            <div className="chips">
              <button className="btn primary" disabled={!task.name || !task.weekdays?.length} onClick={() => void act('Saved', async () => { await api.saveStarterTask({ ...task, url: task.url?.trim() || null, minimum: task.minimum?.trim() || null, position: task.position ?? starter.length + 1 }); setTask(null); })}>Save</button>
              <button className="btn" onClick={() => setTask(null)}>Cancel</button>
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <div className="section-head"><h2 className="serif">Machine catalogue</h2>
          <button className="btn small" onClick={() => setMachine({ kind: 'home gym', equipment: [], status: 'not checked' })}>Add machine</button></div>
        <p className="muted small">Every row needs a source. “Checked” needs a second, independent source and the date you compared them.</p>
        {cat?.machines.map((m) => (
          <div className="rule" key={m.id}>
            <div><div className="strong">{m.brand} {m.model} <Status s={m.status} tip={m.note} /></div>
              <div className="muted small">{m.kind} · {m.equipment.map(typeName).join(', ')} · <a href={m.source_url} target="_blank" rel="noreferrer">source</a>{m.second_source_url && <> · <a href={m.second_source_url} target="_blank" rel="noreferrer">second source</a></>}</div></div>
            <span className="row-actions">
              <button className="btn small" onClick={() => setMachine({ ...m })}>Edit</button>
              <button className="btn small" onClick={() => { if (confirm(`Delete ${m.brand} ${m.model}?`)) void act('Deleted', () => api.deleteCatalogueRow('machines', m.id)); }}>Delete</button>
            </span>
          </div>
        ))}
        {machine && (
          <div className="card dashed place-form">
            <div className="form-grid">
              <label>Brand<input value={machine.brand ?? ''} onChange={(e) => setMachine({ ...machine, brand: e.target.value })} /></label>
              <label>Model<input value={machine.model ?? ''} onChange={(e) => setMachine({ ...machine, model: e.target.value })} /></label>
              <label>Article number<input value={machine.article_no ?? ''} onChange={(e) => setMachine({ ...machine, article_no: e.target.value || null })} /></label>
              <label>Kind<select value={machine.kind} onChange={(e) => setMachine({ ...machine, kind: e.target.value })}>{['home gym', 'cardio', 'rack', 'bench', 'other'].map((k) => <option key={k}>{k}</option>)}</select></label>
              <label>Source (required)<input value={machine.source_url ?? ''} placeholder="https://…" onChange={(e) => setMachine({ ...machine, source_url: e.target.value })} /></label>
              <label>Second source<input value={machine.second_source_url ?? ''} placeholder="https://…" onChange={(e) => setMachine({ ...machine, second_source_url: e.target.value || null })} /></label>
              <label>Checked on<input type="date" value={machine.checked_on ?? ''} onChange={(e) => setMachine({ ...machine, checked_on: e.target.value || null })} /></label>
              <label>Status<select value={blankStatus(machine)} onChange={(e) => setMachine({ ...machine, status: e.target.value as 'checked' | 'not checked' })}><option>not checked</option><option disabled={!machine.second_source_url || !machine.checked_on}>checked</option></select></label>
            </div>
            <label>What it has (from the sources)<input value={machine.details ?? ''} maxLength={1000} onChange={(e) => setMachine({ ...machine, details: e.target.value || null })} /></label>
            <label>Note (what is or isn't confirmed)<input value={machine.note ?? ''} maxLength={500} onChange={(e) => setMachine({ ...machine, note: e.target.value || null })} /></label>
            <div className="eyebrow">Equipment types it covers</div>
            {equipmentChips(machine.equipment, (v) => setMachine({ ...machine, equipment: v }))}
            <div className="chips">
              <button className="btn primary" disabled={!machine.brand || !machine.model || !/^https?:\/\//.test(machine.source_url ?? '')}
                onClick={() => void act('Saved', async () => { await api.saveCatalogueRow('machines', machine); setMachine(null); })}>Save</button>
              <button className="btn" onClick={() => setMachine(null)}>Cancel</button>
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <div className="section-head"><h2 className="serif">Gyms</h2>
          <button className="btn small" onClick={() => setGym({ country: 'AT', equipment: [], status: 'not checked' })}>Add gym</button></div>
        <p className="muted small">Austria first. Equipment stays “not checked” unless the gym's own page lists it.</p>
        {cat?.gyms.length === 0 && <p className="muted small">No gyms yet.</p>}
        {cat?.gyms.map((g) => (
          <div className="rule" key={g.id}>
            <div><div className="strong">{g.name}, {g.city} <Status s={g.status} /></div>
              <div className="muted small">{g.chain ?? 'Independent'} · {g.equipment.map(typeName).join(', ') || 'equipment unknown'}{g.source_url && <> · <a href={g.source_url} target="_blank" rel="noreferrer">source</a></>}</div></div>
            <span className="row-actions">
              <button className="btn small" onClick={() => setGym({ ...g })}>Edit</button>
              <button className="btn small" onClick={() => { if (confirm(`Delete ${g.name}?`)) void act('Deleted', () => api.deleteCatalogueRow('gyms', g.id)); }}>Delete</button>
            </span>
          </div>
        ))}
        {gym && (
          <div className="card dashed place-form">
            <div className="form-grid">
              <label>Name<input value={gym.name ?? ''} onChange={(e) => setGym({ ...gym, name: e.target.value })} /></label>
              <label>Chain<input value={gym.chain ?? ''} onChange={(e) => setGym({ ...gym, chain: e.target.value || null })} /></label>
              <label>City<input value={gym.city ?? ''} onChange={(e) => setGym({ ...gym, city: e.target.value })} /></label>
              <label>Website<input value={gym.website ?? ''} onChange={(e) => setGym({ ...gym, website: e.target.value || null })} /></label>
              <label>Source for the equipment<input value={gym.source_url ?? ''} onChange={(e) => setGym({ ...gym, source_url: e.target.value || null })} /></label>
              <label>Checked on<input type="date" value={gym.checked_on ?? ''} onChange={(e) => setGym({ ...gym, checked_on: e.target.value || null })} /></label>
              <label>Status<select value={blankStatus(gym)} onChange={(e) => setGym({ ...gym, status: e.target.value as 'checked' | 'not checked' })}><option>not checked</option><option disabled={!gym.source_url || !gym.checked_on}>checked</option></select></label>
            </div>
            <div className="eyebrow">Equipment there</div>
            {equipmentChips(gym.equipment, (v) => setGym({ ...gym, equipment: v }))}
            <div className="chips">
              <button className="btn primary" disabled={!gym.name || !gym.city} onClick={() => void act('Saved', async () => { await api.saveCatalogueRow('gyms', gym); setGym(null); })}>Save</button>
              <button className="btn" onClick={() => setGym(null)}>Cancel</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
