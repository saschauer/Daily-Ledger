import { useEffect, useRef, useState } from 'react';

/**
 * Metronome with the Web Audio API. Clicks are scheduled slightly ahead on the
 * audio clock (not with setInterval timing), so they stay steady.
 */
export default function Metronome() {
  const [bpm, setBpm] = useState(80);
  const [beats, setBeats] = useState(4);
  const [on, setOn] = useState(false);
  const [beat, setBeat] = useState(-1);
  const ctx = useRef<AudioContext | null>(null);
  const timer = useRef<number | null>(null);
  const nextTime = useRef(0);
  const count = useRef(0);
  const taps = useRef<number[]>([]);
  const cfg = useRef({ bpm, beats }); cfg.current = { bpm, beats };

  function click(time: number, accent: boolean) {
    const c = ctx.current!;
    const osc = c.createOscillator(), gain = c.createGain();
    osc.frequency.value = accent ? 1500 : 1000;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(accent ? 0.9 : 0.5, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
    osc.connect(gain).connect(c.destination);
    osc.start(time); osc.stop(time + 0.06);
  }
  function schedule() {
    const c = ctx.current!;
    while (nextTime.current < c.currentTime + 0.12) {
      const b = count.current % cfg.current.beats;
      click(nextTime.current, b === 0);
      const delay = Math.max(0, (nextTime.current - c.currentTime) * 1000);
      setTimeout(() => setBeat(b), delay);
      nextTime.current += 60 / cfg.current.bpm;
      count.current++;
    }
  }
  function start() {
    ctx.current ??= new AudioContext();
    void ctx.current.resume();
    count.current = 0; nextTime.current = ctx.current.currentTime + 0.05;
    timer.current = window.setInterval(schedule, 25);
    setOn(true);
  }
  function stop() { if (timer.current) clearInterval(timer.current); timer.current = null; setOn(false); setBeat(-1); }
  useEffect(() => () => stop(), []);
  function tap() {
    const now = performance.now();
    taps.current = [...taps.current.filter((t) => now - t < 3000), now];
    if (taps.current.length >= 3) {
      const gaps = taps.current.slice(1).map((t, i) => t - taps.current[i]);
      setBpm(Math.round(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)));
    }
  }

  return (
    <section className="card metronome">
      <h2 className="serif">Metronome</h2>
      <div className="bpm serif">{bpm}<span className="muted small"> bpm</span></div>
      <input type="range" min={30} max={240} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} aria-label="Tempo" />
      <div className="beats" aria-hidden="true">{Array.from({ length: beats }, (_, i) => <span key={i} className={i === beat ? 'on' + (i === 0 ? ' accent' : '') : ''} />)}</div>
      <div className="chips">
        <button className="btn small" onClick={() => setBpm(Math.max(30, bpm - 1))}>−1</button>
        <button className="btn small" onClick={() => setBpm(Math.min(240, bpm + 1))}>+1</button>
        <button className="btn small" onClick={tap}>Tap tempo</button>
        <label className="inline">Beats per bar
          <select value={beats} onChange={(e) => setBeats(Number(e.target.value))}>{[2, 3, 4, 5, 6, 7].map((n) => <option key={n}>{n}</option>)}</select>
        </label>
        <button className={'btn ' + (on ? '' : 'primary')} onClick={on ? stop : start}>{on ? 'Stop' : 'Start'}</button>
      </div>
    </section>
  );
}
