import { Link, Route, Routes } from 'react-router-dom';
import Placeholder from './pages/Placeholder';

// Routes mirror the design canvas. Each page is a placeholder until it is built.
const pages = [
  ['/', 'Today'], ['/history', 'History'], ['/analytics', 'Analytics'],
  ['/sport', 'Sport'], ['/sport/plan', 'Training plan'], ['/piano', 'Piano'],
  ['/math', 'Mental math'], ['/maps', 'Map quiz'], ['/library', 'Italian library'],
  ['/vocab', 'Vocabulary'], ['/sources', 'Sources'], ['/settings', 'Settings'],
] as const;

export default function App() {
  return (
    <div className="shell">
      <header className="top">
        <strong>Daily Ledger</strong>
        <nav>{pages.map(([path, name]) => <Link key={path} to={path}>{name}</Link>)}</nav>
      </header>
      <main>
        <Routes>
          {pages.map(([path, name]) => <Route key={path} path={path} element={<Placeholder title={name} />} />)}
        </Routes>
      </main>
    </div>
  );
}
