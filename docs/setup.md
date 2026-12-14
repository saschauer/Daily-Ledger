# Setup

## What is in the shell
| File | What it does |
|---|---|
| `package.json` | Lists the libraries; `npm run dev` starts a local server, `npm run build` makes the site in `dist/` |
| `vite.config.ts` | Vite build settings; `BASE_PATH` decides subdomain (`/`) or path (`/Daily-Ledger/`) |
| `index.html`, `src/main.tsx` | Entry point; mounts React inside a HashRouter |
| `src/App.tsx` | Routes for every page in the design, each a placeholder for now |
| `src/lib/supabase.ts` | Creates the Supabase client from two public settings |
| `.github/workflows/deploy.yml` | On every push to `main`: install, build, publish to GitHub Pages |
| `.env.example` | Template for local Supabase settings (copy to `.env.local`, never commit it) |

## One-time steps (Stefan)
1. Create the empty public repo `saschauer/Daily-Ledger` (no README, license or .gitignore).
2. After the first push: repo Settings → Pages → Source: **GitHub Actions**.
3. DNS at the registrar: **CNAME** record, name `ledger`, value `saschauer.github.io`. Then repo Settings → Pages → Custom domain `ledger.saschauer.com` (already set by `public/CNAME`), tick **Enforce HTTPS** once the certificate is issued.
4. Supabase: create a free project (EU region). Copy Project URL and anon key into repo Settings → Secrets and variables → Actions → **Variables**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`. If using a path instead of a subdomain, also add `BASE_PATH` = `/Daily-Ledger/`.

## Run locally
```
npm install
cp .env.example .env.local   # fill in the two values
npm run dev
```
