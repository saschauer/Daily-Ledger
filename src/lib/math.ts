/**
 * Mental-math problem generators. Every problem carries its exact answer;
 * fractions are compared after reducing, so 6/8 and 3/4 are both accepted.
 */
export type Topic = 'fractions' | 'multiply' | 'divide' | 'percent' | 'sequences' | 'squares';
export const TOPICS: [Topic, string, string][] = [
  ['fractions', 'Fractions', 'Add, subtract, multiply fractions; answer as a fraction'],
  ['multiply', '× 2-digit', 'Two-digit times one- or two-digit numbers'],
  ['divide', '÷ exact', 'Divisions that come out whole'],
  ['percent', 'Percent', 'x % of y, whole-number answers'],
  ['sequences', 'Sequences', 'Next number of an arithmetic or geometric sequence'],
  ['squares', 'Squares', 'Squares of 11–35'],
];
export interface Problem { text: string; answer: string; hint: string }

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export function reduce(n: number, d: number): [number, number] {
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1;
  return [n / g, d / g];
}
export const fracText = ([n, d]: [number, number]) => (d === 1 ? String(n) : `${n}/${d}`);

/** Parses "3/4", "-3/4", "0.75", "12" into a reduced fraction; null if not a number. */
export function parseAnswer(s: string): [number, number] | null {
  const t = s.trim().replace(',', '.').replace(/\s+/g, '');
  let m = t.match(/^(-?\d+)\/(-?\d+)$/);
  if (m) return Number(m[2]) === 0 ? null : reduce(Number(m[1]), Number(m[2]));
  m = t.match(/^-?\d+(\.\d+)?$/);
  if (!m) return null;
  const dec = (t.split('.')[1] ?? '').length;
  return reduce(Math.round(Number(t) * 10 ** dec), 10 ** dec);
}
export function isCorrect(p: Problem, input: string) {
  const a = parseAnswer(input), b = parseAnswer(p.answer);
  return !!a && !!b && a[0] === b[0] && a[1] === b[1];
}

const int = (lo: number, hi: number, r = Math.random) => lo + Math.floor(r() * (hi - lo + 1));

export function generate(topic: Topic, r = Math.random): Problem {
  switch (topic) {
    case 'fractions': {
      const ds = [2, 3, 4, 5, 6, 8, 9, 10, 12];
      const b = ds[int(0, ds.length - 1, r)], d = ds[int(0, ds.length - 1, r)];
      const a = int(1, b - 1, r), c = int(1, d - 1, r);
      const op = ['+', '−', '×'][int(0, 2, r)];
      const res = op === '+' ? reduce(a * d + c * b, b * d) : op === '−' ? reduce(a * d - c * b, b * d) : reduce(a * c, b * d);
      return { text: `${a}/${b} ${op} ${c}/${d}`, answer: fracText(res), hint: op === '×' ? 'Multiply tops and bottoms, then reduce.' : `Common denominator ${b * d / gcd(b, d)}, then reduce.` };
    }
    case 'multiply': {
      const a = int(12, 99, r), b = r() < 0.5 ? int(3, 9, r) : int(11, 49, r);
      return { text: `${a} × ${b}`, answer: String(a * b), hint: 'Split one factor: e.g. 47 × 6 = 40 × 6 + 7 × 6.' };
    }
    case 'divide': {
      const b = int(3, 19, r), q = int(6, 60, r);
      return { text: `${b * q} ÷ ${b}`, answer: String(q), hint: 'Which number times the divisor gives the dividend?' };
    }
    case 'percent': {
      const p = [5, 10, 12.5, 15, 20, 25, 30, 40, 50, 60, 75][int(0, 10, r)];
      const step = p === 12.5 ? 8 : p % 10 === 5 ? 20 : 10;
      const y = step * int(2, 40, r);
      return { text: `${p} % of ${y}`, answer: fracText(reduce(p * 10 * y, 1000)), hint: '10 % is a tenth; build the rest from it.' };
    }
    case 'sequences': {
      if (r() < 0.5) {
        const a = int(-20, 40, r), d = int(-9, 12, r) || 3;
        const s = [0, 1, 2, 3].map((i) => a + i * d);
        return { text: `${s.join(', ')}, ?`, answer: String(a + 4 * d), hint: 'Look at the difference between neighbours.' };
      }
      const a = int(1, 6, r), q = int(2, 4, r);
      const s = [0, 1, 2, 3].map((i) => a * q ** i);
      return { text: `${s.join(', ')}, ?`, answer: String(a * q ** 4), hint: 'Look at the ratio between neighbours.' };
    }
    case 'squares': {
      const a = int(11, 35, r);
      return { text: `${a}²`, answer: String(a * a), hint: '(a + b)² = a² + 2ab + b², e.g. 23² = 400 + 120 + 9.' };
    }
  }
}
