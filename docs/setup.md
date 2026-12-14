# Setup

## What is in the app
| File | What it does |
|---|---|
| `package.json` | Libraries and scripts: `npm run dev` (local server), `npm test` (unit tests), `npm run build` (site in `dist/`) |
| `vite.config.ts` | Vite build + `vite-plugin-pwa` (manifest, icons, service worker for "Add to Home Screen") |
| `index.html`, `src/main.tsx` | Entry point: fonts, auth provider, HashRouter |
| `src/auth.tsx` | Keeps the login session in React state |
| `src/App.tsx` | Login gate and routes; loads the ledger data once for all pages |
| `src/lib/supabase.ts` | Supabase client (publishable key, PKCE login flow) |
| `src/lib/api.ts` | All database reads/writes |
| `src/lib/day.ts` | Ledger day (starts at 04:00 in your time zone, DST-safe) |
| `src/lib/streaks.ts` (+ `.test.ts`) | Per-task streaks, all-core streak, rest-day rule; unit-tested with Vitest |
| `src/lib/useLedger.ts` | Loads settings, tasks, completions, visits, rest days; computes streaks |
| `src/pages/` | Login, Today, History, Settings (others are placeholders) |
| `src/components/` | Nav (burger menu, breadcrumbs, streak), Heatmap (hover/tap for day details) |
| `supabase/migrations/` | Database schema with Row Level Security |
| `.github/workflows/deploy.yml` | On push to `main`: test, build, publish to GitHub Pages |

## One-time steps (Stefan)

### Supabase project
1. Project URL: dashboard → green **Connect** button (or Settings → Data API). Publishable key: Settings → API Keys → `sb_publishable_…`.
2. GitHub repo → Settings → Secrets and variables → Actions → **Variables**: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`.
3. Apply the schema: either link the repo in Supabase (Integrations → GitHub, production branch `main`, directory `supabase`), or run once locally: `npx supabase link --project-ref YOUR-PROJECT-ID` then `npx supabase db push`.
4. Authentication → URL Configuration: Site URL `https://ledger.saschauer.com`; Redirect URLs: `https://ledger.saschauer.com/**` and `http://localhost:5173/**`.

### Login providers
- **Email** (on by default): Authentication → Sign In / Providers → Email: keep "Confirm email" on. The built-in email sender is meant for testing and has a very low hourly limit; for open sign-ups add a free SMTP sender (Authentication → Emails → SMTP settings).
- **GitHub**: GitHub → Settings → Developer settings → OAuth Apps → New. Homepage `https://ledger.saschauer.com`, callback `https://YOUR-PROJECT-ID.supabase.co/auth/v1/callback`. Paste Client ID + secret into Supabase → Providers → GitHub.
- **Google**: Google Cloud Console → new project → APIs & Services → OAuth consent screen (External; app name, your email) → Credentials → Create OAuth client ID → Web application. Authorized JavaScript origin `https://ledger.saschauer.com`; Authorized redirect URI `https://YOUR-PROJECT-ID.supabase.co/auth/v1/callback`. Paste Client ID + secret into Supabase → Providers → Google.

### Abuse protection (sign-ups are open)
- Authentication → Rate Limits: keep defaults or lower them.
- Authentication → Attack Protection: turn on CAPTCHA (Cloudflare Turnstile, free) once the sign-up form gets a CAPTCHA widget (planned).

## Run locally
```
npm install
cp .env.example .env.local   # fill in the two values
npm run dev                  # http://localhost:5173
npm test
```
