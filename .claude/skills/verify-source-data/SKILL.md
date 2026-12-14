---
name: verify-source-data
description: Use whenever adding or changing any fact, grade, level, capital, definition, translation, library text or training rule in Daily Ledger, and before committing such data.
---

# Verify source data

This skill guides the assistant. The hard guarantee comes from the checks in step 5, which fail the build if data has no source. Never skip or weaken them.

1. Find the row in `docs/data-sources.md` that covers this data. If none exists, stop and ask Stefan which source to use. Do not pick one silently.
2. **Texts:** download from two sources by script, normalise, compare, and store only on an exact match, with SHA-256 and both URLs. Never type, paraphrase or "repair" a text.
3. **Grades and levels:** store only with a link or a syllabus reference (body, year, grade, list). Otherwise set status `not_checked`.
4. **Never fill a gap from memory or generate a value.** Unknown stays unknown and is shown as such.
5. Run the data checks (`npm run check:data`; in the database, the constraints in `supabase/migrations/`). They must pass. If a check is missing for the new kind of data, add the check first.
6. Log the change in `CHANGELOG.md`, naming the source.
