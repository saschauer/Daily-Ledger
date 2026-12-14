import { useEffect, useState } from 'react';

/**
 * Tiny message system: toast('Saved') shows a short message at the bottom of
 * the screen. Kept outside React state so any module can call it.
 */
type Msg = { id: number; text: string; kind: 'ok' | 'error' };
let listeners: ((m: Msg[]) => void)[] = [];
let msgs: Msg[] = [];
let nextId = 1;

function emit() { for (const l of listeners) l(msgs); }

export function toast(text: string, kind: 'ok' | 'error' = 'ok') {
  const m = { id: nextId++, text, kind };
  msgs = [...msgs.slice(-2), m];
  emit();
  setTimeout(() => { msgs = msgs.filter((x) => x.id !== m.id); emit(); }, kind === 'error' ? 6000 : 2200);
}

export function Toasts() {
  const [list, setList] = useState<Msg[]>(msgs);
  useEffect(() => {
    listeners.push(setList);
    return () => { listeners = listeners.filter((l) => l !== setList); };
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((m) => <div key={m.id} className={'toast ' + m.kind}>{m.text}</div>)}
    </div>
  );
}
