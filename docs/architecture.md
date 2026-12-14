# Architecture (agreed direction, not built yet)

## Hosting
- **GitHub Pages** serves the built static site from this repo, deployed by a GitHub Actions workflow (`actions/deploy-pages`) on every push to `main`.
- **Custom domain**: Stefan's own domain (choice pending, see `open-questions.md`). Set in the repo's Pages settings plus a CNAME record at the registrar.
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
| d3-geo + topojson-client | Draws the map quiz from Natural Earth data |
| ts-fsrs | Spaced-repetition scheduling (vocabulary, piano pieces) |
| VexFlow | Draws generated sight-reading exercises as sheet music |
| tonal | Music theory helpers (keys, scales, intervals) |
| Web Audio API (browser) | Metronome |
| @fontsource-variable/inter, @fontsource/newsreader | Fonts bundled with the site (no Google Fonts requests) |
| Vitest | Unit tests for the day and streak logic |
| supabase (CLI, dev only) | Links the project and applies `supabase/migrations/` |

## Backend (Supabase)
| Part | What it does |
|---|---|
| Postgres | All data |
| Auth (GitHub OAuth) | Stefan's login; sign-ups disabled after his account exists |
| Row Level Security | Every table: a row is visible only when `user_id = auth.uid()`. The public anon key in the frontend is safe because of this |
| Edge Functions (Deno/TypeScript) | Server code: calendar feed, Codeforces/LeetCode/Duolingo sync, DeepL proxy (keeps the key secret), text import + verification |
| pg_cron | Runs the sync functions on a schedule |

## iPhone
- Home Screen web app: open in Brave or Safari → Share → Add to Home Screen (iOS 16.4+ allows third-party browsers to do this). Free.
- Widgets: Scriptable (free App Store app) runs a small JavaScript file that reads today's status from Supabase and draws a widget. iOS decides refresh timing.

## Migrations
Schema changes live in `supabase/migrations/` and are applied with the Supabase CLI (`supabase db push`) or by Claude through the Supabase connector, once agreed.
