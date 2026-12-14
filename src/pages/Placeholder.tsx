export default function Placeholder({ title }: { title: string }) {
  return (
    <div className="page single">
      <h1 className="serif">{title}</h1>
      <p className="muted">Coming in a later version. The design is on the canvas (see <code>design/</code>).</p>
    </div>
  );
}
