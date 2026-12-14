import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import ProviderIcon from '../components/ProviderIcon';

type Mode = 'signin' | 'signup' | 'link' | 'forgot';

const TITLE: Record<Mode, string> = {
  signin: 'Welcome back',
  signup: 'Create your account',
  link: 'Sign in with a link',
  forgot: 'Reset your password',
};

/** Decorative 16-week grid for the welcome panel (fixed pattern, not real data). */
function DemoGrid() {
  const shades = ['#E7E3DA', '#C8D6CF', '#8FB1A2', '#4F826D', '#1F4D3F'];
  const cells = Array.from({ length: 112 }, (_, i) => {
    const ramp = Math.min(4, Math.floor(i / 22) + ((i * 7) % 5 === 0 ? 0 : 1));
    return (i * 13) % 9 === 0 ? 0 : ramp;
  });
  return (
    <div className="demo-grid" aria-hidden="true">
      {cells.map((lv, i) => <span key={i} style={{ background: shades[lv] }} />)}
    </div>
  );
}

export default function Login() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!supabase) {
    return <div className="login"><div className="card narrow"><h1 className="serif">Not connected yet</h1><p className="muted">The Supabase settings are missing in this build. See <code>docs/setup.md</code>.</p></div></div>;
  }
  const sb = supabase;
  const redirectTo = window.location.origin + window.location.pathname;

  async function oauth(provider: 'google' | 'github') {
    const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) setMessage({ text: error.message, ok: false });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const res = mode === 'signin'
      ? await sb.auth.signInWithPassword({ email, password })
      : mode === 'signup'
        ? await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } })
        : mode === 'link'
          ? await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } })
          : await sb.auth.resetPasswordForEmail(email, { redirectTo });
    setBusy(false);
    if (res.error) setMessage({ text: res.error.message, ok: false });
    else if (mode === 'signup') setMessage({ text: 'Almost done: open the confirmation link we just emailed you.', ok: true });
    else if (mode === 'link') setMessage({ text: 'Check your inbox: we sent you a sign-in link.', ok: true });
    else if (mode === 'forgot') setMessage({ text: 'If an account exists for this email, a reset link is on its way.', ok: true });
  }
  const go = (m: Mode) => { setMode(m); setMessage(null); };

  return (
    <div className="login split-login">
      <section className="welcome">
        <div className="serif brand">Daily Ledger</div>
        <h1 className="serif">Do the few things that matter, every day.</h1>
        <p>Your daily list with a streak for each task and one big streak for the core. Everything else is optional.</p>
        <DemoGrid />
        <ul className="features">
          <li><b>Core, rotation, optional</b> — only the core counts for the big streak.</li>
          <li><b>Minimum versions</b> — a busy day can still count.</li>
          <li><b>Rest days</b> pause streaks instead of breaking them.</li>
        </ul>
      </section>

      <section className="card narrow login-card">
        <h2 className="serif">{TITLE[mode]}</h2>
        {(mode === 'signin' || mode === 'signup') && (
          <>
            <div className="stack">
              <button className="btn wide provider" onClick={() => void oauth('google')}>
                <ProviderIcon provider="google" />
                Continue with Google
              </button>
              <button className="btn wide provider" onClick={() => void oauth('github')}>
                <ProviderIcon provider="github" />
                Continue with GitHub
              </button>
            </div>
            <div className="divider"><span>or with email</span></div>
          </>
        )}
        <form onSubmit={submit} className="stack">
          <label>Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          {(mode === 'signin' || mode === 'signup') && (
            <label>
              <span className="row-between"><span>Password</span>
                {mode === 'signin' && <button type="button" className="link small" onClick={() => go('forgot')}>Forgot password?</button>}
              </span>
              <input type="password" required minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
          )}
          {mode === 'signup' && <p className="muted small">At least 8 characters. We'll email you a link to confirm the address.</p>}
          {mode === 'forgot' && <p className="muted small">We'll email you a link. It opens this site, where you choose a new password.</p>}
          <button className="btn primary wide" disabled={busy}>
            {busy ? 'One moment…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'link' ? 'Email me a sign-in link' : 'Email me a reset link'}
          </button>
        </form>
        {message && <p className={message.ok ? 'note ok' : 'note'}>{message.text}</p>}
        <div className="switch">
          {mode === 'signin' && <p className="small">New here? <button className="link" onClick={() => go('signup')}>Create an account</button></p>}
          {mode !== 'signin' && <p className="small">Have an account? <button className="link" onClick={() => go('signin')}>Sign in</button></p>}
          {mode !== 'link' && <button className="link small" onClick={() => go('link')}>Sign in with an email link instead</button>}
          <a className="small muted" href="#/privacy">Privacy &amp; legal notice</a>
        </div>
      </section>
    </div>
  );
}
