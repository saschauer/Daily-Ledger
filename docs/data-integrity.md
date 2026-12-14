# Data integrity

## Italian library texts
1. Pick a work whose author died 70+ years ago (public domain in Italy/EU), or that carries a free license.
2. Script downloads it from source A (Wikisource via the MediaWiki API).
3. Script downloads the same edition from source B (Liber Liber or Project Gutenberg).
4. Both are normalised: Unicode NFC, unified quotes/apostrophes, collapsed whitespace, editorial notes stripped.
5. Compare. Store only if identical, with SHA-256, both URLs and the edition. Differences go to a review queue; nothing is "fixed" by an AI.
6. Difficulty is computed, not guessed: word-frequency profile, sentence length, grammar features detected by rules; personal coverage = share of words already known.

## Grades and levels (piano)
- A grade or level is stored only with a source link or syllabus reference (year, grade, list). Otherwise it is "not checked" and excluded from suggestions.

## Map and country data
- From pinned npm packages, built by `tools/map/gen.mjs`. Upgrading a version means reviewing the diff of names/capitals.

## Training rules
- Each rule in the plan check carries its citation (see `data-sources.md`). New rules need a peer-reviewed source or a position stand.

## AI use
- AI may propose, structure and write code. It never supplies facts that end up on the site without one of the checks above.

## Enforcement (so it does not depend on anyone remembering)
The skill `.claude/skills/verify-source-data` tells an AI what to do. These checks make it impossible to skip:
- **Database constraints:** every reference row has `source_url` and `status` (`verified` / `not_checked`); a row marked `verified` without a source is rejected by Postgres.
- **`npm run check:data`** (script in `tools/`): re-hashes every library text and compares with the stored SHA-256, checks every grade/level has a source or `not_checked`, checks pinned dataset versions.
- **GitHub Action:** runs `check:data` on every push and pull request; a failure blocks deployment.
