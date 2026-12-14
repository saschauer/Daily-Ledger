import { describe, expect, it } from 'vitest';
import { generate, isCorrect, parseAnswer, TOPICS } from './math';

describe('mental math', () => {
  it('parses fractions, decimals and integers to reduced fractions', () => {
    expect(parseAnswer('6/8')).toEqual([3, 4]);
    expect(parseAnswer('0,75')).toEqual([3, 4]);
    expect(parseAnswer('-2/-4')).toEqual([1, 2]);
    expect(parseAnswer('12')).toEqual([12, 1]);
    expect(parseAnswer('1/0')).toBeNull();
    expect(parseAnswer('abc')).toBeNull();
  });
  it('accepts equivalent answers', () => {
    expect(isCorrect({ text: '', answer: '3/4', hint: '' }, '6/8')).toBe(true);
    expect(isCorrect({ text: '', answer: '3/4', hint: '' }, '0.75')).toBe(true);
    expect(isCorrect({ text: '', answer: '3/4', hint: '' }, '2/3')).toBe(false);
  });
  it('generates problems whose stated answer is right (checked by evaluating the text)', () => {
    const evalFrac = (t: string) => {
      const m = t.match(/^(\d+)\/(\d+) (.) (\d+)\/(\d+)$/)!;
      const [a, b, op, c, d] = [Number(m[1]), Number(m[2]), m[3], Number(m[4]), Number(m[5])];
      return op === '+' ? a / b + c / d : op === '−' ? a / b - c / d : (a / b) * (c / d);
    };
    for (let i = 0; i < 2000; i++) {
      for (const [topic] of TOPICS) {
        const p = generate(topic);
        const [n, d] = parseAnswer(p.answer)!;
        const v = n / d;
        if (topic === 'fractions') expect(v).toBeCloseTo(evalFrac(p.text), 9);
        if (topic === 'multiply') { const [a, b] = p.text.split(' × ').map(Number); expect(v).toBe(a * b); }
        if (topic === 'divide') { const [a, b] = p.text.split(' ÷ ').map(Number); expect(v).toBe(a / b); }
        if (topic === 'percent') { const [pc, y] = p.text.split(' % of ').map(Number); expect(v).toBeCloseTo((pc / 100) * y, 9); }
        if (topic === 'squares') expect(v).toBe(Number(p.text.replace('²', '')) ** 2);
        if (topic === 'sequences') {
          const s = p.text.replace(', ?', '').split(', ').map(Number);
          const arith = s[1] - s[0] === s[2] - s[1] && s[2] - s[1] === s[3] - s[2];
          expect(v).toBe(arith ? s[3] + (s[1] - s[0]) : s[3] * (s[1] / s[0]));
        }
      }
    }
  });
});
