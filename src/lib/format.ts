/** One date and weekday style everywhere: "14 Dec", "Mon 14 Dec", "Mon–Sat". */
const d = (iso: string) => new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
export const fmtDay = (iso: string) => d(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const fmtDayLong = (iso: string) => d(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
export const fmtDateTime = (iso: string) => d(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** "Every day", "Mon–Sat", "Mon, Wed, Fri" from ISO weekdays (1 = Monday). */
export function schedule(days: number[]) {
  const s = [...days].sort((a, b) => a - b);
  if (s.length === 7) return 'Every day';
  const run = s.length > 2 && s.every((x, i) => i === 0 || x === s[i - 1] + 1);
  return run ? `${WEEKDAYS[s[0] - 1]}–${WEEKDAYS[s[s.length - 1] - 1]}` : s.map((x) => WEEKDAYS[x - 1]).join(', ');
}
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
