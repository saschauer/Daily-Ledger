import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import * as api from '../lib/pianoApi';
import { isoWeekday, weekStart } from '../lib/day';
import Metronome from '../components/Metronome';
import PageHeader from '../components/PageHeader';
import { plural } from '../lib/format';
import Overview from '../components/piano/Overview';
import Repertoire from '../components/piano/Repertoire';
import Technique from '../components/piano/Technique';
import { fmtMinutes, type Ctx, type Ledger } from '../components/piano/ui';
import { indexRows, totalProgress } from '../components/piano/technique';
import '../styles/piano.css';

// The Technique tab lives at /piano/skills (the route that already exists), so no router change is needed.
const TABS: [string, string, string][] = [['/piano', 'Overview', ''], ['/piano/repertoire', 'Repertoire', '\u00a0& wishlist'], ['/piano/skills', 'Technique', ''], ['/piano/metronome', 'Metronome', '']];
const TITLES: Record<string, string> = { '/piano': 'Piano', '/piano/repertoire': 'Repertoire & wishlist', '/piano/skills': 'Technique', '/piano/metronome': 'Metronome' };

export default function Piano({ ledger }: { ledger: Ledger }) {
  const { pathname } = useLocation();
  const [data, setData] = useState<api.PianoData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => { setErr(null); api.loadPiano().then(setData).catch((e: Error) => setErr(e.message)); }, []);
  useEffect(load, [load]);

  /** Logging piano work ticks today's tasks linked to the piano area. */
  function tick() {
    for (const t of ledger.tasks.filter((x) => x.area === 'piano' && x.weekdays.includes(isoWeekday(ledger.today)))) {
      if (!ledger.history.done.get(t.id)?.has(ledger.today)) void ledger.actions.toggleDone(t.id);
    }
  }

  const summary = useMemo(() => {
    if (!data) return null;
    const now = new Date();
    const due = data.pieces.filter((p) => p.status === 'repertoire' && (!p.due || new Date(p.due) <= now)).length;
    const from = weekStart(ledger.today);
    const week = data.sessions.filter((s) => s.day >= from && s.day <= ledger.today).reduce((a, s) => a + s.minutes, 0);
    const tech = totalProgress(indexRows(data.technique));
    const goal = data.prefs.weekly_goal_minutes;
    return { due, week, goal, tech };
  }, [data, ledger.today]);

  const title = TITLES[pathname] ?? 'Piano';
  const update = useCallback((fn: (d: api.PianoData) => api.PianoData) => setData((d) => (d ? fn(d) : d)), []);
  const ctx: Ctx | null = data ? { ledger, data, setData, tick, update } : null;

  return (
    <div className="page piano">
      <PageHeader title={title}
        sub={pathname === '/piano/metronome' ? 'Steady clicks from the audio clock, accent on beat 1'
          : summary ? `${plural(summary.due, 'piece')} due · ${summary.goal ? `${summary.week} of ${summary.goal} minutes` : fmtMinutes(summary.week)} this week · ${plural(summary.tech.done, 'technique variant')} ticked`
          : 'Loading…'}
        actions={
          <nav className="pn-tabs" aria-label="Piano sections">
            {TABS.map(([to, n, more]) => <Link key={to} to={to} className={'pn-tab' + (pathname === to ? ' on' : '')} aria-current={pathname === to ? 'page' : undefined}>{n}{more && <span className="pn-tab-more">{more}</span>}</Link>)}
          </nav>
        } />

      {pathname === '/piano/metronome' ? <div className="pn-metro-page"><Metronome /><MetronomeHelp /></div>
        : err ? <section className="card pn-error" role="alert"><h2 className="serif">Couldn't load your piano data</h2><p className="muted">{err}</p><p className="small muted">Check your connection and try again. If this keeps happening after an update, the latest database migration may not be applied yet.</p><button className="btn primary" onClick={load}>Try again</button></section>
        : !ctx ? <Skeleton />
        : pathname === '/piano/repertoire' ? <Repertoire {...ctx} />
        : pathname === '/piano/skills' ? <Technique {...ctx} />
        : <Overview {...ctx} />}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="pn-cols" aria-busy="true" aria-label="Loading">
      <div className="pn-main">{[160, 220, 180].map((h, i) => <div key={i} className="card pn-skel" style={{ height: h }} />)}</div>
      <aside className="pn-side">{[140, 200].map((h, i) => <div key={i} className="card pn-skel" style={{ height: h }} />)}</aside>
    </div>
  );
}

function MetronomeHelp() {
  return (
    <section className="card">
      <h2 className="serif">How to use it</h2>
      <ul className="pn-list muted">
        <li>The ± buttons change the tempo by 1 or 5; with the slider focused, Space starts and stops.</li>
        <li>When a scale or arpeggio feels secure, tick it on the <Link to="/piano/skills">Technique</Link> page with the tempo you reached.</li>
        <li>Tap tempo: tap the button at least three times in the speed of a recording or a piece.</li>
      </ul>
    </section>
  );
}
