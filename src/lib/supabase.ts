import { createClient } from '@supabase/supabase-js';

// Both values are public by design; security comes from Row Level Security.
// Set them in .env.local for development and as repository variables for the deploy.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase = url && anonKey ? createClient(url, anonKey) : null;
