# Decisions

Newest first. Each entry: date, decision, reason.

## 2026-12-14 (night)
- **Admin scope (a):** admin sees accounts (email, login method, dates, task count), can block/delete accounts, edits the starter list and the gym/machine catalogue. Admin cannot read other users' logs. Role lives in `app_metadata.role = 'admin'`, set once with SQL.
- **Gym catalogue:** equipment types follow free-exercise-db's equipment values; machines and gyms are catalogue rows with sources; each user defines training places (home / gym / bodyweight). Bodycraft Elite is one entry, not a default.
- **Self-hosting Supabase** to get our own login domain: not now (see open-questions).
- **Privacy page** at `#/privacy`, readable without login; includes the small Offenlegung (§ 25 Abs 5 MedienG).

## 2026-12-14
- **Accounts are open**: anyone can sign up. Login with Google, GitHub or email (password or emailed link). Each user's data is separated by Row Level Security; new accounts get a starter task list they can edit.
- **Publishable key** (`sb_publishable_…`) instead of the legacy anon key.
- **Self-hosted fonts** (`@fontsource`) instead of Google Fonts, so no visitor data goes to Google when the page loads.
- **Version one = Today, History, Settings, login, streaks, phone install.** Built on branch `v1-ledger`; merged to `main` after Stefan's review.
- **Widgets:** one Scriptable loader script, installed once by copy-paste (Scriptable's URL scheme can open a new script but not fill it). The loader fetches the widget code from the site, so updates need no reinstall. Each widget type = same script, different Parameter (`streak`, `today`, `sport`, `vocab`, `piano`). Placing a widget on the Home Screen is always done by hand; iOS gives apps no way to do it. Widgets read a read-only personal token, never the account password.
- **Sport "Today" picks the place first** (home gym: Bodycraft Elite + treadmill, gym: FITINN, bodyweight); exercises swap per place. Steps come from free-exercise-db (public domain) and are reviewed; pictures only from wger with license shown; videos linked after review.
- **Treadmill:** logged manually (time, distance, speed, incline); model not needed unless we want to cap speed/incline to its limits.
- **Domain `saschauer.com`; ledger at `ledger.saschauer.com`.** Own origin for the app (cleaner PWA install, independent of a future homepage).
- **License: MIT for code;** third-party data keeps its own license (see LICENSE note and data-sources.md).
- **Library texts in a separate static repo, not in Supabase;** Supabase only for personal data and metadata. Piano scores linked, not hosted.
- **Hallucination guard = skill + hard checks** (DB constraints, `check:data`, GitHub Action). A skill alone cannot guarantee correctness.
- **Home equipment: Bodycraft Elite** (press arm with balance mode, adjustable cable arms, high/mid/low pulleys, leg extension, seated + standing leg curl; leg press is an optional add-on).
- **Browser extension postponed.** Focus on the Italian library and reader on the site. Brave on iPhone does not run extensions anyway.
- **Map quiz = full Seterra-style game built in**, on Natural Earth + mledoze/countries data, so every answer is stored.
- **Training plan is built from movement patterns** with three places (home cable station, gym, no equipment) and a plan check based on ACSM and Schoenfeld meta-analyses. No fixed plan chosen yet; templates are starting points.
- **Italian: public-domain library**, graded A2 → C2 by computed difficulty, texts verified against two sources. Modern articles stay links.
- **iPhone: Home Screen web app + Scriptable widgets**, both free. No App Store app.
- **Hosting: GitHub Pages + own domain + Supabase cloud.** Home server not needed.
- **Repo `Daily-Ledger`, public.** No secrets in the repo; security via Supabase Row Level Security.
- **Core daily tasks:** USACO, morning briefing, piano, sport. LeetCode and others optional (avoid over-planning).
- **Morning briefing:** one English (FirstFT or Economist World in Brief) + Der Standard Morgen-Update. Morning Brew optional.
- **Piano criteria from published sources only** (ABRSM, RCM, Henle, Austrian music-school guidelines).
- **Everything customizable from the UI**, tooltips on numbers, all settings saved to the account.
