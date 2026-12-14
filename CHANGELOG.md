# Changelog

## 2026-12-14 (late night)
- Stefan: added the Supabase URL and publishable key as GitHub repo variables, connected the database migrations and set the login URLs in Supabase.
- Architecture overview with diagram and request flow in `docs/architecture.md`; outdated rows fixed (open sign-ups, publishable key, planned parts marked).

## 2026-12-14 (night) — version one, branch `v1-ledger`
- Database schema with RLS: settings, tasks, completions, visits, rest days; starter tasks for new accounts.
- Login: Google, GitHub, email (password or link); open sign-ups.
- Today (core/rotation/optional, minimum versions, rest day, opened today, 16-week heatmap with hover, customize mode), History (month calendar + day detail), Settings (edit tasks, streak rules, sign out).
- Day logic (04:00 start, DST-safe) and streaks with 15 unit tests; tests run before every deploy.
- Phone: responsive layouts, Home Screen app manifest and icons, self-hosted fonts.
- Design: heatmap hover on the Today draft.

## 2026-12-14 (evening)
- Pushed to GitHub (`saschauer/daily-ledger`); custom domain `ledger.saschauer.com` via `public/CNAME`.
- Design: phone widget gallery with step-by-step install guide; "Widgets" in the menu.

## 2026-12-14 (later)
- MIT license, `verify-source-data` skill, enforcement plan for data checks, storage plan (library texts in a separate static repo), domain `saschauer.com` with `ledger.` subdomain, Bodycraft Elite exercise mapping in the training-plan design.

## 2026-12-14
- Repo created with project context (`CLAUDE.md`), docs (vision, architecture, data sources, integrity rules, decisions, roadmap, open questions), exported design drafts and the map-data build script. No app code yet.
