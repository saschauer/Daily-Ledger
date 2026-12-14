/** Every outside source the site uses, how it is connected and how it is checked (mirrors docs/data-sources.md). */
const ROWS: [string, string, string, string][] = [
  ['free-exercise-db', 'Bundled, pinned commit 1970b4a', 'Exercise names, muscles, equipment, steps', 'Unlicense (public domain); steps not yet reviewed one by one, doubtful ones flagged'],
  ['Natural Earth (world-atlas 2.0.2)', 'Bundled, pinned', 'Country shapes for the map quiz', 'Public domain'],
  ['mledoze/countries (world-countries 5.1.0)', 'Bundled, pinned', 'Country names and capitals', 'ODbL'],
  ['Project Gutenberg (#52484, #19517)', 'Downloaded by the “Build library” action', 'Italian library texts', 'Published only where both transcriptions match; public domain'],
  ['Gulpease index (Lucisano & Piemontese 1988)', 'Computed', 'Difficulty of library chapters', 'Formula, unit-tested'],
  ['Wiktionary', 'Looked up live', 'Word definitions in the reader', 'CC BY-SA; entry linked with every saved word'],
  ['DeepL API Free', 'Edge Function', 'Paragraph translations', 'Marked as machine translation; needs an API key'],
  ['Codeforces API', 'Edge Function, on request', 'Your solved problems', 'Official public API'],
  ['IMSLP', 'Link', 'Score pages for pieces', 'Linked only'],
  ['Henle / ABRSM / RCM', 'Entered with a link', 'Difficulty levels of pieces', 'Saved only with the page they come from, else “not checked”'],
  ['Machine and gym catalogue', 'Entered by the admin', 'Home-gym machines, gyms', 'Source required; “checked” needs two sources'],
  ['Schoenfeld, Ogborn & Krieger 2016 (Sports Medicine)', 'Cited in the plan check', 'Train each muscle at least twice a week', 'Cited, not copied'],
  ['ACSM position stand 2009', 'Cited in progression hints', 'Raise load 2–10 % when 1–2 reps above target', 'Cited, not copied'],
  ['ACSM position stand 2026', 'Cited in the plan check', 'About 10 sets per muscle per week; twice a week', 'Cited, not copied'],
];

export default function Sources() {
  return (
    <div className="page single">
      <h1 className="serif big">Sources</h1>
      <p className="muted">Every fact on the site comes from one of these. If something has no source, it says “not checked” instead of guessing.</p>
      <section className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Source</th><th>How it is connected</th><th>What it provides</th><th>Licence / check</th></tr></thead>
            <tbody>{ROWS.map((r) => <tr key={r[0]}><td><b>{r[0]}</b></td><td>{r[1]}</td><td>{r[2]}</td><td className="muted">{r[3]}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
