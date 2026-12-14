/** Small inline SVG icons (no icon library needed). */
export function Flame({ size = 14 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4.5 2-7.5 2 1.2 3 3 3 5" />
    </svg>
  );
}
