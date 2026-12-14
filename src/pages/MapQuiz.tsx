import { useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../lib/api';
import { isoWeekday } from '../lib/day';
import { toast } from '../lib/toast';
import type { useLedger } from '../lib/useLedger';

type Ledger = ReturnType<typeof useLedger>;
interface Country { id: string; name: string; capital: string; d: string; dot?: [number, number] }
interface MapData { meta: { source: string; width: number; height: number }; quiz: Country[]; context: string[] }
type Mode = 'click' | 'type' | 'capitals';

let cache: Promise<MapData> | null = null;
const loadMap = () => (cache ??= fetch(`${import.meta.env.BASE_URL}data/europe.json`).then((r) => r.json()));
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

/**
 * Seterra-style quiz. Colours like Seterra: white = found first try, yellow =
 * second, orange = third, red = shown after three misses.
 */
export default function MapQuiz({ ledger }: { ledger: Ledger }) {
  const [data, setData] = useState<MapData | null>(null);
  const [mode, setMode] = useState<Mode>('click');
  const [queue, setQueue] = useState<Country[]>([]);
  const [tries, setTries] = useState<Record<string, number>>({});   // wrong attempts per target
  const [done, setDone] = useState<Record<string, number>>({});     // id → attempts needed (1..4)
  const [flash, setFlash] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [hover, setHover] = useState<string | null>(null);
  const [started, setStarted] = useState<number | null>(null);
  const [rounds, setRounds] = useState<api.MapRound[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { void loadMap().then(setData); void api.loadMapRounds().then(setRounds).catch(() => {}); }, []);
  const target = queue[0];
  const finished = started !== null && queue.length === 0;

  function start(m: Mode) {
    if (!data) return;
    setMode(m); setQueue(shuffle(data.quiz)); setTries({}); setDone({}); setTyped(''); setStarted(Date.now());
    setTimeout(() => inputRef.current?.focus(), 0);
  }
  function resolve(ok: boolean) {
    if (!target) return;
    const wrong = tries[target.id] ?? 0;
    if (ok || wrong >= 2) {
      setDone({ ...done, [target.id]: ok ? wrong + 1 : 4 });
      if (!ok) setFlash(target.id);
      setQueue(queue.slice(1)); setTyped('');
    } else {
      setTries({ ...tries, [target.id]: wrong + 1 });
    }
  }
  function clickCountry(id: string) {
    if (mode !== 'click' || !target || done[id]) return;
    if (id !== target.id) setFlash(id);
    resolve(id === target.id);
  }
  function submitTyped(e: React.FormEvent) {
    e.preventDefault();
    if (!target || !typed.trim()) return;
    const want = mode === 'capitals' ? target.capital : target.name;
    resolve(norm(typed) === norm(want));
    setTyped('');
  }
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 900); return () => clearTimeout(t); }, [flash]);

  // Save the round once when it ends.
  const saved = useRef(false);
  useEffect(() => {
    if (!finished || saved.current || !data) return;
    saved.current = true;
    const first = Object.values(done).filter((n) => n === 1).length;
    const misses = Object.fromEntries(Object.entries(done).filter(([, n]) => n > 1).map(([id, n]) => [id, n - 1]));
    const round = { day: ledger.today, region: 'europe', mode, total: data.quiz.length, first_try: first, seconds: Math.max(1, Math.round((Date.now() - started!) / 1000)), misses };
    void api.saveMapRound(round).then(() => {
      setRounds([{ ...round, id: String(Date.now()), created_at: new Date().toISOString() }, ...rounds]);
      for (const t of ledger.tasks.filter((x) => x.area === 'maps' && x.weekdays.includes(isoWeekday(ledger.today)))) {
        if (!ledger.history.done.get(t.id)?.has(ledger.today)) void ledger.actions.toggleDone(t.id);
      }
      toast('Round saved');
    }).catch((e: Error) => toast(`Couldn't save: ${e.message}`, 'error'));
  }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!finished) saved.current = false; }, [finished]);

  const fill = (c: Country) => {
    if (flash === c.id) return target && c.id === target.id ? '#C0392B' : '#E8A598';
    if (mode !== 'click' && target?.id === c.id) return '#1F4D3F';
    const n = done[c.id];
    return n === 1 ? '#FFFFFF' : n === 2 ? '#F3D35B' : n === 3 ? '#E89A3C' : n === 4 ? '#C0392B' : hover === c.id ? '#D9D3C6' : '#C8C1B2';
  };
  const weakest = useMemo(() => {
    const tally: Record<string, number> = {};
    for (const r of rounds) for (const [id, n] of Object.entries(r.misses)) tally[id] = (tally[id] ?? 0) + n;
    return Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => [data?.quiz.find((q) => q.id === id)?.name ?? id, n] as const);
  }, [rounds, data]);

  if (!data) return <div className="page single"><p className="muted">Loading map…</p></div>;
  const pct = started ? Math.round((Object.values(done).filter((n) => n === 1).length / data.quiz.length) * 100) : 0;

  return (
    <div className="page single">
      <div className="row-between">
        <h1 className="serif big">Map quiz · Europe</h1>
        <div className="chips">
          {(['click', 'type', 'capitals'] as Mode[]).map((m) => <button key={m} className={'chip' + (mode === m && started ? ' on' : '')} onClick={() => start(m)}>{m === 'click' ? 'Click the country' : m === 'type' ? 'Type the name' : 'Type the capital'}</button>)}
        </div>
      </div>
      <section className="card map-card">
        {!started && <p className="muted">Pick a mode to start. {data.quiz.length} countries.</p>}
        {target && (
          <div className="row-between map-prompt">
            {mode === 'click' ? <span className="serif prompt">Click: <b>{target.name}</b></span>
              : <form onSubmit={submitTyped} className="answer-row">
                  <input ref={inputRef} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={mode === 'capitals' ? `Capital of the green country` : 'Name of the green country'} aria-label="Your answer" autoComplete="off" />
                  <button className="btn primary">Check</button>
                </form>}
            <span className="muted small">{data.quiz.length - queue.length}/{data.quiz.length} · {tries[target.id] ? `${3 - tries[target.id]} tries left` : '3 tries'}</span>
          </div>
        )}
        {finished && <p className="strong">Done: {pct}% first try in {Math.round((Date.now() - started!) / 1000)} s.</p>}
        <svg viewBox={`0 0 ${data.meta.width} ${data.meta.height}`} className="map" role="img" aria-label="Map of Europe">
          <rect width={data.meta.width} height={data.meta.height} fill="#DCE7EC" />
          {data.context.map((d, i) => <path key={i} d={d} fill="#EDEAE2" stroke="#C9C4B8" strokeWidth={0.5} />)}
          {data.quiz.map((c) => (
            <g key={c.id}>
              <path d={c.d} fill={fill(c)} stroke="#6E685E" strokeWidth={0.6} onClick={() => clickCountry(c.id)} onMouseEnter={() => setHover(c.id)} onMouseLeave={() => setHover(null)} className="country"><title>{done[c.id] || !started ? c.name : ''}</title></path>
              {c.dot && <circle cx={c.dot[0]} cy={c.dot[1]} r={6} fill={fill(c)} stroke="#6E685E" strokeWidth={1} onClick={() => clickCountry(c.id)} className="country" />}
            </g>
          ))}
        </svg>
        <div className="legend"><span><i style={{ background: '#fff', border: '1px solid #ccc' }} />first try</span><span><i style={{ background: '#F3D35B' }} />second</span><span><i style={{ background: '#E89A3C' }} />third</span><span><i style={{ background: '#C0392B' }} />shown</span></div>
      </section>
      <div className="split">
        <section className="card">
          <h2 className="serif">Recent rounds</h2>
          {rounds.length === 0 && <p className="muted small">No rounds yet.</p>}
          {rounds.slice(0, 8).map((r) => <div className="row-between line" key={r.id}><span>{r.day} · {r.mode}</span><span className="strong">{Math.round((r.first_try / r.total) * 100)}% · {r.seconds}s</span></div>)}
        </section>
        <section className="card">
          <h2 className="serif">Practise these</h2>
          {weakest.length === 0 ? <p className="muted small">Countries you miss often will show up here.</p>
            : weakest.map(([n, k]) => <div className="row-between line" key={n}><span>{n}</span><span className="muted small">{k} misses</span></div>)}
        </section>
      </div>
      <p className="muted small">Map: {data.meta.source}.</p>
    </div>
  );
}
