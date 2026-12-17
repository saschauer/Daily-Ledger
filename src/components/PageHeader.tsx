import { useEffect, type ReactNode } from 'react';

/** Sets the browser tab title for a page. */
export function useTitle(title: string) {
  useEffect(() => { document.title = title ? `${title} · Daily Ledger` : 'Daily Ledger'; }, [title]);
}

/**
 * Page header like the drafts: serif title, one muted summary line, and key
 * numbers and/or actions on the right. Also sets the tab title.
 */
export default function PageHeader({ title, sub, stats, actions, children }: {
  title: string; sub?: ReactNode; stats?: [string, ReactNode][]; actions?: ReactNode; children?: ReactNode;
}) {
  useTitle(title);
  return (
    <header className="page-header">
      <div className="ph-text">
        <h1 className="serif ph-title">{title}</h1>
        {sub && <p className="ph-sub">{sub}</p>}
        {children}
      </div>
      {(stats || actions) && (
        <div className="ph-right">
          {stats?.map(([label, value]) => <div className="stat" key={label}><span className="stat-label">{label}</span><span className="stat-value serif">{value}</span></div>)}
          {actions && <div className="ph-actions">{actions}</div>}
        </div>
      )}
    </header>
  );
}
