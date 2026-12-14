import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import UserMenu from './UserMenu';

const MENU: { group: string; items: [string, string, boolean][] }[] = [
  { group: 'Daily', items: [['/', 'Today', true], ['/history', 'History', true], ['/analytics', 'Analytics', true]] },
  { group: 'Training', items: [['/sport', 'Sport', true], ['/piano', 'Piano', true], ['/math', 'Mental math', true], ['/maps', 'Map quiz', true]] },
  { group: 'Language', items: [['/library', 'Italian library', true], ['/vocab', 'Vocabulary', true]] },
  { group: 'System', items: [['/settings', 'Settings', true], ['/sources', 'Sources', true], ['/widgets', 'iPhone widgets', true]] },
];

const EXTRA: Record<string, string> = { '/admin': 'Admin', '/privacy': 'Privacy', '/sport/plan': 'Sport › Plan', '/sport/history': 'Sport › History', '/sport/exercises': 'Sport › Exercises', '/piano/repertoire': 'Piano › Repertoire', '/piano/skills': 'Piano › Skills', '/piano/metronome': 'Piano › Metronome' };
const TITLES: Record<string, string> = Object.fromEntries(MENU.flatMap((g) => g.items.map(([p, n]) => [p, n])));

/** Header with burger menu, breadcrumb and the all-core streak. */
export default function Nav({ streak, initials, isAdmin = false }: { streak: number | null; initials?: string; isAdmin?: boolean }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const title = TITLES[pathname] ?? EXTRA[pathname] ?? (pathname.startsWith('/library/') ? 'Reader' : 'Today');
  const menu = isAdmin ? [...MENU, { group: 'Admin', items: [['/admin', 'Admin', true] as [string, string, boolean]] }] : MENU;

  return (
    <>
      <header className="nav">
        <div className="nav-left">
          <button className="icon-btn" aria-label="Open menu" onClick={() => setOpen(true)}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          <div className="nav-titles">
            <nav aria-label="Breadcrumb" className="crumbs"><Link to="/">Ledger</Link> › <span>{title}</span></nav>
            <div className="nav-title-row"><Link to="/" className="serif nav-title home-link" aria-label="Daily Ledger, go to Today">Daily Ledger</Link><span className="nav-date muted">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span></div>
          </div>
        </div>
        <div className="nav-right">
        {streak !== null && (
          <div className="pill" title="Days in a row with every core task done">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4.5 2-7.5 2 1.2 3 3 3 5" /></svg>
            <span className="pill-long">All-core streak · </span>{streak} {streak === 1 ? 'day' : 'days'}
          </div>
        )}
        <UserMenu />
        </div>
      </header>
      {open && (
        <div className="drawer-backdrop" onClick={() => setOpen(false)}>
          <nav className="drawer" aria-label="Main menu" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <span className="serif">Daily Ledger</span>
              <button className="icon-btn" aria-label="Close menu" onClick={() => setOpen(false)}>✕</button>
            </div>
            {menu.map((g) => (
              <div key={g.group}>
                <div className="drawer-group">{g.group}</div>
                {g.items.map(([path, name, built]) => (
                  <Link key={path} to={path} onClick={() => setOpen(false)} className={'drawer-item' + (path === pathname ? ' active' : '')}>
                    <span>{name}</span>{!built && <span className="muted small">soon</span>}
                  </Link>
                ))}
              </div>
            ))}
            <Link to="/privacy" onClick={() => setOpen(false)} className="drawer-item muted small">Privacy &amp; legal notice</Link>
          </nav>
        </div>
      )}
    </>
  );
}
