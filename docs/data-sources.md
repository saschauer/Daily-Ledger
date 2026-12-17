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
| Gulpease index (Lucisano & Piemontese, 1988) | Reference | Difficulty of each library chapter | Computed from the verified text: 89 + (300 × sentences − 10 × letters) / words | Formula unit-tested | Formula only |
| Project Gutenberg #52484 and #19517 | Reference | *Le avventure di Pinocchio* (two independent transcriptions) | `tools/library/fetch.mjs` in the “Build library” GitHub Action | Chapter published only if normalised letters match exactly; SHA-256 stored | Public domain (Collodi † 1890) |
| DeepL API Free | Reference | Translations | Edge Function call | Marked as machine translation | 500,000 chars/month free |
| IMSLP (MediaWiki API `https://imslp.org/api.php`) | Reference | Work title, composer (from the page title), catalogue number, key, year of composition, instrumentation, movements | Edge Function `imslp`: `list=search` for the search box, `prop=revisions` for the page wikitext; parameters read from the page's WORK INFO block (`Work Title`, `Opus/Catalogue Number`, `Key`, `Year/Date of Composition`, `Instrumentation`, `Number of Movements/Sections`; names checked on imslp.org 2026-12-14). Key template `{{Key\|x}}`: lower case = minor, upper case = major (checked by rendering it with `action=parse`, 2026-12-14) | Only fields present on the page are returned; the work page URL is stored as `meta_source` / `imslp_url`; key and year cannot be saved without a source (database check `pieces_meta_needs_source`) | Metadata (facts); scores licensed separately and only linked |
| Piano technique checklist | Built in | Techniques, keys and variants (hands, octaves, articulation, inversions) to tick, with tempo reached | Defined in `src/components/piano/technique.ts`; descriptions in our own words | Not an exam syllabus: exam requirements are entered by Stefan as Targets, each with its source link (required by the database) | Own data |
| Henle / ABRSM / RCM | Reference | Difficulty levels, exam listings | Entered by Stefan with link or syllabus page | No source → "not checked" | Copyrighted; only facts stored |
| free-exercise-db (yuhonas) | Reference | Exercise names, muscles, equipment, step-by-step instructions | Bundled as `public/data/exercises.json`, pinned commit `1970b4a` (tools/exercises/pin.json), source SHA-256 stored in the file | Each exercise reviewed before it is marked correct; flagged items shown with a warning | Data: Unlicense (public domain). Its images are NOT cleared, so not used |
| wger | Reference | Exercise pictures/animations | API, per-exercise license | Author and license shown under every image | CC BY-SA (per exercise) |
| free-exercise-db `schema.json` equipment enum | Reference | The 12 equipment types in `equipment_types` (plus our own "treadmill" category) | Copied once into the migration | Compared with schema.json on 2026-12-14 | Unlicense |
| Machine catalogue (`machines` table) | Reference | Brand, model, stations, equipment types | Entered by the admin | Every row has `source_url`; "checked" needs a second independent source and a date (enforced by a database constraint) | Facts only; text not copied |
| Bodycraft Elite | Reference | Stations of Stefan's home gym | treadmillfactory.ca and 360fitnesssuperstore.com product pages (manufacturer page not found) | Press arm and leg curls on both pages; pulleys/cable arms on one only → "not checked" | Facts only |
| Gyms (`gyms` table) | Reference | Gym name, city, equipment | Entered by the admin; equipment only from the gym's own page | No source → "not checked" | Facts only |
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
