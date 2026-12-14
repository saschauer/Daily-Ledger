# Architecture

Version one (Today, History, Settings, login, streaks, phone install) is built on branch `v1-ledger`. Rows marked *planned* are agreed direction, not built yet.

## Overview

```mermaid
flowchart LR
  subgraph Phone_and_Desktop["Your devices"]
    B["Browser or Home Screen app<br/>(React app, service worker)"]
    W["Scriptable widget<br/>(planned)"]
  end
  subgraph GitHub
    R["Repo saschauer/Daily-Ledger"]
    A["GitHub Actions<br/>npm test, npm run build"]
    P["GitHub Pages<br/>ledger.saschauer.com"]
  end
  subgraph Supabase["Supabase (EU, Frankfurt)"]
    AU["Auth<br/>Google, GitHub, email"]
    DB[("Postgres<br/>with Row Level Security")]
    EF["Edge Functions + pg_cron<br/>(planned)"]
  end
  SMTP["Resend SMTP<br/>(sign-up and login emails)"]
  OAuth["Google / GitHub<br/>login screens"]

  R -- push to main --> A -- deploys static files --> P
  B -- loads HTML, JS, CSS --> P
  B -- login --> AU
  AU -- redirect --> OAuth
  AU -- sends emails --> SMTP
  B -- "reads/writes with<br/>publishable key + user token" --> DB
  W -. reads today's status .-> DB
  EF -. syncs, imports .-> DB
```

How one request flows, step by step:

1. **Loading the site.** The browser downloads the built files (HTML, JavaScript, CSS, fonts, icons) from GitHub Pages. GitHub only serves files; it runs no code and stores no user data. The service worker (vite-plugin-pwa) caches them so the app opens fast and installs on the Home Screen.
2. **Logging in.** supabase-js sends you to Supabase Auth. For Google or GitHub, Auth redirects to their login screen and back with a one-time `?code=` (PKCE flow), which supabase-js swaps for a session token. For email, Auth sends a confirmation or login link through Resend.
3. **Reading and writing data.** Every request to Postgres carries two things: the **publishable key** (says "this is the Daily Ledger app", is public by design) and your **session token** (says "this is user X"). Postgres checks each row against Row Level Security: a row is returned or changed only if its `user_id` is the user in the token. That is why the publishable key can sit in public JavaScript.
4. **New account.** A database trigger (`handle_new_user`) creates the settings row and starter tasks the moment Auth creates a user.
5. **Deploying a change.** A push to `main` runs GitHub Actions: install (`npm ci`), unit tests (`npm test`), build (`npm run build`, with the Supabase URL and publishable key from the repo variables), then publish to Pages. If a test fails, nothing is deployed.
6. **Database changes.** Schema changes are SQL files in `supabase/migrations/`, applied by the Supabase GitHub integration or `npx supabase db push`. The database is never changed by hand, so the repo always describes it.

What lives where: code and design in GitHub; your personal data only in Supabase; secrets (Supabase secret key, Resend API key, OAuth client secrets) only in the Supabase dashboard, never in the repo.

## Hosting
- **GitHub Pages** serves the built static site from this repo, deployed by a GitHub Actions workflow (`actions/deploy-pages`) on every push to `main`.
- **Custom domain**: `ledger.saschauer.com`, set by `public/CNAME` plus a CNAME record at the registrar.
- **Supabase** (cloud, EU region) does everything that needs a server, so Stefan's home server can be off.

## Where content lives
| Content | Where | Why |
|---|---|---|
| Italian library texts | Separate public repo `Daily-Ledger-library`, served as static files by GitHub Pages | Fixed, public-domain files; git history is the audit trail; keeps this repo small (Pages sites max 1 GB, 100 GB/month soft bandwidth) |
| Map and country data | Bundled into the app build | Small, pinned versions |
| Your data (logs, progress, words, reviews, settings) | Supabase Postgres | Small: kilobytes per day; the 500 MB free database lasts years |
| Piano scores | Not hosted; linked to IMSLP | Scores carry their own licenses; we only store metadata |
| Library metadata (title, author, level, hash, URLs) | Supabase | Needed for queries and progress |

Texts are fetched once, verified and stored. They are not fetched live from Wikisource on every read: live fetching is slower, can hit rate limits, breaks offline use, and the text could change after it was verified.

## Domain
`saschauer.com` (bought 2026-12-14). The ledger runs at `ledger.saschauer.com` (CNAME → `saschauer.github.io`), leaving the apex free for a personal homepage later. Domain verified in GitHub account settings to prevent takeover.

## Frontend
| Library | What it does here |
|---|---|
| Vite | Dev server and build tool |
| React + TypeScript | UI components with type checking |
| react-router (HashRouter) | Page navigation; hash URLs because GitHub Pages cannot rewrite paths |
| @supabase/supabase-js | Login and all database reads/writes |
| date-fns + date-fns-tz | Day boundary at 04:00 Europe/Vienna, streak maths |
| vite-plugin-pwa | Web app manifest + service worker, so iPhone "Add to Home Screen" opens it like an app |
| d3-geo + topojson-client, *planned* | Draws the map quiz from Natural Earth data |
| ts-fsrs, *planned* | Spaced-repetition scheduling (vocabulary, piano pieces) |
| VexFlow, *planned* | Draws generated sight-reading exercises as sheet music |
| tonal, *planned* | Music theory helpers (keys, scales, intervals) |
| Web Audio API (browser), *planned* | Metronome |
| @fontsource-variable/inter, @fontsource/newsreader | Fonts bundled with the site (no Google Fonts requests) |
| Vitest | Unit tests for the day and streak logic |
| supabase (CLI, dev only) | Links the project and applies `supabase/migrations/` |

## Backend (Supabase)
| Part | What it does |
|---|---|
| Postgres | All data |
| Auth | Google, GitHub and email login; open sign-ups. Emails sent through Resend (SMTP) |
| Row Level Security | Every table: a row is visible only when `user_id = auth.uid()`. The public publishable key in the frontend is safe because of this |
| Edge Functions (Deno/TypeScript), *planned* | Server code: calendar feed, Codeforces/LeetCode/Duolingo sync, DeepL proxy (keeps the key secret), text import + verification |
| Edge Function `account` | Deletes your own account; for admins also blocks/unblocks/deletes accounts. Runs on Supabase because it needs the secret key |
| pg_cron, *planned* | Runs the sync functions on a schedule |

## iPhone
- Home Screen web app: open in Brave or Safari → Share → Add to Home Screen (iOS 16.4+ allows third-party browsers to do this). Free.
- Widgets: Scriptable (free App Store app) runs a small JavaScript file that reads today's status from Supabase and draws a widget. iOS decides refresh timing.

## Migrations
Schema changes live in `supabase/migrations/` and are applied with the Supabase CLI (`supabase db push`) or by Claude through the Supabase connector, once agreed.
