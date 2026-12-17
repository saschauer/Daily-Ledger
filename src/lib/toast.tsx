import { useEffect, useState } from 'react';

/**
 * Tiny message system: toast('Saved') shows a short message at the bottom of
 * the screen. Kept outside React state so any module can call it.
 * toast('Task removed', 'ok', { action: { label: 'Undo', fn } }) adds a button,
 * which is how deletions are undone instead of asking "Are you sure?".
 */
type Action = { label: string; fn: () => void };
type Msg = { id: number; text: string; kind: 'ok' | 'error'; action?: Action };
let listeners: ((m: Msg[]) => void)[] = [];
let msgs: Msg[] = [];
let nextId = 1;

function emit() { for (const l of listeners) l(msgs); }
const dismiss = (id: number) => { msgs = msgs.filter((x) => x.id !== id); emit(); };

export function toast(text: string, kind: 'ok' | 'error' = 'ok', opts: { action?: Action } = {}) {
  const m: Msg = { id: nextId++, text, kind, action: opts.action };
  msgs = [...msgs.slice(-2), m];
  emit();
  setTimeout(() => dismiss(m.id), opts.action ? 7000 : kind === 'error' ? 6000 : 2200);
}

/**
 * Removes something with an "Undo" button instead of a confirm dialog.
 * hide() updates the screen at once; commit() runs only if Undo isn't pressed.
 */
export function removeWithUndo(text: string, hide: () => void, restore: () => void, commit: () => Promise<unknown>) {
  hide();
  let undone = false;
  toast(text, 'ok', { action: { label: 'Undo', fn: () => { undone = true; restore(); } } });
  setTimeout(() => {
    if (undone) return;
    commit().catch((e: Error) => { restore(); toast(`Couldn't remove: ${e.message}`, 'error'); });
  }, 7000);
}

export function Toasts() {
  const [list, setList] = useState<Msg[]>(msgs);
  useEffect(() => {
    listeners.push(setList);
    return () => { listeners = listeners.filter((l) => l !== setList); };
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((m) => (
        <div key={m.id} className={'toast ' + m.kind}>
          <span>{m.text}</span>
          {m.action && <button className="toast-action" onClick={() => { m.action!.fn(); dismiss(m.id); }}>{m.action.label}</button>}
        </div>
      ))}
    </div>
  );
}
