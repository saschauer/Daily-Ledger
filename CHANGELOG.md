# Changelog

## 2026-12-17 (piano v2, branch `piano-v2`)
- Piano pages rebuilt to match the approved drafts (`Piano.dc.html`, `PianoRepertoire.dc.html`): page header with summary line and segmented tabs (Overview, Repertoire & wishlist, Technique, Metronome), two-column overview, dark "Now studying" card with a compact metronome, "Keys at a glance" grid, sources box.
- IMSLP search when adding a piece: Edge Function `imslp` (signed-in users only) proxies IMSLP's MediaWiki API; picking a result fills composer, title, catalogue number, key and year from the work page's WORK INFO block and stores the page as the source. Fields the page lacks stay empty. Parser in `src/lib/imslp.ts` (copied to `supabase/functions/imslp/parse.ts`, a test keeps them identical), unit-tested with a hand-written fixture.
- Technique tracker (replaces the 1–5 self-rating, whose table `piano_ratings` is kept but no longer shown): 13 techniques × 12 or 24 keys × variants (hands, 1–4 octaves, legato/staccato, inversions), key tiles with progress rings, a variant matrix per key with "reached at … bpm" and date, totals, "new this week", suggested next step, and user-entered Targets with a required source link.
- Practice: minutes this week against a weekly goal you set, minutes per day, practice-day streak, undo for removed sessions; review buttons show the next interval.
- Repertoire: status bar, black/white filter pills, year · key column with its source, memory strength from FSRS, inline status change, delete with Undo (no browser dialogs), "Suggested next" from your own wishlist by checked Henle level.
- Deletions (pieces, sessions, targets, ticked variants) use the shared Undo toast (`removeWithUndo`) instead of browser dialogs; dates shown as "14 Dec" via `src/lib/format.ts`; page header via `PageHeader`.
- Migration `20261215020000_piano_technique.sql`: tables `piano_technique`, `piano_targets`, `piano_prefs`; columns `key`, `composed`, `meta_source` on `pieces`.

## 2026-12-14 (late, v1.8 interaction polish)
- Avatar shows the GitHub/Google profile picture and opens a small menu (Settings, widgets, Admin, privacy, sign out) instead of jumping to Settings.
- "Daily Ledger" in the header goes back to Today.
- Google and GitHub marks on the sign-in buttons (simple-icons, CC0).
- Buttons, chips and tabs grow slightly on hover and shrink on press; cards lift.
- Task titles are links: to the site page for area tasks (e.g. Piano → /piano), else to the website.
- Morning Brew opens the newest issue via the Edge Function `latest`, which reads morningbrew.com/archive (no login, allow-listed sources only).

## 2026-12-15 (v1.7 Analytics, widgets, Codeforces)
- Analytics: core completion per week, per-task streaks, sport sets, piano minutes, math and map best per week, words saved, Codeforces solved per week.
- Sources page listing every outside source and how it is checked.
- iPhone widgets: per-user widget link (only its SHA-256 stored, can be turned off), Scriptable script with "streak" (small) and "today" (medium) layouts, step-by-step guide. Edge Function `widget` (no login, token only).
- Codeforces sync from the official API (Edge Function `codeforces`, "Sync now" in Analytics).
- Migration `20261215010000_widgets_codeforces.sql`. All menu items are now built; placeholder page removed.

## 2026-12-14 (night, v1.6 Italian)
- Library pipeline (`tools/library/`): downloads each work from two transcriptions, publishes only chapters that match letter for letter, stores SHA-256 and the Gulpease readability index. Runs as the manual GitHub Action “Build library” and pushes to branch `library-update` for review. First work: Pinocchio (Gutenberg #52484 vs #19517).
- Reader: tap a word for Wiktionary definitions (CC BY-SA, linked), save it with its sentence; paragraph translation through the `translate` Edge Function (DeepL, needs `DEEPL_API_KEY`), marked as machine translation; mark chapters read.
- Vocabulary: FSRS flashcards (Again/Hard/Good/Easy) with context sentence.
- Migration `20261215000000_italian.sql`. Reading or reviewing ticks tasks linked to "italian".

## 2026-12-14 (night, v1.5 Piano)
- Piano area: Practice (log minutes and focus, FSRS reviews of repertoire pieces with Again/Hard/Good/Easy), Repertoire (Henle / ABRSM / RCM levels saved only with a source link, else "not checked"; IMSLP link or search), Skills (own 1–5 self-assessment with history; ABRSM linked, not copied), Metronome (Web Audio, accent, tap tempo).
- `ts-fsrs` added for spaced repetition (shared with vocabulary).
- Migration `20261214235000_piano.sql` (database refuses a level without its source).

## 2026-12-14 (night, v1.4 Trainers)
- Mental math: timed rounds (fractions, ×, ÷, percent, sequences, squares), equivalent answers accepted, solution + hint on mistakes, best score per setting. Generators checked by 2,000-round unit tests.
- Map quiz (Europe, 45 countries): click / type name / type capital, Seterra colours, small countries as circles, round history and most-missed countries.
- Map data now built into `public/data/europe.json` by `tools/map/gen.mjs` (pinned packages).
- Migration `20261214230000_trainers.sql`. Logging a round ticks tasks linked to "math" / "maps".

## 2026-12-14 (night, v1.3 Sport)
- Sport area: Today (pick place, plan for today, log sets, treadmill), Plan (weekly plan builder with plan check: sets and days per muscle), History (sets per muscle last 7 days, best sets, sessions), Exercises (887 from free-exercise-db, filters, steps, flagged items).
- Progression hint from ACSM 2009 (+2–10 % when 1–2 reps above target on every set).
- Tasks can be linked to an area; logging sport ticks the Sport task automatically.
- Migration `20261214220000_sport.sql`; `tools/exercises/build.mjs` with pinned commit and flag list.

## 2026-12-14 (night, v1.2)
- Admin page (scope a): accounts with block/unblock/delete, starter list for new accounts, machine and gym catalogue with sources.
- Training places in Settings (home / gym / bodyweight) built from the catalogue; Bodycraft Elite added as a "not checked" catalogue row.
- Delete my account (Settings), Edge Function `account`.
- Privacy & legal notice page, readable without login.
- Migration `20261214210000_admin_and_gym_catalogue.sql`.

## 2026-12-14 (late night, v1.1)
- Stefan: set up Resend (domain verified, SMTP in Supabase), created the GitHub OAuth app and the Google OAuth client, enabled both providers.
- Buttons react instantly (optimistic updates) with "Saved" / "Couldn't save" messages; failed saves roll back.
- Today, History, Settings rebuilt to match the design drafts on desktop and phone; header shows date and account initials.
- Customize mode with Save and Cancel.
- Login page redesigned; "Forgot password?" flow with a "Set a new password" page; Change password in Settings.
- Settings: Connections (shown as not connected yet), export all data as CSV.
- Migration `20261214200000_lock_trigger_functions.sql`: trigger functions can no longer be called through the API.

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
