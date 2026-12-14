import { useEffect, useState } from 'react';
import * as api from '../lib/api';
import { toast } from '../lib/toast';

/** The Scriptable script. It only reads the widget URL; the token in it is the user's secret. */
const script = (url: string) => `// Daily Ledger widget for Scriptable (https://scriptable.app)
// Widget parameter: "streak" (small) or "today" (medium list).
const URL_ = "${url}";
const mode = (args.widgetParameter || "streak").trim();
const green = new Color("#1F4D3F"), paper = new Color("#F5F3EE"), ink = new Color("#1A1A1A");
let d;
try { d = await new Request(URL_).loadJSON(); } catch (e) { d = { error: String(e) }; }
const w = new ListWidget();
w.backgroundColor = mode === "streak" ? green : paper;
w.url = "https://ledger.saschauer.com";
if (d.error) {
  w.addText("Daily Ledger: " + d.error).font = Font.systemFont(12);
} else if (mode === "streak") {
  const t = w.addText("🔥 " + d.streak); t.font = Font.boldSystemFont(34); t.textColor = Color.white();
  const s = w.addText(d.streak === 1 ? "day all core" : "days all core"); s.font = Font.systemFont(12); s.textColor = Color.white();
  w.addSpacer(6);
  const c = w.addText(d.rest ? "Rest day" : d.core.done + " of " + d.core.total + " today"); c.font = Font.mediumSystemFont(13); c.textColor = Color.white();
} else {
  const h = w.addText(d.core.done + "/" + d.core.total + " core · 🔥 " + d.streak); h.font = Font.boldSystemFont(15); h.textColor = ink;
  w.addSpacer(6);
  for (const t of d.tasks.slice(0, 5)) {
    const r = w.addText((t.done ? "✓ " : "○ ") + t.name); r.font = Font.systemFont(13); r.textColor = t.done ? green : ink;
  }
}
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
if (config.runsInWidget) Script.setWidget(w); else await w.presentMedium();
Script.complete();
`;

const STEPS = [
  ['Install Scriptable', 'Free app by Simon Støvring in the App Store.'],
  ['Create the widget link', 'Press “Create widget link” below. Copy the script it shows (it contains your private link).'],
  ['Add the script', 'In Scriptable tap +, paste the script, name it “Daily Ledger”, tap Done. Tap it once to see a preview.'],
  ['Place the widget', 'Long-press the Home Screen → Edit → Add Widget → Scriptable → pick small or medium → Add Widget.'],
  ['Choose script and look', 'Long-press the new widget → Edit Widget: Script = Daily Ledger, Parameter = “streak” (small) or “today” (medium).'],
];

export default function Widgets() {
  const [since, setSince] = useState<string | undefined>();
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => { void api.hasWidgetToken().then(setSince).catch(() => {}); }, []);

  async function create() {
    if (since && !confirm('This replaces your current widget link; widgets using the old one stop working. Continue?')) return;
    try { setToken(await api.newWidgetToken()); setSince(new Date().toISOString()); } catch (e) { toast(`Couldn't create: ${(e as Error).message}`, 'error'); }
  }
  async function revoke() {
    if (!confirm('Turn off the widget link? Widgets will show an error until you create a new one.')) return;
    try { await api.revokeWidgetToken(); setSince(undefined); setToken(null); toast('Widget link turned off'); } catch (e) { toast((e as Error).message, 'error'); }
  }
  const text = token ? script(api.widgetUrl(token)) : '';
  return (
    <div className="page single">
      <h1 className="serif big">iPhone widgets</h1>
      <section className="card">
        <h2 className="serif">How to set it up</h2>
        <ol className="steps big-steps">{STEPS.map(([t, d]) => <li key={t}><b>{t}.</b> {d}</li>)}</ol>
        <p className="muted small">iOS does not let a website add a widget by itself, so placing it is one manual step. iOS decides how often widgets refresh (usually every 15–30 minutes).</p>
      </section>
      <section className="card">
        <div className="row-between">
          <h2 className="serif">Your widget link</h2>
          <span className="row-actions">
            {since && <button className="btn small danger" onClick={() => void revoke()}>Turn off</button>}
            <button className="btn small primary" onClick={() => void create()}>{since ? 'Create new link' : 'Create widget link'}</button>
          </span>
        </div>
        <p className="muted small">{since ? `A link exists since ${new Date(since).toLocaleDateString('en-GB')}.` : 'No link yet.'} The link shows only today's core progress, task names and your streak. Anyone who has it can see that, so keep it to yourself.</p>
        {token && (
          <>
            <p className="note">Copy the script now: the link is shown only once.</p>
            <textarea className="code" readOnly value={text} rows={12} onFocus={(e) => e.currentTarget.select()} />
            <button className="btn" onClick={() => void navigator.clipboard.writeText(text).then(() => toast('Script copied'))}>Copy script</button>
          </>
        )}
      </section>
    </div>
  );
}
