# Data sources

Every fact on the site must trace to a row here. Types:
- **Synced**: data flows in automatically.
- **Built in**: created on the site by Stefan.
- **Reference**: fixed data, checked against its source.
- **Link only**: opened from the site; nothing comes back.

| Source | Type | What the site gets | How | How it is checked | License / terms |
|---|---|---|---|---|---|
| Calendar (iCal feed) | Synced | Busy days, `#busy` events | Private iCal URL, read hourly | Events shown with calendar name | Own data |
| Codeforces | Synced | Contests, solved problems, rating | Official public API | Matched by handle, raw response stored | Codeforces API terms |
| LeetCode | Synced | Solved problems per day | Unofficial GraphQL endpoint | May break; "last synced" shown | Unofficial, personal use |
| Duolingo | Synced | Spanish streak and XP | Unofficial public profile endpoint | May break | Unofficial, personal use |
| Sport / piano / trainers | Built in | Everything logged | Entered on the site | — | Own data |
| Natural Earth via `world-atlas` 2.0.2 | Reference | Country shapes | Bundled, pinned version | Version pinned | Public domain |
| mledoze/countries via `world-countries` 5.1.0 | Reference | Names, capitals, regions | Bundled, pinned version | Diff reviewed on upgrade | ODbL |
| Wikisource / Liber Liber / Project Gutenberg | Reference | Italian library texts | Script download, never typed | Two-source match + SHA-256 | Public domain / free license |
| Wiktionary | Reference | Definitions | API at lookup, cached | Entry link stored | CC BY-SA |
| DeepL API Free | Reference | Translations | Edge Function call | Marked as machine translation | 500,000 chars/month free |
| IMSLP | Reference | Composer, key, year | MediaWiki API | Work page link stored | Metadata; scores licensed separately |
| Henle / ABRSM / RCM | Reference | Difficulty levels, exam listings | Entered by Stefan with link or syllabus page | No source → "not checked" | Copyrighted; only facts stored |
| free-exercise-db (yuhonas) | Reference | Exercise names, muscles, equipment, step-by-step instructions | Bundled, pinned commit | Each exercise reviewed before it is marked correct; flagged items shown with a warning | Data: Unlicense (public domain). Its images are NOT cleared, so not used |
| wger | Reference | Exercise pictures/animations | API, per-exercise license | Author and license shown under every image | CC BY-SA (per exercise) |
| Exercise videos | Link only | Demonstration videos | Embedded/linked per exercise after review | Reviewed against the written steps | Each video's own terms |
| Training science | Reference | Plan-check rules | Written into rules with citations | Citation shown on hover | Cited, not copied |
| USACO Guide | Link only | — | Link, visit logged | Marked done by Stefan | — |
| FT FirstFT, Economist World in Brief, Der Standard, Morning Brew | Link only | — | Link, visit logged | Marked done | Own subscriptions |
| Britannica, Il Post, Internazionale | Link only | — | Link | — | Copyrighted |

## Citations used in rules
- Schoenfeld, Ogborn & Krieger (2016), *Sports Medicine*: training each muscle group at least twice a week beats once a week for hypertrophy.
- Schoenfeld, Ogborn & Krieger (2017), *Journal of Sports Sciences*: dose-response of weekly sets on muscle growth.
- ACSM Position Stand (2009), *Progression Models in Resistance Training for Healthy Adults*: raise load 2–10% when 1–2 reps above target.
- ACSM Position Stand (2026), *Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults*: ~10 sets per muscle group per week for growth; all major muscle groups at least twice a week; home and machine training effective; consistency over complexity.
- ABRSM Piano Syllabus (2025–2026) and marking criteria; RCM Piano Syllabus (2022 Edition); G. Henle Verlag levels of difficulty; Musikschulen Steiermark Prüfungsrichtlinie Klavier.
- Hu & Nation (2000): ~98% known words for comfortable reading.
