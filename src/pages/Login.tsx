import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

type Mode = 'signin' | 'signup' | 'link';

export default function Login() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!supabase) {
    return <div className="login"><div className="card narrow"><h1 className="serif">Not connected yet</h1><p className="muted">The Supabase settings are missing in this build. See <code>docs/setup.md</code>.</p></div></div>;
  }
  const sb = supabase;
  const redirectTo = window.location.origin + window.location.pathname;

  const oauth = (provider: 'google' | 'github') => sb.auth.signInWithOAuth({ provider, options: { redirectTo } });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const res = mode === 'signin'
      ? await sb.auth.signInWithPassword({ email, password })
      : mode === 'signup'
        ? await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } })
        : await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } });
    setBusy(false);
    if (res.error) setMessage(res.error.message);
    else if (mode !== 'signin') setMessage('Check your inbox: we sent you a link.');
  }

  return (
    <div className="login">
      <div className="card narrow">
        <h1 className="serif">Daily Ledger</h1>
        <p className="muted">Sign in to see your day.</p>
        <div className="stack">
          <button className="btn wide" onClick={() => oauth('google')}>Continue with Google</button>
          <button className="btn wide" onClick={() => oauth('github')}>Continue with GitHub</button>
        </div>
        <div className="divider"><span>or with email</span></div>
        <form onSubmit={submit} className="stack">
          <label>Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          {mode !== 'link' && (
            <label>Password<input type="password" required minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          )}
          <button className="btn primary wide" disabled={busy}>
            {mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Email me a sign-in link'}
          </button>
        </form>
        {message && <p className="note">{message}</p>}
        <div className="switch">
          {mode !== 'signin' && <button className="link" onClick={() => setMode('signin')}>Sign in with password</button>}
          {mode !== 'signup' && <button className="link" onClick={() => setMode('signup')}>Create an account</button>}
          {mode !== 'link' && <button className="link" onClick={() => setMode('link')}>Use a sign-in link instead</button>}
        </div>
      </div>
    </div>
  );
}
