import { useEffect, useRef, type ReactNode } from 'react';
import type { PianoData } from '../../lib/pianoApi';
import { fmtDay } from '../../lib/format';
import type { useLedger } from '../../lib/useLedger';

export type Ledger = ReturnType<typeof useLedger>;
export interface Ctx {
  ledger: Ledger; data: PianoData; setData: (d: PianoData) => void; tick: () => void;
  /** Functional update for async callbacks (e.g. Undo) that must not use a stale copy of data. */
  update: (fn: (d: PianoData) => PianoData) => void;
}

/** Horizontal progress bar with an accessible label. */
export function Bar({ value, max, label, tone = 'accent', thick = false }: { value: number; max: number; label: string; tone?: 'accent' | 'warm' | 'light'; thick?: boolean }) {
  const p = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className={'pn-bar' + (thick ? ' thick' : '')} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} aria-valuetext={`${value} of ${max}`}>
      <div className={tone} style={{ width: `${p}%` }} />
    </div>
  );
}

/** Small progress ring (SVG). */
export function Ring({ value, max, size = 36, stroke = 4, children }: { value: number; max: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const f = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <span className="pn-ring" style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E7E3DA" strokeWidth={stroke} />
        {f > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={f >= 1 ? '#B5651D' : '#1F4D3F'} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${c * f} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      </svg>
      {children != null && <span className="pn-ring-in">{children}</span>}
    </span>
  );
}

/** Bottom sheet on phones, centred dialog on wider screens. Closes on Escape and backdrop click; focus moves in and back. */
export function Sheet({ label, onClose, children, wide = false }: { label: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('[data-autofocus], button, input');
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      if (e.key === 'Tab' && ref.current) {           // keep focus inside the dialog
        const f = [...ref.current.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, a[href]')];
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; before?.focus?.(); };
  }, []);
  return (
    <div className="sheet-backdrop pn-backdrop" onClick={onClose}>
      <div ref={ref} className={'sheet card pn-sheet' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

export function SectionHead({ title, children, id }: { title: ReactNode; children?: ReactNode; id?: string }) {
  return <div className="pn-head"><h2 className="serif" id={id}>{title}</h2>{children && <div className="pn-head-side">{children}</div>}</div>;
}

/** "2 h 10 min" */
export function fmtMinutes(m: number) { const h = Math.floor(m / 60); return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; }

/** "2026-12-14" or an ISO time → "14 Dec" (never show ISO dates). */
export function shortDate(d: string): string {
  return Number.isNaN(new Date(d.length === 10 ? `${d}T12:00:00` : d).getTime()) ? d : fmtDay(d);
}

/** Relative day text for FSRS dates. */
export function relDay(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return '—';
  const d = Math.round((new Date(iso).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  if (d < 0) return `${-d} days ago`;
  if (d < 14) return `in ${d} days`;
  return shortDate(iso);
}
