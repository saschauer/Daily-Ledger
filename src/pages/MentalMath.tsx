import { useEffect, useRef, useState } from 'react';
import * as api from '../lib/api';
import { isoWeekday } from '../lib/day';
import { generate, isCorrect, TOPICS, type Problem, type Topic } from '../lib/math';
import { toast } from '../lib/toast';
import type { useLedger } from '../lib/useLedger';

type Ledger = ReturnType<typeof useLedger>;
const LENGTHS = [60, 120, 300];

/** Timed rounds: as many correct answers as possible. Wrong answers show the solution and a hint. */
export default function MentalMath({ ledger }: { ledger: Ledger }) {
  const [topics, setTopics] = useState<Topic[]>(['fractions', 'multiply', 'percent']);
  const [length, setLength] = useState(120);
  const [running, setRunning] = useState(false);
  const [left, setLeft] = useState(0);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [input, setInput] = useState('');
  const [score, setScore] = useState({ correct: 0, attempted: 0 });
  const [feedback, setFeedback] = useState<{ ok: boolean; p: Problem } | null>(null);
  const [rounds, setRounds] = useState<api.MathRound[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const scoreRef = useRef(score); scoreRef.current = score;

  useEffect(() => { void api.loadMathRounds().then(setRounds).catch(() => {}); }, []);
  const next = () => setProblem(generate(topics[Math.floor(Math.random() * topics.length)]));

  function start() {
    setScore({ correct: 0, attempted: 0 }); setFeedback(null); setInput('');
    setLeft(length); setRunning(true); next();
    setTimeout(() => inputRef.current?.focus(), 0);
  }
  useEffect(() => {
    if (!running) return;
    if (left <= 0) { void finish(); return; }
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [running, left]); // eslint-disable-line react-hooks/exhaustive-deps

  async function finish() {
    setRunning(false);
    const s = scoreRef.current;
    if (s.attempted === 0) return;
    const round = { day: ledger.today, topics, seconds: length, correct: s.correct, attempted: s.attempted };
    try {
      await api.saveMathRound(round);
      setRounds([{ ...round, id: String(Date.now()), created_at: new Date().toISOString() }, ...rounds]);
      for (const t of ledger.tasks.filter((x) => x.area === 'math' && x.weekdays.includes(isoWeekday(ledger.today)))) {
        if (!ledger.history.done.get(t.id)?.has(ledger.today)) void ledger.actions.toggleDone(t.id);
      }
      toast(`Round saved: ${s.correct} correct`);
    } catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); }
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!problem || !input.trim()) return;
    const ok = isCorrect(problem, input);
    setScore({ correct: score.correct + (ok ? 1 : 0), attempted: score.attempted + 1 });
    setFeedback({ ok, p: problem });
    setInput(''); next();
  }

  const same = rounds.filter((r) => r.seconds === length && r.topics.slice().sort().join() === topics.slice().sort().join());
  const best = same.reduce((b, r) => Math.max(b, r.correct), 0);

  return (
    <div className="page single">
      <h1 className="serif big">Mental math</h1>
      <section className="card trainer">
        {!running ? (
          <>
            <div className="eyebrow">Topics</div>
            <div className="chips">
              {TOPICS.map(([k, n, d]) => {
                const on = topics.includes(k);
                return <button key={k} className={'chip tip' + (on ? ' on' : '')} data-tip={d} aria-pressed={on}
                  onClick={() => setTopics(on ? (topics.length > 1 ? topics.filter((t) => t !== k) : topics) : [...topics, k])}>{on ? '✓ ' : ''}{n}</button>;
              })}
            </div>
            <div className="eyebrow" style={{ marginTop: 14 }}>Length</div>
            <div className="chips">{LENGTHS.map((s) => <button key={s} className={'chip' + (s === length ? ' on' : '')} onClick={() => setLength(s)}>{s / 60} min</button>)}</div>
            <div className="row-between" style={{ marginTop: 16 }}>
              <span className="muted">Best with these settings: <b>{best || '—'}</b></span>
              <button className="btn primary" onClick={start}>Start</button>
            </div>
            {score.attempted > 0 && <p className="strong">Last round: {score.correct} of {score.attempted} correct.</p>}
          </>
        ) : (
          <>
            <div className="row-between"><span className="badge">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span><span className="strong">{score.correct} correct</span></div>
            <div className="problem serif">{problem?.text} =</div>
            <form onSubmit={submit} className="answer-row">
              <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} inputMode="text" autoComplete="off" aria-label="Your answer" placeholder="e.g. 19/24" />
              <button className="btn primary">Check</button>
            </form>
            {feedback && (feedback.ok
              ? <p className="ok strong">✓ Right</p>
              : <p className="note">✗ {feedback.p.text} = <b>{feedback.p.answer}</b>. {feedback.p.hint}</p>)}
            <button className="link small left" onClick={() => void finish()}>End round now</button>
          </>
        )}
      </section>
      <section className="card">
        <h2 className="serif">Recent rounds</h2>
        {rounds.length === 0 && <p className="muted small">No rounds yet.</p>}
        {rounds.slice(0, 10).map((r) => (
          <div className="row-between line" key={r.id}><span>{r.day} · {r.topics.map((t) => TOPICS.find((x) => x[0] === t)?.[1] ?? t).join(', ')} · {r.seconds / 60} min</span><span className="strong">{r.correct}/{r.attempted}</span></div>
        ))}
      </section>
    </div>
  );
}
