import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import Nav from './components/Nav';
import { useLedger } from './lib/useLedger';
import History from './pages/History';
import Login from './pages/Login';
import Placeholder from './pages/Placeholder';
import SetPassword from './pages/SetPassword';
import { Toasts } from './lib/toast';
import Settings from './pages/Settings';
import Today from './pages/Today';

const SOON = [['/analytics', 'Analytics'], ['/sport', 'Sport'], ['/piano', 'Piano'], ['/math', 'Mental math'], ['/maps', 'Map quiz'], ['/library', 'Italian library'], ['/vocab', 'Vocabulary'], ['/sources', 'Sources']];

export default function App() {
  const { session, ready, recovery, endRecovery } = useAuth();
  let page;
  if (!ready) page = <div className="center muted">Loading…</div>;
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
  const initials = (session?.user?.user_metadata?.name as string | undefined)?.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || email.slice(0, 2).toUpperCase();
  return (
    <>
      <Nav streak={ledger.loading ? null : ledger.streaks.allCore} initials={initials} />
      {ledger.error && <div className="banner">Could not load your data: {ledger.error}</div>}
      {ledger.loading ? <div className="center muted">Loading your day…</div> : (
        <Routes>
          <Route path="/" element={<Today ledger={ledger} />} />
          <Route path="/history" element={<History ledger={ledger} />} />
          <Route path="/settings" element={<Settings ledger={ledger} />} />
          {SOON.map(([p, n]) => <Route key={p} path={p} element={<Placeholder title={n} />} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </>
  );
}
