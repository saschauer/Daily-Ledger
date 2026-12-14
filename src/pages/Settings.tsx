import { useState } from 'react';
import * as api from '../lib/api';
import { supabase } from '../lib/supabase';
import type { useLedger } from '../lib/useLedger';

type Ledger = ReturnType<typeof useLedger>;
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const blank: Partial<api.Task> = { name: '', url: '', tier: 'optional', weekdays: [1, 2, 3, 4, 5, 6, 7], minimum: '' };

export default function Settings({ ledger }: { ledger: Ledger }) {
  const { tasks, settings } = ledger;
  const [draft, setDraft] = useState<Partial<api.Task> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    if (!draft) return;
    try {
      await api.saveTask({
        ...draft,
        url: draft.url?.trim() || null,
        minimum: draft.minimum?.trim() || null,
        position: draft.position ?? tasks.length + 1,
      });
      setDraft(null); setErr(null); await ledger.reload();
    } catch (e) { setErr((e as Error).message); }
  }
  async function saveRule(patch: Partial<api.Settings>) {
    ledger.setSettings({ ...settings!, ...patch });
    await api.saveSettings(patch);
  }

  return (
    <div className="page single">
      <h1 className="serif">Settings</h1>

      <section className="card">
        <div className="section-head"><h2 className="serif">Daily list</h2><button className="btn small" onClick={() => setDraft({ ...blank })}>Add task</button></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Task</th><th>Tier</th><th>Days</th><th>Minimum version</th><th /></tr></thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t.id}>
                  <td><b>{t.name}</b>{t.url && <div className="muted small">{t.url}</div>}</td>
                  <td><span className={'tier ' + t.tier}>{t.tier}</span></td>
                  <td>{t.weekdays.length === 7 ? 'Every day' : t.weekdays.map((d) => DAYS[d - 1]).join(' ')}</td>
                  <td className="muted">{t.minimum ?? '—'}</td>
                  <td className="nowrap">
                    <button className="btn small" onClick={() => setDraft({ ...t, url: t.url ?? '', minimum: t.minimum ?? '' })}>Edit</button>{' '}
                    <button className="btn small" onClick={() => { if (confirm(`Remove "${t.name}"? Its history is kept.`)) void api.archiveTask(t.id).then(ledger.reload); }}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {draft && (
        <section className="card dashed">
          <h2 className="serif">{draft.id ? 'Edit task' : 'New task'}</h2>
          <div className="form-grid">
            <label>Name<input value={draft.name ?? ''} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
            <label>Link (optional)<input value={draft.url ?? ''} placeholder="https://…" onChange={(e) => setDraft({ ...draft, url: e.target.value })} /></label>
            <label>Tier
              <select value={draft.tier} onChange={(e) => setDraft({ ...draft, tier: e.target.value as api.Tier })}>
                <option value="core">Core (counts for the big streak)</option>
                <option value="rotation">Rotation</option>
                <option value="optional">Optional</option>
              </select>
            </label>
            <label>Minimum version (optional)<input value={draft.minimum ?? ''} maxLength={200} onChange={(e) => setDraft({ ...draft, minimum: e.target.value })} /></label>
          </div>
          <div className="chips" role="group" aria-label="Days">
            {DAYS.map((d, i) => {
              const on = draft.weekdays?.includes(i + 1);
              return <button key={d} className={'chip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => {
                const set = new Set(draft.weekdays); if (on) set.delete(i + 1); else set.add(i + 1);
                setDraft({ ...draft, weekdays: [...set].sort() });
              }}>{d}</button>;
            })}
          </div>
          {err && <p className="note">{err}</p>}
          <div className="chips"><button className="btn primary" disabled={!draft.name || !draft.weekdays?.length} onClick={() => void save()}>Save</button><button className="btn" onClick={() => setDraft(null)}>Cancel</button></div>
        </section>
      )}

      {settings && (
        <section className="card">
          <h2 className="serif">Streak rules</h2>
          <div className="form-grid">
            <label>Day starts at
              <select value={settings.day_start_hour} onChange={(e) => void saveRule({ day_start_hour: Number(e.target.value) })}>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
              </select>
            </label>
            <label>Rest days per week
              <select value={settings.rest_days_per_week} onChange={(e) => void saveRule({ rest_days_per_week: Number(e.target.value) })}>
                {[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label>Time zone<input value={settings.timezone} onChange={(e) => ledger.setSettings({ ...settings, timezone: e.target.value })} onBlur={(e) => void saveRule({ timezone: e.target.value })} /></label>
          </div>
        </section>
      )}

      <section className="card row-between">
        <div><h2 className="serif">Account</h2><p className="muted small">Your data is only visible to you (Row Level Security).</p></div>
        <button className="btn" onClick={() => void supabase?.auth.signOut()}>Sign out</button>
      </section>
    </div>
  );
}
