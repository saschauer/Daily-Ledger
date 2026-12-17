import { useEffect, useRef, useState } from 'react';

/**
 * Metronome with the Web Audio API. Clicks are scheduled slightly ahead on the
 * audio clock (not with setInterval timing), so they stay steady even when the page is busy.
 */
const MIN = 30, MAX = 240;
const clamp = (n: number) => Math.max(MIN, Math.min(MAX, Math.round(n)));

function useMetronome(initial: number) {
  const [bpm, setBpmRaw] = useState(clamp(initial));
  const [beats, setBeats] = useState(4);
  const [on, setOn] = useState(false);
  const [beat, setBeat] = useState(-1);
  const ctx = useRef<AudioContext | null>(null);
  const timer = useRef<number | null>(null);
  const nextTime = useRef(0);
  const count = useRef(0);
  const taps = useRef<number[]>([]);
  const cfg = useRef({ bpm, beats }); cfg.current = { bpm, beats };
  const setBpm = (n: number) => setBpmRaw(clamp(n));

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
    try {
      ctx.current ??= new AudioContext();
      void ctx.current.resume();
    } catch { return; }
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
      setBpm(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length));
    }
  }
  return { bpm, setBpm, beats, setBeats, on, beat, start, stop, tap, taps: taps.current.length };
}

/** Full metronome (Metronome tab) or a compact strip for the "Now studying" card. */
export default function Metronome({ compact = false, initialBpm = 80 }: { compact?: boolean; initialBpm?: number }) {
  const m = useMetronome(initialBpm);
  const dots = <div className="beats" aria-hidden="true">{Array.from({ length: m.beats }, (_, i) => <span key={i} className={i === m.beat ? 'on' + (i === 0 ? ' accent' : '') : ''} />)}</div>;

  if (compact) return (
    <div className="pn-metro-compact">
      <div className="pn-metro-line"><span className="serif pn-metro-bpm" aria-live="polite">{m.bpm} <small>bpm</small></span>{dots}</div>
      <div className="pn-metro-row">
        <button className="pn-dark-btn" aria-label="Slower by 2" onClick={() => m.setBpm(m.bpm - 2)}>− 2</button>
        <button className="pn-light-btn" aria-pressed={m.on} onClick={m.on ? m.stop : m.start}>{m.on ? 'Stop' : 'Start metronome'}</button>
        <button className="pn-dark-btn" aria-label="Faster by 2" onClick={() => m.setBpm(m.bpm + 2)}>+ 2</button>
      </div>
    </div>
  );

  return (
    <section className="pn-dark pn-metro" aria-label="Metronome">
      <div className="pn-head"><h2 className="serif">Metronome</h2><span className="pn-dark-muted small">Accent on beat 1 · Space starts and stops</span></div>
      <div className="pn-metro-big serif" aria-live="polite"><span>{m.bpm}</span><small> bpm</small></div>
      {dots}
      <input type="range" min={MIN} max={MAX} value={m.bpm} onChange={(e) => m.setBpm(Number(e.target.value))} aria-label="Tempo in beats per minute"
        onKeyDown={(e) => { if (e.key === ' ') { e.preventDefault(); if (m.on) m.stop(); else m.start(); } }} />
      <div className="pn-metro-row">
        <button className="pn-dark-btn" aria-label="Slower by 5" onClick={() => m.setBpm(m.bpm - 5)}>− 5</button>
        <button className="pn-dark-btn" aria-label="Slower by 1" onClick={() => m.setBpm(m.bpm - 1)}>− 1</button>
        <button className="pn-light-btn grow" aria-pressed={m.on} onClick={m.on ? m.stop : m.start}>{m.on ? 'Stop' : 'Start'}</button>
        <button className="pn-dark-btn" aria-label="Faster by 1" onClick={() => m.setBpm(m.bpm + 1)}>+ 1</button>
        <button className="pn-dark-btn" aria-label="Faster by 5" onClick={() => m.setBpm(m.bpm + 5)}>+ 5</button>
      </div>
      <div className="pn-metro-row wrap">
        <button className="pn-dark-btn grow" onClick={m.tap}>Tap tempo</button>
        <span className="pn-dark-muted small" id="pn-beats">Beats per bar</span>
        <div className="pn-seg" role="group" aria-labelledby="pn-beats">
          {[2, 3, 4, 5, 6].map((n) => <button key={n} className={m.beats === n ? 'on' : ''} aria-pressed={m.beats === n} onClick={() => m.setBeats(n)}>{n}</button>)}
        </div>
      </div>
    </section>
  );
}
