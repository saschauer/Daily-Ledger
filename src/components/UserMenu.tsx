import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { supabase } from '../lib/supabase';

/** Avatar button with a small menu: account info, Settings, Admin, Privacy, Sign out. */
export default function UserMenu() {
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const user = session?.user;
  const meta = (user?.user_metadata ?? {}) as Record<string, string | undefined>;
  const name = meta.full_name || meta.name || meta.user_name || user?.email || 'Account';
  const avatar = !broken ? meta.avatar_url || meta.picture : undefined;
  const initials = name.split(/[\s@._-]+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const isAdmin = user?.app_metadata?.role === 'admin';
  const provider = user?.app_metadata?.provider as string | undefined;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  return (
    <div className="user-menu" ref={ref}>
      <button className="avatar" aria-haspopup="menu" aria-expanded={open} aria-label="Account menu" onClick={() => setOpen(!open)}>
        {avatar ? <img src={avatar} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} /> : initials}
      </button>
      {open && (
        <div className="menu" role="menu">
          <div className="menu-head">
            <div className="strong">{name}</div>
            <div className="muted small">{user?.email}{provider ? ` · ${provider === 'github' ? 'GitHub' : provider === 'google' ? 'Google' : 'email'}` : ''}</div>
          </div>
          <Link role="menuitem" to="/settings" onClick={() => setOpen(false)}>Settings</Link>
          <Link role="menuitem" to="/widgets" onClick={() => setOpen(false)}>iPhone widgets</Link>
          {isAdmin && <Link role="menuitem" to="/admin" onClick={() => setOpen(false)}>Admin</Link>}
          <Link role="menuitem" to="/privacy" onClick={() => setOpen(false)}>Privacy &amp; legal notice</Link>
          <button role="menuitem" className="menu-danger" onClick={() => void supabase?.auth.signOut()}>Sign out</button>
        </div>
      )}
    </div>
  );
}
