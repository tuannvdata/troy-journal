import { describe, it, expect } from 'vitest';
import { level, fillDays, linePath, barRects, niceMax } from '../src/lib/charts';

const box = { w: 520, h: 170, l: 30, b: 22, t: 8, r: 8 };

describe('charts', () => {
  it('level thresholds', () => {
    expect([0, 1, 2, 3, 5, 6, 9, 10, 99].map(level)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
  it('fillDays zero-fills and starts on Sunday', () => {       // Review Focus #1
    const out = fillDays([{ date: '2026-12-16', commits: 5 }, { date: '2026-12-10', commits: 2 }], '2026-12-16');
    expect(new Date(out[0].date + 'T00:00:00Z').getUTCDay()).toBe(0);
    expect(out.at(-1)).toEqual({ date: '2026-12-16', commits: 5 });
    expect(out.find(d => d.date === '2026-12-10')!.commits).toBe(2);
    expect(out.find(d => d.date === '2026-12-11')!.commits).toBe(0);
    expect(out.length).toBeGreaterThanOrEqual(365);
    expect(out.length).toBeLessThanOrEqual(371);
  });
  it('linePath with a single point has no NaN', () => {         // Review Focus #4
    const r = linePath([41], 50, box);
    expect(r.d).not.toMatch(/NaN|Infinity/);
    expect(r.pts).toHaveLength(1);
  });
  it('linePath spans the plot width', () => {
    const r = linePath([0, 50], 50, box);
    expect(r.pts[0]).toEqual([30, 148]);
    expect(r.pts[1]).toEqual([512, 8]);
  });
  it('barRects heights scale and zero stays zero', () => {
    const r = barRects([0, 10], 10, box);
    expect(r[0].h).toBe(0);
    expect(r[1].h).toBe(140);
  });
  it('niceMax', () => {
    expect(niceMax([3, 4])).toBe(10);
    expect(niceMax([41])).toBe(45);
  });
});
