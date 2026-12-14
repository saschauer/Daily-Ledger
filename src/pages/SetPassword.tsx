import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from '../lib/toast';

/**
 * Sets a new password for the signed-in user. Used after a "Forgot password?"
 * email link (Supabase signs you in with a one-time recovery session) and in
 * Settings → Change password.
 */
export default function SetPassword({ embedded = false, onDone }: { embedded?: boolean; onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pw !== pw2) { setMsg('The two passwords are different.'); return; }
    setBusy(true);
    const { error } = await supabase!.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { setMsg(error.message); return; }
    toast('Password changed');
    onDone();
  }

  const form = (
    <form onSubmit={submit} className="stack pw-form">
      <label>New password<input type="password" required minLength={8} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
      <label>Repeat new password<input type="password" required minLength={8} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></label>
      <p className="muted small">At least 8 characters.</p>
      {msg && <p className="note">{msg}</p>}
      <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
    </form>
  );
  if (embedded) return form;
  return (
    <div className="login">
      <div className="card narrow">
        <h1 className="serif">Set a new password</h1>
        <p className="muted">You opened a password reset link. Choose a new password to continue.</p>
        {form}
      </div>
    </div>
  );
}
