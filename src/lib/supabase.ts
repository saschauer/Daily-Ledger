import { createClient } from '@supabase/supabase-js';

// Both values are public by design (Supabase calls it the "publishable" key);
// security comes from Row Level Security in the database.
// Set them in .env.local for development and as repository variables for the deploy.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase = url && key
  ? createClient(url, key, {
      auth: {
        // PKCE returns the login code in the query string (?code=…),
        // which does not collide with the HashRouter's #/ routes.
        flowType: 'pkce',
        detectSessionInUrl: true,
        persistSession: true,
      },
    })
  : null;
