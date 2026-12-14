import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth';
import Nav from './components/Nav';
import { useLedger } from './lib/useLedger';
import History from './pages/History';
import Login from './pages/Login';
import Placeholder from './pages/Placeholder';
import SetPassword from './pages/SetPassword';
import Privacy from './pages/Privacy';
import Admin from './pages/Admin';
import Sport from './pages/Sport';
import MentalMath from './pages/MentalMath';
import MapQuiz from './pages/MapQuiz';
import Piano from './pages/Piano';
import { Library, Reader, Vocabulary } from './pages/Italian';
import { Toasts } from './lib/toast';
import Settings from './pages/Settings';
import Today from './pages/Today';

const SOON = [['/analytics', 'Analytics'], ['/sources', 'Sources']];

export default function App() {
  const { session, ready, recovery, endRecovery } = useAuth();
  const { pathname } = useLocation();
  let page;
  if (pathname === '/privacy' && !session) page = <Privacy />; // readable without an account
  else if (!ready) page = <div className="center muted">Loading…</div>;
  else if (!session) page = <Login />;
  else if (recovery) page = <SetPassword onDone={endRecovery} />;
  else page = <SignedIn />;
  return <>{page}<Toasts /></>;
}

/** Everything behind the login. Data is loaded once here and shared by the pages. */
function SignedIn() {
  const ledger = useLedger();
  const { session } = useAuth();
  const email = session?.user?.email ?? '';
  const isAdmin = session?.user?.app_metadata?.role === 'admin';
  const initials = (session?.user?.user_metadata?.name as string | undefined)?.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || email.slice(0, 2).toUpperCase();
  return (
    <>
      <Nav streak={ledger.loading ? null : ledger.streaks.allCore} initials={initials} isAdmin={isAdmin} />
      {ledger.error && <div className="banner">Could not load your data: {ledger.error}</div>}
      {ledger.loading ? <div className="center muted">Loading your day…</div> : (
        <Routes>
          <Route path="/" element={<Today ledger={ledger} />} />
          <Route path="/history" element={<History ledger={ledger} />} />
          <Route path="/settings" element={<Settings ledger={ledger} />} />
          <Route path="/privacy" element={<Privacy />} />
          {['/piano', '/piano/repertoire', '/piano/skills', '/piano/metronome'].map((p) => <Route key={p} path={p} element={<Piano ledger={ledger} />} />)}
          <Route path="/library" element={<Library />} />
          <Route path="/library/:work/:chapter" element={<Reader ledger={ledger} />} />
          <Route path="/vocab" element={<Vocabulary ledger={ledger} />} />
          <Route path="/math" element={<MentalMath ledger={ledger} />} />
          <Route path="/maps" element={<MapQuiz ledger={ledger} />} />
          {['/sport', '/sport/plan', '/sport/history', '/sport/exercises'].map((p) => <Route key={p} path={p} element={<Sport ledger={ledger} />} />)}
          {isAdmin && <Route path="/admin" element={<Admin />} />}
          {SOON.map(([p, n]) => <Route key={p} path={p} element={<Placeholder title={n} />} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </>
  );
}
