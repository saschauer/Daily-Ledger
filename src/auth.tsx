import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';

interface AuthState { session: Session | null; ready: boolean; recovery: boolean; endRecovery: () => void }
const AuthContext = createContext<AuthState>({ session: null, ready: false, recovery: false, endRecovery: () => {} });

/** Keeps the current login session in React state and follows sign-in/sign-out. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ session: Session | null; ready: boolean }>({ session: null, ready: !supabase });
  // True after a "Forgot password?" link: the user must set a new password first.
  const [recovery, setRecovery] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setState({ session: data.session, ready: true }));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setState({ session, ready: true });
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      // Remove ?code=… after the OAuth redirect so a reload does not reuse it.
      if (window.location.search.includes('code=')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.hash);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={{ ...state, recovery, endRecovery: () => setRecovery(false) }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
