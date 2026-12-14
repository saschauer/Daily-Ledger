import { useState } from 'react';
import type * as api from '../lib/api';
import { supabase } from '../lib/supabase';
import { useAuth } from '../auth';
import type { useLedger } from '../lib/useLedger';
import { toast } from '../lib/toast';
import SetPassword from './SetPassword';
import Places from '../components/Places';
import * as apiCalls from '../lib/api';
import { Link } from 'react-router-dom';

type Ledger = ReturnType<typeof useLedger>;
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const blank: Partial<api.Task> = { name: '', url: '', tier: 'optional', weekdays: [1, 2, 3, 4, 5, 6, 7], minimum: '' };
const TIER_TIP: Record<api.Tier, string> = {
  core: 'Counts for its own streak and for the big all-core streak.',
  rotation: 'Shows on its days. Has no effect on the big streak.',
  optional: 'Extra links for spare time. No streak.',
};
// Planned connections, shown honestly as not connected yet.
const CONNECTIONS: [string, string][] = [
  ['Calendar', 'Busy days shorten the core'],
  ['Duolingo', 'Spanish streak and XP'],
  ['Codeforces', 'Contests and virtual contests'],
  ['LeetCode', 'Daily problem solved'],
];

/** Turns rows into a CSV file and downloads it. */
function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Settings({ ledger }: { ledger: Ledger }) {
  const { tasks, settings, completions, visits, restDays, actions } = ledger;
  const { session } = useAuth();
  const [draft, setDraft] = useState<Partial<api.Task> | null>(null);
  const [tz, setTz] = useState(settings?.timezone ?? 'Europe/Vienna');
  const [changingPw, setChangingPw] = useState(false);

  const user = session?.user;
  const provider = user?.app_metadata?.provider ?? 'email';
  const providerName = provider === 'github' ? 'GitHub' : provider === 'google' ? 'Google' : 'email';

  async function save() {
    if (!draft) return;
    const ok = await actions.saveTask({
      ...draft,
      url: draft.url?.trim() || null,
      minimum: draft.minimum?.trim() || null,
      position: draft.position ?? tasks.length + 1,
    });
    if (ok) setDraft(null);
  }
  function exportAll() {
    const name = (id: string | null) => tasks.find((t) => t.id === id)?.name ?? id;
    downloadCsv('daily-ledger-completions.csv', completions.map((c) => ({ day: c.day, task: name(c.task_id), minimum: c.minimum })));
    downloadCsv('daily-ledger-opened.csv', visits.map((v) => ({ day: v.day, opened_at: v.opened_at, task: name(v.task_id) })));
    downloadCsv('daily-ledger-tasks.csv', tasks.map(({ id: _id, ...t }) => ({ ...t, weekdays: t.weekdays.join(' ') })));
    downloadCsv('daily-ledger-rest-days.csv', restDays.map((d) => ({ day: d })));
    toast('Exported 4 CSV files');
  }

  async function deleteAccount() {
    if (!confirm('Delete your account and all its data? This cannot be undone.')) return;
    if (prompt('Type DELETE to confirm') !== 'DELETE') return;
    try { await apiCalls.accountAction('delete_self'); await supabase?.auth.signOut(); }
    catch (e) { toast(`Couldn't delete: ${(e as Error).message}`, 'error'); }
  }

  return (
    <div className="page single">
      <h1 className="serif big">Settings</h1>

      <section className="card">
        <div className="section-head"><h2 className="serif">Daily list</h2><button className="btn small" onClick={() => setDraft({ ...blank })}>Add task</button></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Task</th><th>Tier</th><th>Days</th><th>Minimum version (still counts)</th><th /></tr></thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t.id}>
                  <td><b>{t.name}</b>{t.url && <div className="muted small break">{t.url}</div>}</td>
                  <td><span className={'tier tip ' + t.tier} tabIndex={0} data-tip={TIER_TIP[t.tier]}>{t.tier}</span></td>
                  <td>{t.weekdays.length === 7 ? 'Every day' : t.weekdays.map((d) => DAYS[d - 1]).join(' ')}</td>
                  <td className="muted">{t.minimum ?? '—'}</td>
                  <td className="nowrap actions-cell">
                    <button className="btn small" onClick={() => setDraft({ ...t, url: t.url ?? '', minimum: t.minimum ?? '' })}>Edit</button>{' '}
                    <button className="btn small" onClick={() => { if (confirm(`Remove "${t.name}"? Its history is kept.`)) void actions.archiveTask(t.id); }}>Remove</button>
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
            <label>Link (optional)<input value={draft.url ?? ''} placeholder="https://…" inputMode="url" onChange={(e) => setDraft({ ...draft, url: e.target.value })} /></label>
            <label>Tier
              <select value={draft.tier} onChange={(e) => setDraft({ ...draft, tier: e.target.value as api.Tier })}>
                <option value="core">Core (counts for the big streak)</option>
                <option value="rotation">Rotation</option>
                <option value="optional">Optional</option>
              </select>
            </label>
            <label>Minimum version (optional)<input value={draft.minimum ?? ''} maxLength={200} placeholder="e.g. 15 minutes" onChange={(e) => setDraft({ ...draft, minimum: e.target.value })} /></label>
            <label>Ticks itself when you log in (optional)
              <select value={draft.area ?? ''} onChange={(e) => setDraft({ ...draft, area: (e.target.value || null) as api.Area | null })}>
                <option value="">— nothing, tick by hand —</option><option value="sport">Sport</option><option value="piano">Piano</option><option value="math">Mental math</option><option value="maps">Map quiz</option><option value="italian">Italian</option>
              </select>
            </label>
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
          <div className="chips"><button className="btn primary" disabled={!draft.name || !draft.weekdays?.length} onClick={() => void save()}>Save</button><button className="btn" onClick={() => setDraft(null)}>Cancel</button></div>
        </section>
      )}

      <div className="split">
        {settings && (
          <section className="card">
            <h2 className="serif">Streak rules</h2>
            <div className="rule">
              <div><div className="strong">Day starts at</div><div className="muted small">Work done after midnight still counts for the evening before.</div></div>
              <select value={settings.day_start_hour} onChange={(e) => void actions.saveSettings({ day_start_hour: Number(e.target.value) })}>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
              </select>
            </div>
            <div className="rule">
              <div><div className="strong">Rest days per week</div><div className="muted small">A rest day pauses streaks instead of breaking them.</div></div>
              <select value={settings.rest_days_per_week} onChange={(e) => void actions.saveSettings({ rest_days_per_week: Number(e.target.value) })}>
                {[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div className="rule">
              <div><div className="strong">Time zone</div><div className="muted small">Used for the day boundary.</div></div>
              <span className="row-actions">
                <input value={tz} onChange={(e) => setTz(e.target.value)} aria-label="Time zone" />
                {tz !== settings.timezone && <button className="btn small primary" onClick={() => void actions.saveSettings({ timezone: tz })}>Save</button>}
              </span>
            </div>
          </section>
        )}
        <section className="card">
          <h2 className="serif">Connections</h2>
          {CONNECTIONS.map(([n, d]) => (
            <div className="rule" key={n}>
              <div><div className="strong">{n}</div><div className="muted small">{d}</div></div>
              <span className="badge">Not connected yet</span>
            </div>
          ))}
        </section>
      </div>

      <Places />

      <section className="card">
        <div className="row-between">
          <div>
            <h2 className="serif">Account &amp; data</h2>
            <p className="muted small">Signed in with {providerName}{user?.email ? ` as ${user.email}` : ''} · data stored in Supabase (EU) · only you can see it.</p>
          </div>
          <div className="chips">
            {provider === 'email' && <button className="btn" onClick={() => setChangingPw(!changingPw)}>Change password</button>}
            <button className="btn" onClick={exportAll}>Export all data (CSV)</button>
            <button className="btn" onClick={() => void supabase?.auth.signOut()}>Sign out</button>
          </div>
        </div>
        {changingPw && <SetPassword embedded onDone={() => setChangingPw(false)} />}
        <div className="row-between danger-zone">
          <p className="muted small">Deleting your account removes all your tasks, history and settings immediately. Export first if you want a copy. <Link to="/privacy">Privacy &amp; legal notice</Link></p>
          <button className="btn danger" onClick={() => void deleteAccount()}>Delete my account</button>
        </div>
      </section>
    </div>
  );
}
