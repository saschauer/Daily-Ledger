# Roadmap

0. **Setup** — domain, this repo, Supabase project (EU), GitHub login, Pages deploy workflow, empty app shell.
1. **Ledger + phone** (built on branch `v1-ledger`, in review) — Today, History, Settings, streak engine, navigation, customize mode, PWA install.
2. **Sport** — plan builder, phone logging, records, sets per muscle group.
3. **Trainers** — mental math, map quiz (Europe first, then other regions).
4. **Integrations + analytics** — calendar, Codeforces, LeetCode, Duolingo via Edge Functions + pg_cron; Analytics and Sources pages.
5. **Italian** — text import + verification pipeline, library, reader (DeepL + Wiktionary), vocabulary (FSRS).
6. **Piano** — repertoire with sources, IMSLP lookup, FSRS reviews, ABRSM self-assessment, metronome, sight-reading (VexFlow).
7. **Widgets** — Scriptable scripts for small/medium widgets.

## Status 2026-12-15
Built (in review): 1 Ledger, 2 Sport, 3 Trainers, 4 Analytics + Sources + Codeforces, 5 Italian (pipeline, reader, vocabulary), 6 Piano (repertoire, reviews, self-assessment, metronome), 7 Widgets.
Not built yet: calendar (iCal) sync, LeetCode and Duolingo sync (unofficial endpoints), scheduled syncs with pg_cron, sight-reading generator (VexFlow), composer timeline, exercise pictures from wger, more map regions, more library works.
