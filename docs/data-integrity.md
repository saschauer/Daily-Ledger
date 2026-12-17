# Data integrity

## Italian library texts
1. Pick a work whose author (and translator, if any) died 70+ years ago (public domain in Austria/EU). Record `died` in `tools/library/works.json`.
2. Check that both source IDs exist before adding them (Gutenberg ebook page; Wikisource page via the API search, e.g. the workflow's `probe` input). Never guess an ID.
3. Script downloads source A (Wikisource, MediaWiki parse API; one subpage = one chapter) and source B (Project Gutenberg plain text; several URL patterns tried, the one that worked is logged).
4. Cleaning removes only what is not the author's text: Wikisource header, navigation, footnotes, page markers ("[p. 12 modifica]"), image captions, verse line numbers; Gutenberg licence, `[Illustrazione]`, footnote markers, `_italic_` marks. Leading heading blocks (chapter number, title in capitals) are not compared. Small capitals are written as capitals.
5. Both are normalised by `normalise()` in `tools/library/lib.mjs`. Every rule only unifies encoding or layout and is unit-tested: Unicode NFC; invisible characters (soft hyphen, zero-width); ligatures; apostrophe styles; double-quote styles (« » “ ” „); dash styles and `--`; ellipsis (… and 3+ dots); º/°; section asterisms (⁂, `* * *`); whitespace (spaces next to punctuation removed, between words kept). Case, accents, letters, punctuation and word boundaries are never changed. `dehyphenate()` (line-end hyphens) is only for OCR/scan sources.
6. Compare: a chapter of A is published only if its normalised text occurs exactly in the normalised full text of B. SHA-256 of the normalised chapter is stored. Everything else goes to `public/library/report.json` with the first differing position and ±60 characters from each source. Nothing is "fixed" by an AI.
7. The workflow commits the result to the branch it ran on; it runs weekly. It **fails and commits nothing** if a published chapter's SHA-256 changes or a published chapter no longer matches. Changing a normalisation rule means bumping `NORMALISATION_VERSION` (reviewed code change); that run re-baselines the hashes.
8. Difficulty is computed, not guessed: Gulpease index per chapter; works are listed easiest first.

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
