import { Link } from 'react-router-dom';

// Filled in by Stefan; left empty on purpose until he decides (shown as "not filled in yet").
const OWNER_NAME = 'Stefan Aschauer';
const OWNER_PLACE = '';
const CONTACT_URL = 'https://github.com/saschauer/Daily-Ledger/issues';

/** Privacy notice and legal disclosure (Offenlegung, § 25 Abs 5 MedienG). Readable without signing in. */
export default function Privacy() {
  return (
    <div className="page single prose">
      <p><Link to="/">← Back to Daily Ledger</Link></p>
      <h1 className="serif big">Privacy &amp; legal notice</h1>

      <section className="card">
        <h2 className="serif">Legal notice (Offenlegung)</h2>
        <p>Media owner: {OWNER_NAME}{OWNER_PLACE ? `, ${OWNER_PLACE}` : ''}{!OWNER_PLACE && <span className="badge warn"> place not filled in yet</span>}</p>
        <p>Purpose: a personal, non-commercial website for tracking daily habits.</p>
        <p>Contact: <a href={CONTACT_URL}>GitHub issues of this project</a></p>
      </section>

      <section className="card">
        <h2 className="serif">What is stored</h2>
        <ul>
          <li><b>Your account:</b> email address, how you sign in (email, Google or GitHub), when you joined and last signed in. With Google or GitHub, we receive your name and email from them; nothing else.</li>
          <li><b>What you enter:</b> your tasks, which days you marked them done, rest days, links you opened from the site, settings, training places.</li>
          <li><b>Nothing else:</b> no analytics, no tracking cookies, no ads. The site stores your login session in your browser so you stay signed in.</li>
        </ul>
      </section>

      <section className="card">
        <h2 className="serif">Who processes it</h2>
        <ul>
          <li><b>Supabase</b> (database and login), servers in Frankfurt, Germany.</li>
          <li><b>GitHub Pages</b> serves the website files. Like any web host, GitHub sees your IP address when you load the page.</li>
          <li><b>Resend</b> sends the sign-up, sign-in and password emails.</li>
          <li><b>Google / GitHub</b>, only if you choose to sign in with them.</li>
        </ul>
        <p>Your data is used only to run this site for you. It is not sold or shared. Only you can see your entries: the database enforces this for every row. The administrator can see account details (email, sign-in dates, number of tasks) and block or delete accounts, but cannot see what you log.</p>
      </section>

      <section className="card">
        <h2 className="serif">Your rights</h2>
        <p>You can export everything as CSV and delete your account with all its data at any time in <b>Settings → Account &amp; data</b>. Deletion is immediate and cannot be undone. Under the GDPR you also have the right to information, correction and objection, and you can complain to the Austrian data protection authority (Datenschutzbehörde, dsb.gv.at).</p>
      </section>
    </div>
  );
}
